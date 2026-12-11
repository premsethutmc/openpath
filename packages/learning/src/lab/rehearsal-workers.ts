/**
 * Independent Class 10 rehearsal methods. No production steps, misconception predictions or answer keys.
 * Use the visible prompt, figure and options; exact answers validate a route only after it has run.
 */
import type { Worker, Arith, Mistake } from "./kid";

const define = (id: string, skill: string, label: string, example: string) => ({ id, skill: `MATH.${skill}`, label, example });
const relation = "algebra.relations", trig = "trigonometry.ratios", identity = "trigonometry.identities", heights = "trigonometry.heights-distances";
export const conceptualSlips = [
  define("pairSum", relation, "adding set sizes instead of counting every ordered pair", "A has 4 and B has 7: 4 + 7 instead of 4 × 7"),
  define("pairUndo", relation, "subtracting instead of dividing a Cartesian product count", "16 pairs with 8 first elements means 16 − 8 instead of 16 ÷ 8"),
  define("reflexiveSome", relation, "checking a single diagonal pair for reflexivity", "(3, 3) is in R, so R must be reflexive"),
  define("symmetryReverse", relation, "assuming the reverse of a related pair is, or is never, related", "a divides b, so b divides a"),
  define("transitiveSome", relation, "treating one-way relations as automatically transitive", "a → b has no reverse, so transitivity must hold"),
  define("trigDropCoefficient", trig, "dropping the coefficient when simplifying complementary functions", "3 tan 28° tan 62° gives 1 rather than 3"),
  define("trigLoseMinus", trig, "adding rather than subtracting simplified complementary terms", "3 − 4 gives 7"),
  define("sameTrigComplement", trig, "keeping the same trigonometric function at the complementary angle", "sin 60° = sin 30°"),
  define("trigSwapLegs", trig, "interchanging opposite and adjacent", "tan θ = adjacent ÷ opposite"),
  define("trigAnglesEqual", trig, "equating a sine angle and a cosine angle instead of making them sum to 90°", "sin A = cos 2A means A = 2A"),
  define("trigNoCorrection", trig, "reading a six-minute column but ignoring the mean difference", "read 48′ directly for 53′"),
  define("trigTablePlace", trig, "putting the table correction one decimal place too far left", "read a mean difference of 8 as 0.008 rather than 0.0008"),
  define("trigIdentity", identity, "replacing a trigonometric identity with the wrong reciprocal or cancellation", "tan θ ÷ sec θ = tan θ"),
  define("trigSameConjugate", identity, "using the given sum as the complementary difference", "sec θ + tan θ = 4, so sec θ − tan θ = 4"),
  define("ontoOnlySome", "sets-relations.function-types", "assuming hitting one output makes a function onto", "3x + 2 hits 5, so every natural number must be hit"),
  define("ontoNeedsInjective", "sets-relations.function-types", "assuming an onto function must also be one-to-one", "x² covers all nonnegative reals, but 2 and −2 share a value, so it cannot be onto"),
  define("graphSign", "algebra.quadratic-graphs", "moving terms across an equality without changing their signs", "x² − 3x − 3 = 0 becomes x² = −3x − 3"),
  define("readOneRoot", "algebra.quadratic-graphs", "stopping after the first intersection", "the first matching y in the table is the only root"),
  define("areaVsLength", "geometry.similarity", "scaling area by the length ratio instead of its square", "doubling the side doubles the area"),
  define("flipRatio", "geometry.similarity", "reversing one corresponding ratio but not both", "compare AD/DB to EC/AE"),
  define("triangleNonincluded", "geometry.triangle-proof", "using SAS even when the angle is not between the sides", "two sides and any one angle are enough"),
  define("triangleAnglePlacement", "geometry.triangle-proof", "not checking whether the given side lies between the given angles", "treat AAS as ASA"),
  define("cevaAddRatios", "geometry.ceva-menelaus", "adding the part ratios instead of multiplying them", "3/2 + 2/3 + 1 is not the Ceva test"),
  define("cevaInverse", "geometry.ceva-menelaus", "reversing one of the three directed ratios", "compare BD/DC × CE/EA × FB/AF"),
  define("shellWhole", "measurement.cones-spheres", "counting the hollow interior as metal", "use the volume of the outer sphere alone"),
  define("recastLength", "measurement.combined-solids", "dividing linear dimensions rather than volumes when recasting", "24 cm divided by 4 cm gives six spheres"),
  define("probabilityStrict", "probability.sample-space", "excluding the boundary in an at-least event", "at least six interpreted as greater than six"),
  define("setNeither", "probability.events", "excluding only outcomes belonging to both events for neither", "not both instead of neither A nor B"),
  define("unionIntersection", "algebra.sets", "using the wrong membership rule for a set operation", "A ∩ B is everything in either set"),
  define("openClosedEnd", "algebra.sets", "reading a filled endpoint as open (and vice versa)", "x ≤ 1 is written (−∞, 1)"),
  define("setBound", "algebra.sets", "not distinguishing strict and inclusive bounds", "n ≤ 5 stops at 4"),
  define("equalSizeSameSet", "algebra.sets", "confusing equivalent sets with equal sets", "{1,2} and {a,b} are equal because both have two members"),
  define("cartesianSwap", "sets-relations.cartesian-product", "reversing the order of the coordinates in ordered pairs", "read the first set from the second coordinates"),
  define("functionEachInput", "algebra.functions", "checking the outputs before confirming each input has exactly one image", "same image is disallowed, but an omitted input is fine"),
  define("functionOnto", "algebra.functions", "conflating one-to-one with onto", "two inputs share an output, so not every output can be hit"),
  define("apUnsigned", "algebra.arithmetic-sequences", "taking the common difference as always positive", "17, 13, 9 has common difference 4"),
  define("countCrossings", "algebra.polynomial-zeros", "counting only crossings as zeros", "a curve touching the x-axis without crossing has no zero"),
  define("circlePart", "geometry.circle-theorems", "mixing up the diameter or tangent with another circle part", "a line through the centre between two points on the circle is a radius"),
  define("circleRule", "geometry.circle-theorems", "applying a circle theorem to the wrong configuration", "angles in the same segment are supplementary"),
  define("tangentCount", "geometry.circle-tangents", "drawing only one tangent from an external point", "a tangent touches once, so only one tangent can be drawn"),
  define("fixedPlaceIgnored", "probability.sample-space", "counting arrangements without holding the specified person in place", "use 3! with one of the three places already fixed"),
  define("allowNegativeChance", "probability.complements", "thinking only strictly positive probabilities are valid", "0 is not a valid probability"),
  define("onlyFavorable", "probability.complements", "counting favourable outcomes as if they were the whole sample space", "red appears in the bag, so drawing red is certain"),
  define("flipCertain", "probability.complements", "interpreting the event as its complement when checking certainty", "confuse none of the outcomes with every outcome"),
  define("overlapAndCoverage", "probability.events", "conflating disjointness and covering the sample space", "use the union to decide whether events are exclusive"),
  define("proportionUsesRatio", "algebra.inverse-proportion", "checking a constant ratio for every kind of proportion", "reject inverse proportion when y/x is not constant"),
  define("proportionOneRow", "number.proportion", "checking only the first ratio in a table", "one x,y pair looks proportional, so call the whole table proportional"),
  define("inverseCrossSign", "algebra.inverse-functions", "keeping the sign when moving the constant after cross-multiplication", "from xy − 3y = 2x + 4, keep −3y instead of adding 3y"),
  define("cancelNumerator", "algebra.rational-expressions", "cancelling the wrong linear factor across a fraction", "cancel x − 2 from the numerator merely because another factor cancels"),
  define("sameDifference", "geometry.similarity", "checking equal differences rather than equal ratios", "AD − DB equals AE − EC, so the sides are proportional"),
  define("ontoDecreasing", "sets-relations.function-types", "assuming decreasing functions cannot be onto the reals", "−2x³ − 3 decreases so it misses some real values"),
  define("countToday", "number.modular-arithmetic", "counting today as the first day of an offset", "tomorrow is counted as day two"),
  define("apIntercept", "algebra.arithmetic-sequences", "reading the y-intercept as the first AP term", "take y(0), though the first term is y(1)"),
  define("keepDivisor", "number.euclid-algorithm", "stopping after the first Euclidean division", "use the first remainder as the HCF"),
  define("unitRateInverse", "number.proportion", "treating a direct price proportion as inverse", "twice as many pencils cost half as much"),
  define("probabilityAddChoices", "probability.sample-space", "adding choices across independent slots", "three shirts and four trousers give seven outfits"),
  define("tangentMixedRadii", "geometry.circle-tangents", "using the transverse formula for direct tangents or vice versa", "subtract radii for the tangent between the two circles"),
  define("tangentNested", "geometry.circle-tangents", "counting tangents from each circle separately when their outlines overlap", "two intersecting circles have four common tangents"),
  define("forgotSquareRoot", "geometry.pythagoras", "stopping at the squared side length", "3² + 4² = 25, so the hypotenuse is 25"),
  define("distanceAxes", "coordinate.distance", "adding horizontal and vertical gaps rather than using a diagonal", "a 3-by-4 diagonal is 7"),
  define("useDiameterInVolume", "measurement.cylinder", "substituting the diameter for the radius", "put 14 into πr²h for a cylinder with diameter 14"),
  define("triangleCannotTell", "geometry.similarity", "assuming ratio measurements alone cannot prove or disprove the converse", "you must measure an angle to tell whether the cut is parallel"),
  define("sameCoefficientsMeansSameLine", "algebra.linear-systems", "checking proportional left-hand coefficients but ignoring the constants", "x + y = 2 and 2x + 2y = 7 have infinitely many solutions"),
  define("zeroDiscTwo", "algebra.quadratic-discriminant", "counting two distinct roots when the discriminant is zero", "the ± sign always gives two values"),
  define("negativeDiscTwo", "algebra.quadratic-discriminant", "using a positive square root for a negative discriminant", "take √|D| even though real roots were requested"),
  define("positiveDiscOne", "algebra.quadratic-discriminant", "looking only at the plus branch of the quadratic formula", "D > 0 but count just the +√D result"),
  define("vietaWrongSign", "algebra.polynomial-zeros", "using b/a rather than −b/a for the sum of roots", "for 2x² + 6x + 4, say the sum is 3"),
  define("straightLineReciprocal", "coordinate.straight-lines", "using reciprocal slope (run over rise)", "a rise of three over a run of two gives slope 2/3"),
  define("bptWholeSegment", "geometry.similarity", "using the whole side instead of its second part in a proportional cut", "compare AD/AB to AE/EC rather than AD/DB to AE/EC"),
  define("squareBothSidesAddLengths", "geometry.pythagoras", "testing a right triangle with lengths rather than squares", "3 + 4 does not equal 5, so 3–4–5 cannot be right-angled"),
  define("tripleSwapLegHyp", "geometry.pythagoras", "mixing up the roles of the Pythagorean triple formulas", "take m² + n² as a leg and 2mn as the hypotenuse"),
  define("quadraticSquareBothOnly", "algebra.quadratics", "squaring both terms in a binomial but omitting the cross term", "(x + 6)² becomes x² + 36"),
  define("pickLargerRoot", "algebra.quadratics", "reporting the larger related quantity instead of the smaller one requested", "give the older brother’s age"),
  define("quadraticPlusOnly", "algebra.quadratics", "using only the plus branch of the quadratic formula", "do not report the second root"),
  define("tangentSemiperimeter", "geometry.circle-tangents", "confusing a tangent segment with the whole semiperimeter", "in a 3–5–6 triangle, AF is (3 + 5 + 6)/2 = 7"),
  define("useFirstRemainder", "number.euclid-algorithm", "reading the first remainder instead of completing the second division", "return 43 before dividing 103 by 43"),
  define("missLastEuclid", "number.euclid-algorithm", "not counting the division whose remainder is zero", "the last division has no remainder, so omit it"),
  define("remainderAsQuotient", "number.modular-arithmetic", "returning the number of full groups instead of what remains", "209 mod 9 is 23 rather than 2"),
  define("infiniteSameVariable", "algebra.linear-systems", "choosing the same constant instead of scaling it with the equations", "for 4x−4y=12 and 12x−12y=k, use k=12"),
  define("reverseElevation", heights, "reversing the right-triangle ratio for height and distance", "height = horizontal distance ÷ tan θ"),
];

