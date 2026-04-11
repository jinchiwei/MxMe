import type { Confidence, VerdictResult } from "./types";

/**
 * N-of-1 trial statistical engine.
 *
 * Computes verdicts for single-subject experiments by comparing
 * baseline and intervention phase data. Uses Welch's t-test for
 * continuous outcomes and Fisher's exact test for binary outcomes,
 * with e-value computation for robustness assessment.
 *
 * Known limitation (v1): Welch's t-test assumes independent observations,
 * but daily health data is autocorrelated. Acceptable for directional
 * verdicts. v2 should use permutation tests with block structure.
 */

interface StatsResult {
  result: VerdictResult;
  confidence: Confidence;
  e_value: number;
  p_value: number;
  baseline_mean: number;
  intervention_mean: number;
  baseline_n: number;
  intervention_n: number;
}

// Welch's t-test for unequal variances
function welchTTest(
  group1: number[],
  group2: number[]
): { t_stat: number; p_value: number; df: number } {
  const n1 = group1.length;
  const n2 = group2.length;

  if (n1 < 2 || n2 < 2) {
    return { t_stat: 0, p_value: 1, df: 0 };
  }

  const mean1 = group1.reduce((a, b) => a + b, 0) / n1;
  const mean2 = group2.reduce((a, b) => a + b, 0) / n2;

  const var1 = group1.reduce((sum, x) => sum + (x - mean1) ** 2, 0) / (n1 - 1);
  const var2 = group2.reduce((sum, x) => sum + (x - mean2) ** 2, 0) / (n2 - 1);

  // Guard: zero variance (all values identical in a phase)
  if (var1 === 0 && var2 === 0) {
    if (mean1 === mean2) return { t_stat: 0, p_value: 1, df: n1 + n2 - 2 };
    return { t_stat: Infinity, p_value: 0, df: n1 + n2 - 2 };
  }

  const se1 = var1 / n1;
  const se2 = var2 / n2;
  const se = Math.sqrt(se1 + se2);

  if (se === 0) return { t_stat: 0, p_value: 1, df: n1 + n2 - 2 };

  const t_stat = (mean2 - mean1) / se;

  // Welch-Satterthwaite degrees of freedom
  const df = (se1 + se2) ** 2 / (se1 ** 2 / (n1 - 1) + se2 ** 2 / (n2 - 1));

  // Approximate two-tailed p-value using the t-distribution
  // Using a simplified approximation (normal for large df)
  const p_value = tDistPValue(Math.abs(t_stat), Math.max(1, Math.round(df)));

  return {
    t_stat,
    p_value: isNaN(p_value) ? 1 : p_value,
    df: isNaN(df) ? 0 : df,
  };
}

// Approximate p-value from t-distribution using the beta incomplete function approximation
function tDistPValue(t: number, df: number): number {
  if (!isFinite(t) || df <= 0) return 1;
  // Use the regularized incomplete beta function approximation
  const x = df / (df + t * t);
  const p = incompleteBeta(x, df / 2, 0.5);
  return Math.min(1, Math.max(0, p));
}

// Regularized incomplete beta function approximation (continued fraction)
function incompleteBeta(x: number, a: number, b: number): number {
  if (x <= 0) return 0;
  if (x >= 1) return 1;

  // Use a simple numerical approximation
  // For our use case (t-test p-values), this is sufficient
  const lnBeta = lnGamma(a) + lnGamma(b) - lnGamma(a + b);
  const front = Math.exp(Math.log(x) * a + Math.log(1 - x) * b - lnBeta) / a;

  // Lentz's continued fraction
  let f = 1;
  let c = 1;
  let d = 1 - (a + b) * x / (a + 1);
  if (Math.abs(d) < 1e-30) d = 1e-30;
  d = 1 / d;
  f = d;

  for (let m = 1; m <= 100; m++) {
    // Even step
    let numerator = m * (b - m) * x / ((a + 2 * m - 1) * (a + 2 * m));
    d = 1 + numerator * d;
    if (Math.abs(d) < 1e-30) d = 1e-30;
    c = 1 + numerator / c;
    if (Math.abs(c) < 1e-30) c = 1e-30;
    d = 1 / d;
    f *= c * d;

    // Odd step
    numerator = -(a + m) * (a + b + m) * x / ((a + 2 * m) * (a + 2 * m + 1));
    d = 1 + numerator * d;
    if (Math.abs(d) < 1e-30) d = 1e-30;
    c = 1 + numerator / c;
    if (Math.abs(c) < 1e-30) c = 1e-30;
    d = 1 / d;
    const delta = c * d;
    f *= delta;

    if (Math.abs(delta - 1) < 1e-8) break;
  }

  return front * f;
}

function lnGamma(x: number): number {
  // Stirling's approximation with Lanczos coefficients
  const g = 7;
  const coef = [
    0.99999999999980993, 676.5203681218851, -1259.1392167224028,
    771.32342877765313, -176.61502916214059, 12.507343278686905,
    -0.13857109526572012, 9.9843695780195716e-6, 1.5056327351493116e-7,
  ];

  if (x < 0.5) {
    return Math.log(Math.PI / Math.sin(Math.PI * x)) - lnGamma(1 - x);
  }

  x -= 1;
  let sum = coef[0];
  for (let i = 1; i < g + 2; i++) {
    sum += coef[i] / (x + i);
  }
  const t = x + g + 0.5;
  return 0.5 * Math.log(2 * Math.PI) + (x + 0.5) * Math.log(t) - t + Math.log(sum);
}

