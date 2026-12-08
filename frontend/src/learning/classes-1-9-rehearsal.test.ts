/**
 * Classes 1–9 rehearsal workers: number foundations, whole-number arithmetic, factors and multiples, proportional
 * reasoning and elementary algebra (packages/learning/src/lab/rehearsal-workers-foundations.ts); fractions, decimals,
 * measurement, geometry and data handling (rehearsal-workers-measures.ts).
 *
 * Every fixture below is written and worked by hand, apart from the app: a prompt in the wording a learner sees, the right
 * answer, and the answer a learner with one named slip writes. No question id, parameter, answer key or worked step is
 * read. Each worker is called with no parameters at all, so a worker that leaned on them would fail here.
 */
import test from "node:test";
import assert from "node:assert/strict";
import { foundationSlips as numberSlips, foundationWorkers as numberWorkers } from "../../../packages/learning/src/lab/rehearsal-workers-foundations";
import { measureSlips, measureWorkers } from "../../../packages/learning/src/lab/rehearsal-workers-measures";
import { FOUNDATION_SLIPS, FOUNDATION_WORKERS, SLIPS, WORKERS, rehearse, sampleSkill, screen, slipById, slipsFor, syllabusForClass, work, workersFor } from "../../../packages/learning/src/lab/rehearsal";
import type { Arith, KidOp } from "../../../packages/learning/src/lab/kid";
import { FAMILIES } from "../../../packages/learning/src/families";