const num = (x: string) => Number(x.replace(/−/g, "-"));
const val = (x: string) => { const [a,b] = x.split("/").map(num); return a / (b ?? 1); };
const elems = (x: string) => x.split(/,\s*/).filter(Boolean);
const ns = (s: string) => (s.match(/[−-]?\d+(?:\.\d+)?/g) ?? []).map(num);
const close = (a: number, b: number) => Math.abs(a - b) <= 1e-9 * Math.max(1, Math.abs(b));
const fixed = (x: number, n: number) => Math.round(x * 10 ** n) / 10 ** n;
const range = (n: number, start = 1) => Array.from({length:n}, (_,i) => start+i);
const pack = (xs: readonly number[]) => `(${xs.map(numeric).join(", ")})`;
function numeric(x: number): string {
  if (!Number.isFinite(x)) return "?";
  for (let d = 1; d <= 2000; d++) if (Math.abs(x * d - Math.round(x * d)) < 1e-8) {
    const n = Math.round(x * d);
    return d === 1 ? String(n) : `${n}/${d}`;
  }
  return String(fixed(x, 10));
}
const add = (f:Arith, xs:number[]) => xs.reduce((a,b) => f("add", a,b), 0);
const product = (f:Arith, xs:number[]) => xs.reduce((a,b) => f("multiply", a,b), 1);
const option = (options: readonly string[] | undefined, fn:(s:string)=>boolean) => {
  const matches = (options ?? []).filter(fn); return matches.length === 1 ? matches[0] : "?";
};
const matches = (fn: (a:number,b:number)=>boolean, xs:number[]) => xs.flatMap(a => xs.filter(b => fn(a,b)).map(b => [a,b]));
const ratio = (kind:string, opposite:number, adjacent:number, hyp:number, f:Arith) =>
  kind === "sin" ? f("divide",opposite,hyp) : kind === "cos" ? f("divide",adjacent,hyp)
  : kind === "tan" ? f("divide",opposite,adjacent) : kind === "cot" ? f("divide",adjacent,opposite)
  : kind === "sec" ? f("divide",hyp,adjacent) : kind === "cosec" ? f("divide",hyp,opposite) : NaN;
function trigAt(kind:string, a:number) {
  const t = a * Math.PI/180;
  return ratio(kind, Math.sin(t), Math.cos(t), 1, (_op,n,d) => n/d);
}
// Print an exact answer when known to live in Q(√d) for small d. No answer key or parser participates.
// Used only by the closed-form trigonometry routes below; the decimal table route retains its stated precision.
function surd(x:number, ds: readonly number[], maxDen = 240) {
  if (!Number.isFinite(x)) return "?";
  const u = numeric(x);
  if (u.includes("/") || Number.isInteger(Number(u))) return u;
  for (const d of ds) {
    if (Number.isInteger(Math.sqrt(d)) || d < 2 || d > 10_000) continue;
    for (let den=1; den<=maxDen; den++) {
      const n = x*den / Math.sqrt(d);
      if (Math.abs(n - Math.round(n)) < 1e-8) return `${Math.round(n)}√${d}${den===1?"":"/"+den}`;
    }
    // For a two-term result, rationalising the standard-angle denominator introduces one √d term.
    if (d > 3) continue;
    for (let den=1; den<=24; den++) for(let b=-360;b<=360;b++) {
      const a=x*den-b*Math.sqrt(d);
      if(Math.abs(Math.round(a)-a)<1e-8) return `(${Math.round(a)}${b<0?"":"+"}${b}√${d})/${den}`;
    }
  }
  return "?";
}
const ntr = /(?<![a-z])(cosec|sec|cot|sin|cos|tan)([²⁴]?)(?:\s*)([\d]+)°/g;
function trigExpression(s:string, f:Arith, miss:Mistake, a?:number):number {
  // Numeric arithmetic on visible trig factors, including implicit products and superscripts.
  // Resolve factors before evaluating; substitutions at an angle are used only to pick an identity's offered expression.
  const repl = (_:string, k:string, power:string, angle?:string) => {
    const t=a ?? Number(angle);
    const v=trigAt(k, miss("sameTrigComplement") ? 90-t : t);
    const b=power==="²"?f("multiply",v,v):power==="⁴"?f("multiply",v*v,v*v):v;
    return `(${b.toFixed(14)})`;
  };
  const x=s.trim().replace(a===undefined?ntr:/(cosec|sec|cot|sin|cos|tan)([²⁴]?)\s*θ/g,repl)
    .replace(/[\[\]]/g, m=>m==="["?"(":")").replace(/[−–]/g,"-").replace(/×/g,"*").replace(/÷/g,"/")
    .replace(/(\d|\))\s*(?=\()/g,"$1*").replace(/\)\s*(?=\d)/g,")*").replace(/\s+/g,"");
  if(!/^[\d.+*/()²⁴-]+$/.test(x)) return NaN;
  let i=0;
  const atom=():number => {
    if(x[i]==="-"){i++;return -atom();}
    if(x[i]==="("){i++;const v=sum(); if(x[i++]!==")")return NaN;return v;}
    const m=/^\d+(?:\.\d+)?/.exec(x.slice(i));if(!m)return NaN;i+=m[0].length;return +m[0];
  };
  const power=():number=>{const base=atom(); if(x[i]==="²"){i++;return f("multiply",base,base);} if(x[i]==="⁴"){i++;return product(f,[base,base,base,base]);}return base;};
  const term=():number=>{let v=power();while(x[i]==="*"||x[i]==="/"){const op=x[i++];v=f(op==="*"?"multiply":"divide",v,power());}return v;};
  const sum=():number=>{let v=term();while(x[i]==="+"||x[i]==="-"){const op=x[i++];v=f(op==="+"?"add":"subtract",v,term());}return v;};
  const v=sum();
  return i===x.length?v:NaN;
}
// Relations and trigonometry: finite enumeration, ratio geometry, identities and table reads.
export const additionalWorkers: Record<string, Worker> = {
  // a division written as a fraction (13 ÷ 6 = ?): the learner divides with its own arithmetic and writes the result
  wdivf: (_p,f,q) => { const m = /^(\d+) ÷ (\d+) = \?/.exec(q.prompt); return m ? numeric(f("divide", +m[1], +m[2])) : "?"; },
  aocart: (_p,f,q,miss) => {
    const a = /A = \{([^}]+)\}/.exec(q.prompt), b = /B = \{([^}]+)\}/.exec(q.prompt);
    if (!a) return "?";
    const n = elems(a[1]).length;
    if (!b) {
      const total = /n\(A × B\) = (\d+)/.exec(q.prompt);
      return total ? numeric(f(miss("pairUndo") ? "subtract" : "divide", +total[1], n)) : "?";
    }
    const pairs = f(miss("pairSum") ? "add" : "multiply", n, elems(b[1]).length);
    return numeric(/How many relations/.test(q.prompt) ? 2**pairs : pairs);
  },
  aorel: (_p,f,q,miss) => {
    const bound = /On the set A = \{[^}]*?([\d]+)\}/.exec(q.prompt), condition = /a, b ∈ A, (.+?)\}/.exec(q.prompt);
    if (!bound || !condition) return "?";
    const n=+bound[1]; if(n>16)return "?";
    const xs=range(n), rule=condition[1];
    const related = (a:number,b:number) => {
      if(rule==="a divides b")return b % a === 0;
      const k=ns(rule)[0];
      if(rule.includes("is divisible"))return f("subtract",a,b)%k===0;
      if(rule.startsWith("b = a +"))return b===f("add",a,k);
      if(rule.startsWith("a + b ="))return f("add",a,b)===k;
      if(rule.startsWith("a + b ≤"))return f("add",a,b)<=k;
      if(rule.startsWith("|a − b| ≤"))return Math.abs(f("subtract",a,b))<=k;
      if(rule==="ab is even")return f("multiply",a,b)%2===0;
      if(rule==="a ≤ b")return a<=b;
      if(rule==="a < b")return a<b;
      if(rule==="a = b")return a===b;
      return false;
    };
    const pairs = matches(related,xs);
    const r = miss("reflexiveSome") ? xs.some(a=>related(a,a)) : xs.every(a=>related(a,a));
    // A common error is to treat symmetry as an assumption: e.g. confuse an inequality with equality.
    const wrongReverse=miss("symmetryReverse");
    const s = pairs.every(([a,b])=>wrongReverse ? (rule.includes("divides") || a===b) : related(b,a));
    const t = miss("transitiveSome") ? (pairs.length > 0 && !s)
      : pairs.every(([a,b])=>xs.every(c=>!related(b,c)||related(a,c)));
    return option(q.options,o => ["reflexive","symmetric","transitive"].every((name,i)=>new RegExp(`(?<![a-z])(?:not )?${name}\\b`).test(o)
      && !new RegExp(`not ${name}\\b`).test(o)===[r,s,t][i]));
  },
  anstd: (_p,f,q,miss) => {
    const s=/exact value of (.+?)\.$/.exec(q.prompt)?.[1];
    return s ? surd(trigExpression(s,f,miss),[2,3,6]) : "?";
  },
  ancomps: (_p,f,q,miss) => {
    const s=/value of (.+?)\.$/.exec(q.prompt)?.[1];
    if(!s)return "?";
    // Drop a visible multiplier on a trig term, not digits in angles or an unrelated constant.
    const expr=miss("trigDropCoefficient")?s.replace(/(?:^|(?<=\s))\d+(?=\s*(?:sin|cos|tan|cot|sec|cosec|\())/g,""):s;
    return numeric(trigExpression(miss("trigLoseMinus")?expr.replace(/ − /g," + "):expr,f,()=>false));
  },
  ancompa: (_p,f,q,miss) => {
    const m=/sin\((\d+)A ([+−]) (\d+)°\) = cos\((\d+)A ([+−]) (\d+)°\)/.exec(q.prompt);
    if(!m)return "?";
    const [,a,sa,b,c,sc,d]=m, B=(sa==="−"?-1:1)*+b,D=(sc==="−"?-1:1)*+d;
    const wrong=miss("trigAnglesEqual");
    return numeric(wrong ? f("divide",f("subtract",D,B),f("subtract",+a,+c))
      : f("divide",f("subtract",f("subtract",90,B),D),f("add",+a,+c)));
  },
  anratio: (_p,f,q,miss) => {
    const m=/If (sin|cos|tan) θ = (\d+)(?:\/(\d+))?,.*find (\w+) θ/.exec(q.prompt);
    if(!m)return "?";
    const [,given,n,d="1",want]=m, N=+n,D=+d,a2=f("multiply",N,N),b2=f("multiply",D,D);
    const hypGiven=given!=="tan";
    const square = hypGiven ? f("subtract",b2,a2) : f("add",a2,b2);
    if(square<0)return "?";
    const t=Math.sqrt(square), opp=given==="cos"?t:N, adj=given==="sin"?t:given==="cos"?N:D;
    const flipped=miss("trigSwapLegs");
    return surd(ratio(want,flipped?adj:opp,flipped?opp:adj,hypGiven?D:t,f),[square],10_000);
  },
  antable: (_p,f,q,miss) => {
    const m=/(\d+)°(\d+)′/.exec(q.prompt);
    const tab=q.figure as {type?:string;title?:string;rows?:string[][]}|undefined;
    if(!m||tab?.type!=="table")return "?";
    const row=tab.rows?.find(r=>r[0]===m[1]+"°"); if(!row)return "?";
    const minutes=+m[2], block=Math.floor(minutes/6), extra=minutes%6, base=+row[1+block];
    const correction=miss("trigNoCorrection")||!extra?0:f("divide",+row[10+extra],miss("trigTablePlace")?1000:10000);
    const v=f(tab.title?.includes("cosines")?"subtract":"add",base,correction);
    const L=/ladder (\d+) m/.exec(q.prompt);
    return String(L ? fixed(f("multiply",+L[1],v),2) : fixed(v,4));
  },
  anidsimp: (_p,f,q,miss) => {
    const expr=/^Simplify (.+?)\. Which/.exec(q.prompt)?.[1];if(!expr)return "?";
    // Check the identity at three distinct acute angles; report only a unique offered result.
    // The erroneous route cancels the denominator or expands equal-and-opposite cross terms with the same sign.
    const slip=miss("trigIdentity");
    const target=slip?expr
      .replace(/tan θ ÷ sec θ/, "sin θ tan θ").replace(/\(cosec²θ − 1\) tan²θ/,"tan²θ")
      .replace(/sin⁴θ − cos⁴θ/,"1").replace(/sec θ − cos θ/,"tan θ")
      .replace(/\(sin θ − cos θ\)²/,"(sin θ + cos θ)²"):expr;
    const samples=[21,37,63];
    const values=samples.map(a=>trigExpression(target,f,()=>false,a));
    return option(q.options, o=>samples.every((a,i)=>close(trigExpression(o,exact,()=>false,a),values[i])));
  },
  ansecpt: (_p,f,q,miss) => {
    const m=/If (sec|cosec) θ \+ (tan|cot) θ = (\d+(?:\/\d+)?).*find (\w+)(?: θ − (\w+))? θ/.exec(q.prompt);
    if(!m)return "?";
    const [,a,b,given,want,x]=m,u=val(given),v=miss("trigSameConjugate")?u:f("divide",1,u);
    if(x)return numeric(v);
    const first=f("divide",f("add",u,v),2), second=f("divide",f("subtract",u,v),2);
    return numeric(want===a?first:want===b?second:f("divide",second,first));
  },
  anheight: (_p,f,q,miss) => {
    const angle=/(\d+)°/.exec(q.prompt), length=/(\d+) m/.exec(q.prompt);
    if(!angle||!length)return "?";
    const kite=q.prompt.includes("kite"), up=q.prompt.includes("Find the height"), t=trigAt(kite?"sin":"tan",+angle[1]);
    return surd(f(up!==miss("reverseElevation")?"multiply":"divide",+length[1],t),[2,3]);
  },
  antwo: (_p,f,q,miss) => {
    const m=/is (\d+)°. After walking (\d+) m.*becomes (\d+)°/.exec(q.prompt);if(!m)return "?";
    const a=trigAt("tan",+m[1]),b=trigAt("tan",+m[3]),d=+m[2];
    const near=f("divide",f("multiply",d,a),f("subtract",b,a));
    // A learner can mix up the far and near angle when turning the horizontal distance into a height.
    return surd(q.prompt.includes("Find the distance") ? (miss("reverseElevation")?f("add",near,d):near)
      : f("multiply",near,miss("reverseElevation")?a:b),[3]);
  },
};
const exact: Arith = (op,a,b) => op==="divide"?a/b:op==="multiply"?a*b:op==="add"?a+b:a-b;

