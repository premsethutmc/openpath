/**
 * End-to-end recovery, from one wrong problem to the gap, its lesson and back to the problem.
 *
 * Each scenario is one scripted learner (./lab/kid.ts) with ONE arithmetic slip, driven through the shipped engine by LabRun
 * exactly as the family site drives it. The learner's answers to the problem and to every question about the slip are
 * worked with its own arithmetic (the maths is written out below); nothing about the engine is read to decide them.
 *
 * What is asserted, and where the expectation comes from:
 *   the problem's wrong and right answers        worked by hand in the comments
 *   the support skill, the exact operation key   worked by hand from the problem's own numbers
 *   the questions asked about that operation     their exact ids (a record of the fixed question order), AND, independently,
 *                                                that the numbers in each question's own prompt are that operation
 *   independent attempts                         the activity and the help recorded with each answer
 *   teaching scope                               exactly which skills got a lesson, and which did not
 *   return                                       the problem asked again after the lesson, answered right alone, then new
 *                                                questions like it; "solved after help", never "solved on your own"
 * A run that only ends well proves nothing; every scenario checks the path.
 */
import { describe, expect, test } from "bun:test";
import { specOf } from "./lab/arith-spec.ts";
import { question } from "./content.ts";
import { problemOf } from "./families.ts";
import { graph } from "./graph.ts";
import { questionSupports } from "./intervention.ts";
import { LabRun, type Row } from "./lab/drive.ts";
import { Kid, workOut, type Arith, type KidSlip, type Worker } from "./lab/kid.ts";

