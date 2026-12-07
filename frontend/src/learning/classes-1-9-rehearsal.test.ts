/**
 * Classes 1–9 rehearsal workers (packages/learning/src/lab/rehearsal-workers-foundations.ts): number foundations,
 * whole-number arithmetic, factors and multiples, proportional reasoning and elementary algebra.
 *
 * Every fixture below is written and worked by hand, apart from the app: a prompt in the wording a learner sees, the right
 * answer, and the answer a learner with one named slip writes. No question id, parameter, answer key or worked step is
 * read. Each worker is called with no parameters at all, so a worker that leaned on them would fail here.
 */
import test from "node:test";
import assert from "node:assert/strict";
import { foundationSlips, foundationWorkers } from "../../../packages/learning/src/lab/rehearsal-workers-foundations";
import { FOUNDATION_SLIPS, FOUNDATION_WORKERS, SLIPS, WORKERS, rehearse, sampleSkill, screen, slipById, slipsFor, syllabusForClass, work, workersFor } from "../../../packages/learning/src/lab/rehearsal";
import type { Arith, KidOp } from "../../../packages/learning/src/lab/kid";

const EXACT: Record<KidOp, (a: number, b: number) => number> = { multiply: (a, b) => a * b, divide: (a, b) => a / b, add: (a, b) => a + b, subtract: (a, b) => a - b };
/** one learner's answer: exact arithmetic, or one slip (its own arithmetic, or its own method where the worker asks) */
function answer(family: string, prompt: string, options: readonly string[] | undefined, slipId?: string) {
  const slip = slipId ? slipById(slipId) : null; let fired = false;
  const f: Arith = (op, a, b) => { const v = slip ? slip.faulty(op, a, b) : null; if (v !== null) { fired = true; return v; } return EXACT[op](a, b); };
  const text = foundationWorkers[family]([], f, { prompt, options }, (id) => { if (slip?.id !== id) return false; fired = true; return true; });
  return { text, fired };
}
type Fixture = { family: string; prompt: string; options?: string[]; right: string; slip?: string; wrong?: string };
const fx = (family: string, prompt: string, right: string, slip?: string, wrong?: string, options?: string[]): Fixture => ({ family, prompt, right, slip, wrong, options });
const SIGNS = ["<", "=", ">"];
const GRID = "On a 1–100 number grid there are 10 numbers in each row (1 to 10 in the first row, 11 to 20 in the next, and so on). ";