/** A written polynomial (including signed/implicit coefficients). Not a parser for prose. */
function poly(s:string, variable="x"):number[] {
  const p=[0,0,0,0,0];
  for(const t of s.trim().replace(/−/g,"-").replace(/\s/g,"").match(/[+-]?[^+-]+/g)??[]){
    const m=new RegExp(`^([+-]?)(\\d*(?:\\.\\d+)?)(${variable})?([²³⁴]?)$`).exec(t);
    if(!m||(!m[2]&&!m[3]))return [];
    const k=m[3]?(m[4]? "  ²³⁴".indexOf(m[4]):1):0;
    p[k]=(+m[2]|| (m[2] ? 0 : 1))*(m[1]==="-"?-1:1);
  }
  return p;
}
const coef = (a:number) => {const s=numeric(Math.abs(a));return s.includes("/")?`(${s})`:s;};
function polynomial(cs:number[],v="x"):string {
  if(cs.some(c=>!Number.isFinite(c)))return "?";
  const parts:string[]=[];
  for(let i=cs.length-1;i>=0;i--){
    const c=cs[i];if(Math.abs(c)<1e-10)continue;
    const head=parts.length?(c<0?" − ":" + "):c<0?"−":"";
    parts.push(head+(i===0?numeric(Math.abs(c)):`${Math.abs(c)===1?"":coef(c)}${v}${i>1?"²³⁴"[i-2]:""}`));
  }
  return parts.join("")||"0";
}
const lin = (m:number,b:number,v="x") => polynomial([b,m],v);
const rationalFn = /f\(x\) = (?:\(([^)]+)\)|([−-]?\d+x?))(?:\s*)\/(?:\s*)(?:\(([^)]+)\)|([−-]?\d*x))/;
const xy = (s:string) => ["x","y","z"].map(v=>{
  const m=new RegExp(`([+−-]?)[ ]*(\\d*)${v}`).exec(s);
  return m ? (m[1]==="−"||m[1]==="-"?-1:1)*(m[2]?+m[2]:1) : 0;
});
const tupleOf = (prompt:string) => [...prompt.matchAll(/\(([−-]?\d+), ([−-]?\d+)\)/g)].map(m=>[num(m[1]),num(m[2])]);
const gcd = (a:number,b:number):number => Number.isInteger(a)&&Number.isInteger(b) ? (b ? gcd(b,a%b):Math.abs(a)) : NaN;
function signedTerms(s:string):number[] {
  return [...s.matchAll(/([+−-]?)\s*(\d+(?:\/\d+)?)/g)].map(m=>(m[1]==="−"||m[1]==="-"?-1:1)*val(m[2]));
}
function lines(prompt:string): number[][] {
  return [...prompt.matchAll(/((?:[−+\-]?\s*\d*\s*[xyz]\s*)+)\s*=\s*([−-]?\d+)/g)].map(m=>[...xy(m[1]),num(m[2])]);
}
function solveSystem(rows:number[][], f:Arith):number[]|null {
  const n=rows.length; if(n!==2&&n!==3)return null;
  const m=rows.map(r=>[...r.slice(0,n),r[3]]);
  for(let j=0;j<n;j++){
    const i=m.findIndex((r,k)=>k>=j&&Math.abs(r[j])>1e-9);
    if(i<0)return null;
    [m[i],m[j]]=[m[j],m[i]];
    const pivot=m[j][j];
    m[j]=m[j].map((v,k)=>k<j?v:f("divide",v,pivot));
    for(let k=0;k<n;k++)if(k!==j&&Math.abs(m[k][j])>1e-9){
      const t=m[k][j];
      m[k]=m[k].map((v,h)=>h<j?v:f("subtract",v,f("multiply",t,m[j][h])));
    }
  }
  return m.map(r=>r[n]);
}
const seriesTerms:Worker = (_p,f,q) => {
  const first=/first (\d+) terms of the series (.+?) \+ …/.exec(q.prompt);
  const ends=/^Find (?:the sum )?(.+?) \+ … \+ (\d+)([²³]?)\./.exec(q.prompt);
  const strs=(first?.[2]??ends?.[1])?.split(" + "); if(!strs||strs.length<2)return "?";
  const terms=strs.map(t=>t.split(" × ").map(u=>/^(\d+)([²³]?)$/.exec(u)));
  if(terms.some(t=>t.length!==terms[0].length||t.some(x=>!x)))return "?";
  const one=terms[0].map(m=>+m![1]), d=terms[1].map((m,i)=>f("subtract",+m![1],one[i]));
  const n=first?+first[1]:d[0]>0?(+ends![2]-one[0])/d[0]+1:NaN;
  if(!Number.isInteger(n)||n<1||n>200)return "?";
  const power=(x:number,p:string):number=>p==="³"?product(f,[x,x,x]):p==="²"?f("multiply",x,x):x;
  return numeric(add(f,range(n,0).map(k=>product(f,one.map((a,i)=>power(f("add",a,f("multiply",k,d[i])),terms[0][i]![2]))))));
};
const euclid: Worker = (_p,f,q,miss) => {
  const m=/HCF of (\d+) and (\d+)/.exec(q.prompt); if(!m)return "?";
  let a=+m[1],b=+m[2],n=0;
  while(b>0&&n<40){
    // The quotient is the whole number of groups here, not a decimal calculation.
    const r=f("subtract",a,f("multiply",b,Math.floor(a/b)));n++;
    if(q.prompt.includes("second division")&&n===(miss("useFirstRemainder")?1:2))return numeric(r);
    if(r<0||r>=b)return "?";
    a=b;b=r;
  }
  return b===0?numeric(q.prompt.includes("How many divisions")?(miss("missLastEuclid")?n-1:n):a):"?";
};
const geometric:Worker = (_p,f,q) => {
  const s=/(?:series) (.+?) \+ ⋯/.exec(q.prompt);
  if(!s)return "?";
  const [a,b]=signedTerms(s[1]),r=f("divide",b,a);
  if(!Number.isFinite(r))return "?";
  if(q.options&&Math.abs(r)>=1)return option(q.options,o=>o.includes("diverges"));
  const total=f("divide",a,f("subtract",1,r));
  return q.options?option(q.options,o=>close(val(o.split(/ is /).at(-1)??""),total)):numeric(total);
};

