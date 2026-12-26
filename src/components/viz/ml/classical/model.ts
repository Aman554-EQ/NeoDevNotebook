/**
 * Maths behind the Section D visuals (lessons 18–25): k-nearest neighbours, naive Bayes, a soft-margin
 * linear SVM, the kernel lift, CART trees, bagging, boosting with stumps and the GBM tricks.
 * Datasets are literal or seeded so every visual is the same on every load; the numbers each lesson
 * quotes from a visual are pinned in tests/unit/ml-viz-sections-de.test.ts.
 */
import { gaussian, rng } from "../model"

export type P2 = { x: number; y: number; label: 0 | 1 }

const clamp01 = (v: number) => Math.min(0.97, Math.max(0.03, v))

/** Two interleaving half-moons inside [0, 1]² (like sklearn's make_moons), deterministic. */
export function moons(n = 60, noise = 0.14, seed = 3): P2[] {
  const rand = rng(seed)
  return Array.from({ length: n }, (_, i) => {
    const label = (i % 2) as 0 | 1
    const t = Math.PI * ((Math.floor(i / 2) + 0.5) / Math.ceil(n / 2))
    const [cx, cy] = label === 0 ? [Math.cos(t), Math.sin(t)] : [1 - Math.cos(t), 0.5 - Math.sin(t)]
    // map x ∈ [−1, 2] and y ∈ [−0.5, 1] into the unit square with a margin for the noise
    return {
      x: clamp01((cx + 1.6 + noise * 3 * gaussian(rand)) / 4.2),
      y: clamp01((cy + 0.9 + noise * 1.5 * gaussian(rand)) / 2.3),
      label,
    }
  })
}

const dist2 = (a: { x: number; y: number }, b: { x: number; y: number }) =>
  (a.x - b.x) ** 2 + (a.y - b.y) ** 2

// ---------------------------------------------------------------- lesson 18: kNN

/** The k nearest training points to q (Euclidean), nearest first. */
export function neighbours(data: P2[], q: { x: number; y: number }, k: number) {
  return data
    .map((p, i) => ({ p, i, d: Math.sqrt(dist2(p, q)) }))
    .sort((a, b) => a.d - b.d || a.i - b.i)
    .slice(0, k)
}

/** Share of the k nearest neighbours with label 1 (the kNN "probability"). */
export const knnProb = (data: P2[], q: { x: number; y: number }, k: number) =>
  neighbours(data, q, k).reduce((s, n) => s + n.p.label, 0) / k

/**
 * Curse of dimensionality: for uniform points in the unit cube, the ratio between the farthest and
 * nearest distance from a random query shrinks towards 1 as the dimension grows.
 */
export function distanceContrast(dim: number, n = 500, seed = 1) {
  const rand = rng(seed + dim)
  const pts = Array.from({ length: n }, () => Array.from({ length: dim }, rand))
  const q = Array.from({ length: dim }, rand)
  const d = pts.map((p) => Math.sqrt(p.reduce((s, v, j) => s + (v - q[j]!) ** 2, 0)))
  return Math.max(...d) / Math.min(...d)
}

// ---------------------------------------------------------------- lesson 19: naive Bayes

/** A toy spam filter: P(word | class) with Laplace smoothing from word counts. Lesson 19, cell 2. */
export const SPAM_COUNTS = {
  spam: { emails: 40, words: { free: 24, winner: 14, meeting: 2, invoice: 6 } },
  ham: { emails: 60, words: { free: 6, winner: 1, meeting: 30, invoice: 12 } },
}
export type Word = keyof typeof SPAM_COUNTS.spam.words

/** P(word appears | class) = (count + α) / (emails + 2α): Bernoulli naive Bayes with smoothing. */
export const wordProb = (cls: "spam" | "ham", w: Word, alpha = 1) =>
  (SPAM_COUNTS[cls].words[w] + alpha) / (SPAM_COUNTS[cls].emails + 2 * alpha)

/** Posterior P(spam | the listed words are present), updating the odds one word at a time. */
export function spamPosterior(words: Word[], alpha = 1) {
  const prior = SPAM_COUNTS.spam.emails / (SPAM_COUNTS.spam.emails + SPAM_COUNTS.ham.emails)
  let logOdds = Math.log(prior / (1 - prior))
  const steps = [{ word: null as Word | null, ratio: 1, p: prior }]
  for (const w of words) {
    const ratio = wordProb("spam", w, alpha) / wordProb("ham", w, alpha)
    logOdds += Math.log(ratio)
    steps.push({ word: w, ratio, p: 1 / (1 + Math.exp(-logOdds)) })
  }
  return steps
}

// ---------------------------------------------------------------- lesson 20: SVM