const FIXTURES: Fixture[] = [
  // ── number foundations ──
  fx("aasenadd", "6 crows sit on a wire. 7 more crows come. Which number sentence shows how many there are now? (The picture shows the two groups.)", "6 + 7 = 13", "countOnStart", "6 + 7 = 12", ["6 + 7 = 13", "6 + 7 = 12", "7 − 6 = 1", "6 + 6 = 12"]),
  fx("aasensub", "Mala has 12 bangles. 5 bangles break. Which number sentence shows how many bangles are left? (The picture shows the group and how many are taken away.)", "12 − 5 = 7", "countBackStart", "12 − 5 = 8", ["12 + 5 = 17", "12 − 5 = 7", "12 − 5 = 8", "5 − 12 = 7"]),
  fx("aabond", "The ten frames show 9. How many more counters are needed to make 14? (9 + ? = 14)", "5", "countBackStart", "6"),
  fx("aastadd", "Ravi picks 38 mangoes and Sita picks 47 mangoes. How many mangoes do they pick altogether?", "85", "dropCarry", "75"),
  fx("aastsub", "A shop had 82 kites. It sold 37 of them. How many kites are left?", "45", "dropBorrow", "55"),
  fx("aacmp", "Which number is more: 47 or 74?", "74"),
  fx("aacmp", "Which number is less: 47 or 74?", "47"),
  fx("aanext", "Which number comes just before 60?", "59", "beforeAfterSwap", "61"),
  fx("aanext", "Which number comes between 41 and 43?", "42"),
  fx("aadigmax", "Use each of the digits 5, 0, 2 exactly once to make the smallest 3-digit number. Write it without commas.", "205", "zeroLeads", "025"),
  fx("aadigmax", "Use each of the digits 5, 0, 2 exactly once to make the greatest 3-digit number. Write it without commas.", "520"),
  fx("aaordx", "Put these numbers in ascending order (from the smallest to the greatest): 42, 117, 9, 80. Write them in that order, with commas between them.", "9, 42, 80, 117", "orderReversed", "117, 80, 42, 9"),
  fx("aaordn", "Put these numbers in order from the biggest to the smallest: 31, 13, 30. Write them with commas.", "31, 30, 13", "orderReversed", "13, 30, 31"),
  fx("aasign", "Which sign goes in the box: 3,507 ☐ 3,570? Choose <, > or =.", "<", undefined, undefined, SIGNS),
  fx("aedesc", "Arrange these numbers in descending order (largest first): 410, 401, 140, 104, 441. Which number is second?", "410", "orderReversed", "140"),
  fx("aecmp", "Write these numbers in ascending order (smallest first): 7,210; 7,021; 721; 7,201. Write the list in brackets without commas inside the numbers, for example (1234, 5678, …).", "(721, 7021, 7201, 7210)", "orderReversed", "(7210, 7201, 7021, 721)"),
  fx("ajord", "Arrange these integers in increasing order (smallest first): −3, 7, −9, 0. Write them separated by commas.", "−9, −3, 0, 7", "orderReversed", "7, 0, −3, −9"),
  fx("aaword", 'Write "fifty-eight" as a number.', "58"),
  fx("aadigit", "In 64, what is the value of the digit 6?", "60", "faceValue", "6"),
  fx("aadigit", "How many tens are there in 52?", "5"),
  fx("adseq", "Continue the number pattern: 2,300; 2,250; 2,200; ? What is the next number?", "2150", "dropBorrow", "2250"),
  fx("abseq", "What number comes next? 45, 52, 59, 66, ?", "73", "dropCarry", "63"),
  fx("abmiss", "Which number is missing? 20, 26, ?, 38, 44", "32", "dropCarry", "22"),
  fx("ad1000", "640 + ? = 1000. What number goes in the box?", "360", "dropBorrow", "1460"),
  fx("adbetw", "How many whole numbers are there between 3,196 and 3,203? (Do not count 3,196 and 3,203 themselves.)", "6", "dropBorrow", "116"),
  fx("aeind", "Write in figures: three lakh five thousand two hundred nine. (Write the number without commas, for example 407052.)", "305209", "zeroPlaceholder", "3529"),
  fx("ajcrore", 'Write the number "7 crore 40 lakh 6 thousand" in figures. Type the digits without commas.', "74006000"),
  fx("ajcrore", "12 million is how many lakh?", "120"),
  fx("ajmill", "25,00,00,000 is 25 crore. How many millions is it?", "250"),
  fx("ajmilr", "40 million is 40,000,000 in the international system. How many crore is it?", "4"),
  fx("aeeven", "Which of these numbers are even? 512, 87, 340, 69, 26. Write all the even ones, separated by commas.", "512, 340, 26", "evenFirstDigit", "87, 69, 26"),
  // ── whole-number arithmetic ──
  fx("avrsub", "Start at 23 and keep taking away 5 until you cannot take away 5 any more. What number is left at the end?", "3", "countBackStart", "2"),
  fx("avrsub", "Start at 23 and take away 5 again and again, as long as you can. How many times can you take away 5?", "4"),
  fx("divr", "47 ÷ 6 = 7 remainder □. What is the remainder?", "5", "nextMultiple", "-1"),
  fx("avdiv", "A division has divisor 7, quotient 38 and remainder 4. Use dividend = divisor × quotient + remainder. What is the dividend?", "270", "skipTensProduct", "60"),
  fx("avdiv", "Use long division to work out 500 ÷ 12. What is the remainder?", "8"),
  fx("acmissing", "What number goes in the box? □ + 14 = 40", "26", "sameOperation", "54"),
  fx("acmissing", "What number goes in the box? 31 − □ = 12", "19", "sameOperation", "43"),
  fx("aamul01", "What number goes in the box? 83 × ☐ = 83", "1"),
  fx("aamul01", "Work out 64 × 0.", "0", "timesZeroKeeps", "64"),
  fx("aernd", "A bridge is 2,768 m long. Round this number to the nearest hundred.", "2800", "roundDown", "2700"),
  fx("ajbrk", "Remove the brackets first, then work out: 50 − (20 − 8) = ?", "38", "bracketSign", "22"),
  fx("agbod", "Work out 20 − 4 × 3.", "8", "leftToRight", "48"),
  fx("agbod", "Work out 40 × (8 − 4).", "160"),
  fx("ajcmpx", "Without working out either side, decide which sign goes in the box: 52 − 17 □ 30 + 9", "<", "dropBorrow", ">", SIGNS),
  fx("accmpx", "Choose <, > or = to make this true. Try to decide without working out both sides in full: 58 + 67 ○ 60 + 60", ">", "dropCarry", "<", SIGNS),
  fx("acbalance", "What number goes in the box to make both sides equal? 15 + 9 = □ + 6", "18", "equalsMeansAnswer", "24"),
  // ── factors and multiples ──
  fx("agfac", "List all the factors of 18.", "1, 2, 3, 6, 9, 18", "factorsSkipEnds", "2, 3, 6, 9"),
  fx("agcomf", "List all the common factors of 12 and 30.", "1, 2, 3, 6", "factorsSkipEnds", "2, 3, 6"),
  fx("agjump", "A frog starts at 0 and jumps 4 at a time. A rabbit starts at 0 and jumps 6 at a time. The picture shows their jumps up to 40. List every number more than 0 and up to 40 where both of them land.", "12, 24, 36", "lcmIsProduct", "24"),
  fx("aglcm", "What is the lowest common multiple (LCM) of 8 and 12?", "24", "lcmIsProduct", "96"),
  fx("aglcm3", "What is the lowest common multiple (LCM) of 4, 6 and 9?", "36", "lcmIsProduct", "216"),
  fx("aghlw", "At a railway junction, one train arrives every 12 minutes and another every 18 minutes. Both arrive together at 9 a.m. After how many minutes will they next arrive together?", "36", "hcfLcmSwap", "6"),
  fx("aghlw", "Selvi has 24 laddoos and 36 jalebis for a party. All the plates must be the same: each plate gets the same number of laddoos and the same number of jalebis, with nothing left over. What is the greatest number of plates Selvi can fill?", "12", "hcfLcmSwap", "72"),
  fx("aghlp", "The HCF of 12 and 18 is 6. Use HCF × LCM = product of the numbers to find their LCM.", "36", "skipTensProduct", "16"),
  fx("aghlp", "Two numbers have HCF 3 and LCM 60. One of the numbers is 12. Find the other number.", "15"),
  fx("ajpf", "Write 84 as a product of prime numbers. List the primes from smallest to largest, repeating a prime as often as it occurs (for example, 12 is written 2, 2, 3).", "2, 2, 3, 7"),
  fx("avppf", "Write 360 as a product of powers of primes: 360 = 2ᵃ × 3ᵇ × 5ᶜ × 7ᵈ. Give (a, b, c, d), writing 0 for a prime that does not divide 360.", "(3, 2, 1, 0)"),
  fx("ajpfdc", "A = 2² × 3 and B = 2³ × 3 × 5. Using only these prime factorisations (no long division), decide which statement is true.", "B is divisible by A", undefined, undefined,
    ["A is divisible by B", "B is divisible by A", "A and B have a common factor greater than 1, but neither is divisible by the other", "A and B are co-prime (their only common factor is 1)"]),
  fx("agptest", "What is the smallest prime factor of 91? (If 91 is prime, write 91.)", "7", "primeSmallCheck", "91"),
  fx("agptest", "To decide whether 127 is prime, Ravi divides it by the primes 2, 3, 5, 7, … in order. If none of them divides 127 exactly, what is the largest prime Ravi needs to have tried before saying 127 is prime?", "11"),
  fx("agtwin", "Twin primes are two prime numbers that differ by 2. Which pair are twin primes?", "29 and 31", "primeSmallCheck", "47 and 49", ["47 and 49", "29 and 31", "3 and 7", "33 and 35"]),
  fx("aecomp", "A prime number has exactly two factors: 1 and itself. Which of these numbers is prime?", "61", "primeSmallCheck", "49", ["49", "57", "61", "65"]),
  fx("ajsqm", "What is the smallest whole number that 48 must be multiplied by so that the product is a perfect square?", "3"),
  fx("ajcmul", "What is the smallest whole number that 72 must be multiplied by so that the product is a perfect cube?", "3"),
  fx("ajcube", "∛(−512) = ?", "-8"),
  fx("root", "√196 = ?", "14"),
  fx("aksqe", "√150 lies between two consecutive whole numbers. Which two? Give the answer as (smaller, larger), for example (40, 41).", "(12, 13)"),
  fx("aksqb", "How many whole numbers lie between 15² and 16², not counting these two squares? (Look for a pattern instead of listing them.)", "30", "skipTensProduct", "10"),
  fx("ajlaw", "Write (7²)⁴ as a single power of 7, that is 7 to the power □. What number goes in the box?", "8", "powerOfPowerAdds", "6"),
  fx("ajlaw", "Write 3⁵ × 3⁴ as a single power of 3, that is 3 to the power □. What number goes in the box?", "9", "powerOfPowerAdds", "20"),
  fx("ajlaw", "Write 8¹⁰ ÷ 8⁷ as a single power of 8, that is 8 to the power □. What number goes in the box?", "3"),
  fx("ajudig", "What is the units digit of 12³?", "8", "powerAsProduct", "6"),
  fx("avzero", "Find the value of 5 × 9⁰.", "5", "zeroPowerZero", "0"),
  fx("avzero", "Find the value of 2³ × 2⁰.", "8"),
  // ── proportional reasoning ──
  fx("ajeqr", "Fill in the box: 2 : 5 = 8 : □. What number goes in the box?", "20", "ratioAdditive", "11"),
  fx("ajrat", "Write the ratio 36 : 48 in its simplest form.", "3 : 4"),
  fx("ajrat", "Write the ratio of 50 cm to 2 m in its simplest form.", "1 : 4", "ratioIgnoresUnits", "25 : 1"),
  fx("ajrcmp", "Compare the ratios 4 : 7 and 5 : 9. Which statement is true?", "4 : 7 is greater than 5 : 9", "nextMultiple", "4 : 7 and 5 : 9 are equivalent", ["4 : 7 and 5 : 9 are equivalent", "5 : 9 is greater than 4 : 7", "4 : 7 is greater than 5 : 9"]),
  fx("ajrate", "6 kg of rice cost ₹618. What is the cost of 1 kg, in rupees?", "103", "quotientZero", "13"),
  fx("ajfare", "A taxi charges ₹18 for every kilometre. How much does a 7 km trip cost, in rupees?", "126", "skipTensProduct", "56"),
  fx("ajbest", "Pack A has 5 pens for ₹525. Pack B has 4 pens for ₹480. Find the price of one pen in the pack that is better value, in rupees.", "105", "quotientZero", "15"),
  fx("pct", "What is 20% of 150?", "30", "percentDivides", "15/2"),
  fx("avpctof", "Increase ₹250 by 20%. What is the new amount, in rupees?", "300", "percentAsAmount", "270"),
  fx("ajpl", "A shopkeeper buys a kettle for ₹800 and sells it at a 25% profit. What is the selling price, in rupees?", "1000", "percentAsAmount", "825"),
  fx("ajplamt", "A shopkeeper sold a clock for ₹450 and made a profit of ₹90. What was the cost price, in rupees?", "360", "profitLossDirection", "540"),
  fx("ajplamt", "A shopkeeper bought a clock for ₹450 and made a loss of ₹90. What was the selling price, in rupees?", "360"),
  fx("ajdisc", "A fan is marked ₹1,500. The shop gives a 20% discount. What is the selling price, in rupees?", "1200", "percentAsAmount", "1480"),
  fx("ajdisc", "A mixer costs ₹1,500 before GST. GST is 20%. What is the price including GST, in rupees?", "1800"),
  fx("ajsi", "Find the simple interest on ₹125 for 4 years at 8% per year, in rupees.", "40", "skipTensProduct", "8/5"),
  fx("ajsi", "The simple interest on ₹2,000 at 5% per year is ₹300. For how many years was the money lent?", "3"),
  fx("avmarked", "A trader buys an old cycle for ₹450, spends ₹50 on repairs, and sells it for ₹600. What is the profit per cent?", "20", "overheadIgnored", "100/3"),
  fx("ajci", "Find the compound interest on ₹10,000 for 2 years at 10% per year, compounded annually, in rupees.", "2100", "simpleForCompound", "2000"),
  fx("ajci", "A machine worth ₹10,000 loses 10% of its value each year (on its value at the start of that year). What is it worth after 2 years, in rupees?", "8100", "simpleForCompound", "8000"),
  // ── elementary algebra ──
  fx("linev", "If y = 4x + 3, what is y when x = 5?", "23", "juxtapose", "48"),
  fx("ahone", "Find x: x − 7 = 12.", "19", "sameSide", "5"),
  fx("ahone", "Find x: 4x = 20.", "5", "sameSide", "80"),
  fx("lin", "Solve 3x + 8 = 29. What is x?", "7", "keepSign", "37/3"),
  fx("lneg", "Solve −2x + 5 = 17.", "-6", "keepSign", "-11"),
  fx("lbrk", "Solve 3(x + 2) = x + 14. What is x?", "4", "distributeFirstOnly", "6"),
  fx("ahboth", "Solve 5x + 3 = 2x + 10. (A fraction is fine.)", "7/3", "keepSign", "13/3"),
  fx("aepat", "A number pattern starts at 10. The rule is: add 6 each time. The pattern begins 10, 16, 22, 28, … What is the 5th number in the pattern?", "34", "nthTimesStep", "40"),
  fx("aecons", "Three consecutive numbers add up to 48. What is the smallest of them?", "15", "consecutiveDivide", "16"),
  fx("aecons", "What is the sum of the 3 consecutive numbers starting at 25 (that is, 25, 26, 27, …)?", "78"),
  fx("aerev", "Take 37, reverse its digits to get 73, and add the two numbers. What is the sum?", "110", "dropCarry", "100"),
  fx("aehund", `${GRID}Start at 14. Move 3 rows down and then 2 squares to the right. Which number do you land on?`, "46", "rowIsOne", "19"),
  fx("aehund", `${GRID}Start at 26. Move 1 row down. Which number do you land on?`, "36"),
  fx("dist", "Expand the bracket: 4(x + 7) = 4x + □. What number goes in the box?", "28", "distributeFirstOnly", "7"),
  fx("expand", "Expand (x + 2)(x − 5) = x² + □x − 10. What number goes in the box (it may be negative)?", "-3", "expandProductForSum", "-10"),
  fx("factor", "Factorise: x² − x − 12 = (x − 4)(x + □). What number goes in the box (it may be negative)?", "3", "negTimesNeg", "-3"),
  fx("alsol2", "(4, y) is a solution of the equation 3x + 5y = 37. Find y.", "5", "nextMultiple", "22/5"),
  fx("aleval", "Find the zero of the polynomial p(x) = 4x − 6. (A fraction is fine.)", "3/2", "negTimesNeg", "-3/2"),
  fx("aleval", "Find the value of p(x) = x² − 3x + 2 at x = 4, that is, p(4).", "6"),
  fx("alrem", "Find the remainder when p(x) = x³ + 2x² − x + 3 is divided by x − 2.", "17", "remainderSign", "5"),
  fx("alfack", "For which value of k is x − 2 a factor of x³ + x² + kx − 6?", "-3", "signMul", "3"),
  fx("aeineqz", "x is a whole number. Solve 2x + 1 < 9 and list every x in the solution set, separated by commas.", "0, 1, 2, 3", "strictInclusive", "0, 1, 2, 3, 4"),
  fx("aeineqz", "x is an integer from −5 to 5. Solve −3x + 8 < 2 and list every x in the solution set, separated by commas.", "3, 4, 5"),
  fx("ahidn", "Use (a + b)² = a² + 2ab + b² to work out 23².", "529", "skipTensProduct", "69"),
  fx("alpred", "A water tank holds 90 litres. Water is drawn from it at a steady 12 litres every hour. Write a rule (an expression in t) for the amount of water left (in litres) after t hours, and use it to find the amount of water left (in litres) after 4 hours.", "42", "dropBorrow", "52"),
  fx("aofund", "How many 3-digit codes can be made from the digits 1 to 4 if digits may be repeated?", "64", "nextMultiple", "80"),
  fx("aofund", "A canteen menu has 3 South Indian dishes, 4 North Indian dishes and 2 Chinese dishes. In how many ways can a student choose exactly one dish?", "9"),
  fx("ahfib", "A sequence begins 2, 5, and every term after that is the sum of the two terms just before it. What is term number 6?", "31", "countOnStart", "25"),
  fx("affrule", "Look at the sequence 7, 12, 17, 22, 27, … Which rule makes it?", "Add 5 each time", "countBackStart", "Add 6 each time", ["Add 5 each time", "Add 6 each time", "Add 4 each time", "Each number is double the one before (powers of 2)"]),
];
/** workers with a right-answer fixture and no slip of their own yet: a learner works these correctly, so they make no testable mistake */
const NO_SLIP_YET = ["aacmp", "aasign", "aaword", "ajcrore", "ajmill", "ajmilr", "ajpf", "avppf", "ajpfdc", "ajsqm", "ajcmul", "ajcube", "root", "aksqe"];