// Numeric sequences, linear systems, coordinate geometry and statistics.
Object.assign(additionalWorkers, {
  aoinex: (_p,f,q) => {
    const [a,b,c]=ns(q.prompt);
    const union=q.prompt.includes("n(A ∪ B) =");
    const both=union?f("subtract",f("add",a,b),c):c;
    return numeric(/Find n\(A [−-] B\)/.test(q.prompt)?f("subtract",a,both):union?both:f("subtract",f("add",a,b),both));
  },
  aoven3: (_p,f,q) => {
    const [n,a,b,c,ab,bc,ca,abc]=ns(q.prompt);if(!q.prompt.includes("play none"))return "?";
    return numeric(f("subtract",n,f("add",f("subtract",add(f,[a,b,c]),add(f,[ab,bc,ca])),abc)));
  },
  apcarteq: (_p,f,q) => {
    const m=/If \(([^,]+), ([^,]+)\) = \(([−-]?\d+(?:\/\d+)?), ([−-]?\d+(?:\/\d+)?)\)/.exec(q.prompt);
    if(!m)return "?";
    if(m[1].includes("x/")){
      const first=/x\/(\d+) ([+−]) (\d+(?:\/\d+)?)/.exec(m[1]),second=/y ([+−]) (\d+(?:\/\d+)?)/.exec(m[2]);
      if(!first||!second)return "?";
      const shift=(t:string,z:string)=>t==="−"?-val(z):val(z);
      return pack([f("multiply",+first[1],f("subtract",val(m[3]),shift(first[2],first[3]))),f("subtract",val(m[4]),shift(second[1],second[2]))]);
    }
    const s=solveSystem([[...xy(m[1]),val(m[3])],[...xy(m[2]),val(m[4])]],f);
    return s?pack(s):"?";
  },
  apcartn: (_p,f,q) => {
    const m=/[−-]?\d+\s*[≤<]\s*x\s*[≤<]\s*[−-]?\d+/.exec(q.prompt);
    const b=/B = \{([^}]+)\}/.exec(q.prompt);
    if(!b)return "?";
    if(!m){
      const a=/A = \{([^}]+)\}/.exec(q.prompt),c=/C = \{([^}]+)\}/.exec(q.prompt);
      if(!a||!c||!q.prompt.includes("∩"))return "?";
      return numeric(f("multiply",elems(a[1]).length,elems(b[1]).filter(e=>elems(c[1]).includes(e)).length));
    }
    const [lo,hi]=ns(m[0]);const extra=Number(m[0].includes("≤ x"))-Number(m[0].includes("x <"));
    return numeric(f("multiply",f("add",f("subtract",hi,lo),extra),elems(b[1]).length));
  },
  aorange: (_p,f,q) => {
    const p=poly(/f\(x\) = (.+?)\./.exec(q.prompt)?.[1]??"");
    const [c,b,a]=p;if(!a)return "?";
    const x=f("divide",-b,f("multiply",2,a)), y=add(f,[f("multiply",a,f("multiply",x,x)),f("multiply",b,x),c]);
    return a>0?`[${numeric(y)}, ∞)`:`(−∞, ${numeric(y)}]`;
  },
  aodom: (_p,f,q) => {
    const m=/√\(([^)]+)\)/.exec(q.prompt);if(!m)return "?";
    const [b,a,c]=poly(m[1]);if(c){
      const roots=quadratic(c,a,b,f);
      if(!roots)return "?";
      const [l,r]=roots;
      return c>0?`(−∞, ${l}] ∪ [${r}, ∞)`:`[${l}, ${r}]`;
    }
    if(!a)return "?";
    const x=f("divide",-b,a);
    return a>0?`[${numeric(x)}, ∞)`:`(−∞, ${numeric(x)}]`;
  },
  apinvf: (_p,_f,q,miss) => {
    const m=rationalFn.exec(q.prompt);if(!m)return "?";
    const [b,a]=poly(m[1]??m[2]),[d,c]=poly(m[3]??m[4]);if(!c)return "?";
    return `(${lin(miss("inverseCrossSign")?d:-d,b)})/(${lin(c,-a)})`;
  },
  apinvv: (_p,f,q) => {
    const m=rationalFn.exec(q.prompt),t=/Find f⁻¹\(([−-]?\d+(?:\/\d+)?)\)/.exec(q.prompt);
    if(!m||!t)return "?";
    const [b,a]=poly(m[1]??m[2]),[d,c]=poly(m[3]??m[4]),y=val(t[1]);
    return numeric(f("divide",f("subtract",b,f("multiply",d,y)),f("subtract",f("multiply",c,y),a)));
  },
  alcompx: (_p,f,q) => {
    const m=/f\(x\) = (.+?) and g\(x\) = (.+?)\. Find \(([fg]) ∘ ([fg])\)\(x\)/.exec(q.prompt);if(!m)return "?";
    const [d,c]=poly(m[m[3]==="f"?1:2]),[b,a]=poly(m[m[4]==="f"?1:2]);
    return lin(f("multiply",c,a),f("add",f("multiply",c,b),d));
  },
  anweek: (_p,f,q,miss) => {
    const days=["Sunday","Monday","Tuesday","Wednesday","Thursday","Friday","Saturday"], start=days.findIndex(d=>q.prompt.includes("Today is "+d)),[n]=ns(q.prompt);
    return days[f("add",start,miss("countToday")?n-1:n)%7]??"?";
  },
  ancong: (_p,f,q) => {
    const [a,b,n]=ns(q.prompt); if(!n||n>1000)return "?";
    const xs=range(n,0).filter(x=>f("subtract",f("multiply",a,x),b)%n===0);return xs.length===1?numeric(xs[0]):"?";
  },
  agfta: (_p,f,q) => {
    const m=/^\d+ = ([\d ×]+) and \d+ = ([\d ×]+)\./.exec(q.prompt);
    if(!m)return "?";
    const [a,b]=m.slice(1).map(ns), vals=[...new Set([...a,...b])];
    const lcm=q.prompt.includes("LCM");
    return numeric(product(f,vals.flatMap(x=>Array((lcm?Math.max:Math.min)(a.filter(y=>y===x).length,b.filter(y=>y===x).length)).fill(x))));
  },
  aeeuc:euclid, agediv:euclid,
  auapln: (_p,f,q,miss) => {
    const m=/line y = (.+?)\./.exec(q.prompt);
    if(!m)return "?";const [b,a]=poly(m[1]);return pack([miss("apIntercept")?b:f("add",a,b),a]);
  },
  aogpinf:geometric,aogpcv:geometric,
  aogpuse: (_p,f,q) => {
    const bounce=/height of (\d+) m.*rises to (\d+\/\d+)/.exec(q.prompt);
    if(bounce){const h=+bounce[1],r=val(bounce[2]);return numeric(f("add",h,f("divide",product(f,[2,h,r]),f("subtract",1,r))));}
    const rec=/(\d+)\.\d+….*block (\d+) repeat/.exec(q.prompt);
    return rec?numeric(f("add",+rec[1],f("divide",+rec[2],10**rec[2].length-1))):"?";
  },
  alsumr:seriesTerms, alsump:seriesTerms, alsum:seriesTerms,
  al3sys: (_p,f,q) => {
    const s=solveSystem(lines(q.prompt),f);
    return s?pack(s):"?";
  },
  alsysw: (_p,f,q) => {
    const [a,b,c,d,e,g]=ns(q.prompt),s=solveSystem([[a,b,0,c],[d,e,0,g]],f);
    return s?pack(s):"?";
  },
  alsysx: (_p,f,q) => {
    const m=/goes (\d+) km downstream in (\d+) hours?, and (\d+) km upstream in (\d+) hours?/.exec(q.prompt);
    if(!m)return "?";
    const down=f("divide",+m[1],+m[2]),up=f("divide",+m[3],+m[4]);
    return pack([f("divide",f("add",down,up),2),f("divide",f("subtract",down,up),2)]);
  },
  ahwork: (_p,f,q) => {
    const [a,b]=ns(q.prompt);
    return numeric(f("divide",1,f("add",f("divide",1,a),f("divide",1,b))));
  },
  alchord: (_p,f,q) => {
    const [first,second]=ns(q.prompt);
    const chord=q.prompt.startsWith("A chord of length");
    const h=chord?f("divide",first,2):second;
    const r=chord?second:first;
    const v=f("subtract",f("multiply",r,r),f("multiply",h,h));
    return surd(chord?Math.sqrt(v):f("multiply",2,Math.sqrt(v)),[v]);
  },
  amtlen: (_p,f,q) => {
    const [d,r]=ns(q.prompt),v=f("subtract",f("multiply",d,d),f("multiply",r,r));
    return surd(Math.sqrt(v),[v]);
  },
  ambpt: (_p,f,q,miss) => {
    const nums=Object.fromEntries([...q.prompt.matchAll(/(AD|DB|AE|EC|AB|AC) = (\d+(?:\.\d+)?) cm/g)].map(m=>[m[1],+m[2]]));
    if(/Find EC/.test(q.prompt))return numeric(f("divide",f("multiply",miss("bptWholeSegment")?f("add",nums.AD,nums.DB):nums.DB,nums.AE),nums.AD));
    if(/Find DB/.test(q.prompt))return numeric(f("divide",f("multiply",nums.AD,nums.EC),nums.AE));
    if(/Find AE/.test(q.prompt))return numeric(f("divide",f("multiply",nums.AD,nums.EC),nums.DB));
    return "?";
  },
  amsarea: (_p,f,q,miss) => {
    const [a,b,c]=ns(q.prompt),linear=miss("areaVsLength");
    if(/sides are in the ratio/.test(q.prompt))return numeric(f("divide",f("multiply",c,linear?b:square(b,f)),linear?a:square(a,f)));
    const k=f("divide",b,a);return numeric(f("multiply",c,linear?k:Math.sqrt(k)));
  },
  amabis: (_p,f,q) => {
    const [a,b,c]=ns(q.prompt);
    return numeric(q.prompt.includes("Find BD")?f("divide",f("multiply",a,c),f("add",a,b)):f("divide",f("multiply",b,c),a));
  },
  amtquad: (_p,f,q,miss) => {
    const [a,b,c]=ns(q.prompt);
    if(q.prompt.includes("quadrilateral"))return numeric(f("subtract",f("add",a,c),b));
    const s=f("divide",add(f,[a,b,c]),2);
    return numeric(miss("tangentSemiperimeter")?s:f("subtract",s,q.prompt.includes("Find AF")?b:q.prompt.includes("Find BD")?c:a));
  },
  amtang: (_p,f,q) => {
    const [a]=ns(q.prompt);
    if(q.prompt.includes("∠APB =")&&q.prompt.includes("∠OAB"))return numeric(f("subtract",90,f("divide",f("subtract",180,a),2)));
    if(q.prompt.includes("∠APB =")&&q.prompt.includes("∠AOB"))return numeric(f("subtract",180,a));
    if(q.prompt.includes("∠AOB =")&&q.prompt.includes("∠APB"))return numeric(f("subtract",180,a));
    if(q.prompt.includes("∠BAT =")&&q.prompt.includes("Find ∠ACB"))return numeric(a);
    return "?";
  },
  alcoll: (_p,f,q) => {
    const m=[...q.prompt.matchAll(/\(([−-]?\d+|k), ([−-]?\d+|k)\)/g)];
    if(m.length!==3||m[3])return "?";
    const [[,x1,y1],[,x2,y2],[,x3,y3]]=m;
    const dx=f("subtract",num(x2),num(x1)),dy=f("subtract",num(y2),num(y1));
    return numeric(y3==="k"?f("add",num(y1),f("divide",f("multiply",dy,f("subtract",num(x3),num(x1))),dx))
      : f("add",num(x1),f("divide",f("multiply",dx,f("subtract",num(y3),num(y1))),dy)));
  },
  alquad: (_p,f,q) => {
    const pts=tupleOf(q.prompt);
    if(pts.length!==4)return "?";
    return numeric(f("divide",Math.abs(add(f,pts.map(([x,y],i)=>{const [u,v]=pts[(i+1)%4];return f("subtract",f("multiply",x,v),f("multiply",y,u));}))),2));
  },
  aurat: (_p,f,q) => {
    const pts=tupleOf(q.prompt);
    if(pts.length===2&&/[xy]-axis/.test(q.prompt)){
      const i=q.prompt.includes("x-axis")?1:0;
      const a=Math.abs(pts[0][i]),b=Math.abs(pts[1][i]),g=gcd(a,b);
      return `${a/g}:${b/g}`;
    }
    const [P,A,B]=pts;if(!A||!B||!P)return "?";
    const i=A[0]===B[0]?1:0, a=Math.abs(f("subtract",P[i],A[i])),b=Math.abs(f("subtract",B[i],P[i])),g=gcd(a,b);
    return `${a/g}:${b/g}`;
  },
  asline: (_p,f,q,miss) => {
    const [a,b]=tupleOf(q.prompt);if(!a||!b)return "?";
    const dy=f("subtract",b[1],a[1]), dx=f("subtract",b[0],a[0]);
    const m=miss("straightLineReciprocal")?f("divide",dx,dy):f("divide",dy,dx);
    return lin(m,f("subtract",a[1],f("multiply",m,a[0])));
  },
  ancomp: (_p,f,q) => {
    const amounts=[...q.prompt.matchAll(/\d+\/\d+/g)].map(x=>val(x[0]));
    return amounts.length?numeric(f("subtract",1,add(f,amounts))):"?";
  },
  anunion: (_p,f,q) => {
    const [a,b,c]=[...q.prompt.matchAll(/\d+\/\d+/g)].map(x=>val(x[0]));
    return numeric(f("subtract",f("add",a,b),c));
  },
  asadd3: (_p,f,q) => {
    const xs=[...q.prompt.matchAll(/\d+\/\d+/g)].map(x=>val(x[0]));
    if(xs.length!==7)return "?";
    const [u,v]=[add(f,xs.slice(0,3)),add(f,xs.slice(3,6))];
    if(q.prompt.includes("exactly one"))return numeric(f("add",f("subtract",u,f("multiply",2,v)),f("multiply",3,xs[6])));
    if(q.prompt.includes("exactly two"))return numeric(f("subtract",v,f("multiply",3,xs[6])));
    return numeric(f("add",f("subtract",u,v),xs[6]));
  },
  atsd: (_p,f,q) => {
    const a=ns(q.prompt);if(a.length<2)return "?";
    // Population variance as (nΣx² − (Σx)²)/n², kept integer until the last step.
    const n=a.length, s=add(f,a), sq=add(f,a.map(x=>f("multiply",x,x)));
    const v=f("subtract",f("multiply",n,sq),f("multiply",s,s));
    return surd(f("divide",Math.sqrt(v),n),[v]);
  },
  atgvar: (_p,f,q) => {
    const table=q.figure as {type?:string;rows?:string[][]}|undefined; if(table?.type!=="table"||!table.rows?.length)return "?";
    const rows=table.rows.map(([x,n])=>[...x.split("–").map(num),num(n)]);
    const mid=([lo,hi]:number[])=>f("divide",f("add",lo,hi),2);
    const center=mid(rows[Math.floor(rows.length/2)]),bin=f("subtract",rows[0][1],rows[0][0]);
    const coded=q.prompt.includes("Σfu²");
    return numeric(add(f,rows.map(r=>{const d=f("subtract",mid(r),center),u=coded?f("divide",d,bin):d;return f("multiply",r[2],f("multiply",u,u));})));
  },
} satisfies Record<string,Worker>);

function quadratic(a:number,b:number,c:number,f:Arith): string[]|null {
  if(!a||![a,b,c].every(Number.isFinite))return null;
  const d=f("subtract",f("multiply",b,b),product(f,[4,a,c])), denominator=f("multiply",2,a);
  if(d<0||!denominator)return null;
  const r=Math.sqrt(d);
  if(Number.isInteger(r))return [f("divide",f("subtract",-b,r),denominator),f("divide",f("add",-b,r),denominator)].sort((x,y)=>x-y).map(numeric);
  const signs=denominator>0?["−","+"]:["+","−"];
  return signs.map(sign=>`(${-b}${sign}√${d})/${denominator}`);
}
const quadRoot:Worker=(_p,f,q,miss)=>{
  const expr=/(?:Solve |p\(x\) = )(.+?) (?:= 0|by factorising)/.exec(q.prompt)?.[1];
  if(!expr)return "?";
  const [c,b,a]=poly(expr), roots=quadratic(a,b,c,f);return roots ? (miss("quadraticPlusOnly") ? roots.at(-1)! : roots.join(", ")) : "?";
};
const eventOn = (text:string)=>(x:number)=>{
  const m=/(?:multiple of|divisible by) (\d+)/.exec(text);
  if(m)return (x%+m[1]===0)!==/\bnot\b/.test(text);
  const at=/(\d+) or (more|less)/.exec(text);
  if(at)return at[2]==="more"?x>=+at[1]:x<=+at[1];
  const cmp=/(?:greater|less) than (\d+)/.exec(text);
  if(cmp)return /greater/.test(cmp[0])?x>+cmp[1]:x<+cmp[1];
  const equals=/(?:equal to|is|by) (\d+)\b/.exec(text);
  if(equals)return x===+equals[1];
  if(/odd/.test(text))return x%2===1;
  if(/even/.test(text))return x%2===0;
  if(/prime/.test(text))return x>1&&!range(Math.floor(Math.sqrt(x))-1,2).some(k=>x%k===0);
  return false;
};
const dice:Worker=(_p,f,q,miss)=>{
  const bounds=[...q.prompt.matchAll(/(?:numbered|gives a number) from? ?1 to (\d+)|numbered 1 to (\d+)/g)].map(m=>+(m[1]??m[2]));
  const [a,b=a]=bounds;
  const diceOnly=q.prompt.includes("Two fair dice");
  const n=diceOnly?6:a,m=diceOnly||q.prompt.includes("ordinary die")?6:b;
  if(!n||!m||n>100||m>100)return "?";
  const target=q.prompt.split("probability that").at(-1)??"",strict=miss("probabilityStrict");
  const test=eventOn(strict?target.replace(/(\d+) or more/,"greater than $1").replace(/(\d+) or less/,"less than $1"):target);
  const op=target.includes("product")?"multiply":target.includes("differ")?"subtract":target.includes("sum")||target.includes("total")?"add":null;
  if(!op)return "?";
  const count=range(n).reduce((z,i)=>f("add",z,range(m).filter(j=>{
    const v=f(op,i,j);return test(op==="subtract"?Math.abs(v):v);
  }).length),0);
  return numeric(f("divide",count,f("multiply",n,m)));
};

