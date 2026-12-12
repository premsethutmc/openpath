/**
 * authorship-lineage@1: who wrote an explanation revision, traced from the content itself through git history.
 *
 * Revision-specific, not change-set-wide: the content hash of every explanation is computed (authorship-dump.mts, one
 * fixed hashing rule) at every first-parent commit of <ref> that touches content/ or packages/. Each first-parent commit
 * where an explanation's hash changes is a change point. Inside a change point the producing commits are found the same
 * way, one commit at a time:
 *   - a pull-request merge: the pull request's own commits (P1..P2) whose hash for this explanation differs from their
 *     first parent's. A merge inside the branch whose result matches neither parent produced content itself: unresolved.
 *     A merge whose result differs from its own branch head (the merge resolved content): unresolved.
 *   - a bot commit (regeneration, "regen-commit") that changed the hash is replaced by its dependencies: the authored
 *     commits of the same branch since the previous bot commit that touched content/ or packages/.
 *   - a squash commit "(#N)": the pull request's own commits, read from refs/pull/N/head when that head has exactly the
 *     squash's tree, analysed like a merge's; otherwise the squash body is read segment by segment (GitHub lists each
 *     squashed commit as "* subject") and every segment must carry the same author signal.
 *   - a direct commit is its own producing commit.
 *   - first-parent commits that cannot be evaluated (a broken tree): a change seen at the next evaluable commit is
 *     credited to every authored commit of all of them, which must agree.
 * A commit's signal: Claude when it carries a Claude trailer (Claude-Session:, Co-Authored-By: Claude); Codex when its
 * subject says "(Codex)", or it is on a codex/* branch none of whose commits carries a Claude trailer; both: mixed;
 * neither: unknown.
 * The revision's author is the one author shared by EVERY producing commit of EVERY change point in its history (its
 * whole lineage, from the commit that created the explanation): any mixed, unknown, unevaluable or conflicting link
 * leaves it unresolved. The recorded commit is the last producing commit of the last change point.
 * Fail closed: a shallow repository, a commit that cannot be evaluated, a registry chain that is cyclic or names a
 * revision it does not hold, or a current hash that is not the registered one: unresolved, with the reason.
 *
 * Hashes are cached per commit under <git common dir>/openpath-authorship/ (a commit's content never changes).
 */
import { execFileSync, spawn } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";

export const LINEAGE_RULE = "authorship-lineage@1" as const;
export type Signal = "Claude" | "Codex" | "mixed" | "unknown";
export interface Producer { commit: string; signal: Signal; why: string }
export interface ChangePoint { at: string; from: string | null; to: string; kind: "merge" | "squash" | "direct"; pr: string | null; producers: Producer[]; problems: string[]; author: Signal }
export interface Lineage { id: string; contentHash: string | null; points: ChangePoint[]; author: Signal; commit: string | null; problems: string[]; revisits: string[] }

const TOUCH = ["content", "packages"];
export const BOT = (an: string, body: string) => /\[bot\]/.test(an) || /^Regenerate and re-certify \(regen-commit\)/.test(body);
export const claudeMark = (b: string) => /^Claude-Session:/m.test(b) || /^Co-Authored-By:\s*Claude/im.test(b);
export const codexMark = (subject: string) => /\(Codex\)/.test(subject);
/** The signal of one commit message, given its branch and whether any commit of that branch carries a Claude trailer. */
export function commitSignal(body: string, branch: string, branchHasClaude: boolean): { signal: Signal; why: string } {
  const subject = body.split("\n")[0] ?? "";
  const claude = claudeMark(body), codex = codexMark(subject) || (branch.startsWith("codex/") && !branchHasClaude);
  if (claude && codex) return { signal: "mixed", why: "Claude trailer and Codex marking on one commit" };
  if (claude) return { signal: "Claude", why: "Claude trailer" };
  if (codex) return { signal: "Codex", why: codexMark(subject) ? "(Codex) subject" : "codex/ branch with no Claude-marked commit" };
  return { signal: "unknown", why: "no Claude trailer and no Codex marking" };
}
/** A squash commit: every "* subject" segment must carry the same signal. */
export function squashSignal(body: string): { signal: Signal; why: string } {
  const [title, ...rest] = body.split("\n");
  const segs = rest.join("\n").split(/^\* /m).slice(1);
  if (segs.length < 2) return commitSignal(body, "", claudeMark(body));
  const sig = segs.map((s) => commitSignal(s, "", claudeMark(s)).signal);
  const titled = codexMark(title) ? "Codex" : null;
  const all = agree([...sig, ...(titled ? [titled as Signal] : [])]);
  return { signal: all, why: all === "Claude" || all === "Codex" ? `squash: all ${segs.length} squashed commits ${all}` : `squash: squashed commits disagree (${[...new Set(sig)].join(", ")})` };
}
/** One author shared by every signal, else mixed (two authors) or unknown (any unknown link). */
export function agree(signals: Signal[]): Signal {
  if (!signals.length) return "unknown";
  if (signals.includes("unknown")) return "unknown";
  if (signals.includes("mixed")) return "mixed";
  return new Set(signals).size === 1 ? signals[0] : "mixed";
}

