/**
 * Maths behind the Section B visuals (lessons 08–13). The datasets are the same literal arrays the
 * lessons' notebook cells use, so the visuals and the recorded outputs show the same numbers
 * (pinned in tests/unit/ml-viz.test.ts).
 */
import { gaussian, rng, type XY } from "../model"

// ---------------------------------------------------------------- lessons 08–09: one feature

/** 10 houses: size in 100 m², price in $100k (lesson 08, cell 1). */
export const HOUSES: XY[] = [
  [0.6, 1.9],
  [0.8, 2.4],
  [1.0, 2.6],
  [1.1, 3.1],
  [1.3, 3.3],
  [1.5, 3.9],
  [1.6, 3.8],
  [1.8, 4.6],
  [2.0, 4.7],
  [2.3, 5.6],
].map(([x, y]) => ({ x: x!, y: y! }))

const mean = (v: number[]) => v.reduce((s, a) => s + a, 0) / v.length

/** Ng's cost: J(w, b) = 1/(2m) Σ (w·x + b − y)². */
export const cost = (pts: XY[], w: number, b: number) =>
  pts.reduce((s, p) => s + (w * p.x + b - p.y) ** 2, 0) / (2 * pts.length)

/** Least-squares line: w = Σ(x−x̄)(y−ȳ) / Σ(x−x̄)², b = ȳ − w·x̄. */
export function closedForm(pts: XY[]) {
  const mx = mean(pts.map((p) => p.x))
  const my = mean(pts.map((p) => p.y))
  const sxy = pts.reduce((s, p) => s + (p.x - mx) * (p.y - my), 0)
  const sxx = pts.reduce((s, p) => s + (p.x - mx) ** 2, 0)
  const w = sxy / sxx
  return { w, b: my - w * mx }
}

/** ∂J/∂w, ∂J/∂b for the cost above (the 2 from the square cancels the ½). */
export function gradient(pts: XY[], w: number, b: number): [number, number] {
  let gw = 0
  let gb = 0
  for (const p of pts) {
    const e = w * p.x + b - p.y
    gw += e * p.x
    gb += e
  }
  return [gw / pts.length, gb / pts.length]
}

/** The cost's (constant) Hessian (1/m)[[Σx², Σx], [Σx, m]] and its eigenvalues, largest first. */
export function hessian(pts: XY[]) {
  const sxx = mean(pts.map((p) => p.x * p.x))
  const sx = mean(pts.map((p) => p.x))
  const h: [[number, number], [number, number]] = [
    [sxx, sx],
    [sx, 1],
  ]
  return { h, eig: eig2(h) }
}

/** Eigenvalues (largest first) and the angle of the first eigenvector of a symmetric 2×2 matrix. */
export function eig2([[a, c], [, d]]: [[number, number], [number, number]]) {
  const tr = a + d
  const disc = Math.sqrt(((a - d) / 2) ** 2 + c * c)
  const l1 = tr / 2 + disc
  const l2 = tr / 2 - disc
  const angle = Math.atan2(l1 - a, c) // eigenvector (c, l1 − a)
  return { l1, l2, angle: c === 0 ? (a >= d ? 0 : Math.PI / 2) : angle }
}

export type WB = { w: number; b: number; cost: number }

/** Full-batch gradient descent from (w0, b0); returns the parameters before each step and after the last. */
export function gdPath(pts: XY[], lr: number, steps: number, w0 = 0, b0 = 0): WB[] {
  const path: WB[] = []
  let w = w0
  let b = b0
  for (let i = 0; i <= steps; i++) {
    path.push({ w, b, cost: cost(pts, w, b) })
    const [gw, gb] = gradient(pts, w, b)
    w -= lr * gw
    b -= lr * gb
  }
  return path
}

/**
 * Mini-batch gradient descent: each epoch visits the points in a fixed shuffled order, `batch` at a
 * time (batch = 1 is stochastic GD, batch = m is full-batch). Returns the path after every update.
 */