const N = "MATH.number.";
const IM = `${N}integer-multiply`, IA = `${N}integer-add`, DP = `${N}decimal-product`, FA = `${N}fraction-add`, FM = `${N}fraction-multiply`;
const MAT = "MATH.algebra.matrices", QD = "MATH.algebra.quadratic-discriminant", GM = "MATH.statistics.grouped-mean";
const SLIP: Record<string, KidSlip> = {
  // 4 × (−20) = 80: the minus is dropped when exactly one of the two numbers is negative
  signMul: { id: "signMul", skill: IM, faulty: (op, a, b) => ((op === "multiply" || op === "divide") && (a < 0) !== (b < 0) && a !== 0 && b !== 0 ? Math.abs(op === "multiply" ? a * b : a / b) : null) },
  // 16 − (−80) = −64: a negative number is subtracted as if it were positive
  subNeg: { id: "subNeg", skill: IA, faulty: (op, a, b) => (op === "subtract" && b < 0 ? a + b : null) },
  // (−85) + 60 = −145: a negative and a positive are added as sizes and the minus kept
  negPlusPos: { id: "negPlusPos", skill: IA, faulty: (op, a, b) => (op === "add" && a < 0 && b > 0 ? -(Math.abs(a) + b) : null) },
  // 7 ÷ 2 = 3: the part left over is dropped
  halfOdd: { id: "halfOdd", skill: DP, faulty: (op, a, b) => (op === "divide" && a > 0 && b > 0 && !Number.isInteger(a / b) ? Math.floor(a / b) : null) },
  // 539/6 + 385/6 = 924/12: the tops are added and the bottoms are added
  topsBottoms: { id: "topsBottoms", skill: FA, faulty: (op, a, b) => { if (op !== "add" || (whole(a) && whole(b))) return null; const [x, y] = [frac(a), frac(b)]; return (x[0] + y[0]) / (x[1] + y[1]); } },
};
const whole = (x: number) => Math.abs(x - Math.round(x)) < 1e-9;
/** a value as the fraction in lowest terms a learner would have written it as: 89.8333… is 539/6 */
function frac(x: number): [number, number] { for (let d = 1; d <= 1000; d++) if (whole(x * d)) return [Math.round(x * d), d]; throw new Error(`not a small fraction: ${x}`); }
const written = (x: number) => { const [n, d] = frac(x); return d === 1 ? String(n) : `${n}/${d}`; };
/** how the learner works each family, on its own arithmetic */
const WORK: Record<string, Worker> = {
  // AB entry (i, j) = a_i1 × b_1j + a_i2 × b_2j
  apmmul: (p, f) => { const A = [[p[0], p[1]], [p[2], p[3]]], B = [[p[4], p[5]], [p[6], p[7]]]; const e = (i: number, j: number) => f("add", f("multiply", A[i][0], B[0][j]), f("multiply", A[i][1], B[1][j])); return `[[${e(0, 0)}, ${e(0, 1)}], [${e(1, 0)}, ${e(1, 1)}]]`; },
  // x² + bx + c: b × b − 4 × c; two solutions when it is positive, one when zero, none when negative
  disc: (p, f) => { const D = f("subtract", f("multiply", p[0], p[0]), f("multiply", 4, p[1])); return D > 0 ? "2" : D === 0 ? "1" : "0"; },
  // Σfd by the assumed-mean method, from the table: class mark = (lower + upper) ÷ 2, d = mark − a, then f × d added up
  angstep: (_p, f, q) => {
    const rows = (q.figure as { rows: [string, number][] }).rows, a = Number(/a = (\d+(?:\.\d+)?)/.exec(q.prompt)![1]);
    let sum: number | null = null;
    for (const [cls, fr] of rows) { const [lo, hi] = cls.split("–").map(Number); const d = f("subtract", f("divide", f("add", lo, hi), 2), a); if (d === 0) continue; const t = f("multiply", fr, d); sum = sum === null ? t : f("add", sum, t); }
    return String(sum);
  },
  // midpoint: ((x1 + x2) ÷ 2, (y1 + y2) ÷ 2)
  // a combined solid of radius 3.5k with π = 22/7: each part by its formula (worked right), then the parts added on the
  // learner's own arithmetic. [s, k, H, h]: 0 a cone (h) on a hemisphere, 1 a cylinder (H) with a cone (h), 2 a capsule,
  // 3 a cylinder with a hemisphere
  amcombv: ([s, k, H, h], f) => {
    const r = 3.5 * k, pi = 22 / 7, cyl = pi * r * r * H, cone = (pi * r * r * h) / 3, hem = (2 * pi * r * r * r) / 3;
    return written(s === 0 ? f("add", hem, cone) : s === 1 ? f("add", cyl, cone) : s === 2 ? f("add", cyl, 2 * hem) : f("add", cyl, hem));
  },
  // a/b + c/d, on the learner's own arithmetic
  faddu: ([a, b, c, d], f) => written(f("add", a / b, c / d)),
  almid: (_p, f, q) => { const m = /A\(([−\d]+), ([−\d]+)\) and B\(([−\d]+), ([−\d]+)\)/.exec(q.prompt); if (!m) return "?"; const [x1, y1, x2, y2] = m.slice(1).map((t) => Number(t.replace("−", "-"))); return `(${f("divide", f("add", x1, x2), 2)}, ${f("divide", f("add", y1, y2), 2)})`; },
};
function drive(slip: KidSlip, original: string, o: { seed?: string[]; staged?: Record<string, string[]>; max?: number; repairs?: string[] } = {}) {
  const kid = new Kid(slip, { workers: WORK, staged: o.staged });
  // `repairs`: other skills whose lesson repairs the slip too (19 ÷ 2 = 19/2 is taught by fractions as much as by decimals)
  if (o.repairs) { const taught = kid.taught.bind(kid); kid.taught = (c: string) => { taught(c); if (o.repairs!.includes(graph.evidenceTarget(c))) kid.active.delete(slip.id); }; }
  const run = new LabRun("syn-arith", kid as never, { grade: 10, board: "tn" });
  for (const q of o.seed ?? []) run.answer(q, "practice", "year", "practice", null);
  const seeded = run.rows.length;
  const before = (c: string) => run.status(c);
  const shownBefore = Object.fromEntries([IM, IA, DP].map((c) => [c, before(c)]));
  run.answer(original, "original", "year", "attempt", null);
  const end = run.recover(original, o.max ?? 60);
  return { kid, run, end, rows: run.rows.slice(seeded), seededRows: run.rows.slice(0, seeded), shownBefore };
}
const target = (qid: string) => graph.evidenceTarget(question(qid).competency);
/** the two numbers of a plain calculation in a question's own prompt */
const calc = (qid: string) => { const m = /\(?(−?\d+(?:\.\d+)?)\)?\s*([×÷+−])\s*\(?(−?\d+(?:\.\d+)?)\)?\s*=\s*\?/.exec(question(qid).prompt)!; const op = ({ "×": "multiply", "÷": "divide", "+": "add", "−": "subtract" } as const)[m[2] as "×"]; return { op, a: Number(m[1].replace("−", "-")), b: Number(m[3].replace("−", "-")) }; };
const keyOf = (qid: string) => { const c = calc(qid.replace(/:mc$/, "")); return specOf(c.op, c.a, c.b).key; };
const lessons = (rows: Row[]) => rows.filter((r) => r.prompt.startsWith("LESSON")).map((r) => r.active);
const independent = (r: Row) => !!r.qid && (r.activity === "practice" || r.activity === "diagnostic" || r.activity === "original") && (r.hints ?? 0) === 0 && !r.solution;