export interface Git { (...a: string[]): string }
export const gitIn = (root: string): Git => (...a) => execFileSync("git", ["-C", root, ...a], { encoding: "utf8", maxBuffer: 1 << 30 });

type Hashes = Record<string, string> | null; // null: the commit could not be evaluated
export class HashEvaluator {
  private cacheDir: string; private lanes: string[] = []; private mem = new Map<string, Hashes>();
  private git: Git; private nodeModules: string; private log: (s: string) => void;
  constructor(git: Git, nodeModules: string, log: (s: string) => void = (s) => { process.stderr.write(s); }) {
    this.git = git; this.nodeModules = nodeModules; this.log = log;
    this.cacheDir = join(git("rev-parse", "--path-format=absolute", "--git-common-dir").trim(), "openpath-authorship");
    mkdirSync(this.cacheDir, { recursive: true });
  }
  private file = (c: string) => join(this.cacheDir, `${c}.json`);
  get(c: string): Hashes {
    if (this.mem.has(c)) return this.mem.get(c)!;
    if (!existsSync(this.file(c))) throw new Error(`not evaluated: ${c}`);
    const v = JSON.parse(readFileSync(this.file(c), "utf8")) as { ok: boolean; hashes?: Record<string, string> };
    const h = v.ok ? v.hashes! : null;
    if (this.mem.size > 64) this.mem.clear();
    this.mem.set(c, h);
    return h;
  }
  has = (c: string) => existsSync(this.file(c));
  private lane(i: number): string {
    if (this.lanes[i]) return this.lanes[i];
    const dir = join(tmpdir(), `openpath-authorship-lane-${process.pid}-${i}`);
    rmSync(dir, { recursive: true, force: true });
    this.git("worktree", "add", "-q", "--detach", dir, "HEAD");
    symlinkSync(this.nodeModules, join(dir, "node_modules"));
    return (this.lanes[i] = dir);
  }
  close() { for (const d of this.lanes) { try { this.git("worktree", "remove", "--force", d); } catch { rmSync(d, { recursive: true, force: true }); } } this.git("worktree", "prune"); this.lanes = []; }
  /** Evaluate every commit not yet cached, `jobs` at a time. */
  async evaluate(commits: string[], jobs = 2): Promise<void> {
    const todo = [...new Set(commits)].filter((c) => !this.has(c));
    if (!todo.length) return;
    this.log(`authorship-lineage: evaluating ${todo.length} commit(s) on ${jobs} lane(s)\n`);
    let next = 0, done = 0;
    const dump = join(import.meta.dirname, "authorship-dump.mts");
    await Promise.all(Array.from({ length: jobs }, async (_, i) => {
      const dir = this.lane(i);
      while (next < todo.length) {
        const c = todo[next++];
        execFileSync("git", ["-C", dir, "checkout", "-q", "-f", "--detach", c]);
        let rec: { ok: boolean; hashes?: Record<string, string>; error?: string };
        if (!existsSync(join(dir, "packages/learning/src/content.ts"))) rec = { ok: true, hashes: {} };
        else rec = await new Promise((ok) => {
          const p = spawn(process.execPath, ["--import", "tsx", dump, dir], { cwd: dir, stdio: ["ignore", "pipe", "pipe"] });
          let out = "", err = "";
          p.stdout.on("data", (d) => (out += d)); p.stderr.on("data", (d) => (err += d));
          p.on("close", (code) => { try { ok(code === 0 ? { ok: true, hashes: JSON.parse(out) } : { ok: false, error: err.slice(-400) }); } catch { ok({ ok: false, error: "unreadable output" }); } });
        });
        writeFileSync(this.file(c), JSON.stringify(rec));
        if (++done % 25 === 0) this.log(`${done}/${todo.length} `);
      }
    }));
    this.log("\n");
  }
}