Object.assign(additionalWorkers,{
  quad:quadRoot, auqsplit:quadRoot, auqf:quadRoot, ajzero:quadRoot,
  aldisk:(_p,f,q)=>{
    const t=/equation (.+?) = 0/.exec(q.prompt)?.[1];
    if(!t)return "?";
    if(t.endsWith("+ k")){
      const [,b,a]=poly(t.replace(/ \+ k$/,""));
      return numeric(f("divide",f("multiply",b,b),f("multiply",4,a)));
    }
    if(t.includes("kx²")){
      const [c,b]=poly(t.replace(/^[−-]?\d*kx²/,""));
      return numeric(f("divide",f("multiply",b,b),f("multiply",4,c)));
    }
    if(t.includes("kx")){
      const [c,,a]=poly(t.replace(/\s[+−-]\s*kx/,""));
      const root=Math.sqrt(product(f,[4,a,c]));
      return /positive/.test(q.prompt)?numeric(root):/negative/.test(q.prompt)?numeric(-root):numeric(root);
    }
    return "?";
  },
  alsym:(_p,f,q)=>{
    const expr=/p\(x\) = (.+?)\./.exec(q.prompt)?.[1];
    if(!expr)return "?";
    const [c,b,a]=poly(expr),s=f("divide",-b,a),p=f("divide",c,a);
    if(q.prompt.includes("α² + β²"))return numeric(f("subtract",f("multiply",s,s),f("multiply",2,p)));
    if(q.prompt.includes("1/α + 1/β"))return numeric(f("divide",s,p));
    if(q.prompt.includes("α/β + β/α"))return numeric(f("divide",f("subtract",f("multiply",s,s),f("multiply",2,p)),p));
    return "?";
  },
  alform:(_p,f,q)=>{
    const pair=/zeros are (.+) and (.+)\./.exec(q.prompt);if(!pair)return "?";
    const m=/([−-]?\d+) \+ √(\d+)/.exec(pair[1]);
    if(m){
      const a=num(m[1]),b=+m[2];
      const k=f("multiply",-2,a),c=f("subtract",f("multiply",a,a),b);
      return polynomial([c,k,1]);
    }
    const a=val(pair[1]),b=val(pair[2]);
    return polynomial([f("multiply",a,b),-f("add",a,b),1]);
  },
  avprop:(_p,f,q)=>{
    const [a,b,c,d]=ns(q.prompt),yes=close(f("multiply",a,d),f("multiply",b,c));
    return option(q.options,o=>yes?/^yes/i.test(o):/^no/i.test(o));
  },
  ahconv:(_p,f,q,miss)=>{
    const xs=ns(q.prompt).slice(0,3).sort((a,b)=>a-b);
    if(xs.length<3)return "?";const [a,b,c]=xs;
    const yes=miss("squareBothSidesAddLengths")?close(f("add",a,b),c):close(f("add",f("multiply",a,a),f("multiply",b,b)),f("multiply",c,c));
    return option(q.options,o=>yes?/^yes/i.test(o):/^no/i.test(o));
  },
  ahgen:(_p,f,q,miss)=>{
    const m=/Take m = (\d+) and n = (\d+)/.exec(q.prompt);
    if(!m){
      const even=/contains (\d+) as its even member/.exec(q.prompt);
      if(!even)return "?"; const h=f("divide",+even[1],2);
      return numeric(f((q.prompt.includes("largest number")!==miss("tripleSwapLegHyp"))?"add":"subtract",square(h,f),1));
    }
    const a=+m[1],b=+m[2];
    if(/What is 2mn/.test(q.prompt))return numeric(miss("tripleSwapLegHyp")?f("add",square(a,f),square(b,f)):product(f,[2,a,b]));
    if(/What is m² − n²/.test(q.prompt))return numeric(f("subtract",f("multiply",a,a),f("multiply",b,b)));
    if(/What is m² \+ n²/.test(q.prompt))return numeric(f("add",f("multiply",a,a),f("multiply",b,b)));
    return "?";
  },
  ancardn:(_p,f,q)=>{
    const m=/Cards numbered (\d+) to (\d+)/.exec(q.prompt);
    if(!m||+m[2]>200)return "?";
    const n=f("add",f("subtract",+m[2],+m[1]),1);
    return numeric(f("divide",range(n,+m[1]).filter(eventOn(q.prompt.split("probability").at(-1)??"")).length,n));
  },
  andice:dice, akdice:dice,
  atcv:(_p,f,q)=>{
    const [a,b,c,d]=ns(q.prompt);
    const v=f("divide",b,a),w=f("divide",d,c),names=[...q.prompt.matchAll(/(\w+)'s (?:cricket )?scores/g)].map(m=>m[1]);
    return option(q.options,o=>close(v,w)?/same|equally/.test(o):o.startsWith(names[v<w?0:1]??"??"));
  }
} satisfies Record<string,Worker>);

const cube=(r:number,f:Arith)=>product(f,[r,r,r]);
const square=(r:number,f:Arith)=>f("multiply",r,r);
/** Keep 22/7 as an operation, so the learner can make a real non-whole-division slip. */
const timesPi=(r:number,prompt:string,f:Arith)=>prompt.includes("π = 22/7")?f("divide",f("multiply",r,22),7)
  :prompt.includes("π = 3.14")?f("multiply",r,3.14):r;
const rationalFactors=(s:string,f:Arith) => {
  const [c,b,a]=poly(s);
  if (!a) return b===1?[-c]:null;
  const d=f("subtract",square(b,f),product(f,[4,a,c]));
  if(d<0||!Number.isInteger(Math.sqrt(d)))return null;
  return [-1,1].map(k=>f("divide",f("add",-b,k*Math.sqrt(d)),f("multiply",2,a)));
};
const factorText=(roots:number[])=>roots.map(x=>`(x ${x>0?"−":"+"} ${numeric(Math.abs(x))})`).join("");
const cancel=(a:number[],b:number[])=>{
  const left=a.slice(),right=b.slice();
  for(let i=left.length-1;i>=0;i--){
    const j=right.findIndex(r=>close(r,left[i]));if(j>=0){right.splice(j,1);left.splice(i,1);}
  }
  return [left,right] as const;
};
const rational:Worker=(_p,f,q,miss)=>{
  const m=/\(([^)]+)\)\s*\/\s*\(([^)]+)\)(?:\s*([÷×])\s*\(([^)]+)\)\s*\/\s*\(([^)]+)\))?/.exec(q.prompt);
  if(!m){
    const n=/([−-]?\d+)\/\(([^)]+)\) ([+−]) (\d+)\/\(([^)]+)\)/.exec(q.prompt);
    if(!n)return "?";const [b]=poly(n[2]),[d]=poly(n[5]),op=n[3]==="−"?"subtract":"add";
    return pack([f(op,num(n[1]),+n[4]),f(op,f("multiply",num(n[1]),d),f("multiply",+n[4],b))]);
  }
  const rootsB=rationalFactors(m[2],f);
  if(!rootsB)return "?";
  if(q.prompt.includes("not defined"))return rootsB.map(numeric).join(", ");
  const rootsA=rationalFactors(m[1],f);if(!rootsA)return "?";
  if(m[3]){
    const c=rationalFactors(m[4],f),d=rationalFactors(m[5],f);if(!c||!d)return "?";
    rootsA.push(...(m[3]==="÷"?d:c));rootsB.push(...(m[3]==="÷"?c:d));
  }
  const [a,b]=cancel(rootsA,rootsB);
  if(a.length!==1||b.length!==1)return "?";
  const n=miss("cancelNumerator")?(rootsA.find(x=>!close(x,a[0]))??a[0]):a[0];
  return pack([-n,-b[0]]);
};
const linearClassification:Worker=(_p,f,q,miss)=>{
  const rows=lines(q.prompt);
  const n=rows.length;if(n!==2&&n!==3)return "?";
  const m=rows.map(r=>[...r.slice(0,n),r[3]]);let rank=0;
  for(let j=0;j<n;j++){
    const i=m.findIndex((r,k)=>k>=rank&&Math.abs(r[j])>1e-9);
    if(i<0)continue;
    [m[i],m[rank]]=[m[rank],m[i]];
    for(let k=rank+1;k<n;k++){
      if(Math.abs(m[k][j])<1e-9)continue;
      // Fraction-free elimination, so a legitimate intermediate quotient need not be rounded.
      const left=m[rank][j],right=m[k][j];
      m[k]=m[k].map((v,h)=>f("subtract",f("multiply",v,left),f("multiply",m[rank][h],right)));
    }
    rank++;
  }
  const no=!miss("sameCoefficientsMeansSameLine")&&m.slice(rank).some(r=>Math.abs(r[n])>1e-9);
  const label=no?/no solution|inconsistent/i:rank===n?/unique|one solution/i:/infinitely|infinite/i;
  return option(q.options,o=>label.test(o));
};
Object.assign(additionalWorkers,{
  aqonto:(_p,f,q,miss)=>{
    const m=/f: (.+?) → (.+?) is given by f\(x\) = (.+?)\. Which/.exec(q.prompt);
    if(!m)return "?";
    const [,domain,range,expr]=m, abs=expr.startsWith("|"),[c,b,a,cubic]=poly(expr.replace(/\|/g,""));
    if(!abs&&![a,b,cubic].some(Boolean))return "?";
    const isReal=domain==="ℝ", injective=!(abs||a);
    let onto=false;
    if(isReal&&(abs||a)){
      const v=abs?0:f("subtract",c,f("divide",square(b,f),f("multiply",4,a)));
      const bound=/^[[(]([−-]?\d+(?:\/\d+)?), ∞\)$/.exec(range);
      if(a>=0&&(abs||a>0))onto=!!bound&&close(val(bound[1]),v);
    } else if(isReal)onto=range==="ℝ";
    else onto=domain===range&&(domain==="ℤ"?Math.abs(b)===1: b===1&&c===0)&&!a&&!abs;
    if(miss("ontoOnlySome")) onto=true;
    if(miss("ontoDecreasing")&&(cubic<0||(!cubic&&b<0&&!a)))onto=false;
    if(miss("ontoNeedsInjective")&&!injective) onto=false;
    return option(q.options,o=>injective?(onto?o.startsWith("one-one and"):o.startsWith("one-one but")):(onto?o.startsWith("onto but"):o.startsWith("neither")));
  },
  alpsq:(_p,f,q)=>{
    const expr=/square root of (.+?)\./.exec(q.prompt)?.[1];if(!expr)return "?";
    const [, , r,s,t]=poly(expr),a=Math.sqrt(t);if(!a)return "?";
    const denom=f("multiply",2,a),b=f("divide",s,denom),c=f("divide",f("subtract",r,square(b,f)),denom);
    return polynomial([c,b,a]);
  },
  alratl:rational, alrop:rational, alratx:rational,
  algcd:(_p,f,q)=>{
    const m=/GCD of (.+?) and (.+?)\./.exec(q.prompt);if(!m)return "?";
    const a=rationalFactors(m[1],f),b=rationalFactors(m[2],f);
    if(!a||!b)return "?";return factorText(a.filter(x=>b.some(y=>close(x,y))))||"1";
  },
  allcm:(_p,f,q)=>{
    const m=/LCM of (.+?) and (.+?)\./.exec(q.prompt);if(!m)return "?";
    const a=rationalFactors(m[1],f),b=rationalFactors(m[2],f);
    if(!a||!b)return "?";return factorText([...a,...cancel(b,a)[0]]);
  },
  alcons:linearClassification,al3cons:linearClassification,
  alkcase:(_p,f,q,miss)=>{
    const m=/equations (.+?) = ([−-]?\d+) and (.+?) = k/.exec(q.prompt);
    if(!m)return "?";const [a,b]=xy(m[1]),[c,d]=xy(m[3]);
    return numeric(miss("infiniteSameVariable")?num(m[2]):f("multiply",num(m[2]),a?f("divide",c,a):f("divide",d,b)));
  },
  alqline:(_p,f,q,miss)=>{
    const m=/To solve (.+?) = 0/.exec(q.prompt); if(!m)return "?";
    const [c,b]=poly(m[1]),sign=miss("graphSign")?1:-1;
    return option(q.options,o=>{const [d,a]=poly(o.replace(/^y = /,""));return a===f("multiply",sign,b)&&d===f("multiply",sign,c);});
  },
  alqtab:(_p,_f,q,miss)=>{
    const t=q.figure as {type?:string;head?:string[];rows?:string[][]}|undefined,m=/Use it to solve .+? = ([−-]?\d+)\./.exec(q.prompt);
    if(!m||t?.type!=="table"||!t.head||!t.rows?.[0])return "?";
    let matches=t.rows[0].flatMap((y,i)=>num(y)===num(m[1])?[t.head![i]]:[]);
    if(miss("readOneRoot"))matches=matches.slice(0,1);
    return matches.join(", ");
  },
  ahcomp:(_p,f,q)=>{
    const [a,b,c,d,e]=ns(q.prompt);
    return numeric(f("divide",product(f,q.prompt.includes("weavers")?[a,c,e]:[a,b,c]),product(f,q.prompt.includes("weavers")?[b,d]:[d,e])));
  },
  apmcost:(_p,f,q)=>{
    const matrices=[...q.prompt.matchAll(/\[\[(.+?)\]\]/g)].map(m=>m[1].split(/\],\s*\[/).map(ns));
    const [a,b]=matrices;
    if(!a||!b||!a.every(r=>r.length===b.length))return "?";
    const rows=a.map(r=>b[0].map((_,j)=>numeric(add(f,r.map((x,k)=>f("multiply",x,b[k][j]))))));
    return `[${rows.map(r=>`[${r.join(", ")}]`).join(", ")}]`;
  },
  ammen:(_p,f,q,miss)=>{
    const ratios=[...q.prompt.matchAll(/= (\d+) : (\d+)/g)].map(m=>[+m[1],+m[2]]);
    if(ratios.length!==3)return "?";
    const [a,b,c]=ratios;
    const same=miss("cevaAddRatios")?close(add(f,ratios.map(([x,y])=>f("divide",x,y))),1)
      : close(product(f,[a[0],b[0],miss("cevaInverse")?c[1]:c[0]]),product(f,[a[1],b[1],c[1]]));
    const want=q.prompt.includes("BC extended")?"collinear":"concurrent";
    return option(q.options,o=>same?(o.includes(want)||(o.includes("meet at one point")||o.includes("lie on one straight line")))&&!o.includes("not"): /do not|not collinear|not lie on one straight line/.test(o));
  },
  amceva:(_p,f,q,miss)=>{
    const rs=[...q.prompt.matchAll(/= (\d+) : (\d+)/g)].map(m=>[+m[1],+m[2]]);
    if(rs.length!==2||!q.prompt.includes("Find AF : FB"))return "?";
    const [u,v]=rs,a=f("multiply",u[1],v[1]),b=f("multiply",u[0],v[0]),g=gcd(a,b);
    return miss("cevaInverse")?`${b/g}:${a/g}`:`${a/g}:${b/g}`;
  },
  ambptc:(_p,f,q,miss)=>{
    if(miss("triangleCannotTell"))return option(q.options,o=>o.includes("cannot be decided"));
    const [a,b,c,d]=ns(q.prompt),sw=miss("flipRatio"),sameGap=miss("sameDifference");
    const yes=sameGap?close(f("subtract",a,b),f("subtract",c,d)):close(f("multiply",a,sw?c:d),f("multiply",b,sw?d:c));
    return option(q.options,o=>yes?/DE ∥ BC|AD bisects/.test(o):/is not parallel|does not bisect/.test(o));
  },
  amcrit:(_p,_f,q,miss)=>{
    const angles=[...q.prompt.matchAll(/∠([ABC]) = ∠[PQR] = (\d+)°/g)],sides=[...q.prompt.matchAll(/(?<![∠A-Z])([ABC]{2}) = [PQR]{2} = \d+(?:\.\d+)? cm/g)];
    let rule="";
    if(angles.length===2&&sides.length===1){
      rule=angles.every(m=>sides[0][1].includes(m[1]))?"ASA":"AAS";
      if(miss("triangleAnglePlacement"))rule=rule==="ASA"?"AAS":"ASA";
    } else if(sides.length===3)rule="SSS";
    else if(angles.length===1&&sides.length===2){
      if(sides.every(m=>m[1].includes(angles[0][1]))) rule="SAS";
      else if(angles[0][2]==="90") rule="RHS";
      else rule="None of these: the facts are not enough";
      if(miss("triangleNonincluded"))rule="SAS";
    } else if(angles.length===3)rule=miss("triangleAnglePlacement")?"ASA":"None of these: the facts are not enough";
    return option(q.options,o=>o===rule);
  },
  amshell:(_p,f,q,miss)=>{
    const [r,R]=ns(q.prompt);
    if(q.prompt.includes("surface area"))return numeric(f("add",f("multiply",2,f("add",square(R,f),square(r,f))),f("subtract",square(R,f),square(r,f))));
    const diff=miss("shellWhole")?cube(R,f):f("subtract",cube(R,f),cube(r,f));
    return numeric(f("divide",f("multiply",q.prompt.includes("hemispherical")?2:4,diff),3));
  },
  aicyls:(_p,f,q)=>{
    const [r,h]=ns(q.prompt);
    return numeric(timesPi(product(f,[2,r,q.prompt.includes("total surface")?f("add",r,h):h]),q.prompt,f));
  },
  aihollow:(_p,f,q)=>{
    const [h,R,r]=ns(q.prompt);
    const v=q.prompt.includes("volume")?f("multiply",h,f("subtract",square(R,f),square(r,f))):product(f,[2,h,f("add",R,r)]);
    return numeric(timesPi(v,q.prompt,f));
  },
  amcone:(_p,f,q)=>{
    const [r,h]=ns(q.prompt),side=Math.sqrt(f("add",square(r,f),square(h,f)));
    if(q.prompt.includes("find its total surface"))return numeric(timesPi(f("multiply",r,f("add",r,side)),q.prompt,f));
    if(q.prompt.includes("find its curved surface"))return numeric(timesPi(f("multiply",r,side),q.prompt,f));
    return numeric(side);
  },
  amconev:(_p,f,q)=>{
    const [r,L]=ns(q.prompt),h=q.prompt.includes("slant height")?Math.sqrt(f("subtract",square(L,f),square(r,f))):L;
    return numeric(f("divide",timesPi(f("multiply",square(r,f),h),q.prompt,f),3));
  },
  amrecast:(_p,f,q,miss)=>{
    const [a,b,c,d]=ns(q.prompt);
    if(q.prompt.includes("sphere")&&q.prompt.includes("spheres"))return numeric(miss("recastLength")?f("divide",a,b):f("divide",cube(a,f),cube(b,f)));
    if(q.prompt.includes("cylinder")&&q.prompt.includes("cones"))return numeric(miss("recastLength")?f("divide",a,c):f("divide",product(f,[3,a,a,b]),product(f,[c,c,d])));
    return "?";
  },
  amcube:(_p,f,q)=>{
    const cubeEdge=/cube of edge (\d+(?:\.\d+)?)/.exec(q.prompt), rad=/radius (\d+(?:\.\d+)?)/.exec(q.prompt), h=/height (\d+(?:\.\d+)?)/.exec(q.prompt);
    if(!cubeEdge||!rad)return "?";
    const a=+cubeEdge[1],r=+rad[1],top=h?product(f,[r,r,+h[1]]):f("divide",f("multiply",2,cube(r,f)),3);
    return numeric(f(q.prompt.includes("scooped")?"subtract":"add",cube(a,f),timesPi(top,q.prompt,f)));
  },
  aslang:(_p,f,q)=>{
    const m=/lines (.+?) = 0 and (.+?) = 0/.exec(q.prompt);if(!m)return "?";
    const [a,b]=xy(m[1]),[c,d]=xy(m[2]);
    return numeric(Math.abs(f("divide",f("subtract",f("multiply",a,d),f("multiply",c,b)),f("add",f("multiply",a,c),f("multiply",b,d)))));
  },
  asevset:(_p,_f,q,miss)=>{
    const n=/S = \{1, 2, …, (\d+)\}/.exec(q.prompt),m=/A be the event "([^"]+)" and B the event "([^"]+)"/.exec(q.prompt);
    if(!n||!m)return "?";
    const a=eventOn(m[1]),b=eventOn(m[2]);
    const test=q.prompt.includes("neither")?(miss("setNeither")?(x:number)=>!a(x)||!b(x):(x:number)=>!a(x)&&!b(x))
      : q.prompt.includes("A ∪ B")?(x:number)=>a(x)||b(x) : (x:number)=>a(x)&&b(x);
    return range(+n[1]).filter(test).join(", ");
  },
} satisfies Record<string,Worker>);

const setList=(s:string)=>[...s.matchAll(/\{([^}]+)\}/g)].map(m=>elems(m[1]));
const intersections=(a:string[],b:string[])=>a.filter(x=>b.includes(x));
const union=(a:string[],b:string[])=>[...new Set([...a,...b])];
const pairPattern=/\(([^,{}()]+),\s*([^,{}()]+)\)/g;
const readPairs=(s:string)=>[...s.matchAll(pairPattern)].map(m=>m.slice(1,3));
const setSame=(a:string[],b:string[])=>a.length===b.length&&a.every(x=>b.includes(x));
function mulPoly(a:number[],b:number[],f:Arith):number[] {
  const c=Array(a.length+b.length-1).fill(0) as number[];
  a.forEach((x,i)=>b.forEach((y,j)=>{if(x!==0&&y!==0)c[i+j]=f("add",c[i+j],f("multiply",x,y))}));
  return c;
}
const trimmed=(a:number[])=>{
  let i=a.length-1;while(i>0&&Math.abs(a[i])<1e-9)i--;return a.slice(0,i+1);
};
function quotientPoly(a0:number[],b0:number[],f:Arith):number[]|null {
  const a=trimmed(a0),b=trimmed(b0);
  if(!b.length||!b.at(-1)||a.length<b.length)return null;
  const q=Array(a.length-b.length+1).fill(0) as number[];
  for(let i=q.length-1;i>=0;i--){
    const t=q[i]=f("divide",a[i+b.length-1],b.at(-1)!);
    for(let j=0;j<b.length;j++)a[i+j]=f("subtract",a[i+j],f("multiply",t,b[j]));
    // The child keeps the resulting quotient even if a bad subtraction leaves a nonzero remainder.
  }
  return q;
}
const fromTable=(q:Parameters<Worker>[2]):{head:string[];rows:string[][]}|null=>{
  const t=q.figure as {type?:string;head?:string[];rows?:string[][]}|undefined;
  return t?.type==="table"&&t.head&&t.rows?{head:t.head,rows:t.rows}:null;
};
const prop:Worker=(_p,f,q,miss)=>{
  const t=fromTable(q);if(!t||!t.rows.length)return "?";
  const a=t.head.slice(1).map(num), b=t.rows[0].slice(1).map(num);
  if(a.length!==b.length||!a.length)return "?";
  const d=b.map((y,i)=>f("divide",y,a[i])), d0=d[0];
  const direct=miss("proportionOneRow")||d.every(x=>close(x,d0));
  if(q.prompt.includes("vary directly"))return option(q.options,o=>direct?o.startsWith("Yes"):o.startsWith("No"));
  const p=b.map((y,i)=>f("multiply",y,a[i])),inverse=!miss("proportionUsesRatio")&&p.every(x=>close(x,p[0]));
  return option(q.options,o=>o===(direct?"direct proportion":inverse?"inverse proportion":"neither direct nor inverse proportion"));
};

