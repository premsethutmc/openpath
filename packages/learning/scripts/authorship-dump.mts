/**
 * authorship-lineage@1 helper: prints {explanation id: content hash} for the learning content of the tree at argv[2]
 * (a checkout of any historical commit). The hash is computed with ONE fixed definition (the one in
 * src/explanation-review.ts: explanationContent + canonicalJson + SHA-256), so that a change of hash between two commits
 * is a change of what the learner is shown, never a change of the hashing rule. Run by explanation-attribution.ts.
 * chapter-recheck@1: a chapter's guided and check questions are its module's chapterRecheck (none before that existed).
 */
import { createHash } from "node:crypto";
import { pathToFileURL } from "node:url";

const root = process.argv[2];
if (!root) throw new Error("usage: authorship-dump.ts <tree root>");
type S = { id: string; title: string; kind: string; needs: unknown; screens: unknown[]; scope?: unknown; addresses?: unknown; guided?: string; check?: string };
const canonicalJson = (v: unknown): string => {
  if (Array.isArray(v)) return `[${v.map(canonicalJson).join(",")}]`;
  if (v && typeof v === "object") return `{${Object.keys(v as object).sort().filter((k) => (v as Record<string, unknown>)[k] !== undefined).map((k) => `${JSON.stringify(k)}:${canonicalJson((v as Record<string, unknown>)[k])}`).join(",")}}`;
  return JSON.stringify(v);
};
const ct = await import(pathToFileURL(`${root}/packages/learning/src/content.ts`).href);
const mods = (ct.modules ?? ct.default?.modules) as { competency: string; title: string; strategies: S[]; chapter?: unknown[]; chapterRecheck?: { guided: string; check: string } }[] | undefined;
const question = (ct.question ?? ct.default?.question) as ((id: string) => { prompt: string; answer: unknown; options?: unknown }) | undefined;
if (!Array.isArray(mods)) throw new Error("no modules export");
const qt = (id: string | undefined) => { if (!id || !question) return null; try { const q = question(id); return { prompt: q.prompt, answer: q.answer, options: q.options ?? null }; } catch { return null; } };
const out: Record<string, string> = {};
for (const m of mods) {
  const all: S[] = [...(m.strategies ?? []), ...(m.chapter?.length ? [{ id: "chapter", title: m.title, kind: "conceptual", needs: [], screens: m.chapter, guided: m.chapterRecheck?.guided ?? "", check: m.chapterRecheck?.check ?? "" }] : [])];
  for (const s of all) {
    const c = { competency: m.competency, id: s.id, title: s.title, kind: s.kind, needs: s.needs, screens: s.screens, ...(s.scope !== undefined ? { scope: s.scope } : {}), ...(s.addresses !== undefined ? { addresses: s.addresses } : {}), guided: s.guided, check: s.check, recheck: { guided: qt(s.guided), check: qt(s.check) } };
    out[`${m.competency}#${s.id}`] = `sha256:${createHash("sha256").update(canonicalJson(c)).digest("hex")}`;
  }
}
process.stdout.write(JSON.stringify(out));