interface CommitInfo { sha: string; parents: string[]; an: string; body: string }
export interface TraceOptions { ref: string; jobs?: number; ids?: Set<string>; /** pull request number → head branch name, for squashed pull requests (filled in as found) */ branches?: Record<string, string> }
/** A squashed pull request's head branch: from the map, else GitHub (gh), else "" (no branch evidence). */
function pullBranch(n: string, git: Git, branches: Record<string, string>): string {
  if (n in branches) return branches[n];
  try {
    const url = git("remote", "get-url", "origin").trim(), repo = /github\.com[:/]([^/]+\/[^/.]+)/.exec(url)?.[1];
    if (repo) { const b = execFileSync("gh", ["api", `repos/${repo}/pulls/${n}`, "--jq", ".head.ref"], { encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] }).trim(); if (b) return (branches[n] = b); }
  } catch { /* offline or no gh: no branch evidence */ }
  return "";
}

/** Trace the lineage of every explanation present at <ref> (or of `ids`). */
export async function traceLineage(root: string, nodeModules: string, o: TraceOptions): Promise<{ head: string; lineages: Map<string, Lineage> }> {
  const git = gitIn(root);
  if (git("rev-parse", "--is-shallow-repository").trim() !== "false") throw new Error(`${LINEAGE_RULE}: shallow repository; authorship cannot be traced (fetch the full history)`);
  const head = git("rev-parse", o.ref).trim();
  const info = new Map<string, CommitInfo>();
  const read = (c: string): CommitInfo => {
    let x = info.get(c);
    if (!x) { const [p, an, ...b] = git("log", "-1", "--format=%P%x00%an%x00%B", c).split("\0"); x = { sha: c, parents: p.trim() ? p.trim().split(" ") : [], an, body: b.join("\0").trim() }; info.set(c, x); }
    return x;
  };
  const ev = new HashEvaluator(git, nodeModules);
  try {
    // first-parent commits that can change content (others carry their parent's content)
    const fp = git("rev-list", "--first-parent", "--reverse", head, "--", ...TOUCH).trim().split("\n").filter(Boolean);
    await ev.evaluate(fp, o.jobs);
    // change points on the first-parent history
    const want = (id: string) => !o.ids || o.ids.has(id);
    const points = new Map<string, { at: string; from: string | null; to: string; gap: string[] }[]>();
    let prev: Hashes = {}, gap: string[] = [];
    for (const c of fp) {
      const h = ev.get(c);
      if (h === null) { gap.push(c); continue; } // unevaluable: a change seen at the next evaluated commit may come from any of them
      for (const [id, to] of Object.entries(h)) {
        if (!want(id)) continue;
        const from = prev?.[id] ?? null;
        if (from !== to) { const l = points.get(id) ?? []; l.push({ at: c, from, to, gap }); points.set(id, l); }
      }
      prev = h; gap = [];
    }
    const final = ev.get(fp.at(-1)!) ?? {};
    // the pull-request commits of every merge change point
    const prCommits = new Map<string, string[]>();
    const mergesNeeded = new Set<string>();
    for (const l of points.values()) for (const p of l) for (const c of [p.at, ...p.gap]) if (read(c).parents.length > 1) mergesNeeded.add(c);
    const extra: string[] = [];
    for (const m of mergesNeeded) {
      const [p1, p2] = read(m).parents;
      const cs = git("rev-list", "--topo-order", "--reverse", `${p1}..${p2}`).trim().split("\n").filter(Boolean);
      prCommits.set(m, cs);
      extra.push(p2);
      for (const c of cs) { extra.push(c, ...read(c).parents); }
    }
    // squash commits: their pull request's commits, when its head can be fetched and has the squash's tree
    for (const l of points.values()) for (const p of l) {
      const c = read(p.at), n = /\(#(\d+)\)$/.exec(c.body.split("\n")[0])?.[1];
      if (!n || c.parents.length !== 1 || p.gap.length || prCommits.has(`pull:${p.at}`) || prCommits.has(`nopull:${p.at}`)) continue;
      const local = `refs/openpath-authorship/pull/${n}`;
      try { git("rev-parse", "--verify", "-q", local); } catch { try { git("fetch", "-q", "origin", `refs/pull/${n}/head:${local}`); } catch { /* not available: the squash body is read instead */ } }
      let head = ""; try { head = git("rev-parse", "--verify", "-q", local).trim(); } catch { /* none */ }
      if (!head || git("rev-parse", `${head}^{tree}`).trim() !== git("rev-parse", `${p.at}^{tree}`).trim()) { prCommits.set(`nopull:${p.at}`, []); continue; }
      const base = git("merge-base", c.parents[0], head).trim();
      const cs = git("rev-list", "--topo-order", "--reverse", `${base}..${head}`).trim().split("\n").filter(Boolean);
      prCommits.set(`pull:${p.at}`, cs);
      prCommits.set(`branch:${p.at}`, [pullBranch(n, git, o.branches ??= {})]);
      for (const x of cs) extra.push(x, ...read(x).parents);
    }
    await ev.evaluate(extra, o.jobs);
    const lineages = new Map<string, Lineage>();
    for (const [id, l] of points) {
      if (!(id in final)) continue; // not present at <ref>
      const cps: ChangePoint[] = l.map((p) => changePoint(id, p, read, ev, prCommits, git));
      const seen = new Map<string, number>(), revisits: string[] = [];
      cps.forEach((p, i) => { if (seen.has(p.to)) revisits.push(`${p.to.slice(7, 19)} again at ${p.at.slice(0, 8)}`); seen.set(p.to, i); });
      const problems = cps.flatMap((p) => p.problems.map((x) => `${p.at.slice(0, 8)}: ${x}`));
      if (cps[0].from !== null) problems.push("lineage does not start where the explanation was created");
      const author = problems.length ? (agree(cps.map((p) => p.author)) === "mixed" ? "mixed" : "unknown") : agree(cps.map((p) => p.author));
      const last = cps.at(-1)!;
      lineages.set(id, { id, contentHash: final[id] ?? null, points: cps, author, commit: author === "Claude" || author === "Codex" ? last.producers.at(-1)?.commit ?? null : null, problems, revisits });
    }
    return { head, lineages };
  } finally { ev.close(); }
}

/** Every authored commit of a first-parent commit's change set with its signal (used only where hashes cannot be compared). */
function allAuthored(c: CommitInfo, read: (c: string) => CommitInfo, prCommits: Map<string, string[]>): Producer[] {
  const subject = c.body.split("\n")[0];
  if (c.parents.length > 1) {
    const branch = /^Merge pull request #\d+ from [^/]+\/(\S+)/.exec(subject)?.[1] ?? "";
    const own = (prCommits.get(c.sha) ?? []).map(read).filter((x) => x.parents.length === 1 && !BOT(x.an, x.body));
    const hasClaude = own.some((x) => claudeMark(x.body));
    return own.length ? own.map((x) => { const s = commitSignal(x.body, branch, hasClaude); return { commit: x.sha, signal: s.signal, why: `whole change set (unevaluable range): ${s.why}` }; })
      : [{ commit: c.sha, signal: "unknown", why: "no authored commit in the change set" }];
  }
  if (BOT(c.an, c.body)) return [{ commit: c.sha, signal: "unknown", why: "bot commit on the first-parent history" }];
  const s = /\(#\d+\)$/.test(subject) ? squashSignal(c.body) : commitSignal(c.body, "", claudeMark(c.body));
  return [{ commit: c.sha, signal: s.signal, why: `unevaluable range: ${s.why}` }];
}

/** The producing commits of one branch (its commits oldest first): those whose own change altered this explanation's hash. */
function branchProducers(id: string, own: CommitInfo[], branch: string, ev: HashEvaluator, git: Git, problems: string[]): Producer[] {
    const branchHasClaude = own.some((x) => x.parents.length === 1 && !BOT(x.an, x.body) && claudeMark(x.body));
    const producers: Producer[] = [];
    let lastBot = -1;
    own.forEach((x, i) => {
      const h = ev.get(x.sha), hp = ev.get(x.parents[0]);
      if (h === null || hp === null) { problems.push(`${x.sha.slice(0, 8)} could not be evaluated`); return; }
      const mine = h[id] ?? null, before = hp[id] ?? null;
      if (x.parents.length > 1) {
        const other = ev.get(x.parents[1]);
        if (other === null) { problems.push(`${x.sha.slice(0, 8)} (merge) could not be evaluated`); return; }
        if (mine !== before && mine !== (other[id] ?? null)) problems.push(`${x.sha.slice(0, 8)}: a merge inside the branch produced this content`);
        return;
      }
      if (mine === before) { if (BOT(x.an, x.body)) lastBot = i; return; }
      if (BOT(x.an, x.body)) {
        // regenerated: the authored commits of this branch since the previous bot commit that touched content or packages
        // (a merge inside the branch counts too: what it brought in may be what was regenerated; its own message is its signal)
        const deps = own.slice(lastBot + 1, i).filter((d) => !BOT(d.an, d.body) && git("diff", "--name-only", d.parents[0], d.sha, "--", ...TOUCH).trim());
        if (!deps.length) problems.push(`${x.sha.slice(0, 8)}: regenerated with no authored source change before it`);
        for (const d of deps) { const s = commitSignal(d.body, branch, branchHasClaude); producers.push({ commit: d.sha, signal: s.signal, why: `regenerated by ${x.sha.slice(0, 8)}: ${s.why}` }); }
        lastBot = i;
        return;
      }
      const s = commitSignal(x.body, branch, branchHasClaude);
      producers.push({ commit: x.sha, signal: s.signal, why: s.why });
    });
    if (!producers.length && !problems.length) problems.push("no commit of the pull request produced this content");
  return producers;
}

function changePoint(id: string, p: { at: string; from: string | null; to: string; gap: string[] }, read: (c: string) => CommitInfo, ev: HashEvaluator, prCommits: Map<string, string[]>, git: Git): ChangePoint {
  const c = read(p.at), problems: string[] = [];
  const subject = c.body.split("\n")[0];
  if (p.gap.length) {
    // the change happened somewhere in the unevaluable commits or this one: every authored commit of all of them must agree
    const producers = [...p.gap, p.at].flatMap((x) => allAuthored(read(x), read, prCommits));
    return { at: p.at, from: p.from, to: p.to, kind: c.parents.length > 1 ? "merge" : /\(#\d+\)$/.test(subject) ? "squash" : "direct", pr: `spans unevaluable ${p.gap.map((x) => x.slice(0, 8)).join(", ")}`, producers, problems, author: agree(producers.map((x) => x.signal)) };
  }
  const merge = /^Merge pull request #(\d+) from [^/]+\/(\S+)/.exec(subject);
  if (c.parents.length > 1) {
    const branch = merge?.[2] ?? "";
    const pr = merge ? `#${merge[1]} ${branch}` : `merge ${p.at.slice(0, 8)}`;
    const [, p2] = c.parents;
    const atHead = ev.get(p2)?.[id] ?? null;
    if (ev.get(p2) === null) problems.push("the branch head could not be evaluated");
    else if (atHead !== p.to) problems.push("the merge itself produced this content (it differs from the branch head)");
    const producers = branchProducers(id, (prCommits.get(p.at) ?? []).map(read), branch, ev, git, problems);
    const uniq = [...new Map(producers.map((x) => [x.commit, x])).values()];
    return { at: p.at, from: p.from, to: p.to, kind: "merge", pr, producers: uniq, problems, author: problems.length ? "unknown" : agree(uniq.map((x) => x.signal)) };
  }
  const squash = /\(#(\d+)\)$/.exec(subject);
  const pulled = squash ? prCommits.get(`pull:${p.at}`) : undefined;
  if (squash && pulled) {
    // the pull request's own commits, from its head (refs/pull/N/head), whose tree is the squash's: revision-specific
    const head = pulled.at(-1)!;
    if ((ev.get(head)?.[id] ?? null) !== p.to) problems.push("the squash differs from its pull request's head for this explanation");
    const producers = branchProducers(id, pulled.map(read), prCommits.get(`branch:${p.at}`)?.[0] ?? "", ev, git, problems);
    const uniq = [...new Map(producers.map((x) => [x.commit, x])).values()];
    return { at: p.at, from: p.from, to: p.to, kind: "squash", pr: `#${squash[1]} ${prCommits.get(`branch:${p.at}`)?.[0] || "?"} (squash; pull head ${head.slice(0, 8)})`, producers: uniq, problems, author: problems.length ? "unknown" : agree(uniq.map((x) => x.signal)) };
  }
  if (BOT(c.an, c.body)) { problems.push("a bot commit on the first-parent history produced this content"); return { at: p.at, from: p.from, to: p.to, kind: "direct", pr: null, producers: [], problems, author: "unknown" }; }
  const s = squash ? squashSignal(c.body) : commitSignal(c.body, "", claudeMark(c.body));
  return { at: p.at, from: p.from, to: p.to, kind: squash ? "squash" : "direct", pr: squash ? `#${squash[1]} squash` : null, producers: [{ commit: p.at, signal: s.signal, why: s.why }], problems, author: problems.length ? "unknown" : s.signal };
}

/** The registry's own chain for a revision: fails on a cycle or a superseded hash it does not hold. */
export function registryChain(revs: { contentHash: string; supersedes?: string }[], hash: string): { chain: string[]; problem: string | null } {
  const chain: string[] = [];
  for (let h: string | undefined = hash; h; ) {
    if (chain.includes(h)) return { chain, problem: "cyclic registry lineage" };
    const r = revs.find((x) => x.contentHash === h);
    if (!r) return { chain, problem: `registry lineage names ${h.slice(7, 19)}, which it does not hold` };
    chain.push(h); h = r.supersedes;
  }
  return { chain, problem: null };
}

/** The recorded lineage of every sealed revision ("<id>@<hash>"), from the reconciliation report (verified-authorship@1). */
export const AUTHORSHIP_REPORT = "docs/audits/explanation-authorship.v1.json";
export interface RecordedLineage { ref: string; points: { at: string; to: string; commits: string[] }[]; seal?: { rule: "authorship-lineage@1"; author: "Claude" | "Codex"; digest: string };
  /** independent-session@1 (scripts/review-independence.ts): the Claude sessions whose commits produced the lineage. */
  contributors?: { rule: "independent-session@1"; sessions: string[]; complete: boolean; digest: string } }
export function recordedLineages(root: string): Map<string, RecordedLineage> {
  const out = new Map<string, RecordedLineage>();
  let r: { records?: { id: string; hash: string; evidence?: RecordedLineage; seal?: RecordedLineage["seal"]; contributors?: RecordedLineage["contributors"] }[] };
  try { r = JSON.parse(readFileSync(join(root, AUTHORSHIP_REPORT), "utf8")); } catch { return out; }
  for (const x of r.records ?? []) if (x.evidence) out.set(`${x.id}@${x.hash}`, { ...x.evidence, ...(x.seal ? { seal: x.seal } : {}), ...(x.contributors ? { contributors: x.contributors } : {}) });
  return out;
}
