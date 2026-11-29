import { SliceFlow } from "./journey/flow";
import { question } from "../../packages/learning/src/content";
const f = new SliceFlow("eq-d1", "syn-eq", Date.parse("2026-10-01T09:00:00Z"), { retry: false, entry: "diagnostic" } as any);
const wrong = (q: string, phase: string) => { if (phase !== "explore") return null; return ({ "eq-d1": "4", "eq-d2": "4", "eq-d3": "9" } as any)[q] ?? null; };
const drive = (w: (q: string, p: string) => string | null) => { const log: string[] = []; for (let i = 0; i < 60 && f.stage !== "summary"; i++) {
  if (f.stage === "question") { const q = f.currentQuestion!; const ans = w(q, f.currentPhase) ?? question(q).answer; log.push(`${q}=${ans}/${f.currentPhase}`); f.on({ type: "answer_submitted", value: ans, timestamp: 0 } as any); }
  else f.on({ type: "skip_requested", timestamp: 0 } as any); } return log.join(" | "); };
drive(wrong);
const ev = () => { const e = f.session.state().evidence(f.session.competency) as any; return `${e.status} ret=${e.retention}`; };
console.log(ev());
(f as any).later(8);
console.log(drive((q) => (q === "eq-r1" ? "8" : null)));
console.log(ev());