Object.assign(additionalWorkers,{
  aosetlaw:(_p,_f,q,miss)=>{
    const [a,b,c]=setList(q.prompt);if(!a||!b||!c)return "?";
    const intersect=q.prompt.includes("A ∩"),op=intersect!==miss("unionIntersection")?intersections:union;
    return op(a,op(b,c)).join(", ");
  },
  aosetop:(_p,_f,q,miss)=>{
    const end=/U = \{1, 2, 3, …, (\d+)\}/.exec(q.prompt), mods=[...q.prompt.matchAll(/multiple of (\d+)/g)].map(m=>+m[1]);
    const form=/List the elements of (.+?), separated/.exec(q.prompt);
    if(!end||mods.length!==2||!form)return "?";
    const op=form[1], flip=miss("unionIntersection");
    return range(+end[1]).filter(x=>{
      const a=x%mods[0]===0,b=x%mods[1]===0;
      const v=op.includes("−")?a&&!b:op.includes("∩")!==flip?a&&b:a||b;
      return op.includes("′")?!v:v;
    }).join(", ");
  },
  aonlread:(_p,_f,q,miss)=>{
    const t=q.figure as {intervals?:{lo:number|null;hi:number|null;loClosed:boolean;hiClosed:boolean}[]}|undefined;
    if(!t?.intervals?.length)return "?";
    const sw=miss("openClosedEnd");
    return t.intervals.map(x=>`${x.lo!==null&&x.loClosed!==sw?"[":"("}${x.lo??"−∞"}, ${x.hi??"∞"}${x.hi!==null&&x.hiClosed!==sw?"]":")"}`).join(" ∪ ");
  },
  aosetform:(_p,f,q,miss)=>{
    const [a]=setList(q.prompt);if(!a)return "?";
    return option(q.options,o=>{
      const m=/x = n \+ (\d+), n ∈ ℕ and n ([≤<]) (\d+)/.exec(o);
      if(!m)return false;
      const n=+m[3]-Number(m[2]==="<");
      const limit=miss("setBound")?n+1:n;
      return setSame(a,range(limit).map(k=>numeric(f("add",k,+m[1]))));
    });
  },
  aosetcl:(_p,_f,q,miss)=>{
    const p=/Classify the set \{x ∈ (ℕ|ℤ) : x \+ (\d+) = 0/.exec(q.prompt);
    if(p)return option(q.options,o=>(p[1]==="ℤ"||miss("setBound"))?o.includes("singleton"):o.includes("empty"));
    const powers=/A = \{([^}]+)\}.*power set/.exec(q.prompt);
    if(powers){
      const [a,b]=elems(powers[1]),sw=miss("setBound");
      return option(q.options,o=>o.replace(/\s/g,"")===`{∅,{${a}},{${b}}${sw?"":`,{${a},${b}}`}}`);
    }
    const m=/multiple of (\d+) and x ≤ (\d+).*word ([A-Z]+)/.exec(q.prompt);
    if(!m)return "?";const equal=Math.floor(+m[2]/+m[1])===new Set(m[3]).size;
    return option(q.options,o=>equal?(miss("equalSizeSameSet")?o==="A = B":o.endsWith("they are disjoint")):(miss("equalSizeSameSet")?o.endsWith("they are disjoint"):o.includes("not equivalent")));
  },
  aosamp:(_p,_f,q,miss)=>{
    const kind=q.prompt.split("Which set is the event").at(-1)??"",sw=miss("setBound");
    if(q.prompt.includes("Two coins")){
      const set=["HH","HT","TH","TT"].filter(x=>x[sw?1:0]===(kind.includes("head")?"H":"T"));
      return option(q.options,o=>setSame(set,setList(o)[0]??[]));
    }
    const pair=matches((a,b)=>kind.includes("greater")?(sw?a>=b:a>b):kind.includes("less")?(sw?a<=b:a<b):a===b,range(6)).map(([a,b])=>`${a}${b}`);
    return option(q.options,o=>setSame(pair,setList(o)[0]??[]));
  },
  apcartset:(_p,_f,q,miss)=>{
    const pairs=readPairs(q.prompt);if(!pairs.length)return "?";
    const a=/Find the set A/.test(q.prompt);
    return [...new Set(pairs.map(r=>r[a!==miss("cartesianSwap")?0:1]))].join(", ");
  },
  apcartl:(_p,_f,q,miss)=>{
    const [a,b,c]=setList(q.prompt);if(!a||!b)return "?";const sw=miss("cartesianSwap");
    const pairs=a.flatMap(x=>b.flatMap(y=>(c??[""]).map(z=>[...(sw?[y,x]:[x,y]),...(z?[z]:[])].join(","))));
    return option(q.options,o=>setSame(pairs,[...o.matchAll(/\(([^()]+)\)/g)].map(r=>r[1].replace(/\s/g,""))));
  },
  aoisfn:(_p,_f,q,miss)=>{
    const [a]=setList(q.prompt),r=readPairs(q.prompt);if(!a||!r.length)return "?";
    const n=a.map(x=>r.filter(p=>p[0]===x).length);
    const bad=miss("functionEachInput");
    return option(q.options,o=>bad&&new Set(r.map(p=>p[1])).size<r.length?o.includes("same image")
      :n.includes(0)?o.includes("no image"):n.some(x=>x>1)?o.includes("two or more images"):o.startsWith("Yes"));
  },
  aofname:(_p,_f,q,miss)=>{
    const [a,b=a]=setList(q.prompt),pairs=readPairs(q.prompt);if(!b||!pairs.length)return "?";
    const images=new Set(pairs.map(r=>r[1])),one=images.size===pairs.length,onto=miss("functionOnto")?one:images.size===b.length;
    if(q.prompt.includes("f : A → A")){
      const identity=pairs.every(([x,y])=>x===y),constant=images.size===1;
      return option(q.options,o=>identity?o.includes("is the identity"):constant?o.includes("is a constant"):
        one?o.includes("one-one but not the identity"):o.includes("neither constant nor one-one"));
    }
    return option(q.options,o=>o.includes(one?"one-one":"many-one")&&o.includes(onto?"and onto":"and into"));
  },
  aofclass:(_p,f,q,miss)=>{
    const m=/Let f : \[([−-]?\d+), ∞\) → \[([−-]?\d+), ∞\) be given by f\(x\) = (.+?)\./.exec(q.prompt);
    if(!m)return "?";
    const [c,b,a]=poly(m[3]), lo=num(m[1]), expected=num(m[2]),v=a?f("divide",-b,f("multiply",2,a)):0;
    const first=Math.max(lo,v);
    const min=add(f,[f("multiply",a,square(first,f)),f("multiply",b,first),c]),one=!a||lo>=v;
    const onto=miss("functionOnto")?one:close(min,expected);
    return option(q.options,o=>one?(onto?o.includes("one-one and onto"):o.includes("one-one but not")):(onto?o.includes("onto but not one-one"):o.includes("neither")));
  },
  auapc:(_p,f,q)=>{
    const m=/are (.+?), (.+?) and (.+?) \(in this order\)/.exec(q.prompt);if(!m)return "?";
    const [[a,x],[b,y],[c,z]]=m.slice(1).map(t=>poly(t,"k"));
    const n=f("subtract",f("multiply",2,b),f("add",a,c)),d=f("subtract",f("add",x,z),f("multiply",2,y));
    return numeric(f("divide",n,d));
  },
  auapis:(_p,f,q,miss)=>{
    const a=ns(q.prompt),ds=a.slice(1).map((x,i)=>f("subtract",x,a[i]));
    if(!ds.every(x=>close(x,ds[0])))return option(q.options,o=>o.startsWith("Not"));
    const d=miss("apUnsigned")?Math.abs(ds[0]):ds[0];
    return option(q.options,o=>o.startsWith("An AP")&&ns(o)[0]===a[0]&&ns(o)[1]===d);
  },
  almeth:(_p,f,q)=>{
    const [a,b]=lines(q.prompt);
    const m=/multiply \(1\) by ([−-]?\d+) and \(2\) by ([−-]?\d+)/.exec(q.prompt);
    if(!a||!b)return "?";
    if(!m&&q.prompt.includes("by substitution")){
      const k=f("divide",b[1],a[1]),x=f("subtract",b[0],f("multiply",a[0],k)),c=f("subtract",b[3],f("multiply",a[3],k));
      return option(q.options,o=>xy(o)[0]===x&&num(o.split(" = ")[1])===c);
    }
    if(!m)return "?";
    const [u,v]=m.slice(1).map(num), x=f("subtract",f("multiply",u,a[0]),f("multiply",v,b[0])),c=f("subtract",f("multiply",u,a[3]),f("multiply",v,b[3]));
    return option(q.options,o=>xy(o)[0]===x&&num(o.split(" = ")[1])===c);
  },
  algcd3:(_p,f,q)=>{
    const m=/GCD of (.+?), (.+?) and (.+?)\./.exec(q.prompt);
    if(!m)return "?";
    const a=rationalFactors(m[1],f),b=rationalFactors(m[2],f),c=poly(m[3]);
    if(!a||!b||!c.length)return "?";
    return factorText(a.filter(x=>b.some(y=>close(x,y))&&close(c.reduceRight((v,z)=>f("add",f("multiply",v,x),z),0),0)))||"1";
  },
  alglp:(_p,f,q)=>{
    const m=/GCD .+? is (.+?) and their LCM is (.+?)\. If p\(x\) = (.+?),/.exec(q.prompt);
    if(!m){
      const t=/GCD (.+?), and their product is (.+?)\./.exec(q.prompt);
      if(!t)return "?";const d=quotientPoly(poly(t[2]),poly(t[1]),f);return d?polynomial(d):"?";
    }
    const [a,b,c]=m.slice(1).map(x=>trimmed(poly(x)));
    if(!a.length||!b.length||!c.length)return "?";
    const d=quotientPoly(mulPoly(a,b,f),c,f);
    return d?polynomial(d):"?";
  },
  auqstd:(_p,f,q,miss)=>{
    const m=/equation \(([^)]+)\)(?:\(([^)]+)\)|²) = (.+?) in the form/.exec(q.prompt);
    if(!m)return "?";
    const [a,b,c]=[m[1],m[2]??m[1],m[3]].map(m=>poly(m));
    const p=mulPoly(trimmed(a),trimmed(b),f);
    if(miss("quadraticSquareBothOnly"))p[1]=0;
    const v=trimmed(p.map((x,i)=>f("subtract",x,c[i]??0)));
    return option(q.options,o=>v.length!==3?o.startsWith("It is not"):setSame(v.map((x,i)=>`${i}:${x}`),trimmed(poly(o.split(" = ")[0])).map((x,i)=>`${i}:${x}`)));
  },
  auqwp:(_p,f,q,miss)=>{
    const [s,k,t]=ns(q.prompt);
    const r=q.prompt.includes("train")&&q.prompt.includes("hours less")?quadratic(t,f("multiply",k,t),f("multiply",-s,k),f)
      :q.prompt.includes("brother")?quadratic(1,s,-k,f)
      :q.prompt.includes("sum of their squares")?quadratic(2,f("multiply",2,s),f("subtract",square(s,f),k),f):null;
    const answer=r?.find(x=>val(x)>0);
    if(!answer)return "?";
    return miss("pickLargerRoot")?numeric(f("add",val(answer),q.prompt.includes("train")?k:s)):answer;
  },
  ajzchk:(_p,f,q,miss)=>{
    const m=/p\(x\) = (.+?) and found the zeros ([−-]?\d+(?:\/\d+)?) and ([−-]?\d+(?:\/\d+)?)/.exec(q.prompt);
    if(!m)return "?";
    const [c,b,a]=poly(m[1]),x=val(m[2]),y=val(m[3]),s=close(f("add",x,y),f("divide",miss("vietaWrongSign")?b:-b,a)),p=close(f("multiply",x,y),f("divide",c,a));
    return option(q.options,o=>s?(p?o.includes("Both checks hold"):o.includes("product check fails")):(p?o.includes("sum check fails"):o.includes("Both checks fail")));
  },
  alzgr:(_p,_f,q,miss)=>{
    const t=q.figure as {segments?: [[number,number],[number,number]][]}|undefined;
    if(!t?.segments?.length)return "?";
    const cross=new Set<number>(),roots=new Map<number,Set<number>>();
    for(const [[a,b],[c,d]] of t.segments){
      if(b*d<0)cross.add(a+(c-a)*(-b)/(d-b));
      if(!b&&d){if(!roots.has(a))roots.set(a,new Set());roots.get(a)!.add(Math.sign(d));}
      if(!d&&b){if(!roots.has(c))roots.set(c,new Set());roots.get(c)!.add(Math.sign(b));}
    }
    if(miss("countCrossings"))return String(cross.size+[...roots.values()].filter(s=>s.size>1).length);
    return String(cross.size+roots.size);
  },
  aodkr:(_p,f,q)=>{
    const m=/equation (.+?) = 0 has/.exec(q.prompt);if(!m)return "?";
    const t=m[1], kInB=t.includes("kx")&&!t.includes("kx²");
    if(!kInB){
      const [,b,a]=poly(t.replace(/\s[+−]\s*k$/,""));if(!a)return "?";
      const limit=numeric(f("divide",square(b,f),f("multiply",4,a)));
      return `k ${q.prompt.includes("no real")?(a>0?">":"<"):(a>0?"≤":"≥")} ${limit}`;
    }
    const [c,,a]=poly(t.replace(/\s[+−]\s*kx/,""));
    const v=Math.sqrt(product(f,[4,a,c]));
    if(!Number.isFinite(v))return "?";
    const k=surd(v,[4*a*c]);
    return q.prompt.includes("no real")?`−${k} < k < ${k}`:`k ≤ −${k} or k ≥ ${k}`;
  },
  ahvary:prop,avdirv:prop,
  alcvoc:(_p,_f,q,miss)=>{
    let v=q.prompt.includes("one edge to the other")?(q.prompt.includes("centre")?"diameter":"chord")
      :q.prompt.includes("touches")?"tangent":q.prompt.includes("from the centre")?"radius":q.prompt.includes("does not pass through")?"chord":q.prompt.includes("exactly")&&q.prompt.includes("point C")?"centre":"";
    if(v&&miss("circlePart"))v=({diameter:"radius",tangent:"secant",chord:"diameter",radius:"diameter",centre:"radius"} as Record<string,string>)[v];
    return option(q.options,o=>o===`a ${v}`||o===`the ${v}`);
  },
  alangle:(_p,f,q)=>{
    const [a]=ns(q.prompt);
    if(q.prompt.includes("Find ∠AOM"))return numeric(f("subtract",90,a));
    if(q.prompt.includes("∠AOB =")&&(/Find ∠OAB|Find ∠OCD/.test(q.prompt)))return numeric(f("divide",f("subtract",180,a),2));
    if(q.prompt.includes("centre")&&q.prompt.includes("circumference"))return numeric(f("divide",a,2));
    return "?";
  },
  altheo:(_p,_f,q,miss)=>{
    const sameSide=q.prompt.includes("same side of the chord")||q.prompt.includes("its diagonals are drawn"),opposite=q.prompt.includes("cyclic quadrilateral");
    const bad=miss("circleRule");
    if(sameSide)return option(q.options,o=>o.includes("same segment")&&(bad?o.includes("180°"):o.includes("are equal")));
    if(opposite)return option(q.options,o=>bad?o.includes("same segment")&&o.includes("equal"):o.includes("Opposite")&&o.includes("180°"));
    if(q.prompt.includes("diameter")&&q.prompt.includes("90°"))return option(q.options,o=>bad?o.includes("same segment")&&o.includes("equal"):o.includes("semicircle"));
    if(q.prompt.includes("at right angles")&&q.prompt.includes("chord"))return option(q.options,o=>bad?o.includes("Equal chords"):o.includes("bisects the chord"));
    if(q.prompt.includes("centre"))return option(q.options,o=>bad?o.includes("same segment")&&o.includes("equal"):o.includes("centre is twice"));
    return "?";
  },
  amtcount:(_p,_f,q,miss)=>{
    const [r,d]=ns(q.prompt);return String(d<r?0:d===r||miss("tangentCount")?1:2);
  },
  aksarr:(_p,f,q,miss)=>{
    const m=/digits (.+?), using each digit at most once/.exec(q.prompt),wrong=miss("fixedPlaceIgnored");
    if(m){
      const ds=ns(m[1]),min=/greater than (\d+)/.exec(q.prompt),even=q.prompt.includes("must be even");
      return numeric(add(f,ds.map(a=>add(f,ds.filter(b=>wrong||b!==a).map(b=>ds.filter(c=>{
        if(!wrong&&(c===a||c===b))return false;
        const x=add(f,[f("multiply",100,a),f("multiply",10,b),c]);
        return (!min||x>+min[1])&&(!even||x%2===0);
      }).length)))));
    }
    const names=/ways can (.+?) stand/.exec(q.prompt);if(!names)return "?";
    const n=names[1].split(/, | and /).length;
    return numeric(wrong?product(f,range(n)):f("multiply",q.prompt.includes("not stand at either end")?n-2:1,product(f,range(n-1))));
  },
  anvalid:(_p,_f,q,miss)=>{
    const bad=miss("allowNegativeChance");
    if(bad) return option(q.options,o=>close(val(o),0)); // treats 0 as "no chance", not a valid probability
    return option(q.options,o=>val(o)<0||val(o)>1);
  },
  ansure:(_p,_f,q,miss)=>{
    const m=/Cards numbered (\d+) to (\d+)/.exec(q.prompt),t=/Event: "([^"]+)"/.exec(q.prompt);
    if(!t)return "?";
    let n:number,c:number;
    const flip=miss("flipCertain");
    if(m){n=+m[2]-+m[1]+1;const test=eventOn(t[1]);c=range(n,+m[1]).filter(x=>test(x)!==flip).length;}
    else {
      const bag=/(\d+) red and (\d+) blue/.exec(q.prompt);if(!bag)return "?";
      n=+bag[1]+ +bag[2];c=(t[1].includes("red")?+bag[1]:0)+(t[1].includes("blue")?+bag[2]:0);
      if(flip)c=n-c;
      if(c>0&&miss("onlyFavorable"))c=n;
    }
    return option(q.options,o=>c===0?o.includes("impossible"):c===n?o.includes("sure event"):o.includes("neither"));
  },
  asmex:(_p,_f,q,miss)=>{
    const [a,b]=setList(q.prompt),[n]=ns(q.prompt);
    if(!a||!b||!n)return "?";
    const ex=union(a,b).length===n,x=intersections(a,b).length===0;
    const exclusive=miss("overlapAndCoverage")?!ex:x;
    return option(q.options,o=>exclusive?(ex?o.startsWith("both"):o.startsWith("mutually")):(ex?o.startsWith("exhaustive"):o.startsWith("neither")));
  },
  aspar:(_p,f,q)=>{
    const m=/lines (.+?) = 0 and (.+?) = 0/.exec(q.prompt);
    if(!m)return "?";
    const [a,b]=xy(m[1]),[c,d]=xy(m[2]),par=close(f("multiply",a,d),f("multiply",b,c)),perp=close(f("add",f("multiply",a,c),f("multiply",b,d)),0);
    return option(q.options,o=>o===(par?"parallel":perp?"perpendicular":"neither parallel nor perpendicular"));
  },
  asparld:(_p,f,q)=>{
    const m=/lines (.+?) = 0 and (.+?) = 0/.exec(q.prompt);
    if(!m)return "?";
    const [a,b]=xy(m[1]),[c,d]=xy(m[2]),k=a?f("divide",c,a):f("divide",d,b);
    const c1=num(/([+−])\s*(\d+)$/.exec(m[1])?.[0].replace(/\s/g,"")??"0"),c2=num(/([+−])\s*(\d+)$/.exec(m[2])?.[0].replace(/\s/g,"")??"0");
    const sq=f("add",square(a,f),square(b,f));
    return surd(Math.abs(f("divide",f("subtract",c1,f("divide",c2,k)),Math.sqrt(sq))),[sq],2000);
  },
  asgenf:(_p,f,q)=>{
    const l=/line (.+?) = 0/.exec(q.prompt)?.[1];if(!l)return "?";
    const [a,b]=xy(l),c=num(/([+−])\s*(\d+)$/.exec(l)?.[0].replace(/\s/g,"")??"0");
    return numeric(q.prompt.includes("y-intercept")?f("divide",-c,b):f("divide",-a,b));
  },
  asside:(_p,f,q)=>{
    const [a,b]=tupleOf(q.prompt),l=/line (.+?) = 0/.exec(q.prompt)?.[1];if(!a||!b||!l)return "?";
    const [x,y]=xy(l),c=num(/([+−])\s*(\d+)$/.exec(l)?.[0].replace(/\s/g,"")??"0");
    const ev=([a,b]:number[])=>add(f,[f("multiply",x,a),f("multiply",y,b),c]),m=ev(a),n=ev(b);
    return option(q.options,o=>m===0||n===0?o.includes("lies on"):Math.sign(m)===Math.sign(n)?o.includes("same side"):o.includes("opposite sides"));
  },
} satisfies Record<string,Worker>);