/** every Classes 1–9 worker and slip: number and algebra (rehearsal-workers-foundations) and fractions, measures, geometry and data (rehearsal-workers-measures) */
const foundationWorkers = { ...numberWorkers, ...measureWorkers }, foundationSlips = [...numberSlips, ...measureSlips];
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
  // ── fractions ──
  fx("eqfrac", "3/4 = □/20", "15", "equivAddSame", "19"),
  fx("adfcol", "The picture shows 24 beads. What is 3/8 of 24?", "9", "fractionOfDivideOnly", "3"),
  fx("adshade", "The grid in the picture has 40 equal squares. How many squares must be shaded to show 3/5 of the grid?", "24", "fractionOfDivideOnly", "8"),
  fx("adfmeas", "How many hours are there in 5/6 of a day?", "20", "fractionOfDivideOnly", "4"),
  fx("adfmeas", "What is 3/10 of ₹200? Give the answer in rupees.", "60"),
  fx("achalfof", "There are 36 marbles in the picture. How many is three quarters of them?", "27", "fractionOfDivideOnly", "9"),
  fx("fadd", "3/11 + 5/11 = ?", "8/11", "topsBottoms", "4/11"),
  fx("avfas", "1/3 + 1 1/6 = ? Write the answer in its simplest form, as a mixed number if it is more than 1.", "1 1/2", "topsBottoms", "8/9"),
  fx("fmulw", "6 × 2/9 = ? (A fraction is fine.)", "4/3", "wholeTimesBoth", "12/54"),
  fx("avfwq", "There are 40 students in a class and 3/8 of them come to school by bus. How many students come by bus?", "15", "fractionOfDivideOnly", "5"),
  fx("avfwq", "Each piece of ribbon is 2/5 m long. How many metres do 4 such pieces make together? (A fraction or mixed number is fine.)", "8/5", "wholeTimesBoth", "8/20"),
  fx("avlike", "Which pair are like fractions?", "3/8 and 5/8", "likeSameNumerator", "2/5 and 2/7", ["2/5 and 2/7", "3/8 and 5/8", "1/2 and 2/4", "4/9 and 5/6"]),
  fx("adfcmp", "Which fraction is smaller: 3/5 or 3/8? Write that fraction.", "3/8", "biggerDenominatorBigger", "3/5"),
  fx("adfcmpu", "Which fraction is greater: 2/3 or 5/9? Write that fraction.", "2/3", "biggerDenominatorBigger", "5/9"),
  fx("adford", "Write these fractions in order from the smallest to the largest: 2/9, 2/5, 2/7. Write them in brackets, separated by commas.", "(2/9, 2/7, 2/5)", "biggerDenominatorBigger", "(2/5, 2/7, 2/9)"),
  fx("adfordu", "Write these fractions in order from the smallest to the largest: 1/2, 3/8, 3/4. Write them in brackets, separated by commas.", "(3/8, 1/2, 3/4)", "biggerDenominatorBigger", "(1/2, 3/4, 3/8)"),
  fx("agmix", "Write 17/5 as a mixed number (for example 2 1/3).", "3 2/5", "mixedParts", "2 3/5"),
  fx("agimp", "Write the mixed number 4 2/7 as an improper fraction (for example 7/3).", "30/7", "mixedParts", "6/7"),
  fx("agclass", "What kind of number is 9/4?", "an improper fraction", undefined, undefined, ["a mixed number", "an improper fraction", "a proper fraction"]),
  fx("avlow", "Write 12/18 in its lowest terms.", "2/3", "lowestOnce", "6/9"),
  fx("ajrstd", "Write −18/−30 in standard form (a positive denominator, and no common factor of the numerator and denominator other than 1).", "3/5", "standardFormSignOnly", "18/30"),
  fx("ajrq", "Work out −1/2 ÷ (−3/4). (A fraction is fine.)", "2/3", "fracDivNoFlip", "3/8"),
  fx("aifdiv", "3/4 ÷ 2/5 = ? (Write the answer as a fraction in its simplest form, e.g. 7/4.)", "15/8", "fracDivNoFlip", "3/10"),
  fx("aiwdiv", "6 ÷ 3/4 = ? (Write the answer as a whole number or a fraction in its simplest form.)", "8", "fracDivNoFlip", "9/2"),
  fx("aifmul", "1 1/2 × 2/5 = ? (Write the answer as a fraction in its simplest form, e.g. 7/4.)", "3/5"),
  fx("aifword", "A packet holds 12 kg of rice. Anu uses 2/3 of the packet. How many kg of rice is used? (A fraction or mixed number is fine.)", "8", "wholeTimesBoth", "24/36"),
  fx("aifword", "Arjun has 6 litres of buttermilk and pours it into glasses that each hold 3/4 litre. How many glasses can be filled?", "8", "fracDivNoFlip", "9/2"),
  fx("adfbuild", "How many pieces of 1/5 make 4/5?", "4"),
  fx("adfunit", "A paper strip is 1/4 of a metre long. A table is exactly 3 strips long. How long is the table, in metres? (A fraction or mixed number is fine.)", "3/4", "wholeTimesBoth", "3/12"),
  fx("agnl", "Meena starts at 0 and makes 11 equal jumps of 1/4 along the number line in the picture. At which number does she land? Write it as a mixed number in its simplest form (for example 2 1/3).", "2 3/4"),
  fx("ajrline", "On a number line, the gap between 2 and 3 is divided into 4 equal parts. The point P is the third division mark to the right of 2. Which rational number is at P? (Write it as a fraction, for example −7/4.)", "11/4"),
  fx("ajrline", "Find the rational number exactly halfway between 1/2 and 1/3. (A fraction is fine.)", "5/12", "topsBottoms", "1/5"),
  fx("ajrcq", "Compare −1/2 and −3/4. Which statement is true?", "−1/2 is greater than −3/4", "negativeBySize", "−3/4 is greater than −1/2", ["−1/2 and −3/4 are equal", "−3/4 is greater than −1/2", "−1/2 is greater than −3/4"]),
  fx("amnline", "Find |1/2 − 2|. (A fraction is fine.)", "3/2"),
  fx("amnline", "How far apart are −1/2 and 3/4 on the number line? (A fraction is fine.)", "5/4", "negMinusPos", "1/4"),
  fx("ajinv", "What is the additive inverse of 5/8?", "-5/8", "signMul", "5/8"),
  // ── decimals and percentages ──
  fx("agfdec", "Which decimal is equal to 7/20?", "0.35", "fractionDigitsAsDecimal", "7.20", ["0.35", "7.20", "0.72", "3.5"]),
  fx("aedfrl", "A bottle holds 1 3/4 litres of water. Write this amount in litres as a decimal.", "1.75", "fractionDigitsAsDecimal", "1.3"),
  fx("aedlike", "Like decimals have the same number of decimal places. Which pair are like decimals?", "2.15 and 7.08", undefined, undefined, ["3.4 and 3.45", "2.15 and 7.08", "6.2 and 6.205", "1.5 and 1.55"]),
  fx("aedecc", "Which number is greater: 4.5 or 4.35? Write the greater number.", "4.5", "decimalAsWhole", "4.35"),
  fx("aedpv", "What is the place value of the digit 7 in 53.172?", "0.07", undefined, undefined, ["7", "0.7", "0.07", "0.007"]),
  fx("aedfr", "Write 0.45 as a fraction in its simplest form.", "9/20", "decimalFractionUnsimplified", "45/100", ["45/100", "9/20", "20/9", "9/25"]),
  fx("agpfrac", "Write 0.375 as a fraction in its simplest form. (If it is more than 1, write it as a mixed number, for example 1 1/4.)", "3/8"),
  fx("agdec", "Work out 4.7 + 2.85.", "7.55", "decimalAlignRight", "3.32"),
  fx("agrupee", "₹24.75 + ₹18.50 = ? Give the answer in rupees (for example, write 12.50 for ₹12.50).", "43.25", "dropCarry", "32.25"),
  fx("acmoneyadd", "₹30.00 − ₹4.25 = ? Write the answer in rupees, like 4.50.", "25.75", "dropBorrow", "36.85"),
  fx("acmoneymul", "One notebook costs ₹12.25. What do 4 notebooks cost? Write the answer in rupees, like 4.50.", "49.00", "skipTensProduct", "0.20"),
  fx("acmoneymul", "5 pens cost ₹62.50 altogether. What does one pen cost? Write the answer in rupees, like 4.50.", "12.50"),
  fx("agchange", "Meena buys a pen for ₹37.80 and a wall clock for ₹205.80, and pays with a ₹500 note. How much change should Meena get, in rupees?", "256.40", "dropCarry", "267.40"),
  fx("agmeas", "Lakshmi pours 2.5 L of water into a bucket and then adds 750 mL more. How much water is in the bucket, in litres?", "3.25", "unitsIgnored", "752.5"),
  fx("agmeas", "The way from Divya's house to the school is 2.4 km. Divya has already walked 900 m. How far is there still to go, in km?", "1.5"),
  fx("aefpct", "Write 3/20 as a percentage. (Give the number of per cent: for 50% write 50.)", "15", "percentPointOnce", "1.5"),
  fx("agpct", "Write 37/100 as a percentage. (Give the number of per cent: for 50% write 50.)", "37", "percentPointOnce", "3.7"),
  fx("agpctd", "Write 65% as a decimal.", "0.65", "percentPointOnce", "6.5"),
  fx("aerdec", "Round 12.68 to the nearest whole number.", "13", "roundDown", "12"),
  fx("amterm", "Without dividing it out, decide what kind of decimal expansion 7/12 has.", "It goes on for ever, with a block of digits that repeats.", undefined, undefined,
    ["It terminates (it stops after some digits).", "It goes on for ever, with a block of digits that repeats.", "It goes on for ever and never repeats."]),
  fx("amplaces", "7/40 has a terminating decimal expansion. After how many decimal places does it terminate?", "3"),
  // ── measurement ──
  fx("rect", "A rectangle is 6 cm by 8 cm. What is its area in square centimetres?", "48", "areaPerimeterSwap", "28"),
  fx("rperim", "A rectangle is 9 cm long and 4 cm wide. What is its perimeter in centimetres?", "26", "perimeterHalf", "13"),
  fx("avfence", "A rectangular garden is 12 m long and 8 m wide. Fencing costs ₹15 per metre. What does it cost to fence the garden all the way round, in rupees?", "600", "perimeterHalf", "300"),
  fx("aeperar", "A rectangular card is 10 cm long and 7 cm wide. How many centimetres of lace are needed to go once round the edge of the card?", "34", "areaPerimeterSwap", "70"),
  fx("aeperar", "A rectangular stage is 10 m long and 7 m wide. How many square mats of side 1 m are needed to cover the stage?", "70"),
  fx("adpreg", "The perimeter of a regular hexagon is 624 cm. All its sides are equal. How long is one side, in cm?", "104", "quotientZero", "14"),
  fx("aemix", "Add: 2 m 75 cm + 1 m 60 cm. Write the answer as (m, cm); for example, 3 m 45 cm is (3, 45).", "(4, 35)", "mixedUnitNoCarry", "(3, 135)"),
  fx("aedivm", "Divide 7 kg 500 g into 3 equal parts. How much is each part? Write the answer as (kg, g); for example, 3 kg 45 g is (3, 45).", "(2, 500)", "mixedUnitNoCarry", "(2, 166)"),
  fx("aeconvd", "Write 350 cm in metres (as a decimal).", "3.5", "convertWrongWay", "35000"),
  fx("acdecu", "Write 48 mm in centimetres, as a decimal.", "4.8", "convertWrongWay", "480"),
  fx("aeconv", "3 g 250 mg = how many mg?", "3250", "convertNoScale", "253"),
  fx("acmcm", "6 m 40 cm = how many centimetres?", "640", "convertNoScale", "46"),
  fx("acmcm", "148 cm = 1 m and how many cm?", "48"),
  fx("acmmkm", "12 cm 6 mm = how many millimetres?", "126", "convertNoScale", "18"),
  fx("aeconvu", "47 mm = how many cm and mm? Write the answer as (cm, mm); for example, 3 cm 5 mm is (3, 5).", "(4, 7)"),
  fx("abkgg", "Write 4250 g in kilograms and grams. Answer as (kg, g): for example 3200 g is (3, 200).", "(4, 250)"),
  fx("aecf", "1 inch = 2.54 cm. A screen is 10 inches across. How many centimetres is that?", "25.4", "pointDropped", "2540"),
  fx("aeparts", "How many bottles of 200 mL together make 3 L?", "15"),
  fx("aewcmp", "Which sign goes in the box: 3 g 50 mg ☐ 350 mg? Choose <, = or >.", ">", undefined, undefined, SIGNS),
  fx("acmcmp", "Which is longer: 2 m 5 cm or 250 cm?", "250 cm is longer", undefined, undefined, ["2 m 5 cm is longer", "They are the same length", "250 cm is longer"]),
  fx("acpaise", "How many paise are there in ₹9 and 40 paise?", "940", "convertNoScale", "49"),
  fx("acp2r", "Change 2,350 paise into rupees. Write the answer in rupees, like 4.50.", "23.50", "convertWrongWay", "235000.00"),
  fx("aicvol", "A cuboid is 5 cm long, 4 cm wide and 3 cm high. What is its volume, in cm³?", "60", "volumeAdd", "12"),
  fx("vol", "A box is built from 1 cm cubes: 6 long, 5 wide and 2 high. How many cubes is that?", "60", "volumeAdd", "13"),
  fx("aicap", "A tank is 50 cm long, 40 cm wide and 30 cm deep. How many litres of water can it hold? (1 litre = 1000 cm³)", "60", "volumeAdd", "3/25"),
  fx("aitsa", "A cuboid is 4 cm long, 3 cm wide and 2 cm high. Find its total surface area, in cm².", "52", "nextMultiple", "58"),
  fx("ailsa", "A room is 6 m long, 4 m wide and 3 m high. Find the total area of its four walls, in m².", "60", "countOnStart", "54"),
  fx("aipack", "How many cubes of edge 2 cm can be packed into a box 8 cm long, 5 cm wide and 6 cm high? (The cubes cannot be cut.)", "24", "nextMultiple", "27"),
  fx("aitri", "A triangle has a base of 12 cm and a height of 5 cm. Find its area, in cm².", "30", "halfForgotten", "60"),
  fx("aitrih", "A triangle has an area of 40 cm² and a base of 10 cm. What is its height, in cm?", "8", "halfForgotten", "4"),
  fx("aipara", "A parallelogram has a base of 10 cm, slanting sides of 7 cm and a height of 6 cm. Find its area, in cm².", "60", "slantForHeight", "70"),
  fx("airhomb", "The diagonals of a rhombus are 12 cm and 9 cm long. Find its area, in cm².", "54", "halfForgotten", "108"),
  fx("aitrap", "A trapezium has parallel sides of 10 cm and 6 cm, and the distance between them is 5 cm. Find its area, in cm².", "40", "halfForgotten", "80"),
  fx("aisplit", "A field ABCD is split by the diagonal AC into two triangles. AC = 20 m, and the perpendicular distances from B and from D to AC are 5 m and 7 m (so AC is the base of both triangles ABC and ACD, and these distances are their heights). Find the area of the field, in m².", "120", "halfForgotten", "240"),
  fx("aipath", "A rectangular garden is 20 m long and 10 m wide. A path 2 m wide runs all round it, just inside its edge. Find the area of the path, in m².", "104", "pathOneSide", "56"),
  fx("aiwheel", "A wheel has a diameter of 70 cm. How far does it roll in 10 full turns, in metres? (Take π = 22/7.)", "22", "diameterAsRadius", "44"),
  fx("airing", "A circular garden has a radius of 10 m. A path 5 m wide runs all the way round its outside. Taking π = 3.14, find the area of the path, in m².", "392.5", "nextMultiple", "361.1"),
  fx("adday", "How many hours are there in 3 days?", "72", "skipTensProduct", "12"),
  fx("addur", "Write 200 seconds in minutes and seconds. Write the answer as (minutes, seconds).", "(3, 20)", "hourIsHundred", "(2, 0)"),
  fx("adrace", "In a running race, Anu took 1 min 10 s, Bala took 58 s, Devi took 1 min 2 s. Who was the fastest?", "Bala", undefined, undefined, ["Anu", "Bala", "Devi"]),
  fx("aeel24", "How much time passes from 09:45 to 11:15 on the same day? Write it as (hours, minutes); for example, 2 hours 5 minutes is (2, 5).", "(1, 30)", "hourIsHundred", "(1, 70)"),
  fx("acelhm", "A music class starts at 4:40 p.m. and lasts 1 hour 30 minutes. At what time does it end? Write the time as (hours, minutes): for example, (5, 25) means 5:25 p.m.", "(6, 10)", "dropCarry", "(4, 30)"),
  fx("aet24", "Write 7:20 p.m. in 24-hour time. Give the hours and the minutes as (hours, minutes); for example, 13:05 is written (13, 5).", "(19, 20)", "pmNoTwelve", "(7, 20)"),
  fx("ab24h", "What is 9:30 p.m. in the 24-hour clock?", "21:30", "pmNoTwelve", "09:30", ["09:30", "21:30", "19:30", "22:30"]),
  fx("aeampm", "A railway clock shows 15:10 (24-hour time). How is this time written on a 12-hour clock with a.m. or p.m.?", "3:10 p.m.", undefined, undefined, ["3:10 a.m.", "5:10 p.m.", "3:10 p.m.", "1:10 p.m."]),
  fx("agspd", "A van travels 618 km in 6 hours, going the same distance every hour. How many km does it travel in 1 hour?", "103", "quotientZero", "13"),
  fx("aacalmo", "Today is 25 March. Ravi's birthday is on 6 April. How many days from today until the birthday?", "12", "countOnStart", "11"),
  fx("abchange", "A notebook costs ₹32. You pay with the ₹50 note in the picture. How much change do you get, in rupees?", "18", "dropBorrow", "28"),
  fx("abenough", "Arjun has ₹15 and wants to buy a ribbon for ₹9 and a hair clip for ₹6. Is the money enough?", "It is exactly enough", "countOnStart", "It is more than enough", ["It is not enough", "It is more than enough", "It is exactly enough"]),
  // ── geometry ──
  fx("aetrans", "The point P is at (6, 5). Slide it 2 units to the left and 3 units up. Where is it now? Write (x, y).", "(4, 8)", "slideSwapAxes", "(9, 3)"),
  fx("ahmove", "Start at the point (−2, 3). Move 5 units to the right, then 4 units down. Which point do you reach? Write it as (x, y).", "(3, -1)", "slideSwapAxes", "(-6, 8)"),
  fx("aerefl", "In the picture, the point P is at (7, 2) and the mirror line is y = 4. Reflect P in the mirror line. What are the coordinates of its image? Write them as (x, y).", "(7, 6)", "reflectSwap", "(1, 2)"),
  fx("aisolid", "How many edges does a hexagonal prism have?", "18", "oneBaseOnly", "12"),
  fx("aisolid", "A net is made of 1 pentagon and 5 triangles. When it is folded up into a solid, how many faces does the solid have?", "6"),
  fx("aipolyc", "A pyramid has 7 vertices. How many sides does its base have?", "6", "oneBaseOnly", "7"),
  fx("aieuler", "A polyhedron has 8 faces and 12 edges. Using Euler's formula, how many vertices does it have?", "6", "eulerNoTwo", "4"),
  fx("afcross", "Two straight lines cross each other, making four angles. One of the angles is 70°. What is an angle next to it (they form a straight line together), in degrees?", "110", "verticalSupplement", "70"),
  fx("afpair", "Two angles are complementary. One of them is 35°. What is the other angle, in degrees?", "55", "suppCompSwap", "145"),
  fx("ahcong", "In triangle ABC, AB = 5 cm, BC = 6 cm and CA = 8 cm. Triangle ABC ≅ triangle QRP. What is the length of PQ, in cm?", "8", "congruenceByName", "5"),
  fx("ahparx", "Two parallel lines are cut by a transversal. A pair of alternate interior angles measure (3x + 10)° and (x + 50)°. What is x?", "20", "coInteriorEqual", "30"),
  fx("ahpar", "Two parallel lines are cut by a transversal. One of the angles between the parallel lines is 110°. What is the size of its co-interior angle, in degrees?", "70", "coInteriorEqual", "110"),
  fx("awinc", "In △ABC, ∠B = 40° and ∠C = 60°. The bisectors of ∠B and ∠C meet at the incentre I. Find ∠BIC, in degrees.", "130", "incentreNoHalf", "80"),
  fx("ahtri", "Two angles of a triangle are 50° and 60°, as in the picture (not to scale). What is the third angle, in degrees?", "70", "triangleSum360", "250"),
  fx("ahext", "One side of a triangle is extended. The two interior angles opposite the exterior angle are 50° and 60°. What is the exterior angle, in degrees?", "110", "exteriorSupplement", "70"),
  fx("aecirc", "A circle has a radius of 9 cm. How long is its diameter, in cm?", "18", "radiusDiameterSwap", "4.5"),
  fx("aiquad", "In quadrilateral PQRS, ∠P = 80°, ∠Q = 95° and ∠R = 75°. Find ∠S, in degrees.", "110", "dropCarry", "220"),
  fx("afrot", "A wheel with 6 identical spokes is turned about its centre. It looks exactly the same several times during a full turn. At what angle, in degrees, does it look the same for the 2nd time?", "120"),
  // ── data handling ──
  fx("mean4", "What is the mean of 3, 5, 6 and 10?", "6", "meanNoDivide", "24"),
  fx("avmiss", "The mean of five numbers is 12. Four of them are 8, 10, 13, 14. What is the fifth number?", "15", "meanMissingIsMean", "12"),
  fx("akmed", "Find the median of these numbers: 9, 3, 7, 1, 5.", "5", "medianUnsorted", "7"),
  fx("akmode", "Here are the shoe sizes of some students: 4, 2, 4, 6, 9, 4, 2. What is the mode?", "4", "modeIsLargest", "9"),
  fx("anfreq", "The marks (out of 50) scored by 8 students in a test are: 5, 10, 12, 20, 20, 25, 30, 41. They are grouped into the classes 0–10, 10–20, 20–30, 30–40, 40–50, where a class such as 10–20 includes 10 but not 20. What is the frequency of the class 10–20?", "2", "classUpperIncluded", "3"),
  fx("akhtab", "The runs scored by 6 players in a match are: 3, 10, 15, 20, 20, 31. They are grouped in classes 0–10, 10–20, … where each class includes its lower limit but not its upper limit. What is the frequency of the class 10–20?", "2", "classUpperIncluded", "3"),
  fx("ahquad", "In which quadrant does the point (−2, 5) lie? Write 1, 2, 3 or 4 for quadrant I, II, III or IV.", "2", "quadrantClockwise", "4"),
  fx("afpieang", "A pie chart shows the favourite games of 40 students. The cricket sector makes an angle of 90° at the centre. How many students chose cricket?", "10", "piePercent", "36"),
  fx("almid", "Find the midpoint of the segment joining A(2, 4) and B(6, 10). Give it as (x, y).", "(4, 7)", "midpointDifference", "(2, 3)"),
  fx("anempir", "For a moderately skewed distribution the mean is 30 and the mode is 24. Use the empirical relation to estimate the median.", "28"),
];
/** workers with a right-answer fixture and no slip of their own yet: a learner works these correctly, so they make no testable mistake */
const NO_SLIP_YET = ["aacmp", "aasign", "aaword", "ajcrore", "ajmill", "ajmilr", "ajpf", "avppf", "ajpfdc", "ajsqm", "ajcmul", "ajcube", "root", "aksqe",
  "aifmul", "adfbuild", "agnl", "agclass", "aedlike", "aedpv", "agpfrac", "amterm", "amplaces", "aeconvu", "abkgg", "aeparts", "aewcmp", "acmcmp", "adrace", "aeampm", "afrot", "anempir"];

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

