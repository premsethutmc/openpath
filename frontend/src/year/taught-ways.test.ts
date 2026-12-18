/** taught-ways@1 and lesson-own-picture@1: what the child does and sees in a lesson is what the lesson says. */
import assert from "node:assert/strict";
import test from "node:test";
import { modules, question } from "../../../packages/learning/src/content";
import { kidQuestion } from "../../../packages/learning/src/kid-say";
import { lessonWay } from "../../../packages/learning/src/lesson-way";
import { askOf, judge } from "../../../packages/learning/src/step-ask";
import { helpMethods, stepsHelp } from "../../../packages/learning/src/step-help";
import { LESSON_WAY, taughtWays } from "../../../packages/learning/src/taught-ways";
import { lessonPictures, screenPictures } from "./guess-picture";

/** null for a piece of a sentence that is not a whole sum ("4 ×") */
const evaluate = (js: string): number | null => { try { return Function(`return (${js})`)() as number; } catch { return null; } };
/** plain arithmetic of a printed sum, worked here and not by the code under test */
const calc = (t: string): number | null => {
  const js = t.replace(/−/g, "-").replace(/×/g, "*").replace(/÷/g, "/").replace(/(\(-?\d+\)|\d+)²/g, "(($1)**2)").replace(/--/g, "- -");
  return /^[\d\s+\-*/().]+$/.test(js) && /\d/.test(js) ? evaluate(js) : null;
};
const range = (a: number, b: number) => Array.from({ length: b - a + 1 }, (_, i) => a + i);
const every = {
  quad: range(-12, 12).flatMap((r) => range(r + 1, 12).map((s) => [-(r + s), r * s])).filter(([p, q]) => Math.abs(p) <= 20 && Math.abs(q) <= 100),
  alsys: range(1, 5).flatMap((a) => range(-4, 4).flatMap((b) => range(1, 5).flatMap((c) => range(-4, 4).flatMap((d) => [[2, -3], [-4, 1], [0, 5], [-5, -2], [3, 0]].map(([x, y]) => [a, b, c, d, x, y]))))).filter(([a, b, c, d]) => b && d && a * d - c * b),
  ahzk: range(-6, 6).flatMap((a) => range(-6, 6).map((s) => [2, a, s, 0])),
  root: range(2, 100).map((r) => [r]),
};

test("every sum in the taught working is true, every box accepts its own answer, and the working ends on the answer", () => {
  for (const [family, all] of Object.entries(every)) {
    let n = 0;
    for (const p of all) for (const way of taughtWays(family, p) ?? []) {
      n++;
      const at = `${family}:${p} ${way.name}`, last = way.steps[way.steps.length - 1].shown;
      for (const s of way.steps) {
        assert.doesNotMatch(s.next + s.shown, /undefined|NaN|Infinity|\+ −|− −|-/, `${at}: ${s.shown}`);
        for (const part of s.shown.split(/[.,;:]\s|, | so | and | is | becomes /)) {
          const v = part.split("=").map((t) => calc(t.trim().replace(/\.$/, "")));
          const known = v.filter((x): x is number => x !== null);
          assert.ok(known.every((x) => Math.abs(x - known[0]) < 1e-9), `${at}: ${s.shown}`);
        }
        const ask = s.ask ? { lead: s.ask.lead, lhs: s.ask.value, value: s.ask.value } : askOf(s.shown);
        if (ask) assert.ok(judge(ask, ask.value), `${at}: ${ask.lead}`);
        const sum = s.ask && /([\d\s−+×÷()²]+) =$/.exec(s.ask.lead), want = sum ? calc(sum[1].trim()) : null;
        if (want !== null && Number.isFinite(want)) assert.equal(calc(s.ask!.value), want, `${at}: ${s.ask!.lead}`);
      }
      const ends = family === "quad" ? (() => { const m = /solutions are (−?\d+) and (−?\d+)/.exec(last)!, [a, b] = [calc(m[1])!, calc(m[2])!]; return a !== b && [a, b].every((x) => x * x + p[0] * x + p[1] === 0); })()
        : family === "alsys" ? last.endsWith(`The solution is (${p[4]}, ${p[5]}).`.replace(/-/g, "−"))
        : family === "ahzk" ? (() => { const k = calc(last.split("=").pop()!.trim())!; return p[1] * p[1] + k * p[1] + p[1] * p[2] === 0; })()
        : last === `${p[0]} × ${p[0]} = ${p[0] * p[0]}, so the root is ${p[0]}.`;
      assert.ok(ends, `${at}: ${last}`);
    }
    assert.ok(n > 60, `${family}: ${n}`);
  }
});

test("factorising: the pair is the one the lesson teaches (it adds to b), and the brackets are shown", () => {
  const s = stepsHelp("gen:quad:-7,10")!;
  assert.match(s[0].next, /multiply to 10 and add to −7/);
  assert.match(s[1].shown, /\(x − 2\)\(x − 5\)/);
});

test("a pair of equations: a letter that already matches is taken away at once, with no multiplying", () => {
  const s = stepsHelp("gen:alsys:5,-2,4,-2,4,-2")!;
  assert.match(s[0].next, /both equations have −2y/);
  assert.ok(!s.some((x) => /multiply/i.test(x.next)));
  assert.match(stepsHelp("gen:alsys:4,1,5,4,3,1")![0].next, /y terms match.*first equation by 4/);
});

test("a lesson that teaches another way opens its own questions on that way", () => {
  for (const [id, way] of Object.entries(LESSON_WAY)) {
    const [c, sid] = id.split("#"), s = modules.find((m) => m.competency === c)!.strategies.find((x) => x.id === sid)!;
    // the lesson's guided and check questions always can be worked its way; an example of another kind it also shows (the
    // converse in "Spot a triple") keeps its own way
    for (const q of [s.guided, s.check]) assert.ok(helpMethods(q).includes(way), `${q}: ${helpMethods(q)}`);
    for (const q of [...s.screens.map((x) => x.instance), s.guided, s.check]) if (q) assert.equal(lessonWay(q), helpMethods(q).includes(way) ? way : null, q);
  }
  assert.equal(lessonWay("gen:alsys:5,-2,4,-2,4,-2"), null);
  assert.equal(stepsHelp("gen:acsub2:81,32", helpMethods("gen:acsub2:81,32").indexOf("Counting up"))!.at(-1)!.shown, "8 + 41 = 49");
});

test("a lesson's own picture is shown on every screen that has one", () => {
  let n = 0;
  const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);
  for (const m of modules) for (const s of m.strategies) s.screens.forEach((x, i) => {
    if (!x.widget || !x.instance) return;
    const q = question(x.instance); let k; try { k = kidQuestion(q); } catch { return; }
    if (same(x.widget, q.figure) || same(x.widget, k.figure)) return;
    const two = screenPictures<unknown>(x.widget, q.figure, k.figure, k.say, String(q.answer));
    const p = lessonPictures<unknown>(!!two.own, two.own ?? k.figure ?? q.figure, two.lesson, !!stepsHelp(x.instance), String(q.answer), q.prompt);
    assert.ok([p.before, p.withWorking, p.after].some((v) => same(v, x.widget)), `${m.competency}#${s.id}/${i + 1}`);
    n++;
  });
  assert.ok(n > 100, String(n));
  const tokens = modules.find((m) => m.competency === "MATH.number.integer-add")!.strategies.find((s) => s.id === "tokens")!.screens[0], q = question(tokens.instance!);
  assert.deepEqual(screenPictures<unknown>(tokens.widget, q.figure, kidQuestion(q).figure, q.prompt, String(q.answer)), { own: null, lesson: tokens.widget });
});