export function minibatchPath(
  pts: XY[],
  lr: number,
  epochs: number,
  batch: number,
  seed = 4,
  w0 = 0,
  b0 = 0,
): WB[] {
  const path: WB[] = [{ w: w0, b: b0, cost: cost(pts, w0, b0) }]
  let w = w0
  let b = b0
  const rand = rng(seed)
  for (let e = 0; e < epochs; e++) {
    const order = pts.map((_, i) => i)
    for (let i = order.length - 1; i > 0; i--) {
      const j = Math.floor(rand() * (i + 1))
      ;[order[i], order[j]] = [order[j]!, order[i]!]
    }
    for (let s = 0; s < order.length; s += batch) {
      const chunk = order.slice(s, s + batch).map((i) => pts[i]!)
      const [gw, gb] = gradient(chunk, w, b)
      w -= lr * gw
      b -= lr * gb
      path.push({ w, b, cost: cost(pts, w, b) })
    }
  }
  return path
}

// ---------------------------------------------------------------- lesson 10: feature scaling

/**
 * 12 houses with two features on different scales: size (100 m², std ≈ 0.5) and distance to the
 * centre (km, std ≈ 4). Price in $100k. Lesson 10, cell 4.
 */
export const HOUSES2 = [
  [0.7, 12.0, 2.0],
  [0.9, 3.0, 3.6],
  [1.0, 8.5, 2.6],
  [1.2, 15.0, 2.2],
  [1.3, 5.0, 3.9],
  [1.4, 10.0, 3.2],
  [1.5, 2.0, 4.8],
  [1.7, 13.0, 3.3],
  [1.8, 6.5, 4.6],
  [2.0, 9.0, 4.5],
  [2.2, 4.0, 5.9],
  [2.4, 11.0, 5.0],
].map(([size, dist, price]) => ({ size: size!, dist: dist!, price: price! }))

export type Design = { X: number[][]; y: number[] }

/** Centre every column (so b = ȳ decouples) and optionally divide by its std (standardise). */
export function design2(standardise: boolean): Design & { mu: number[]; sd: number[] } {
  const cols = [HOUSES2.map((h) => h.size), HOUSES2.map((h) => h.dist)]
  const mu = cols.map(mean)
  const sd = cols.map((c, j) => Math.sqrt(mean(c.map((v) => (v - mu[j]!) ** 2))))
  const X = HOUSES2.map((_, i) => cols.map((c, j) => (c[i]! - mu[j]!) / (standardise ? sd[j]! : 1)))
  const my = mean(HOUSES2.map((h) => h.price))
  return { X, y: HOUSES2.map((h) => h.price - my), mu, sd }
}

/** J(w) = 1/(2m)‖Xw − y‖² on centred data, its gradient and Hessian XᵀX/m. */
export const cost2 = ({ X, y }: Design, w: number[]) =>
  X.reduce((s, row, i) => s + (row[0]! * w[0]! + row[1]! * w[1]! - y[i]!) ** 2, 0) / (2 * X.length)
export function grad2({ X, y }: Design, w: number[]): [number, number] {
  const g: [number, number] = [0, 0]
  X.forEach((row, i) => {
    const e = row[0]! * w[0]! + row[1]! * w[1]! - y[i]!
    g[0] += (e * row[0]!) / X.length
    g[1] += (e * row[1]!) / X.length
  })
  return g
}
export function hessian2({ X }: Design): [[number, number], [number, number]] {
  const m = X.length
  const s = (j: number, k: number) => X.reduce((t, r) => t + r[j]! * r[k]!, 0) / m
  return [
    [s(0, 0), s(0, 1)],
    [s(1, 0), s(1, 1)],
  ]
}
/** Exact minimiser of the 2-feature cost (solve the 2×2 normal equations). */
export function solve2(d: Design): [number, number] {
  const [[a, c], [, e]] = hessian2(d)
  const r0 = d.X.reduce((t, r, i) => t + r[0]! * d.y[i]!, 0) / d.X.length
  const r1 = d.X.reduce((t, r, i) => t + r[1]! * d.y[i]!, 0) / d.X.length
  const det = a * e - c * c
  return [(e * r0 - c * r1) / det, (a * r1 - c * r0) / det]
}
/** Gradient descent until the cost is within `tol` of the minimum (or `max` steps). */
export function gd2(d: Design, lr: number, max: number, tol = 1e-6) {
  const best = cost2(d, solve2(d))
  let w: [number, number] = [0, 0]
  const path = [w]
  for (let i = 0; i < max && cost2(d, w) - best > tol; i++) {
    const g = grad2(d, w)
    w = [w[0] - lr * g[0], w[1] - lr * g[1]]
    path.push(w)
  }
  return { path, steps: path.length - 1, converged: cost2(d, w) - best <= tol }
}