test("a counting slip inside a slide or a perimeter sum is traced to plain subtraction or addition, taught there and brought back", () => {
  // "The point P is at (10, 8). Slide it 4 units to the left and 3 units down": each move left or down is a take-away
  const slide = rehearse("gen:aetrans:10,8,-4,-3", slipById("countBackStart"), 60, { grade: 4 }).outcome;
  assert.equal(slide.gapFound, true, slide.failure ?? ""); assert.deepEqual(slide.lessons, ["MATH.number.subtraction"]); assert.equal(slide.returned, true);
  // the four sides of a rectangle added one after another
  const round = rehearse("gen:aeperar:1,8,12,1", slipById("countOnStart"), 60, { grade: 5 }).outcome;
  assert.equal(round.gapFound, true, round.failure ?? ""); assert.deepEqual(round.lessons, ["MATH.number.addition"]); assert.equal(round.returned, true);
});

// ── working split into its real steps, each labelled with the arithmetic it uses ──
/** the worked steps of a generated question as "id:skill" (the skill without its MATH. prefix), and whether the last step is the answer */
function labels(qid: string) {
  const [, family, params] = qid.split(":"), solved = FAMILIES.get(family)!.solve(params.split(",").map(Number));
  const last = solved.steps.at(-1)!.value;
  assert.equal(Number(last), Number(solved.answer), `${qid}: the last step is the answer`);
  for (const s of solved.steps) {
    const [a, b] = s.inputs as number[], v = s.value;
    const exact = s.op === "add" ? a + b : s.op === "subtract" ? a - b : s.op === "multiply" ? a * b : s.op === "divide" ? a / b : null;
    if (exact !== null && typeof a === "number" && typeof b === "number") assert.ok(Math.abs(exact - Number(v)) < 1e-9, `${qid} ${s.id}: ${a} ${s.op} ${b} is ${exact}, not ${v}`);
  }
  return solved.steps.map((s) => `${s.id}:${s.competency.replace("MATH.", "")}`);
}
/** one learner with one slip on one question: the gap is found on the skill named, only that is taught, and the problem comes back */
function reaches(qid: string, slip: string, grade: number, lesson: string) {
  const { outcome } = rehearse(qid, slipById(slip), 60, { grade });
  assert.equal(outcome.firstWrong, true, `${qid} ${slip}: the slip changes the answer`);
  assert.equal(outcome.gapFound, true, `${qid} ${slip}: ${outcome.failure ?? ""}`);
  assert.deepEqual(outcome.lessons, [`MATH.${lesson}`], `${qid} ${slip}`);
  assert.equal(outcome.returned, true, `${qid} ${slip}`);
}