describe("the scripted learner itself", () => {
  test("works a written calculation with its own slip, and nothing else", () => {
    const f = (slip: KidSlip): Arith => (op, a, b) => slip.faulty(op, a, b) ?? { multiply: a * b, divide: a / b, add: a + b, subtract: a - b }[op];
    // (−8) × 4 − (−60) ÷ (−4) = −32 − 15 = −47; with the sign slip (−8) × 4 = 32, so 32 − 15 = 17
    expect(workOut("Work out (−8) × 4 − (−60) ÷ (−4).", f({ id: "none", skill: "", faulty: () => null }))).toBe(-47);
    expect(workOut("Work out (−8) × 4 − (−60) ÷ (−4).", f(SLIP.signMul))).toBe(17);
    expect(workOut("35 − (−11) = ?", f(SLIP.subNeg))).toBe(24);
    expect(workOut("120 ÷ 25 = ?", f(SLIP.halfOdd))).toBe(4);
    expect(workOut("1 8/9 × 5/11 = ?", f(SLIP.signMul))).toBeNull();
    expect(workOut("Find x if 3x + 5 = 11.", f(SLIP.signMul))).toBeNull();
  });
});

describe("matrix multiplication: a sign slip in one product", () => {
  // A = [[−3, −3], [1, −2]], B = [[4, −1], [5, 0]].
  // Right: [[−12 − 15, 3 + 0], [4 − 10, −1 + 0]] = [[−27, 3], [−6, −1]].
  // With the slip ((−3) × 4 = 12, (−3) × 5 = 15, (−2) × 5 = 10, 1 × (−1) = 1): [[12 + 15, 3 + 0], [4 + 10, 1 + 0]] = [[27, 3], [14, 1]].
  const Q = "gen:apmmul:-3,-3,1,-2,4,-1,5,0";
  const { rows, end, kid } = drive(SLIP.signMul, Q);
  test("the problem goes wrong on the learner's own working", () => {
    expect([rows[0].qid, rows[0].response, rows[0].right, rows[0].activity, rows[0].hints]).toEqual([Q, "[[27, 3], [14, 1]]", false, "original", 0]);
    expect(rows[0].fired).toEqual(["signMul"]);
  });
  test("a second matrix product confirms it is not a one-off, also from the learner's working", () => {
    // A = [[2, 1], [2, 2]], B = [[−2, 2], [2, 1]]: right [[−4 + 2, 4 + 1], [−4 + 4, 4 + 2]] = [[−2, 5], [0, 6]];
    // with the slip 2 × (−2) = 4: [[4 + 2, 5], [4 + 4, 6]] = [[6, 5], [8, 6]]
    expect([rows[1].phase, rows[1].qid, rows[1].response, rows[1].right]).toEqual(["investigate", "gen:apmmul:2,1,2,2,-2,2,2,1", "[[6, 5], [8, 6]]", false]);
  });
  test("the exact operation is checked on its own: a product with one negative factor, answered alone and wrong", () => {
    const r = rows[2];
    expect([r.qid, r.active, r.response, r.right]).toEqual(["gen:ajimul:-13,7", IM, "91", false]); // −13 × 7 = −91; the slip gives 91
    expect(target(r.qid!)).toBe(IM);
    expect(independent(r)).toBe(true);
    // the same key as the problem's first product (−3) × 4, worked from each question's own numbers
    expect(keyOf(r.qid!)).toBe("IM:multiply:1");
    expect(specOf("multiply", -3, 4).key).toBe("IM:multiply:1");
  });
  test("teaching scope: one lesson, on integer multiplication; none on matrices or integer addition", () => {
    expect(lessons(rows)).toEqual([IM]);
    expect(kid.lessons).toEqual([IM]);
    expect(rows.findIndex((r) => r.prompt.startsWith("LESSON"))).toBe(3);
  });
  test("after the lesson: helped practice, then the same kind of product alone and right", () => {
    // the sign-table lesson (the worked steps fail their teaching checks): (−2) × (−9) − (−45) ÷ 9 = 18 + 5 = 23;
    // its own check (−5) × 8 − (−32) ÷ (−2) = −40 − 16 = −56 has the slipped one-negative product; 9 × 9 − (−48) ÷ 6 = 81 + 8 = 89
    // (#500: no longer −13 × (−9), a product of two negatives that comes out right even with the sign slip)
    expect(rows.slice(4, 7).map((r) => [r.phase, r.qid, r.response, r.right, r.active])).toEqual([
      ["guided", "gen:aiintx:1,-2,-9,-45,9", "23", true, IM], ["check", "gen:aiintx:1,-5,8,-32,-2", "-56", true, IM], ["verify", "gen:aiintx:1,9,9,-48,6", "89", true, IM]]);
    expect(independent(rows[4])).toBe(false); // helped: it does not count as shown alone
    expect(independent(rows[6])).toBe(true);
    expect(rows.slice(4, 7).every((r) => r.fired?.length === 0)).toBe(true);
  });
  test("return to the original problem, right and alone; then new matrix questions; solved after help", () => {
    expect([rows[7].phase, rows[7].qid, rows[7].response, rows[7].right, rows[7].activity, rows[7].hints]).toEqual(["return", Q, "[[-27, 3], [-6, -1]]", true, "original", 0]);
    const proof = rows.slice(8).filter((r) => r.qid);
    expect(proof.map((r) => [r.phase, r.qid, r.right])).toEqual([["investigate", "gen:apmmul:-3,0,-1,-1,-1,-2,4,-2", true], ["investigate", "gen:apmlin:3,0,-2,1,3,-3,5,-3,4,2", true]]);
    expect(proof.every((r) => r.qid !== Q && target(r.qid!) === MAT)).toBe(true);
    expect(end.phase).toBe("solved_after_help");
    expect(rows.length).toBe(11);
  });
});

