// Stable release references. Every source panel resolves to this edition of the instrument.
export const EDITION = '2026-12-06';
export const sumModels = {
  short:'Shortened · inert-prime sum',
  original:'Original · centered ramp',
  gaussian:'Gaussian · character mod 4',
  char3:'Worked character mod 3',
  char5:'Worked character mod 5',
  char8:'Worked χ₈ · real field',
  charNeg8:'Worked χ₋₈ · imaginary field'
};
const base = 'https://math.uwaterloo.ca/~mrubinst/alpoge_claude_grh/';
const commit = '72fead102f663d5c7a407964a13dc0cf9d977207';
export const sources = {
  remark: ['Alpöge · original announcement, 20 Nov', 'https://alpo.ge/remark.pdf'],
  roadmap: ['Original Lean roadmap, 21 Nov','https://rh-lean-roadmap.github.io/rh-lean-roadmap/paper/roadmap.pdf'],
  original: ['Rubinstein · original ζ guide, v2',base+'zeta-paper_v2.pdf'],
  outline: ['Rubinstein · shortened outline, v1.5.7',base+'rh-outline.pdf'],
  formal: ['Sernau · pinned readable Lean source','https://github.com/lsernau/grh-lean/tree/'+commit+'/grh/src/New'],
  inequality: ['New.star_inequality · pinned declaration','https://github.com/lsernau/grh-lean/blob/'+commit+'/grh/src/New/Reduction/MainInequality.lean'],
  statements: ['Five formal statements','https://github.com/lsernau/grh-lean/blob/'+commit+'/grh/src/Statements.lean'],
  joint: ['Lean FRO and Mathlib Initiative · 21 Nov','https://leanprover-community.github.io/blog/posts/riemann-hypothesis/'],
  checkOriginal: ['Sutherland · original verification log','https://math.mit.edu/~drew/grh/'],
  checkShort: ['Sutherland · shortened proof and Schoenfeld check','https://math.mit.edu/~drew/shortgrh/'],
  clay: ['Clay Mathematics Institute · prize status','https://www.claymath.org/millennium/riemann-hypothesis/'],
  eto: ['Eto · illustrated introduction, v1','https://hexagonmath.org/pdf/2612.00107v1'],
  liu: ['Liu · written reconstruction, v2','https://arxiv.org/abs/2611.38136v2'],
  holtz: ['Holtz · fourth-power sampling, v1','https://arxiv.org/abs/2612.03144v1'],
  normal: ['Dehaye and Fröhlich · normalizations, v1','https://arxiv.org/abs/2612.04205v1'],
  planat: ['Planat · character and determinant examples, v1','https://arxiv.org/abs/2612.05457v1'],
  masullo: ['Vakil · Masullo announcement and update','https://math216.wordpress.com/2026/11/20/hurried-announcement-alessandro-masullo-grh/'],
  masulloGap: ['Masullo formalization · gap record','https://github.com/mccorvie/riemann-masullo'],
  zeros: ['LMFDB · positive zeta zero ordinates','https://www.lmfdb.org/zeros/zeta/'],
  zeroSource: ['David Platt · LMFDB data provenance','https://www.lmfdb.org/zeros/zeta/Source'],
  polymath: ['Sahay, Sawin and Silberman · G.R.H. Polymath','https://terrytao.wordpress.com/2026/11/24/g-r-h-polymath/'],
  cms: ['Carneiro, Milinovich and Soundararajan · theorem 5','https://arxiv.org/pdf/1708.04122#page=5']
};
export const ordinates = [14.134725142,21.022039639,25.010857580,30.424876126,32.935061588,37.586178159,40.918719012,43.327073281];
export const determinant = [
  {p:5, actual:[48,84,120], guaranteed:[42,78,114]},
  {p:7, actual:[38,71,104], guaranteed:[30,57,84]},
  {p:11,actual:[18,36,54],guaranteed:[18,36,54]},
  {p:17,actual:[9,18,27],guaranteed:[9,18,27]},
  {p:19,actual:[9,18,27],guaranteed:[9,18,27]}
];

export const LIFT_LIMIT = 1000000;

// For every lift after the first, (A.21) uses degrees 25 and 27. A Gram
// entry uses two derivative factors and one factorial denominator (A.22).
function guaranteedIncrement(p) {
  const entryBounds = [25,27].map(n => {
    let factorialExponent = 0;
    for(let q=p;q<=n;q*=p) factorialExponent+=Math.floor(n/q);
    return 2*Math.floor(n*p/(p*p-1))-factorialExponent;
  });
  return 9*Math.min(...entryBounds);
}