test("a rule used to predict is a product and then a sum or a difference, and a carry, a borrow or a times-table slip in it is found", () => {
  // "… ₹127 to start, plus ₹11 for every kilometre … after 5 kilometres": 11 × 5 = 55, then 127 + 55
  assert.deepEqual(labels("gen:alpred:2,127,11,5"), ["model:algebra.linear-two-variables", "change:number.multiplication-tables", "predict:number.multi-digit-add-subtract"]);
  // a tank of 73 litres losing 11 litres an hour, after 4 hours: 11 × 4 = 44, then 73 − 44
  assert.deepEqual(labels("gen:alpred:4,73,11,4"), ["model:algebra.linear-two-variables", "change:number.multiplication-tables", "predict:number.multi-digit-add-subtract"]);
  reaches("gen:alpred:2,127,11,5", "dropCarry", 7, "number.multi-digit-add-subtract");
  reaches("gen:alpred:4,73,11,4", "dropBorrow", 7, "number.multi-digit-add-subtract");
});

test("counting arrangements is one multiplication at a time, and a multi-digit product slip in it is found", () => {
  // five friends in a row, one not at either end: 4 × 3, × 2, then 3 × 24
  assert.deepEqual(labels("gen:aksarr:2,5,0"), ["plan:probability.sample-space", "ways1:number.multiplication-tables", "ways2:number.multiplication-tables", "count:number.multi-multiplication"]);
  reaches("gen:aksarr:2,5,0", "skipTensProduct", 6, "number.multi-multiplication");
});