describe("quadratic discriminant: subtracting a negative", () => {
  // x² − 4x − 20 = 0: b² = 16, 4ac = 4 × (−20) = −80, 16 − (−80) = 96 > 0: two solutions.
  // With the slip 16 − (−80) = 16 − 80 = −64 < 0: "0".
  const Q = "gen:disc:-4,-20";
  const { rows, end } = drive(SLIP.subNeg, Q);
  test("wrong on its own working, and again on another equation", () => {
    expect([rows[0].qid, rows[0].response, rows[0].right, rows[0].fired]).toEqual([Q, "0", false, ["subNeg"]]);
    // x² − x − 1: 1 − (−4) = 5 → two solutions; with the slip 1 − 4 = −3 → "0"
    expect([rows[1].phase, rows[1].qid, rows[1].response, rows[1].right]).toEqual(["investigate", "gen:disc:-1,-1", "0", false]);
  });
  test("the exact operation: a positive number minus a negative one, alone and wrong", () => {
    const r = rows[2];
    expect([r.qid, r.active, r.response, r.right]).toEqual(["gen:aiint:35,-11,1", IA, "24", false]); // 35 − (−11) = 46; the slip gives 24
    expect(independent(r)).toBe(true);
    expect(keyOf(r.qid!)).toBe("IA:subtract:+-");
    expect(specOf("subtract", 16, -80).key).toBe("IA:subtract:+-");
  });
  test("teaching scope: integer addition only (not the discriminant, not integer multiplication)", () => {
    expect(lessons(rows)).toEqual([IA]);
    expect(rows[3].prompt.startsWith("LESSON")).toBe(true);
    // operation-worked@1: the lesson is the worked subtraction of a negative; its practice and check are the same operation:
    // 9 − (−13) = 22 with help, then 7 − (−24) = 31 alone
    expect(rows[3].prompt).toBe("LESSON subtract_negative");
    expect([rows[4].phase, rows[4].qid, rows[4].response, rows[4].right]).toEqual(["guided", "gen:aiint:9,-13,1", "22", true]);
    expect([rows[5].phase, rows[5].qid, rows[5].response, rows[5].right]).toEqual(["check", "gen:aiint:7,-24,1", "31", true]);
    expect(rows.slice(4).filter((r) => r.active === IA && r.qid).every((r) => r.right)).toBe(true);
  });
  test("return to the original, right and alone; new discriminant questions; solved after help", () => {
    const back = rows.findIndex((r) => r.phase === "return");
    expect(back).toBe(8);
    expect([rows[back].qid, rows[back].response, rows[back].right, rows[back].activity, rows[back].hints]).toEqual([Q, "2", true, "original", 0]);
    const proof = rows.slice(back + 1).filter((r) => r.qid);
    // (the second question was gen:aodk:0,4,16 until exposed@3 made b × b a step of the discriminant; which new question
    // of the skill is drawn is not the point, only that both are of the discriminant and right)
    expect(proof.map((r) => [r.qid, r.right])).toEqual([["gen:disc:10,-19", true], ["gen:aodkr:2,1,-1:mc", true]]);
    expect(proof.every((r) => target(r.qid!) === QD)).toBe(true);
    expect(end.phase).toBe("solved_after_help");
  });
});