export function liftCounts(proof={}) {
  const row=determinant.find(entry=>entry.p===proof.liftPrime)||determinant.find(entry=>entry.p===11);
  const m=Number.isSafeInteger(proof.m)&&proof.m>=1&&proof.m<=LIFT_LIMIT?proof.m:1;
  // A.23 gives a constant exact increment 3 v_p(det Π). Two tabulated
  // stages determine it; the third is an independent agreement check.
  const first=row.actual[0], increment=row.actual[1]-first;
  const floorFirst=row.guaranteed[0], floorIncrement=guaranteedIncrement(row.p);
  return {
    prime:row.p,m,first,increment,floorFirst,floorIncrement,tabulated:m<=row.actual.length,
    actual:first+(m-1)*increment,guaranteed:floorFirst+(m-1)*floorIncrement,
    added:m===1?first:increment,forced:m===1?floorFirst:floorIncrement
  };
}
// Entries are conceptual links with a reading status, not mechanically extracted import edges.
export const shortSteps = [
  ['A one-sided test','An off-line zero could produce positive excursions of a centered prime sum. Landau’s theorem turns eventual control from above into a restriction on poles.',6,'Derived in outline','2–4','zeros',1],
  ['The inert-prime sum','Select prime powers k ≡ 1 modulo 18480. Multiply Λ(k) by 1 − χd(k), then by 1/k − 1/y. The one-sided target concerns the centered remainder.',7,'Derived in outline','9, 10','sum',1],
  ['Prevent cancellation','All untwisted characters have coefficient one in the chosen residue class. The twisted characters have the opposite sign. For a proposed zero choose a box covering it and the intervening real segment.',9,'Derived in outline','2, 4','zeros',1],
  ['Choose the quadratic twist','A zero-density theorem supplies an admissible d whose twisted functions have no zeros in the box. Hold d fixed while the cutoff grows.',11,'Formal input outlined','3','zeros',1],
  ['Divisibility and size','If a nonzero positive integer has prescribed prime-power divisors, their product bounds it below. An independent size bound limits their aggregate.',13,'Elementary mechanism','6–8','lifts',2],
  ['CM derivatives','At inert primes, Frobenius acts as complex conjugation. Derivatives of theta functions on a CM lattice acquire prescribed divisibility. The Gaussian field gives a small example.',15,'Formal arithmetic input outlined','5','sum',3],
  ['The Gaussian norm and period','Use squared monomial lengths j! to measure derivatives. The Chowla–Selberg period supplies the constant needed to compare the archimedean size with the prime sum.',18,'Formal arithmetic input outlined','6','lifts',3],
  ['The Gram determinant','Squared covolume is the determinant of a Gram matrix. Hadamard bounds it above. Arithmetic information at finite places and the product formula control it below.',21,'Construction outlined','5–7','lifts',3],
  ['Cancel the main term','Theorems A and B bound the corrected covolume above. Theorem C bounds the same quantity below. Subtracting the shared main amount leaves the amplified remainder.',30,'Consequence derived from A, B, C','11–14','lifts',2],
  ['Choose the lift count','A chain of length m adds the same divisibility gain m times. The prescribed data allow √x ≤ m ≤ 2√x. Divide the bound by m and apply the two-cutoff identity.',33,'Consequence derived from main inequality','9','lifts',2],
  ['The seesaw identity','An integral on one unitary-group chain is compared with a definite chain computed through finite class sums. This connects the measure of size with the local divisibility calculation.',34,'Formal input outlined','6–8','lifts',3],
  ['A · short forms','Control the norm and index of integral forms after lifting. Prime divisibility accumulated in the chain makes room for the m-fold remainder.',36,'Formal theorem outlined','6, 7, 11','lifts',3],
  ['B · enough forms','A second-moment estimate gives many independent translates in the target. The family must occupy enough dimensions for the lower bound to apply.',39,'Formal theorem outlined','11','lifts',3],
  ['C · integral forms are long','Clear denominators and use local twists, Hecke L-values and Euler systems to control the index. The product formula supplies the lower covolume estimate.',40,'Formal theorem outlined','8, 11','lifts',4],
  ['Dirichlet L-functions','Enlarge the modulus to cover a chosen Dirichlet character. The one-sided criterion excludes zeros to the right. The functional equation gives the reflected half of the critical strip.',42,'Formal consequence outlined','1–4, 9, 10','zeros',0]
];
export const originalSteps = [
  ['The theorem statements','Reduce to primitive characters and the open right half of the critical strip. The extra Euler factors for induced characters do not vanish there.',2,'Verified statements','2','zeros',14],
  ['Character sums on windows','A nonnegative combination of centered smoothed von Mangoldt sums is controlled on long multiplicative windows. Landau positivity excludes a zero to their right.',2,'Analytic reduction traced','3','sum',0],
  ['The Stepanov balance','Average a Fourier identity over compatible characters. A chain of lifts supplies a multiplicity on square-root scale and puts the required one-sided bound within reach.',3,'Original reduction traced','4, 5','lifts',8],
  ['Theta-chain data','Iterated theta lifts between definite unitary groups accumulate p-adic divisibility. Norms, levels, period comparisons and a slope bound control their cost.',4,'Construction traced in roadmap','5','lifts',10],
  ['Control unwanted divisibility','Bound Galois-cohomological contributions over selected CM subfields of cyclotomic fields. This input closes the original balance; the shortened route reorganizes this comparison.',5,'Formal input, partly traced in guide','3, 4','lifts',13]
];
export const developments = [
  ['20 Nov','Original Lean archive','Formal proof','Alpöge released the Lean argument found with Claude. His remark records a proposed future extension to Extended RH.',['remark','roadmap','checkOriginal']],
  ['21 Nov','Independent certification','External verification','The Lean FRO and Mathlib Initiative certified the classical RH statement and proof. External checkers accepted the published export.',['joint','checkOriginal']],
  ['24 Nov','G.R.H. Polymath','Research project','The project coordinates work on human explanations and related mathematical inputs.',['polymath']],
  ['25 Nov','Shortened Lean editions','External verification','Sernau and colleagues released readable and compact versions at 72fead10. Their five headline statements concern ζ and Dirichlet L-functions. Sutherland reports checks against the challenge and only propext, Classical.choice, Quot.sound.',['statements','checkShort']],
  ['29 Nov','The fifteen-step outline','Exposition, v1.5.7','Rubinstein derives the main comparison from three formal inputs. The outline explains the architecture and records where those inputs enter.',['outline','inequality']],
  ['1 Dec','Baiying Liu','Author’s preprint, v2','Liu claims a complete written account for Dirichlet GRH based on Sernau’s arrangement. The formal checks above apply to their specific Lean releases.',['liu']],
  ['2 Dec','Olga Holtz','Analytic reduction, v1','Sampling at fourth powers preserves the relevant poles. A finite-place estimate remains an arithmetic input to the reduction.',['holtz']],
  ['2 Dec','Dehaye and Fröhlich','Partial reconstruction, v1','The authors investigate normalization across places and symmetry in recursions, with a partial companion formalization.',['normal']],
  ['3 Dec','Michel Planat','Worked examples, v1','Compare the quadratic characters of conductors 3, 4, 5 and 8 in the calculator. The paper provides finite exact checkers and treats the determinant lower bound and pole criterion as inputs.',['planat']],
  ['20 Nov onward','Alessandro Masullo','Independent proposed argument','A separate manuscript proposes a Hecke L-function trace-formula route. Its developing formalization records an unresolved exterior-zero cancellation.',['masullo','masulloGap']],
  ['6 Dec','Millennium Prize status','Institutional listing','The Clay Mathematics Institute lists the prize problem as Active. Its listing and the dated proof checks have separate custodians.',['clay']]
];

// File-level counterparts in the pinned readable edition. Step 5 motivates the comparison in step 9.
export const formalFiles = [
  "New/Reduction/Zeros/Criterion",
  "New/Reduction/PrimeSums",
  "New/Reduction/Zeros/PrimeError",
  "Lib/Analytic/QuadraticTwist",
  "New/Reduction/MainInequality",
  "New/Derivatives/Vacuum/Divisibility",
  "Lib/CM/ChowlaSelberg",
  "New/Reduction/Lattices/TwistedLattice",
  "New/Reduction/MainInequality",
  "New/Reduction/OneSidedBound",
  "New/UpperBound/Seesaw/SeesawIdentity",
  "New/Reduction/ShortAndEnough",
  "New/Spanning/SecondMoment/SpanningTheorem",
  "New/Determinant/Twist/LongForms",
  "Statements",
].map(path => ({name:path.split("/").at(-1), url:"https://github.com/lsernau/grh-lean/blob/"+commit+"/grh/src/"+path+".lean"}));