test("counting choices adds or multiplies two numbers at a time, and a counting-on slip in the sum is found", () => {
  // 4 South Indian dishes, 5 North Indian dishes and 1 Chinese dish, one dish chosen: 4 + 5, then 9 + 1
  assert.deepEqual(labels("gen:aofund:3,4,5,1"), ["either1:number.addition", "either:number.addition"]);
  assert.deepEqual(labels("gen:aofund:0,4,3,2"), ["mult1:number.multiplication-tables", "mult:number.multiplication-tables"]);
  reaches("gen:aofund:3,4,5,1", "countOnStart", 8, "number.addition");
});

test("the angle bisector share is a sum, a product and a division, and a dropped half or a product slip in it is found", () => {
  // AB = 9, AC = 13, BC = 11: 9 + 13, 11 × 9, then 99 ÷ 22 = 4.5
  assert.deepEqual(labels("gen:amabis:0,9,13,11"), ["rule:geometry.triangle-proof", "sides:number.addition-regroup", "bc-ab:number.multiplication-tables", "bd:geometry.triangle-proof"]);
  // BD = 5, DC = 15, AB = 9: 9 × 15, then 135 ÷ 5
  assert.deepEqual(labels("gen:amabis:1,5,15,9"), ["rule:geometry.triangle-proof", "ab-dc:number.multi-multiplication", "ac:number.long-division"]);
  reaches("gen:amabis:1,5,15,9", "skipTensProduct", 9, "number.multi-multiplication");
});