describe("grouped statistics: the third sign key of Σfd", () => {
  // gen:angstep:0,0,0,1: classes 0–5 … 20–25 with frequencies 6, 5, 14, 12, 11, a = 12.5.
  // Marks 2.5, 7.5, 12.5, 17.5, 22.5; d = −10, −5, 0, 5, 10; fd = −60, −25, 60, 110.
  // Right: −60 + (−25) = −85, −85 + 60 = −25, −25 + 110 = 85.
  // With the slip: −85 + 60 = −145, −145 + 110 = −255.
  const Q = "gen:angstep:0,0,0,1";
  // the learner already shows integer addition on questions that never add a negative to a positive:
  // (−23) − (−22) = −1, (−4) − 35 = −39, 35 − (−11) = 46, (−28) − (−31) = 3
  const { rows, end, seededRows, shownBefore } = drive(SLIP.negPlusPos, Q, { seed: ["gen:aiint:-23,-22,1", "gen:aiint:-4,35,1", "gen:aiint:35,-11,1", "gen:aiint:-28,-31,1"] });
  test("integer addition counts as shown before the problem (so only an exact-step check can find the slip)", () => {
    expect(seededRows.map((r) => [r.response, r.right])).toEqual([["-1", true], ["-39", true], ["46", true], ["3", true]]);
    expect(["independent", "transfer", "verified"]).toContain(shownBefore[IA]);
  });
  test("the problem goes wrong on the learner's own working", () => {
    expect([rows[0].qid, rows[0].response, rows[0].right, rows[0].fired]).toEqual([Q, "-255", false, ["negPlusPos"]]);
  });
  test("the step check asks each sign case in turn; the third (negative + positive) is the one that is wrong", () => {
    const lesson = rows.findIndex((r) => r.prompt.startsWith("LESSON"));
    const checks = rows.slice(0, lesson).filter((r) => r.phase === "investigate" && r.qid && target(r.qid) === IA);
    // 19 + (−1) = 18, (−15) − 15 = −30, then (−26) + 29 = 3 (the slip gives −55). step-first@1: one probe per sign case, so the
    // one wrong probe on the third is the gap (before: a second wrong question on it, (−3) + 1, was asked first)
    expect(checks.map((r) => [r.qid, r.right])).toEqual([["gen:aiint:19,-1,0:mc", true], ["gen:aiint:-15,15,1", true], ["gen:aiint:-26,29,0", false]]);
    expect(checks.map((r) => keyOf(r.qid!))).toEqual(["IA:add:+-", "IA:add:--", "IA:add:-+"]);
    expect(checks.slice(2).map((r) => r.response)).toEqual(["-55"]);
    expect(checks.every(independent)).toBe(true);
    // the problem's own steps, in order: 2.5 − 12.5, (−60) + (−25), (−85) + 60: the same three keys
    expect([specOf("subtract", 2.5, 12.5).key, specOf("add", -60, -25).key, specOf("add", -85, 60).key]).toEqual(["IA:add:+-", "IA:add:--", "IA:add:-+"]);
  });
  test("teaching scope: integer addition, not grouped statistics (before this change the lesson was on the grouped mean, and it ended with a teacher)", () => {
    expect(lessons(rows)).toEqual([IA]);
    expect(lessons(rows)).not.toContain(GM);
  });
  test("return to the original, right and alone; solved after help", () => {
    const back = rows.findIndex((r) => r.phase === "return");
    expect([rows[back].qid, rows[back].response, rows[back].right, rows[back].activity]).toEqual([Q, "85", true, "original"]);
    // (the second question was gen:angmean:0,1,66 until exposed@3 made the half class width, 5 ÷ 2 = 2.5, a step; then
    // gen:angmedian:0,1,174:mc until exposed@4 worked the mode formula as steps, so a mode question now shares the grouped-data
    // keys and is the one drawn)
    expect(rows.slice(back + 1).filter((r) => r.qid).map((r) => [r.qid, r.right])).toEqual([["gen:angstep:0,5,2,131", true], ["gen:angmode:4,1,51", true]]);
    expect(end.phase).toBe("solved_after_help");
  });
  test("return-after-repair@1: after the lesson, only integer addition is asked, then the problem comes straight back", () => {
    const lesson = rows.findIndex((r) => r.prompt.startsWith("LESSON")), back = rows.findIndex((r) => r.phase === "return");
    const between = rows.slice(lesson + 1, back).filter((r) => r.qid);
    // Reasoned from the rules, not read off a run. step-first@1: after the lesson, CHECKS (2) fresh questions on the problem's own
    // step (negative + positive), alone, both right, then the problem. All on integer addition; nothing on any other skill.
    // (Before step-first: the module's helped practice, its check, then the step once more: 3. Before step-check@1: 11, 8 of
    // them on unrelated skills.)
    expect(between.length).toBe(2);
    expect(between.filter((r) => r.active !== IA && target(r.qid!) !== IA)).toEqual([]);
    expect(between.map((r) => r.phase)).toEqual(["investigate", "investigate"]);
    expect(between.every((r) => keyOf(r.qid!) === "IA:add:-+" && r.right === true && independent(r))).toBe(true);
    // the last one before the return is the slip's own operation, alone and right: (−37) + 11 = −26, negative + positive
    const last = between.at(-1)!;
    expect<unknown[]>([calc(last.qid!.replace(/:mc$/, "")), keyOf(last.qid!), last.right, independent(last)]).toEqual([{ op: "add", a: -37, b: 11 }, "IA:add:-+", true, true]);
    // every row from the lesson to the return is the next one: nothing sits between them
    expect(rows[back - 1]).toBe(last);
  });
});