/** 14 points, linearly separable with a clear gap; label 1 upper right. Lesson 20, cell 1. */
export const SVM_POINTS: P2[] = [
  [0.15, 0.3, 0],
  [0.25, 0.15, 0],
  [0.3, 0.42, 0],
  [0.42, 0.25, 0],
  [0.2, 0.55, 0],
  [0.48, 0.1, 0],
  [0.4, 0.45, 0],
  [0.62, 0.78, 1],
  [0.75, 0.6, 1],
  [0.8, 0.85, 1],
  [0.55, 0.9, 1],
  [0.9, 0.7, 1],
  [0.7, 0.95, 1],
  [0.65, 0.62, 1],
].map(([x, y, label]) => ({ x: x!, y: y!, label: label as 0 | 1 }))

/**
 * Soft-margin linear SVM, minimising ½‖w‖² + C Σ max(0, 1 − yᵢ(w·xᵢ + b))² (the squared hinge, which
 * scikit-learn's LinearSVC also uses by default) with Newton's method: smooth, convex, exact in a few
 * steps. A large C approximates the hard margin. y ∈ {−1, +1}.
 */
export function fitSvm(data: P2[], C: number, iterations = 60) {
  const X = data.map((p) => [p.x, p.y, 1])
  const Y = data.map((p) => (p.label === 1 ? 1 : -1))
  const objective = (t: number[]) =>
    0.5 * (t[0]! ** 2 + t[1]! ** 2) +
    C *
      X.reduce(
        (s, x, i) => s + Math.max(0, 1 - Y[i]! * (x[0]! * t[0]! + x[1]! * t[1]! + t[2]!)) ** 2,
        0,
      )
  let t = [0, 0, 0]
  for (let it = 0; it < iterations; it++) {
    const g = [t[0]!, t[1]!, 0]
    const H = [
      [1, 0, 0],
      [0, 1, 0],
      [0, 0, 1e-9],
    ]
    X.forEach((x, i) => {
      const m = Y[i]! * (x[0]! * t[0]! + x[1]! * t[1]! + t[2]!)
      if (m < 1) {
        for (let a = 0; a < 3; a++) {
          g[a]! -= 2 * C * (1 - m) * Y[i]! * x[a]!
          for (let c = 0; c < 3; c++) H[a]![c]! += 2 * C * x[a]! * x[c]!
        }
      }
    })
    const step = solve3(H, g)
    let lr = 1
    const f0 = objective(t)
    while (lr > 1e-6 && objective(t.map((v, a) => v - lr * step[a]!)) > f0 - 1e-12) lr /= 2
    if (lr <= 1e-6) break
    t = t.map((v, a) => v - lr * step[a]!)
  }
  const w: [number, number] = [t[0]!, t[1]!]
  const b = t[2]!
  const margins = X.map((x, i) => Y[i]! * (x[0]! * w[0] + x[1]! * w[1] + b))
  return {
    w,
    b,
    /** Width of the band between the two margin lines, w·x + b = ±1. */
    width: 2 / Math.hypot(w[0], w[1]),
    /** Points on or inside the margin: the support vectors. */
    support: margins.map((m, i) => (m <= 1.01 ? i : -1)).filter((i) => i >= 0),
    /** Points strictly inside the margin or on the wrong side. */
    violations: margins.filter((m) => m < 0.99).length,
    misclassified: margins.filter((m) => m < 0).length,
  }
}

/** Solve a 3×3 linear system (Cramer's rule; the systems here are small and well-conditioned). */
function solve3(A: number[][], v: number[]) {
  const det = (M: number[][]) =>
    M[0]![0]! * (M[1]![1]! * M[2]![2]! - M[1]![2]! * M[2]![1]!) -
    M[0]![1]! * (M[1]![0]! * M[2]![2]! - M[1]![2]! * M[2]![0]!) +
    M[0]![2]! * (M[1]![0]! * M[2]![1]! - M[1]![1]! * M[2]![0]!)
  const D = det(A)
  return [0, 1, 2].map((c) => det(A.map((row, r) => row.map((x, k) => (k === c ? v[r]! : x)))) / D)
}

// ---------------------------------------------------------------- lesson 21: kernel lift

/** Inner disc (label 1) and an outer ring (label 0); z = x² + y² separates them with a plane. */
export function discAndRing(n = 48) {
  return Array.from({ length: n }, (_, i) => {
    const inside = i % 2 === 0
    const r = inside ? 0.25 + 0.45 * ((i * 0.37) % 1) : 1.1 + 0.4 * ((i * 0.61) % 1)
    const t = i * 2.399963
    const x = r * Math.cos(t)
    const y = r * Math.sin(t)
    return { x, y, z: x * x + y * y, label: (inside ? 1 : 0) as 0 | 1 }
  })
}