test("a missing part is also a take-away, and a counting-back slip in it is found", () => {
  // "The ten frames show 8. How many more counters are needed to make 11?": count up, or 11 − 8
  assert.deepEqual(labels("gen:aabond:8,11"), ["count-up:number.addition", "take-away:number.subtraction"]);
  reaches("gen:aabond:8,11", "countBackStart", 1, "number.subtraction");
});

test("a sum that carries inside a pattern, a number grid or a surface area is labelled as regrouping, and a dropped carry is found", () => {
  // start at 27, one row down (27 + 10), then 3 to the right: 37 + 3 carries
  assert.deepEqual(labels("gen:aehund:27,1,3"), ["rows:algebra.pattern-rules", "down:number.addition", "right:number.addition-regroup"]);
  // 64, 69, 74, 79, ?: 79 + 5 carries
  assert.deepEqual(labels("gen:abseq:64,2,0"), ["rule:algebra.number-patterns", "next:number.addition-regroup"]);
  // a cuboid 14 by 10 by 5: 140 + 50, then 190 + 70 (a carry), then doubled
  assert.deepEqual(labels("gen:aitsa:14,10,5"), ["lw:measurement.rectangle-area", "wh:measurement.rectangle-area", "hl:measurement.rectangle-area", "two:number.addition", "three:number.multi-digit-add-subtract", "total:number.multi-multiplication"]);
  reaches("gen:aehund:27,1,3", "dropCarry", 4, "number.addition-regroup");
  reaches("gen:abseq:64,2,0", "dropCarry", 4, "number.addition-regroup");
  reaches("gen:aitsa:14,10,5", "dropCarry", 9, "number.multi-digit-add-subtract");
});