describe("fraction-dependent geometry", () => {
  // Midpoint of A(1, 3) and B(6, 1): ((1 + 6) ÷ 2, (3 + 1) ÷ 2) = (3.5, 2). With the slip 7 ÷ 2 = 3: (3, 2).
  const Q = "gen:almid:0,1,3,6,1";
  // step-first@1 files a division that does not come out whole under the skill the TN syllabus teaches first: fractions (Class 5)
  // before decimal division (Class 7); a lesson on either repairs this learner's slip
  const { rows, end, run } = drive(SLIP.halfOdd, Q, { repairs: [FM] });
  test("the half is a step of the midpoint that uses decimal division", () => {
    const half = problemOf(Q)!.steps.find((s) => s.id === "x-half")! as { inputs: number[]; value: number; uses?: string };
    expect([half.inputs, half.value, half.uses]).toEqual([[7, 2], 3.5, DP]);
    expect(questionSupports(Q, run.state().records).find((s) => s.id === DP)?.type).toBe("uses");
  });
  test("wrong on its own working; the exact operation (a division that does not come out whole) is probed once, wrong alone", () => {
    expect([rows[0].qid, rows[0].response, rows[0].right, rows[0].fired]).toEqual([Q, "(3, 2)", false, ["halfOdd"]]);
    const lesson = rows.findIndex((r) => r.prompt.startsWith("LESSON"));
    const checks = rows.slice(0, lesson).filter((r) => r.phase === "investigate" && r.qid && target(r.qid) === DP && r.right !== null);
    // step-first@1: one probe, a whole-number division of about the same size: 27 ÷ 30 = 0.9 (the slip gives 0). (Before: two
    // questions, 120 ÷ 25 then 27 ÷ 30, both wrong, were needed.)
    expect(checks.map((r) => [r.qid, r.response, r.right])).toEqual([["gen:aiddiv:9,1,30,0", "0", false]]);
    expect(checks.map((r) => keyOf(r.qid!))).toEqual(["DP:divide"]);
    expect(specOf("divide", 7, 2).key).toBe("DP:divide");
    expect(checks.every(independent)).toBe(true);
  });
  test("teaching scope: one lesson, on the fraction skill only (7 ÷ 2 = 7/2); return right and alone; solved after help", () => {
    expect(lessons(rows)).toEqual([FM]);
    const back = rows.findIndex((r) => r.phase === "return");
    expect([rows[back].qid, rows[back].response, rows[back].right, rows[back].activity]).toEqual([Q, "(3.5, 2)", true, "original"]);
    expect(rows.slice(back + 1).filter((r) => r.qid).every((r) => r.right && r.qid !== Q)).toBe(true);
    expect(end.phase).toBe("solved_after_help");
  });
  test("return-after-repair@1: between the lesson and the return every question is a division of the gap's kind, the last one alone and right", () => {
    const lesson = rows.findIndex((r) => r.prompt.startsWith("LESSON")), back = rows.findIndex((r) => r.phase === "return");
    const between = rows.slice(lesson + 1, back).filter((r) => r.qid);
    // nothing on any other skill (before this rule: 18 questions on Pythagoras, triangles, integers, area… came first)
    expect(between.filter((r) => ![DP, FM].includes(target(r.qid!)))).toEqual([]);
    // step-first@1: after the lesson, CHECKS (2) fresh divisions that do not come out whole, alone and right, then the problem.
    // (Before: the module's lesson cycle, then its own questions until shown, then the step: 3 or more; before return-after-repair@1,
    // 18 questions on Pythagoras, triangles, integers, area… came first.)
    expect(between.length).toBe(2);
    expect(between.map((r) => r.phase)).toEqual(["investigate", "investigate"]);
    // the last one before the return: a division that does not come out whole, alone and right (the slip would floor it)
    const last = rows[back - 1];
    expect([last.phase, keyOf(last.qid!), last.right, independent(last)]).toEqual(["investigate", "DP:divide", true, true]);
    expect(question(last.qid!).prompt).toBe("74 ÷ 10 = ?"); // 74 ÷ 10 = 7.4
    const c = calc(last.qid!);
    expect<unknown[]>([c.op, Number.isInteger(c.a / c.b), Number(last.response)]).toEqual(["divide", false, c.a / c.b]);
  });

  // Recoverable since exposed@3 (it was "not reachable": the addition was one text step, "539/6" + "385/6" → "154").
  // gen:amcombv:0,1,2,5, a cone on a hemisphere, r = 3.5, h = 5, π = 22/7: 539/6 + 385/6 = 924/6 = 154.
  // A learner who adds the tops and adds the bottoms gets 924/12 = 77.
  describe("combined solids: adding the two fractional volumes", () => {
    const C = "gen:amcombv:0,1,2,5";
    const g = drive(SLIP.topsBottoms, C);
    test("the addition is a step on two numbers, filed under fraction addition, and a skill the problem uses", () => {
      const total = problemOf(C)!.steps.find((s) => s.id === "total")! as { op: string; inputs: number[]; value: number; uses?: string };
      expect([total.op, total.value, total.uses]).toEqual(["add", 154, FA]);
      expect(total.inputs.map(written)).toEqual(["539/6", "385/6"]);
      expect(questionSupports(C, g.run.state().records).find((s) => s.id === FA)?.type).toBe("uses");
    });
    test("wrong on its own working; fraction addition is probed alone, once, and is wrong", () => {
      expect([g.rows[0].qid, g.rows[0].response, g.rows[0].right, g.rows[0].fired]).toEqual([C, "77", false, ["topsBottoms"]]);
      const lesson = g.rows.findIndex((r) => r.prompt.startsWith("LESSON"));
      const checks = g.rows.slice(0, lesson).filter((r) => r.qid && target(r.qid) === FA);
      // step-first@1: one probe on the problem's own operation (FR:add): 2/9 + 3/10 = 20/90 + 27/90 = 47/90 (tops and bottoms:
      // 5/19). (Before: two questions, 1/5 + 3/8 and 1/4 + 1/7, both wrong.)
      expect(checks.map((r) => [r.qid, r.response, r.right, r.fired])).toEqual([["gen:faddu:2,9,3,10", "5/19", false, ["topsBottoms"]]]);
      expect(checks.every(independent)).toBe(true);
    });
    test("the limit that remains: the questions asked are of the skill, not of the problem's own operation", () => {
      // the problem adds two fractions with the SAME bottom (539/6 + 385/6); both questions asked have different bottoms. No
      // fraction question shows one operation as a step yet, so there is no exact-operation key to ask on.
      expect(question("gen:faddu:1,5,3,8").prompt).toBe("1/5 + 3/8 = ? (A fraction is fine.)");
      expect(specOf("add", 539 / 6, 385 / 6).key).toBe("FR:add");
    });
    test("teaching scope: fraction addition only; return right and alone; solved after help", () => {
      expect(lessons(g.rows)).toEqual([FA]);
      const lesson = g.rows.findIndex((r) => r.prompt.startsWith("LESSON"));
      // step-first@1, after the lesson: two checks alone on fraction addition, 6/7 + 3/9 = 54/63 + 21/63 = 75/63 = 25/21 and
      // 2/7 + 5/10 = 20/70 + 35/70 = 55/70 = 11/14, then the problem itself
      expect(g.rows.slice(lesson + 1, lesson + 4).map((r) => [r.phase, r.qid, r.response, r.right])).toEqual([["investigate", "gen:faddu:6,7,3,9", "25/21", true], ["investigate", "gen:faddu:2,7,5,10", "11/14", true], ["return", C, "154", true]]);
      const back = g.rows.findIndex((r) => r.phase === "return");
      expect([g.rows[back].qid, g.rows[back].response, g.rows[back].right, g.rows[back].activity, g.rows[back].hints]).toEqual([C, "154", true, "original", 0]);
      // then a capsule, r = 21, length 14: 22/7 × 441 × 14 = 19404 and 4/3 × 22/7 × 9261 = 38808; 19404 + 38808 = 58212
      const proof = g.rows.slice(back + 1).filter((r) => r.qid);
      expect([proof[0].qid, proof[0].response, proof[0].right]).toEqual(["gen:amcombv:2,6,14,2", "58212", true]);
      expect(proof.every((r) => r.right && r.qid !== C)).toBe(true);
      expect(g.end.phase).toBe("solved_after_help");
    });
  });
});

