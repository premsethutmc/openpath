/** return-after-support@1: when a support's explanations are used up, the problem goes back once more before stopping (bounded-retry@1
 * still holds); a right answer there is proved by new questions (prove-repair@1), a wrong one stops on that support as before. */
import { describe, expect, test } from "bun:test";
import { RETRY_LIMIT } from "./intervention.ts";
import { LabRun } from "./lab/drive.ts";
import { LabChild } from "./lab/slips.ts";

const LDIV = "gen:ldiv:18,7", MT = "MATH.number.multiplication-tables";

/** a child whose 7 and 8 times-table facts are two short, and whom no lesson repairs; on the return it answers `onReturn` */
function run(id: string, onReturn: string) {
  let tries = 0;
  const ch = new LabChild(["tables78"], { kind: "unsuccessful" }, { remembers: (q) => (q === LDIV && tries++ > 0 ? onReturn : null) });
  const r = new LabRun(id, ch, { grade: 5, watch: [MT], mutant: null });
  const end = r.recover(LDIV, 120);
  const originals = r.rows.filter((x) => x.qid === LDIV);
  return { r, end, originals, back: r.rows.findIndex((x) => x.phase === "return") };
}

describe("return-after-support@1", () => {
  test("times tables' explanations used up: back to the problem before stopping; a right answer there is proved by new questions", () => {
    const { r, end, originals, back } = run("ras-right", "18");
    expect(back).toBeGreaterThan(0);
    expect(r.rows.slice(0, back).some((x) => x.phase === "escalate")).toBe(false);
    expect(r.rows[back].right).toBe(true);
    // the new questions after it are fresh long division, and the slip shows in one
    const after = r.rows.slice(back + 1).filter((x) => x.qid);
    expect(after.length).toBeGreaterThan(0);
    expect(after.every((x) => x.qid !== LDIV)).toBe(true);
    expect(after.some((x) => x.right === false && (x.fired ?? []).includes("tables78"))).toBe(true);
    expect(end.phase).toBe("escalate");
    expect(originals.length).toBeLessThanOrEqual(1 + RETRY_LIMIT);
  }, 60_000);
  test("still wrong on that return: stops for a person on times tables at once, as before the return", () => {
    const { r, end, originals, back } = run("ras-wrong", "21");
    expect(back).toBeGreaterThan(0);
    expect(r.rows[back].right).toBe(false);
    expect(end.phase).toBe("escalate");
    expect(end.active).toBe(MT);
    expect(r.rows.slice(back + 1).filter((x) => x.qid)).toHaveLength(0);
    expect(originals).toHaveLength(2);
  }, 60_000);
});
