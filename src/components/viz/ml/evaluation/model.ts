/**
 * Maths behind the Section C visuals (lessons 14–17). The 20 scored emails are the same literal
 * list the lessons' notebook cells use, so visuals and recorded outputs agree (tests/unit/ml-viz.test.ts).
 */

export type Scored = { score: number; label: 0 | 1 }

/** A spam filter's scores for 20 emails: 8 spam (1), 12 not spam (0). Lessons 14–15, cell 1. */
export const EMAILS: Scored[] = [
  ...[0.95, 0.88, 0.81, 0.74, 0.66, 0.58, 0.42, 0.3].map((score) => ({ score, label: 1 as const })),
  ...[0.85, 0.62, 0.51, 0.45, 0.38, 0.33, 0.25, 0.21, 0.15, 0.12, 0.08, 0.04].map((score) => ({
    score,
    label: 0 as const,
  })),
].sort((a, b) => b.score - a.score)

export type Counts = { tp: number; fp: number; fn: number; tn: number }

/** Predict 1 when score ≥ threshold (scikit-learn's convention for roc_curve thresholds). */
export function confusion(data: Scored[], threshold: number): Counts {
  const c = { tp: 0, fp: 0, fn: 0, tn: 0 }
  for (const d of data) {
    const pred = d.score >= threshold ? 1 : 0
    if (pred === 1 && d.label === 1) c.tp++
    else if (pred === 1) c.fp++
    else if (d.label === 1) c.fn++
    else c.tn++
  }
  return c
}

const safe = (a: number, b: number) => (b === 0 ? 0 : a / b)

export function metrics({ tp, fp, fn, tn }: Counts) {
  const precision = safe(tp, tp + fp)
  const recall = safe(tp, tp + fn)
  const n = tp + fp + fn + tn
  const mccDen = Math.sqrt((tp + fp) * (tp + fn) * (tn + fp) * (tn + fn))
  return {
    accuracy: (tp + tn) / n,
    precision,
    recall,
    specificity: safe(tn, tn + fp),
    fpr: safe(fp, fp + tn),
    f1: safe(2 * precision * recall, precision + recall),
    mcc: mccDen === 0 ? 0 : (tp * tn - fp * fn) / mccDen,
  }
}

export const fBeta = (precision: number, recall: number, beta: number) =>
  safe((1 + beta * beta) * precision * recall, beta * beta * precision + recall)

/** ROC points (FPR, TPR) for every distinct threshold, from "predict nothing" to "predict all". */
export function rocCurve(data: Scored[]) {
  const thresholds = [Infinity, ...[...new Set(data.map((d) => d.score))].sort((a, b) => b - a)]
  return thresholds.map((t) => {
    const m = metrics(confusion(data, t))
    return { threshold: t, fpr: m.fpr, tpr: m.recall }
  })
}

/** Area under a curve of (x, y) points by the trapezoid rule. */
export const trapezoid = (pts: { x: number; y: number }[]) =>
  pts.slice(1).reduce((s, p, i) => s + ((p.x - pts[i]!.x) * (p.y + pts[i]!.y)) / 2, 0)

export const rocAuc = (data: Scored[]) =>
  trapezoid(rocCurve(data).map((p) => ({ x: p.fpr, y: p.tpr })))

/** AUC as a probability: the share of (positive, negative) pairs ranked correctly (ties count ½). */
export function pairwiseAuc(data: Scored[]) {
  const pos = data.filter((d) => d.label === 1)
  const neg = data.filter((d) => d.label === 0)
  let s = 0
  for (const p of pos)
    for (const n of neg) s += p.score > n.score ? 1 : p.score === n.score ? 0.5 : 0
  return s / (pos.length * neg.length)
}

/** Precision–recall points for every threshold that predicts at least one positive. */
export function prCurve(data: Scored[]) {
  return [...new Set(data.map((d) => d.score))]
    .sort((a, b) => b - a)
    .map((t) => {
      const m = metrics(confusion(data, t))
      return { threshold: t, recall: m.recall, precision: m.precision }
    })
}