describe("a decimal product inside an area problem (written-numbers@1: decimal multiplication can now be asked on its own)", () => {
  // gen:airhomb:3,7,1: "A rhombus has an area of 10.5 cm². One diagonal is 3 cm long. How long is the other diagonal, in cm?"
  // Area = half the product of the diagonals, so the product is 2 × 10.5 = 21 and the other diagonal is 21 ÷ 3 = 7.
  // The slip: in a product with a decimal, the digits are multiplied and the point is left out: 2 × 105 = 210; 210 ÷ 3 = 70.
  const Q = "gen:airhomb:3,7,1";
  const digits = (x: number) => Number(String(x).replace(".", ""));
  const pointDropped: KidSlip = { id: "pointDropped", skill: DP, faulty: (op, a, b) => (op === "multiply" && !(Number.isInteger(a) && Number.isInteger(b)) ? digits(a) * digits(b) : null) };
  // how the learner works a rhombus question, from what the question shows: the area is the product of the diagonals ÷ 2; the
  // other diagonal is 2 × the area ÷ the diagonal given
  WORK.airhomb = (_p, f, q) => {
    const back = /area of (\d+(?:\.\d+)?) cm²\. One diagonal is (\d+) cm/.exec(q.prompt), area = /diagonals of a rhombus are (\d+) cm and (\d+) cm/.exec(q.prompt);
    return back ? String(f("divide", f("multiply", 2, Number(back[1])), Number(back[2]))) : area ? String(f("divide", f("multiply", Number(area[1]), Number(area[2])), 2)) : "?";
  };
  const { rows, end, run } = drive(pointDropped, Q);
  /** a plain product in a question's own prompt: "5.7 × 1.4 = ?" */
  const product = (qid: string) => { const m = /^(\d+(?:\.\d+)?) × (\d+(?:\.\d+)?) = \?/.exec(question(qid.replace(/:mc$/, "")).prompt)!; return { a: Number(m[1]), b: Number(m[2]), decimal: m[1].includes(".") || m[2].includes(".") }; };
  test("doubling the area is a step of the problem that uses decimal multiplication", () => {
    const double = problemOf(Q)!.steps.find((s) => s.id === "double")! as { inputs: number[]; value: number; uses?: string };
    expect([double.inputs, double.value, double.uses]).toEqual([[2, 10.5], 21, DP]);
    // 2 × 10.5: a whole number times a decimal
    expect(specOf("multiply", 2, 10.5)).toMatchObject({ cls: "decimal", skill: DP, key: "DP:multiply" });
    expect(questionSupports(Q, run.state().records).find((s) => s.id === DP)?.type).toBe("uses");
  });
  test("wrong on its own working; decimal multiplication is asked on its own, as a plain product, and is wrong alone twice", () => {
    expect([rows[0].qid, rows[0].response, rows[0].right, rows[0].fired]).toEqual([Q, "70", false, ["pointDropped"]]);
    const lesson = rows.findIndex((r) => r.prompt.startsWith("LESSON"));
    const checks = rows.slice(1, lesson).filter((r) => r.qid && target(r.qid) === DP && r.right !== null);
    // 5.7 × 1.4 = 7.98 (57 × 14 = 570 + 228 = 798, two decimal places); the slip gives 798
    // 0.21 × 0.51 = 0.1071 (21 × 51 = 1050 + 21 = 1071, four decimal places); the slip gives 1071
    expect(checks.map((r) => [r.qid, r.response, r.right])).toEqual([["gen:aidmul:57,1,14,1", "798", false], ["gen:aidmul:21,2,51,2", "1071", false]]);
    expect(checks.map((r) => question(r.qid!).prompt)).toEqual(["5.7 × 1.4 = ?", "0.21 × 0.51 = ?"]);
    // independently of the ids: each is a plain product with a decimal in it, the operation of the step 2 × 10.5
    for (const r of checks) { const c = product(r.qid!); expect([c.decimal, specOf("multiply", c.a, c.b).key]).toEqual([true, "DP:multiply"]); }
    expect(specOf("multiply", 2, 10.5).key).toBe("DP:multiply");
    expect(checks.every(independent)).toBe(true);
    expect(checks.every((r) => r.fired?.includes("pointDropped"))).toBe(true);
    // before this change no decimal-product question carried the key of a product (only "120 ÷ 25 = ?" carried a key, for division),
    // so nothing was asked about 2 × 10.5 and the lesson could not be on decimal multiplication
  });
  test("teaching scope: decimal multiplication and division only (not the rhombus, not fractions)", () => {
    expect(lessons(rows)).toEqual([DP]);
    // after the lesson the slip is gone (the scripted assumption): 12 × 0.55 = 6.6 (12 × 55 = 660, 2 places: 6.60) with help,
    // then alone 66 × 0.45 = 29.7 (66 × 45 = 2970, 2 places: 29.70) and 0.2 × 67 = 13.4
    const lesson = rows.findIndex((r) => r.prompt.startsWith("LESSON"));
    const after = rows.slice(lesson + 1).filter((r) => r.qid && target(r.qid) === DP);
    expect(after.map((r) => [question(r.qid!).prompt, r.response, r.right])).toEqual([["12 × 0.55 = ?", "6.6", true], ["66 × 0.45 = ?", "29.7", true], ["0.2 × 67 = ?", "13.4", true]]);
    // the first with help (guided, one hint), then the lesson's check and a practice question with no help
    expect(after.map((r) => [r.activity, r.hints ?? 0])).toEqual([["guided", 1], ["check", 0], ["practice", 0]]);
  });
  test("return to the original, right and alone; new questions like it; solved after help", () => {
    const back = rows.findIndex((r) => r.phase === "return");
    // 2 × 10.5 = 21; 21 ÷ 3 = 7
    expect([rows[back].qid, rows[back].response, rows[back].right, rows[back].activity, rows[back].hints ?? 0]).toEqual([Q, "7", true, "original", 0]);
    const more = rows.slice(back + 1).filter((r) => r.qid);
    expect(more.length).toBeGreaterThanOrEqual(1);
    expect(more.every((r) => r.right && r.qid !== Q)).toBe(true);
    // the first is another rhombus worked by the learner: area 19.5, diagonal 3: 2 × 19.5 = 39; 39 ÷ 3 = 13
    expect(question(more[0].qid!.replace(/:mc$/, "")).prompt).toBe("A rhombus has an area of 19.5 cm². One diagonal is 3 cm long. How long is the other diagonal, in cm?");
    expect(question(more[0].qid!).options?.["ABCD".indexOf(more[0].response!)] ?? more[0].response).toBe("13");
    expect(end.phase).toBe("solved_after_help");
    expect(rows.some((r) => r.phase === "solved" || r.phase === "solved_on_retry")).toBe(false);
  });
});