/** Polynomial kernel (x·z + c)^d and its explicit degree-2 feature map, which give the same number. */
export const polyKernel = (a: number[], b: number[], c = 1, d = 2) =>
  (a.reduce((s, v, i) => s + v * b[i]!, 0) + c) ** d
export function phi2(v: [number, number], c = 1) {
  const [x, y] = v
  return [x * x, y * y, Math.SQRT2 * x * y, Math.sqrt(2 * c) * x, Math.sqrt(2 * c) * y, c]
}
export const rbf = (a: number[], b: number[], gamma: number) =>
  Math.exp(-gamma * a.reduce((s, v, i) => s + (v - b[i]!) ** 2, 0))

// ---------------------------------------------------------------- lessons 22–23: trees

export type Leaf = { kind: "leaf"; value: number; n: number; impurity: number }
export type Split = {
  kind: "split"
  feature: "x" | "y"
  threshold: number
  gain: number
  n: number
  impurity: number
  left: Node
  right: Node
}
export type Node = Leaf | Split

export const gini = (pos: number, n: number) =>
  n === 0 ? 0 : 1 - (pos / n) ** 2 - (1 - pos / n) ** 2
export const entropyBits = (pos: number, n: number) => {
  if (n === 0 || pos === 0 || pos === n) return 0
  const p = pos / n
  return -(p * Math.log2(p) + (1 - p) * Math.log2(1 - p))
}

/** The best single split by Gini decrease, over both features and every midpoint between values. */
export function bestSplit(data: P2[], features: ("x" | "y")[] = ["x", "y"]) {
  const n = data.length
  const pos = data.reduce((s, p) => s + p.label, 0)
  const parent = gini(pos, n)
  let best: { feature: "x" | "y"; threshold: number; gain: number } | null = null
  for (const f of features) {
    const sorted = [...data].sort((a, b) => a[f] - b[f])
    let leftPos = 0
    for (let i = 1; i < n; i++) {
      leftPos += sorted[i - 1]!.label
      if (sorted[i]![f] === sorted[i - 1]![f]) continue
      const child = (i / n) * gini(leftPos, i) + ((n - i) / n) * gini(pos - leftPos, n - i)
      const gain = parent - child
      if (!best || gain > best.gain + 1e-12) {
        best = { feature: f, threshold: (sorted[i]![f] + sorted[i - 1]![f]) / 2, gain }
      }
    }
  }
  return best
}

/** CART for classification: grow to `maxDepth`, stop at pure nodes or fewer than `minSamples` rows. */
export function buildTree(
  data: P2[],
  maxDepth: number,
  minSamples = 2,
  features: (rows: P2[]) => ("x" | "y")[] = () => ["x", "y"],
): Node {
  const n = data.length
  const pos = data.reduce((s, p) => s + p.label, 0)
  const impurity = gini(pos, n)
  const leaf: Leaf = { kind: "leaf", value: n ? pos / n : 0, n, impurity }
  if (maxDepth === 0 || n < minSamples || impurity === 0) return leaf
  const s = bestSplit(data, features(data))
  if (!s || s.gain <= 0) return leaf
  const left = data.filter((p) => p[s.feature] <= s.threshold)
  const right = data.filter((p) => p[s.feature] > s.threshold)
  return {
    kind: "split",
    ...s,
    n,
    impurity,
    left: buildTree(left, maxDepth - 1, minSamples, features),
    right: buildTree(right, maxDepth - 1, minSamples, features),
  }
}

export function predictTree(node: Node, q: { x: number; y: number }): number {
  return node.kind === "leaf"
    ? node.value
    : predictTree(q[node.feature] <= node.threshold ? node.left : node.right, q)
}

export const countLeaves = (node: Node): number =>
  node.kind === "leaf" ? 1 : countLeaves(node.left) + countLeaves(node.right)

export const accuracy = (data: P2[], predict: (q: P2) => number) =>
  data.filter((p) => (predict(p) > 0.5 ? 1 : 0) === p.label).length / data.length

/**
 * Bagging / random forest: `trees` CART trees, each on a bootstrap sample (and, if `featureSubsample`,
 * one random feature per split). Also returns the out-of-bag accuracy.
 */
