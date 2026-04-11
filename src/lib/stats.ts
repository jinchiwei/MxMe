import type { Confidence, VerdictResult } from "./types";

/**
 * N-of-1 trial statistical engine.
 *
 * Uses a sequential e-test on the difference between intervention
 * observations and the baseline mean. The null hypothesis is no
 * difference; the payout (bet size) is chosen adaptively via
 * Online Newton Step (ONS). Rejects when e-value ≥ 1/α (α = 0.05).
 *
 * References:
 * - Waudby-Smith & Ramdas (2024), "Estimating means of bounded
 *   random variables by betting"
 * - Grünwald et al., "Safe testing" (e-values framework)
 */

const ALPHA = 0.05;
const THRESHOLD = 1 / ALPHA; // 20

interface StatsResult {
  result: VerdictResult;
  confidence: Confidence;
  e_value: number;
  baseline_mean: number;
  intervention_mean: number;
  baseline_n: number;
  intervention_n: number;
}

/**
 * Online Newton Step (ONS) e-test.
 *
 * Constructs a betting e-process for testing H_0: E[X] = μ_baseline.
 * Each intervention observation X_t yields a centered value Z_t = X_t − μ_0.
 * The wealth process is W_t = ∏(1 + λ_i · Z_i) where λ_i is the ONS bet.
 *
 * ONS maintains a running Hessian approximation A and gradient sum y:
 *   λ_t = clamp(y / A, [−1/(2c), 1/(2c)])
 * where c bounds |Z_t|. After observing Z_t:
 *   g_t = Z_t / (1 + λ_t · Z_t)     (gradient of log-wealth)
 *   A  += g_t²                        (Hessian accumulator)
 *   y  += g_t                          (gradient accumulator)
 */
function onsETest(baselineValues: number[], interventionValues: number[]): number {
  const n0 = baselineValues.length;
  const mu0 = baselineValues.reduce((a, b) => a + b, 0) / n0;

  // Estimate scale from baseline for the initial betting bound
  const baselineVar = n0 > 1
    ? baselineValues.reduce((s, x) => s + (x - mu0) ** 2, 0) / (n0 - 1)
    : 0;
  const baselineStd = Math.sqrt(baselineVar);

  // Initial bound on |Z_t|. Adaptive: expands if we see larger deviations.
  let c = Math.max(baselineStd * 4, 1e-8);

  // ONS state
  let A = 1; // Hessian accumulator (δ = 1 regularization)
  let y = 0; // gradient accumulator

  let logWealth = 0;

  for (const x of interventionValues) {
    const z = x - mu0;

    // Expand bound if needed (keeps 1 + λz ≥ ½)
    if (Math.abs(z) > c) {
      c = Math.abs(z) * 1.1;
    }

    // Bet: clamp to [-B, B] where B = 1/(2c)
    const B = 1 / (2 * c);
    const lambda = Math.max(-B, Math.min(B, y / A));

    const payoff = 1 + lambda * z;
    if (payoff <= 0) continue; // defensive; shouldn't happen with clamping

    logWealth += Math.log(payoff);

    // ONS update
    const g = z / payoff;
    A += g * g;
    y += g;
  }

  return Math.exp(logWealth);
}

export function computeVerdict(
  baselineValues: number[],
  interventionValues: number[],
  _isBinary: boolean = false,
  minBaseline: number = 7,
  minIntervention: number = 7,
): StatsResult | null {
  if (baselineValues.length < minBaseline || interventionValues.length < minIntervention) {
    return null;
  }

  const baseline_mean =
    baselineValues.reduce((a, b) => a + b, 0) / baselineValues.length;
  const intervention_mean =
    interventionValues.reduce((a, b) => a + b, 0) / interventionValues.length;

  const e_value = onsETest(baselineValues, interventionValues);
  const diff = intervention_mean - baseline_mean;

  return {
    result: getVerdictResult(diff, e_value),
    confidence: getConfidence(e_value),
    e_value: Math.round(e_value * 100) / 100,
    baseline_mean,
    intervention_mean,
    baseline_n: baselineValues.length,
    intervention_n: interventionValues.length,
  };
}

function getVerdictResult(diff: number, e_value: number): VerdictResult {
  if (e_value < THRESHOLD) return "no_signal";
  return diff > 0 ? "likely_helping" : "likely_not_helping";
}

function getConfidence(e_value: number): Confidence {
  if (e_value >= THRESHOLD * 10) return "high"; // e ≥ 200
  if (e_value >= THRESHOLD) return "medium"; // e ≥ 20
  return "low";
}