// ---------------------------------------------------------------- lesson 11: logistic regression

/** Two exam scores (0–10) and admitted (1) or not (0). Lesson 11, cell 2. */
export const EXAMS: { x1: number; x2: number; y: 0 | 1 }[] = [
  [2.0, 3.0, 0],
  [3.0, 2.0, 0],
  [2.5, 5.5, 0],
  [4.0, 3.5, 0],
  [1.5, 7.0, 0],
  [5.0, 2.0, 0],
  [3.5, 5.0, 0],
  [6.0, 3.5, 0],
  [4.5, 6.0, 1],
  [6.5, 5.0, 1],
  [5.5, 7.0, 1],
  [7.0, 6.5, 1],
  [8.0, 4.0, 1],
  [6.0, 8.0, 1],
  [7.5, 8.0, 1],
  [3.5, 8.5, 1],
  [5.0, 4.5, 1],
  [4.0, 7.0, 0],
].map(([x1, x2, y]) => ({ x1: x1!, x2: x2!, y: y as 0 | 1 }))

export const sigmoid = (z: number) => 1 / (1 + Math.exp(-z))

/** Mean binary cross-entropy of p = σ(w·x + b), computed stably from the logit z. */
export function logLoss(data: typeof EXAMS, w: [number, number], b: number) {
  return (
    data.reduce((s, d) => {
      const z = w[0] * d.x1 + w[1] * d.x2 + b
      // −[y log σ(z) + (1−y) log(1−σ(z))] = log(1 + e^z) − y·z, written to avoid overflow
      return s + Math.max(z, 0) + Math.log1p(Math.exp(-Math.abs(z))) - d.y * z
    }, 0) / data.length
  )
}

/** Gradient descent on the log-loss; features are standardised inside (as the lesson does). */
export function fitLogistic(data: typeof EXAMS, lr: number, steps: number) {
  const m1 = mean(data.map((d) => d.x1))
  const m2 = mean(data.map((d) => d.x2))
  const s1 = Math.sqrt(mean(data.map((d) => (d.x1 - m1) ** 2)))
  const s2 = Math.sqrt(mean(data.map((d) => (d.x2 - m2) ** 2)))
  const z = data.map((d) => ({ x1: (d.x1 - m1) / s1, x2: (d.x2 - m2) / s2, y: d.y }))
  let w: [number, number] = [0, 0]
  let b = 0
  const history: { step: number; w: [number, number]; b: number; loss: number }[] = []
  for (let i = 0; i <= steps; i++) {
    history.push({ step: i, w, b, loss: logLoss(z, w, b) })
    let g1 = 0
    let g2 = 0
    let gb = 0
    for (const d of z) {
      const e = sigmoid(w[0] * d.x1 + w[1] * d.x2 + b) - d.y
      g1 += e * d.x1
      g2 += e * d.x2
      gb += e
    }
    const n = z.length
    w = [w[0] - (lr * g1) / n, w[1] - (lr * g2) / n]
    b -= (lr * gb) / n
  }
  /** Convert standardised weights back to raw exam scores: w_raw = w/s, b_raw = b − Σ w·m/s. */
  const raw = (h: (typeof history)[number]) => ({
    w: [h.w[0] / s1, h.w[1] / s2] as [number, number],
    b: h.b - (h.w[0] * m1) / s1 - (h.w[1] * m2) / s2,
  })
  return { history, raw }
}