export function forest(
  data: P2[],
  trees: number,
  maxDepth: number,
  featureSubsample: boolean,
  seed = 9,
) {
  const rand = rng(seed)
  const members = Array.from({ length: trees }, () => {
    const idx = data.map(() => Math.floor(rand() * data.length))
    const bag = idx.map((i) => data[i]!)
    const inBag = new Set(idx)
    const feats = featureSubsample
      ? () => [rand() < 0.5 ? "x" : "y"] as ("x" | "y")[]
      : () => ["x", "y"] as ("x" | "y")[]
    return { tree: buildTree(bag, maxDepth, 2, feats), inBag }
  })
  const predict = (q: { x: number; y: number }, upTo = trees) =>
    members.slice(0, upTo).reduce((s, m) => s + (predictTree(m.tree, q) > 0.5 ? 1 : 0), 0) / upTo
  // Out-of-bag: each point is voted on only by the trees that never saw it.
  let correct = 0
  let counted = 0
  data.forEach((p, i) => {
    const votes = members.filter((m) => !m.inBag.has(i))
    if (!votes.length) return
    const share =
      votes.reduce((s, m) => s + (predictTree(m.tree, p) > 0.5 ? 1 : 0), 0) / votes.length
    counted++
    if ((share > 0.5 ? 1 : 0) === p.label) correct++
  })
  return { members, predict, oob: correct / counted }
}

// ---------------------------------------------------------------- lesson 24: boosting

/** 1-D regression data for boosting: y = sin(2πx)-ish plus a step, 30 points. Lesson 24, cell 4. */
export const BOOST_X = Array.from({ length: 30 }, (_, i) => (i + 0.5) / 30)
export const BOOST_Y = BOOST_X.map(
  (x, i) => Math.sin(2 * Math.PI * x) + (x > 0.6 ? 0.8 : 0) + 0.15 * Math.sin(37 * i),
)

/** Least-squares stump on 1-D data: the threshold and two leaf means that best fit `r`. */
export function fitStump(x: number[], r: number[]) {
  let best = { threshold: 0, left: 0, right: 0, sse: Infinity }
  for (let i = 1; i < x.length; i++) {
    const t = (x[i - 1]! + x[i]!) / 2
    const L = r.filter((_, j) => x[j]! <= t)
    const R = r.filter((_, j) => x[j]! > t)
    const ml = L.reduce((s, v) => s + v, 0) / L.length
    const mr = R.reduce((s, v) => s + v, 0) / R.length
    const sse = L.reduce((s, v) => s + (v - ml) ** 2, 0) + R.reduce((s, v) => s + (v - mr) ** 2, 0)
    if (sse < best.sse) best = { threshold: t, left: ml, right: mr, sse }
  }
  return best
}

/** Gradient boosting for squared error: start at the mean, add η × a stump fitted to the residuals. */
export function boost(x: number[], y: number[], rounds: number, eta: number) {
  const f0 = y.reduce((s, v) => s + v, 0) / y.length
  let pred = x.map(() => f0)
  const history = [{ pred, stump: null as ReturnType<typeof fitStump> | null, mse: mseOf(y, pred) }]
  for (let m = 0; m < rounds; m++) {
    const residual = y.map((v, i) => v - pred[i]!)
    const s = fitStump(x, residual)
    pred = pred.map((p, i) => p + eta * (x[i]! <= s.threshold ? s.left : s.right))
    history.push({ pred, stump: s, mse: mseOf(y, pred) })
  }
  return history
}
const mseOf = (y: number[], p: number[]) =>
  y.reduce((s, v, i) => s + (v - p[i]!) ** 2, 0) / y.length

/** AdaBoost's weight for a weak learner with weighted error ε: α = ½ ln((1 − ε)/ε). */
export const adaAlpha = (eps: number) => 0.5 * Math.log((1 - eps) / eps)

// ---------------------------------------------------------------- lesson 25: GBM tricks

/** XGBoost's split gain from gradient sums G and hessian sums H (λ, γ regularisation). */
export const xgbGain = (GL: number, HL: number, GR: number, HR: number, lambda = 1, gamma = 0) =>
  0.5 * (GL ** 2 / (HL + lambda) + GR ** 2 / (HR + lambda) - (GL + GR) ** 2 / (HL + HR + lambda)) -
  gamma
/** XGBoost's optimal leaf weight w* = −G / (H + λ). */
export const xgbLeaf = (G: number, H: number, lambda = 1) => -G / (H + lambda)

/**
 * CatBoost-style ordered target statistic: encode each row's category with the mean target of the
 * rows *before* it with the same category, smoothed towards the prior.
 */
export function orderedTargetStat(cats: string[], y: number[], prior: number, a = 1) {
  const sum = new Map<string, number>()
  const count = new Map<string, number>()
  return cats.map((c, i) => {
    const s = sum.get(c) ?? 0
    const n = count.get(c) ?? 0
    const enc = (s + a * prior) / (n + a)
    sum.set(c, s + y[i]!)
    count.set(c, n + 1)
    return enc
  })
}

/** Equal-frequency histogram bin edges (LightGBM / XGBoost `hist`): `bins` buckets for `values`. */
export function quantileBins(values: number[], bins: number) {
  const s = [...values].sort((a, b) => a - b)
  return Array.from({ length: bins - 1 }, (_, k) => s[Math.floor(((k + 1) * s.length) / bins)]!)
}