test("every Classes 1–9 worker gives the hand-worked right answer from the prompt alone", () => {
  for (const x of FIXTURES) { const a = answer(x.family, x.prompt, x.options); assert.equal(a.text, x.right, `${x.family}: ${x.prompt}`); assert.equal(a.fired, false); }
  assert.deepEqual(Object.keys(foundationWorkers).filter((k) => !FIXTURES.some((x) => x.family === k)), [], "a worker with no right-answer fixture");
});

test("every Classes 1–9 worker with a modelled slip gives the hand-worked wrong answer, and the slip is what changed it", () => {
  for (const x of FIXTURES.filter((y) => y.slip)) {
    const a = answer(x.family, x.prompt, x.options, x.slip);
    assert.equal(a.text, x.wrong, `${x.family} with ${x.slip}: ${x.prompt}`); assert.equal(a.fired, true); assert.notEqual(x.wrong, x.right);
  }
  const without = Object.keys(foundationWorkers).filter((k) => !FIXTURES.some((x) => x.family === k && x.slip)).sort();
  assert.deepEqual(without, [...NO_SLIP_YET].sort(), "workers without a misconception fixture must be the listed ones");
});

test("every new slip has a fixture, and its own arithmetic is what its label says", () => {
  const f = (id: string) => slipById(id).faulty;
  assert.equal(f("countOnStart")("add", 8, 5), 12); assert.equal(f("countOnStart")("add", 13, 1), null); assert.equal(f("countOnStart")("add", 18, 7), null);
  assert.equal(f("countBackStart")("subtract", 11, 4), 8); assert.equal(f("countBackStart")("subtract", 52, 4), null); assert.equal(f("countBackStart")("subtract", 9, 1), null);
  assert.equal(f("timesZeroKeeps")("multiply", 176, 0), 176); assert.equal(f("timesZeroKeeps")("multiply", 0, 0), null); assert.equal(f("timesZeroKeeps")("add", 7, 0), null);
  assert.equal(f("negTimesNeg")("multiply", -12, -3), -36); assert.equal(f("negTimesNeg")("divide", -72, -9), -8); assert.equal(f("negTimesNeg")("multiply", -12, 3), null);
  assert.equal(f("negMinusPos")("subtract", -28, 11), -17); assert.equal(f("negMinusPos")("subtract", 28, 11), null); assert.equal(f("negMinusPos")("subtract", -28, -11), null);
  assert.equal(f("quotientZero")("divide", 618, 6), 13); assert.equal(f("quotientZero")("divide", 2100, 3), 70); assert.equal(f("quotientZero")("divide", 480, 4), null); assert.equal(f("quotientZero")("divide", 36, 3), null);
  const used = new Set(FIXTURES.map((x) => x.slip));
  assert.deepEqual(foundationSlips.map((s) => s.id).filter((id) => !used.has(id) && id !== "negMinusPos"), []);
  // a method slip never touches plain arithmetic: it acts only where a worker writes the wrong method out
  for (const s of foundationSlips.filter((x) => !["countOnStart", "countBackStart", "timesZeroKeeps", "negTimesNeg", "negMinusPos", "quotientZero"].includes(x.id)))
    for (const op of ["add", "subtract", "multiply", "divide"] as KidOp[]) assert.equal(s.faulty(op, 12, 7), null);
});