test("the empirical relation and a polynomial's value are worked one calculation at a time, and the slip in one of them is found", () => {
  // mean 78, mode 69: 2 × 78, 69 + 156, then 225 ÷ 3
  assert.deepEqual(labels("gen:anempir:2,78,-3,0"), ["relation:statistics.grouped-mean", "two-means:number.multi-multiplication", "top:number.multi-digit-add-subtract", "evaluate:number.long-division"]);
  reaches("gen:anempir:2,78,-3,0", "skipTensProduct", 9, "number.multi-multiplication");
  // p(x) = x² − 5x + 5 at x = 1: 1 × 1, −5 × 1, 1 + (−5), −4 + 5; signed steps stay steps of the polynomial skill
  assert.deepEqual(labels("gen:aleval:0,68"), ["power2:algebra.polynomials", "term1:algebra.polynomials", "sum1:algebra.polynomials", "sum2:algebra.polynomials", "substitute:algebra.polynomials"]);
  reaches("gen:aleval:0,68", "negPlusPos", 9, "number.integer-add");
});

test("a missing value from the mean is a product, running sums and a take-away, each with its own arithmetic label", () => {
  // mean 24, four of the numbers 16, 20, 24, 27: 5 × 24, 16 + 20, 36 + 24 (a carry), 60 + 27, then 120 − 87 (a borrow)
  assert.deepEqual(labels("gen:avmiss:24,-8,-4,0,3,0"), ["total:number.multi-multiplication", "given1:number.addition", "given2:number.multi-digit-add-subtract", "given:number.addition", "fifth:number.multi-digit-add-subtract"]);
  reaches("gen:avmiss:24,-8,-4,0,3,0", "dropCarry", 7, "number.multi-digit-add-subtract");
});

