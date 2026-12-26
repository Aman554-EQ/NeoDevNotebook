/**
 * Pure maths behind the ML visuals (no React). Unit-tested in tests/unit/ml-viz.test.ts against the
 * numbers the lessons' notebook cells print, so a visual and its lesson always agree.
 */

/** Small deterministic PRNG (mulberry32), so every visual draws the same points on every load. */
export function rng(seed: number) {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

/** Standard normal via Box–Muller. */
export function gaussian(rand: () => number) {
  const u = Math.max(rand(), 1e-12)
  const v = rand()
  return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v)
}

export type Point2 = { x: number; y: number; label: 0 | 1 }

/** Two Gaussian blobs in [0, 1]², the dataset of the "learning types" visual. */
export function twoBlobs(n = 24, seed = 7): Point2[] {
  const rand = rng(seed)
  const pts: Point2[] = []
  for (let i = 0; i < n; i++) {
    const label = (i % 2) as 0 | 1
    const cx = label === 0 ? 0.3 : 0.7
    const cy = label === 0 ? 0.35 : 0.65
    pts.push({
      x: Math.min(0.95, Math.max(0.05, cx + 0.09 * gaussian(rand))),
      y: Math.min(0.95, Math.max(0.05, cy + 0.09 * gaussian(rand))),
      label,
    })
  }
  return pts
}

// ---------------------------------------------------------------- vectors (lesson 03)

export type Vec3 = [number, number, number]
export const dot = (a: number[], b: number[]) => a.reduce((s, v, i) => s + v * b[i]!, 0)
export const norm = (a: number[]) => Math.sqrt(dot(a, a))
export const add = (a: Vec3, b: Vec3): Vec3 => [a[0] + b[0], a[1] + b[1], a[2] + b[2]]
export const scale = (a: Vec3, k: number): Vec3 => [a[0] * k, a[1] * k, a[2] * k]
export const matVec = (m: number[][], v: number[]) => m.map((row) => dot(row, v))
export function cosine(a: number[], b: number[]) {
  return dot(a, b) / (norm(a) * norm(b))
}
/** Projection of a onto b: (a·b / b·b) b */
export function project(a: Vec3, b: Vec3): Vec3 {
  return scale(b, dot(a, b) / dot(b, b))
}

// ---------------------------------------------------------------- surfaces (lesson 04)

/** f(x, y) = x² + 3y²: a stretched bowl, minimum at (0, 0). */
export const bowl = (x: number, y: number) => x * x + 3 * y * y
export const bowlGrad = (x: number, y: number): [number, number] => [2 * x, 6 * y]

/** Gradient-descent path on the bowl from `start` with learning rate `lr`. */
export function descentPath(start: [number, number], lr: number, steps: number) {
  const path: { x: number; y: number; f: number }[] = []
  let [x, y] = start
  for (let i = 0; i <= steps; i++) {
    path.push({ x, y, f: bowl(x, y) })
    const [gx, gy] = bowlGrad(x, y)
    x -= lr * gx
    y -= lr * gy
  }
  return path
}

/** Central-difference numerical derivative, the "gradient check" of lesson 04. */
export function numericalGrad(f: (x: number, y: number) => number, x: number, y: number, h = 1e-5) {
  return [(f(x + h, y) - f(x - h, y)) / (2 * h), (f(x, y + h) - f(x, y - h)) / (2 * h)] as [
    number,
    number,
  ]
}

// ---------------------------------------------------------------- information (lesson 05)

const log2 = (v: number) => Math.log(v) / Math.LN2
/** Entropy in bits; 0·log 0 is taken as 0. (`+ 0` turns −0 into 0 for a certain outcome.) */
export const entropy = (p: number[]) => -p.reduce((s, v) => (v > 0 ? s + v * log2(v) : s), 0) + 0
/** Cross-entropy H(p, q) in bits: the average code length when the truth is p and you assumed q. */
export const crossEntropy = (p: number[], q: number[]) =>
  -p.reduce((s, v, i) => (v > 0 ? s + v * log2(q[i]!) : s), 0)
/** KL(p ‖ q) = H(p, q) − H(p) ≥ 0. */
export const klDivergence = (p: number[], q: number[]) => crossEntropy(p, q) - entropy(p)

// ---------------------------------------------------------------- training loop (lesson 06)

export type LoopEvent = {
  epoch: number
  /** Global optimizer step, counted from 1. */
  step: number
  /** Batch number inside the epoch, from 1. */
  batch: number
  samples: number[]
  seen: number
}

/** The order a training loop visits samples: shuffled per epoch, cut into batches. */
export function trainingSchedule(nSamples: number, batchSize: number, epochs: number, seed = 1) {
  const events: LoopEvent[] = []
  let step = 0
  let seen = 0
  for (let epoch = 1; epoch <= epochs; epoch++) {
    const rand = rng(seed + epoch)
    const order = Array.from({ length: nSamples }, (_, i) => i)
    for (let i = order.length - 1; i > 0; i--) {
      const j = Math.floor(rand() * (i + 1))
      ;[order[i], order[j]] = [order[j]!, order[i]!]
    }
    for (let b = 0; b * batchSize < nSamples; b++) {
      const samples = order.slice(b * batchSize, (b + 1) * batchSize)
      step += 1
      seen += samples.length
      events.push({ epoch, step, batch: b + 1, samples, seen })
    }
  }
  return events
}

export const stepsPerEpoch = (n: number, batch: number) => Math.ceil(n / batch)

// ---------------------------------------------------------------- recipe (lesson 07)

export type XY = { x: number; y: number }

/** Noisy points around y = 2x + 1, x in [0, 1]. Same idea as the lesson's NumPy data. */
export function lineData(n = 12, seed = 3): XY[] {
  const rand = rng(seed)
  return Array.from({ length: n }, (_, i) => {
    const x = (i + 0.5) / n
    return { x, y: 2 * x + 1 + 0.25 * gaussian(rand) }
  })
}

export const mse = (pts: XY[], w: number, b: number) =>
  pts.reduce((s, p) => s + (w * p.x + b - p.y) ** 2, 0) / pts.length

/** Full-batch gradient descent on MSE for y ≈ w·x + b; returns (w, b, loss) after each step. */
export function fitLine(pts: XY[], lr: number, steps: number, w0 = 0, b0 = 0) {
  const history = [{ w: w0, b: b0, loss: mse(pts, w0, b0) }]
  let w = w0
  let b = b0
  const n = pts.length
  for (let i = 0; i < steps; i++) {
    let gw = 0
    let gb = 0
    for (const p of pts) {
      const err = w * p.x + b - p.y
      gw += (2 / n) * err * p.x
      gb += (2 / n) * err
    }
    w -= lr * gw
    b -= lr * gb
    history.push({ w, b, loss: mse(pts, w, b) })
  }
  return history
}