test("negative controls: no worker guesses, and a slip that does not apply leaves the right answer alone", () => {
  // a prompt none of them is written for: every worker says it cannot work it
  for (const [family, worker] of Object.entries(foundationWorkers))
    assert.equal(worker([3, 4, 5, 6], EXACT_F, { prompt: "Tell a story about 3 cats and 4 dogs.", options: ["3", "4", "7", "12"] }, () => false), "?", family);
  // a slip from an unrelated skill (the Class 10 trigonometry table slip) never changes a fixture's answer or fires
  for (const x of FIXTURES) { const a = answer(x.family, x.prompt, x.options, "trigTablePlace"); assert.equal(a.text, x.right); assert.equal(a.fired, false); }
  // a slip changes only its own kind of working: the place-value slip on a subtraction story, the count-on slip on a product
  assert.equal(answer("aastsub", "A shop had 82 kites. It sold 37 of them. How many kites are left?", undefined, "faceValue").text, "45");
  assert.equal(answer("ajfare", "A taxi charges ₹18 for every kilometre. How much does a 7 km trip cost, in rupees?", undefined, "countOnStart").text, "126");
  // a wrong reading of the task is not accepted as a worker: a changed prompt changes the answer (nothing is memorised)
  assert.equal(answer("aglcm", "What is the lowest common multiple (LCM) of 8 and 12?", undefined).text, "24");
  assert.equal(answer("aglcm", "What is the lowest common multiple (LCM) of 9 and 12?", undefined).text, "36");
});
const EXACT_F: Arith = (op, a, b) => EXACT[op](a, b);