test("a sum or a difference that regroups inside other working carries the regrouping skill, and recovery finds the gap there", () => {
  const found = (qid: string, slip: string, grade: number, lesson: string) => {
    const { outcome } = rehearse(qid, slipById(slip), 60, { grade });
    assert.equal(outcome.gapFound, true, `${qid} ${slip}: ${outcome.failure ?? ""}`);
    assert.equal(outcome.lessons[0], `MATH.${lesson}`, `${qid} ${slip}`);
  };
  // a pattern from 9 in nines, the 6th number: 9 + 45 carries
  assert.deepEqual(labels("gen:aepat:9,9,6"), ["jumps:algebra.pattern-rules", "total:number.multiplication-tables", "add:number.addition-regroup"]);
  found("gen:aepat:9,9,6", "dropCarry", 4, "number.addition-regroup");
  // a room 15 m by 7 m and 6 m high: 15 + 7 (a carry), twice that, times the height
  assert.deepEqual(labels("gen:ailsa:15,7,6"), ["pair:number.addition-regroup", "around:measurement.rectangle-perimeter", "walls:number.multi-multiplication"]);
  found("gen:ailsa:15,7,6", "dropCarry", 9, "number.addition-regroup");
  // a garden 26 m by 13 m with a 2 m path outside: 2 × 2, 26 + 4 (a carry), 13 + 4, the two areas, then 510 − 338 (a borrow)
  assert.deepEqual(labels("gen:aipath:26,13,2,0"), ["both:number.multiplication-tables", "length:number.addition-regroup", "width:number.addition", "outer:measurement.rectangle-area", "garden:measurement.rectangle-area", "path:number.multi-digit-add-subtract"]);
  found("gen:aipath:26,13,2,0", "countOnStart", 7, "number.addition");
  // change from ₹50 for ₹19; 21 ÷ 6 leaves 21 − 18; □ + 9 = 28; 75, 80, 85, ?, 95 (a borrow between two-digit numbers is
  // multi-digit subtraction, and its lesson is the regrouping one)
  assert.deepEqual(labels("gen:abchange:19,2"), ["change:number.multi-digit-add-subtract"]);
  found("gen:abchange:19,2", "dropBorrow", 4, "number.subtraction-regroup");
  assert.deepEqual(labels("gen:divr:21,6"), ["groups:number.multiplication-tables", "left:number.multi-digit-add-subtract"]);
  found("gen:divr:21,6", "dropBorrow", 4, "number.subtraction-regroup");
  assert.deepEqual(labels("gen:acmissing:0,19,9"), ["undo:algebra.missing-number", "work:number.subtraction-regroup"]);
  found("gen:acmissing:0,19,9", "dropBorrow", 5, "number.subtraction-regroup");
  assert.deepEqual(labels("gen:abmiss:75,2,0,3"), ["rule:algebra.number-patterns", "fill:number.addition-regroup"]);
  found("gen:abmiss:75,2,0,3", "dropCarry", 4, "number.addition-regroup");
  // labels only: the four sides of a 12 by 8 rectangle; y = 5x + 7 at x = 9; 4x + 6 < 14
  assert.deepEqual(labels("gen:aeperar:1,8,12,1"), ["perimeter1:number.addition", "perimeter2:number.addition", "perimeter:number.multi-digit-add-subtract"]);
  assert.deepEqual(labels("gen:linev:5,7,9").slice(1), ["y:number.addition-regroup"]);
  assert.deepEqual(labels("gen:aeineqz:2,4,6,14,0").slice(0, 2), ["move:number.subtraction", "bound:number.multiplication-tables"]);
});