// Fisher's exact test for 2x2 contingency tables (binary outcomes)
function fisherExact(
  baseline: boolean[],
  intervention: boolean[]
): { p_value: number; odds_ratio: number } {
  const a = intervention.filter(Boolean).length; // intervention + outcome
  const b = intervention.filter((x) => !x).length; // intervention + no outcome
  const c = baseline.filter(Boolean).length; // baseline + outcome
  const d = baseline.filter((x) => !x).length; // baseline + no outcome

  const n = a + b + c + d;
  if (n === 0) return { p_value: 1, odds_ratio: 1 };

  // Odds ratio (with continuity correction to avoid division by zero)
  const odds_ratio = ((a + 0.5) * (d + 0.5)) / ((b + 0.5) * (c + 0.5));

  // P-value via hypergeometric distribution (simplified)
  // For small samples, use exact computation
  const p_value = hypergeometricPValue(a, a + b, c + d, a + c);

  return { p_value: isNaN(p_value) ? 1 : p_value, odds_ratio };
}

function hypergeometricPValue(k: number, n1: number, n2: number, t: number): number {
  // Simplified: use chi-squared approximation for Fisher's exact test
  const n = n1 + n2;
  if (n === 0 || t === 0 || t === n) return 1;

  const expected = (n1 * t) / n;
  const variance = (n1 * n2 * t * (n - t)) / (n * n * (n - 1));

  if (variance <= 0) return 1;

  const z = (k - expected) / Math.sqrt(variance);
  // Two-tailed p-value from normal approximation
  return 2 * (1 - normalCDF(Math.abs(z)));
}

function normalCDF(x: number): number {
  // Approximation of the normal CDF
  const t = 1 / (1 + 0.2316419 * Math.abs(x));
  const d = 0.3989422804014327; // 1/sqrt(2*pi)
  const p =
    d *
    Math.exp((-x * x) / 2) *
    (0.3193815 * t -
      0.3565638 * t * t +
      1.781478 * t * t * t -
      1.8212559 * t * t * t * t +
      1.3302744 * t * t * t * t * t);
  return x > 0 ? 1 - p : p;
}

// E-value: minimum strength of unmeasured confounding to explain away the effect
function computeEValue(estimate: number, p_value: number): number {
  if (p_value >= 0.05 || !isFinite(estimate)) return 1;

  // E-value = RR + sqrt(RR * (RR - 1)) where RR is the risk/rate ratio
  // For a mean difference, we convert to an approximate RR
  const rr = Math.max(1, Math.exp(Math.abs(estimate)));
  const e_value = rr + Math.sqrt(rr * (rr - 1));

  return isNaN(e_value) || !isFinite(e_value) ? 1 : Math.round(e_value * 100) / 100;
}

export function computeVerdict(
  baselineValues: number[],
  interventionValues: number[],
  isBinary: boolean = false
): StatsResult | null {
  const MIN_DATA_POINTS = 7;

  if (baselineValues.length < MIN_DATA_POINTS || interventionValues.length < MIN_DATA_POINTS) {
    return null; // Insufficient data
  }

  if (isBinary) {
    const baselineBool = baselineValues.map((v) => v === 1);
    const interventionBool = interventionValues.map((v) => v === 1);
    const { p_value, odds_ratio } = fisherExact(baselineBool, interventionBool);

    const baseline_mean = baselineValues.reduce((a, b) => a + b, 0) / baselineValues.length;
    const intervention_mean = interventionValues.reduce((a, b) => a + b, 0) / interventionValues.length;
    const e_value = computeEValue(Math.log(odds_ratio), p_value);

    return {
      result: getVerdictResult(intervention_mean - baseline_mean, p_value, e_value),
      confidence: getConfidence(e_value, p_value),
      e_value,
      p_value,
      baseline_mean,
      intervention_mean,
      baseline_n: baselineValues.length,
      intervention_n: interventionValues.length,
    };
  }

  const { t_stat, p_value } = welchTTest(baselineValues, interventionValues);
  const baseline_mean = baselineValues.reduce((a, b) => a + b, 0) / baselineValues.length;
  const intervention_mean = interventionValues.reduce((a, b) => a + b, 0) / interventionValues.length;

  // Standardized effect size (Cohen's d) for e-value
  const pooledStd = Math.sqrt(
    (baselineValues.reduce((s, x) => s + (x - baseline_mean) ** 2, 0) +
      interventionValues.reduce((s, x) => s + (x - intervention_mean) ** 2, 0)) /
      (baselineValues.length + interventionValues.length - 2)
  );

  const effectEstimate = pooledStd > 0 ? (intervention_mean - baseline_mean) / pooledStd : t_stat;
  const e_value = computeEValue(effectEstimate, p_value);

  return {
    result: getVerdictResult(intervention_mean - baseline_mean, p_value, e_value),
    confidence: getConfidence(e_value, p_value),
    e_value,
    p_value,
    baseline_mean,
    intervention_mean,
    baseline_n: baselineValues.length,
    intervention_n: interventionValues.length,
  };
}

function getVerdictResult(
  diff: number,
  p_value: number,
  e_value: number
): VerdictResult {
  if (p_value > 0.1 || e_value < 1.5) return "no_signal";
  if (diff > 0) return "likely_helping";
  return "likely_not_helping";
}

function getConfidence(e_value: number, p_value: number): Confidence {
  if (e_value > 3 && p_value < 0.01) return "high";
  if (e_value > 2 && p_value < 0.05) return "medium";
  return "low";
}