function realConstant(t:string):number {
  const m=/^([−-]?)(\d*)√(\d+)(?:\/(\d+))?$/.exec(t);
  return m? (m[1]?-1:1)*Number(m[2]||1)*Math.sqrt(+m[3])/Number(m[4]??1) : val(t);
}
const lineEq=(s:string):number[]=> {
  const [a,b]=xy(s);
  const c=num(/([+−])\s*(\d+)$/.exec(s)?.[0].replace(/\s/g,"")??"0");
  return [a,b,0,-c];
};
Object.assign(additionalWorkers,{
  aslinpar:(_p,f,q)=>{
    const [a]=tupleOf(q.prompt),m=/cos θ = ([^ ]+) and sin θ = ([^ .]+)\./.exec(q.prompt),r=/point with r = ([−-]?\d+)/.exec(q.prompt);
    if(!a||!m||!r)return "?";
    const d=num(r[1]),x=f("add",a[0],f("multiply",d,realConstant(m[1]))),y=f("add",a[1],f("multiply",d,realConstant(m[2])));
    return `(${surd(x,[2,3])}, ${surd(y,[2,3])})`;
  },
  asslope:(_p,f,q,miss)=>{
    const [a]=tupleOf(q.prompt),m=/inclination (\d+)°/.exec(q.prompt);
    if(!a||!m)return "?";
    const k=trigAt(miss("straightLineReciprocal")?"cot":"tan",+m[1]),b=f("subtract",a[1],f("multiply",k,a[0]));
    return `(${surd(k,[2,3])})x + (${surd(b,[2,3])})`;
  },
  asfam:(_p,f,q)=>{
    const m=/intersection of (.+?) = 0 and (.+?) = 0 that is (parallel|perpendicular) to the line (.+?) = 0/.exec(q.prompt);
    if(!m)return "?";
    const x=solveSystem([lineEq(m[1]),lineEq(m[2])],f);if(!x)return "?";
    const [a,b]=xy(m[4]),k=m[3]==="parallel"?f("divide",-a,b):f("divide",b,a);
    return lin(k,f("subtract",x[1],f("multiply",k,x[0])));
  },
  apmmod:(_p,f,q)=>{
    const [a,b,c,d,e,g,h,i,j,k,l,m]=ns(q.prompt);
    if(!q.prompt.includes("canteen P makes")||!q.prompt.includes("batter"))return "?";
    const rows=[[a,b,c],[d,e,g]].map(r=>[[h,j,l],[i,k,m]].map(col=>numeric(add(f,r.map((x,k)=>f("multiply",x,col[k]))))));
    return `[${rows.map(r=>`[${r.join(", ")}]`).join(", ")}]`;
  },
} satisfies Record<string,Worker>);