/**
 * 40 points without randomness (so Python rebuilds them exactly): even i inside radius 0.8 (y = 1),
 * odd i in a ring from 1.25 to 1.75 (y = 0), spread around the circle by the golden angle.
 * No straight line separates them. Lesson 11, cell 7.
 */
export function ringData() {
  return Array.from({ length: 40 }, (_, i) => {
    const inside = i % 2 === 0
    const r = inside ? 0.3 + 0.5 * ((i * 0.37) % 1) : 1.25 + 0.5 * ((i * 0.61) % 1)
    const t = i * 2.399963
    return { x1: r * Math.cos(t), x2: r * Math.sin(t), y: (inside ? 1 : 0) as 0 | 1 }
  })
}

// ---------------------------------------------------------------- lesson 12: loss shapes

export const LOSSES = {
  mse: (r: number) => r * r,
  mae: (r: number) => Math.abs(r),
  huber: (r: number, d = 1) => (Math.abs(r) <= d ? 0.5 * r * r : d * (Math.abs(r) - 0.5 * d)),
  logcosh: (r: number) => Math.abs(r) + Math.log1p(Math.exp(-2 * Math.abs(r))) - Math.LN2,
}
/** Derivatives w.r.t. the residual r = ŷ − y: how hard each loss pushes on one example. */
export const LOSS_GRADS = {
  mse: (r: number) => 2 * r,
  mae: (r: number) => Math.sign(r),
  huber: (r: number, d = 1) => (Math.abs(r) <= d ? r : d * Math.sign(r)),
  logcosh: (r: number) => Math.tanh(r),
}
/** Classification losses as a function of the margin m = y·z (y ∈ {−1, +1}, z the logit). */
export const MARGIN_LOSSES = {
  zeroOne: (m: number) => (m <= 0 ? 1 : 0),
  logistic: (m: number) => Math.log1p(Math.exp(-m)) / Math.LN2, // in bits, so it passes (0, 1)
  hinge: (m: number) => Math.max(0, 1 - m),
  /** Focal loss on p = σ(m), γ = 2, in bits: −(1−p)^γ log₂ p. */
  focal: (m: number, gamma = 2) => {
    const p = sigmoid(m)
    return -((1 - p) ** gamma) * (Math.log(p) / Math.LN2)
  },
}

/** The constant c minimising Σ L(c − yᵢ): mean for MSE, median for MAE (Lesson 12, cell 2). */
export const BILLS = [12, 15, 14, 13, 16, 15, 14, 95]
export function bestConstant(values: number[], loss: (r: number) => number) {
  let best = values[0]!
  let bestLoss = Infinity
  const lo = Math.min(...values)
  const hi = Math.max(...values)
  for (let k = 0; k <= 20000; k++) {
    const c = lo + ((hi - lo) * k) / 20000
    const l = values.reduce((s, v) => s + loss(c - v), 0)
    if (l < bestLoss) {
      bestLoss = l
      best = c
    }
  }
  return best
}

// ---------------------------------------------------------------- lesson 13: bias and variance

/** The true function of the bias–variance experiment and a noisy training set drawn from it. */
export const truth = (x: number) => Math.sin(2 * Math.PI * x)
export function noisySample(n: number, seed: number, noise = 0.3) {
  const rand = rng(seed)
  return Array.from({ length: n }, (_, i) => {
    const x = (i + rand()) / n
    return { x, y: truth(x) + noise * gaussian(rand) }
  })
}

/** Solve A·x = v with Gaussian elimination and partial pivoting (A is small and square). */
export function solve(A: number[][], v: number[]) {
  const n = v.length
  const M = A.map((row, i) => [...row, v[i]!])
  for (let c = 0; c < n; c++) {
    let p = c
    for (let r = c + 1; r < n; r++) if (Math.abs(M[r]![c]!) > Math.abs(M[p]![c]!)) p = r
    ;[M[c], M[p]] = [M[p]!, M[c]!]
    for (let r = c + 1; r < n; r++) {
      const f = M[r]![c]! / M[c]![c]!
      for (let k = c; k <= n; k++) M[r]![k]! -= f * M[c]![k]!
    }
  }
  const x = new Array<number>(n).fill(0)
  for (let r = n - 1; r >= 0; r--) {
    let s = M[r]![n]!
    for (let k = r + 1; k < n; k++) s -= M[r]![k]! * x[k]!
    x[r] = s / M[r]![r]!
  }
  return x
}