/** Average precision, as scikit-learn defines it: Σ (R_k − R_{k−1}) · P_k (no interpolation). */
export function averagePrecision(data: Scored[]) {
  let prev = 0
  let ap = 0
  for (const p of prCurve(data)) {
    ap += (p.recall - prev) * p.precision
    prev = p.recall
  }
  return ap
}

// ---------------------------------------------------------------- lesson 16: regression metrics

/** Ten delivery-time forecasts (minutes); the last one is badly wrong. Lesson 16, cell 1. */
export const DELIVERIES = [
  [32, 30],
  [45, 48],
  [28, 27],
  [60, 55],
  [38, 41],
  [52, 50],
  [25, 26],
  [41, 44],
  [35, 33],
  [30, 70],
].map(([actual, predicted]) => ({ actual: actual!, predicted: predicted! }))

export function regressionMetrics(rows: { actual: number; predicted: number }[]) {
  const n = rows.length
  const res = rows.map((r) => r.predicted - r.actual)
  const mean = rows.reduce((s, r) => s + r.actual, 0) / n
  const sse = res.reduce((s, e) => s + e * e, 0)
  const sst = rows.reduce((s, r) => s + (r.actual - mean) ** 2, 0)
  return {
    mae: res.reduce((s, e) => s + Math.abs(e), 0) / n,
    mse: sse / n,
    rmse: Math.sqrt(sse / n),
    r2: 1 - sse / sst,
    mape: rows.reduce((s, r) => s + Math.abs(r.predicted - r.actual) / Math.abs(r.actual), 0) / n,
    mean,
  }
}

// ---------------------------------------------------------------- lesson 17: splits

export type Sample = { id: number; label: 0 | 1; group: number }

/**
 * 20 samples in file order: the file is sorted by label (the last 6 are positive, as exports often
 * are), and it holds 5 patients (groups) with 4 visits each.
 */
export const SAMPLES: Sample[] = Array.from({ length: 20 }, (_, i) => ({
  id: i,
  label: (i >= 14 ? 1 : 0) as 0 | 1,
  group: Math.floor(i / 4),
}))

/** k-fold without shuffling: consecutive blocks, the first n % k folds one sample larger. */
export function kfold(n: number, k: number) {
  const sizes = Array.from({ length: k }, (_, f) => Math.floor(n / k) + (f < n % k ? 1 : 0))
  let start = 0
  return sizes.map((size) => {
    const test = Array.from({ length: size }, (_, i) => start + i)
    start += size
    return test
  })
}

/** Stratified folds: each class dealt round-robin into the k folds, so every fold has its share. */
export function stratified(samples: Sample[], k: number) {
  const folds: number[][] = Array.from({ length: k }, () => [])
  for (const label of [0, 1] as const) {
    samples.filter((s) => s.label === label).forEach((s, i) => folds[i % k]!.push(s.id))
  }
  return folds.map((f) => f.sort((a, b) => a - b))
}

/** One group per fold: no patient appears in both training and test. */
export function groupFolds(samples: Sample[]) {
  const groups = [...new Set(samples.map((s) => s.group))]
  return groups.map((g) => samples.filter((s) => s.group === g).map((s) => s.id))
}

/** Expanding-window time-series split: train on everything before each test block. */
export function timeSeriesSplit(n: number, k: number) {
  const size = Math.floor(n / (k + 1))
  return Array.from({ length: k }, (_, f) => {
    const testStart = n - (k - f) * size
    return {
      train: Array.from({ length: testStart }, (_, i) => i),
      test: Array.from({ length: size }, (_, i) => testStart + i),
    }
  })
}

/** Chance that at least one of n random configurations lands in the best fraction q of the space. */
export const randomSearchHit = (n: number, q = 0.05) => 1 - (1 - q) ** n