// Compass constructions (cntri, cnscl): what the construction gives, read from the prompt and worked with the learner's own
// arithmetic; the next-step questions are read off the scale factor.
Object.assign(additionalWorkers, {
  cntri: ((_p, f, q) => {
    const t = q.prompt;
    const sss = /AB = (\d+) cm, BC = (\d+) cm and CA = (\d+) cm.*centre (A|B)\./.exec(t);
    if (sss) return sss[4] === "B" ? sss[2] : sss[3];
    const two = /sides of (\d+) cm and (\d+) cm/.exec(t);
    if (two) return numeric(f("subtract", f("add", +two[1], +two[2]), 1));
    const asa = /∠A = (\d+)° and ∠B = (\d+)°/.exec(t);
    if (asa) return numeric(f("subtract", f("subtract", 180, +asa[1]), +asa[2]));
    const rhs = /hypotenuse PR = (\d+) cm and side PQ = (\d+) cm/.exec(t);
    if (rhs) { const sq = f("subtract", f("multiply", +rhs[1], +rhs[1]), f("multiply", +rhs[2], +rhs[2])); return sq > 0 ? numeric(Math.sqrt(sq)) : "?"; }
    return "?";
  }) as Worker,
  cnscl: ((_p, f, q) => {
    const k = /sides are (\d+)\/(\d+) of|sides (\d+)\/(\d+) of/.exec(q.prompt);
    if (!k) return "?";
    const m = +(k[1] ?? k[3]), n = +(k[2] ?? k[4]);
    const side = /BC = (\d+) cm/.exec(q.prompt);
    if (side) return numeric(f("multiply", f("divide", +side[1], n), m));
    if (/fewest number of points|How many points/.test(q.prompt)) return String(Math.max(m, n));
    if (/join to C\?/.test(q.prompt)) return String(n);
    if (/Through which point/.test(q.prompt)) return String(m);
    return "?";
  }) as Worker,
});