test("the Class 10 registry, slip list and screening are untouched", () => {
  assert.equal(workersFor(10), WORKERS); assert.equal(slipsFor(10), SLIPS);
  // unless a script says which class it is rehearsing, the learner's working uses the historical registry
  assert.equal(work("gen:linev:3,8,7", []).how, "none"); assert.equal(work("gen:linev:3,8,7", [], workersFor(7)).text, "29");
  assert.deepEqual(Object.keys(foundationWorkers).filter((k) => k in WORKERS), [], "a new worker must not replace a historical one");
  for (const k of Object.keys(WORKERS)) assert.equal(FOUNDATION_WORKERS[k], WORKERS[k]);
  assert.deepEqual(FOUNDATION_SLIPS.slice(0, SLIPS.length), SLIPS);
  assert.equal(new Set(FOUNDATION_SLIPS.map((s) => s.id)).size, FOUNDATION_SLIPS.length, "slip ids are unique");
  assert.equal(SLIPS.some((s) => foundationSlips.some((n) => n.id === s.id)), false);
  // the Class 10 sample screens exactly as the historical screen does, problem by problem
  const sample = syllabusForClass(10).slice(0, 12).flatMap((s) => sampleSkill(s, 4, 2026));
  for (const id of sample) assert.deepEqual(screen(id, 10), screen(id));
});