/**
 * Ridge polynomial fit of a given degree on x mapped to [−1, 1]: minimises
 * Σ(ŷ − y)² + λ Σ_{j≥1} w_j² (the intercept is not penalised). Returns a predictor.
 */
export function ridgePoly(pts: XY[], degree: number, lambda: number) {
  const feats = (x: number) => Array.from({ length: degree + 1 }, (_, j) => (2 * x - 1) ** j)
  const P = pts.map((p) => feats(p.x))
  const k = degree + 1
  const A = Array.from({ length: k }, (_, i) =>
    Array.from(
      { length: k },
      (_, j) => P.reduce((s, r) => s + r[i]! * r[j]!, 0) + (i === j && i > 0 ? lambda : 0),
    ),
  )
  const v = Array.from({ length: k }, (_, i) => P.reduce((s, r, n) => s + r[i]! * pts[n]!.y, 0))
  const w = solve(A, v)
  return (x: number) => feats(x).reduce((s, f, j) => s + f * w[j]!, 0)
}

/**
 * Bias², variance and noise of a ridge polynomial, estimated over `trials` training sets of size
 * `n` on a grid of test x values: E[(y − f̂)²] = bias² + variance + σ².
 */
export function biasVariance(
  degree: number,
  lambda: number,
  { trials = 60, n = 15, noise = 0.3, grid = 41 } = {},
) {
  const xs = Array.from({ length: grid }, (_, i) => (i + 0.5) / grid)
  const fits = Array.from({ length: trials }, (_, t) => {
    const f = ridgePoly(noisySample(n, 100 + t, noise), degree, lambda)
    return xs.map(f)
  })
  const avg = xs.map((_, i) => mean(fits.map((f) => f[i]!)))
  const bias2 = mean(xs.map((x, i) => (avg[i]! - truth(x)) ** 2))
  const variance = mean(xs.map((_, i) => mean(fits.map((f) => (f[i]! - avg[i]!) ** 2))))
  return { xs, fits, avg, bias2, variance, noise2: noise * noise }
}

/**
 * Logistic regression by gradient descent on any feature rows (standardised inside, weights
 * returned for the standardised features together with the scaler). Used for the ring data.
 */
export function logisticGD(F: number[][], y: number[], lr: number, steps: number) {
  const d = F[0]!.length
  const mu = Array.from({ length: d }, (_, j) => mean(F.map((r) => r[j]!)))
  const sd = Array.from({ length: d }, (_, j) =>
    Math.sqrt(mean(F.map((r) => (r[j]! - mu[j]!) ** 2))),
  )
  const Z = F.map((r) => r.map((v, j) => (v - mu[j]!) / sd[j]!))
  let w = new Array<number>(d).fill(0)
  let b = 0
  for (let s = 0; s < steps; s++) {
    const g = new Array<number>(d).fill(0)
    let gb = 0
    Z.forEach((r, i) => {
      const e = sigmoid(r.reduce((t, v, j) => t + v * w[j]!, b)) - y[i]!
      r.forEach((v, j) => (g[j]! += (e * v) / Z.length))
      gb += e / Z.length
    })
    w = w.map((v, j) => v - lr * g[j]!)
    b -= lr * gb
  }
  const prob = (row: number[]) =>
    sigmoid(row.reduce((t, v, j) => t + ((v - mu[j]!) / sd[j]!) * w[j]!, b))
  const accuracy = mean(F.map((r, i) => ((prob(r) > 0.5 ? 1 : 0) === y[i] ? 1 : 0)))
  return { prob, accuracy }
}