test("on the sampled Class 4 and Class 7 problems no new worker finishes with an answer the grader rejects", () => {
  for (const grade of [4, 7]) for (const s of syllabusForClass(grade)) for (const id of sampleSkill(s, 14, 2026, grade)) {
    const family = id.split(":")[1]; if (!(family in foundationWorkers)) continue;
    const r = screen(id, grade);
    // "?" (a shape the worker does not read) is allowed and counted as not rehearsable; a finished wrong answer is not
    if (r.status === "worker-disagrees") assert.equal(r.exact, "?", `${id}: the worker finished with ${r.exact}`);
    for (const x of r.slipped.filter((y) => y.changes)) assert.notEqual(x.text, r.exact);
  }
});

test("a counting-back slip inside repeated subtraction is traced to plain subtraction, taught there and brought back", () => {
  // "Start at 18 and keep taking away 4 …": the learner counts back from the starting number itself in each take-away
  const { outcome } = rehearse("gen:avrsub:4,4,2,1", slipById("countBackStart"), 60, { grade: 4 });
  assert.equal(outcome.firstWrong, true);
  assert.equal(outcome.gapFound, true, outcome.failure ?? "");
  assert.deepEqual(outcome.lessons, ["MATH.number.subtraction"]);
  assert.equal(outcome.returned, true);
});
