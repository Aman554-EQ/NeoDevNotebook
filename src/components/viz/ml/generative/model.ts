/**
 * Numbers behind the Section I visuals (lessons 52–55). Each mirrors a cell of its lesson, and
 * tests/unit/ml-viz-sections-ij.test.ts pins it to the recorded output.
 */
import { DIGIT } from "../vision/model"

// ---------------------------------------------------------------- lesson 52: patches

/** The 12×12 digit of lesson 42, cut into 3×3 patches: 16 patches, like 28×28 MNIST with P = 7. */
export const PATCH_IMAGE = DIGIT
export const PATCH = 3
export const GRID = PATCH_IMAGE.length / PATCH

/** Patch k (row-major over the 4×4 grid), flattened row by row: the lesson's patchify order. */
export function patchTokens(image: number[][] = PATCH_IMAGE, P = PATCH): number[][] {
  const n = image.length / P
  const tokens: number[][] = []
  for (let gr = 0; gr < n; gr++)
    for (let gc = 0; gc < n; gc++) {
      const t: number[] = []
      for (let i = 0; i < P; i++)
        for (let j = 0; j < P; j++) t.push(image[gr * P + i]![gc * P + j]!)
      tokens.push(t)
    }
  return tokens
}

export const vitTokens = (H: number, P: number, C: number) => ({
  patches: (H / P) ** 2,
  patchLength: P * P * C,
  withCls: (H / P) ** 2 + 1,
})

// ---------------------------------------------------------------- lesson 53: CLIP

/** Lesson 53, cell 1: four image embeddings and their four captions. */
export const CLIP_IMG = [
  [0.9, 0.1, 0.2],
  [0.1, 0.8, 0.3],
  [0.2, 0.2, 0.9],
  [0.7, 0.6, 0.1],
]
export const CLIP_TXT = [
  [1.0, 0.0, 0.1],
  [0.0, 1.0, 0.2],
  [0.1, 0.1, 1.0],
  [0.6, 0.7, 0.0],
]

const unit = (v: number[]) => {
  const n = Math.hypot(...v)
  return v.map((x) => x / n)
}
const dot = (a: number[], b: number[]) => a.reduce((s, x, i) => s + x * b[i]!, 0)

export function similarity(img = CLIP_IMG, txt = CLIP_TXT): number[][] {
  const I = img.map(unit)
  const T = txt.map(unit)
  return I.map((u) => T.map((v) => dot(u, v)))
}

export function softmaxRows(m: number[][], tau: number): number[][] {
  return m.map((row) => {
    const z = row.map((s) => s / tau)
    const mx = Math.max(...z)
    const e = z.map((x) => Math.exp(x - mx))
    const sum = e.reduce((a, b) => a + b, 0)
    return e.map((x) => x / sum)
  })
}

const transpose = (m: number[][]) => m[0]!.map((_, j) => m.map((row) => row[j]!))

/** Symmetric cross-entropy with the diagonal as targets (cell 1's clip_loss). */
export function clipLoss(S: number[][], tau: number) {
  const ce = (m: number[][]) =>
    -softmaxRows(m, tau).reduce((s, row, i) => s + Math.log(row[i]!), 0) / m.length
  const i2t = ce(S)
  const t2i = ce(transpose(S))
  return { i2t, t2i, loss: (i2t + t2i) / 2 }
}

export const columnSoftmax = (S: number[][], tau: number) =>
  transpose(softmaxRows(transpose(S), tau))

// ---------------------------------------------------------------- lesson 54: VAE latent space

/** Lesson 54, cell 4: mean code μ and mean σ of each digit's test images (2-D latent VAE). */
export const VAE_CLASSES: { digit: number; mu: [number, number]; sigma: [number, number] }[] = [
  { digit: 0, mu: [2.26, -0.14], sigma: [0.09, 0.07] },
  { digit: 1, mu: [-1.81, -0.02], sigma: [0.09, 0.06] },
  { digit: 2, mu: [0.3, -0.23], sigma: [0.03, 0.03] },
  { digit: 3, mu: [-0.01, -1.22], sigma: [0.05, 0.09] },
  { digit: 4, mu: [-0.04, 0.61], sigma: [0.03, 0.04] },
  { digit: 5, mu: [0.26, -0.48], sigma: [0.04, 0.06] },
  { digit: 6, mu: [0.99, -0.14], sigma: [0.03, 0.03] },
  { digit: 7, mu: [-0.24, 1.83], sigma: [0.05, 0.08] },
  { digit: 8, mu: [-0.14, -0.38], sigma: [0.04, 0.04] },
  { digit: 9, mu: [-0.19, 0.68], sigma: [0.03, 0.04] },
]

/** KL(N(μ, σ²) ‖ N(0, 1)) for one dimension. */
export const klNormal = (mu: number, sigma: number) =>
  0.5 * (sigma ** 2 + mu ** 2 - 1 - Math.log(sigma ** 2))

/** The worked example: μ = 1, σ = 0.5, ε = 0.8. */
export const REPARAM = { mu: 1, sigma: 0.5, eps: 0.8 }
export const reparamZ = (mu: number, sigma: number, eps: number) => mu + sigma * eps

/** Points on the straight walk from the mean code of "1" to that of "0" (cell 5's figure). */
export function latentWalk(steps = 8): [number, number][] {
  const a = VAE_CLASSES[1]!.mu
  const b = VAE_CLASSES[0]!.mu
  return Array.from({ length: steps }, (_, k) => {
    const t = k / (steps - 1)
    return [a[0] + t * (b[0] - a[0]), a[1] + t * (b[1] - a[1])]
  })
}

/** Nearest digit region (by mean code) for a latent point. */
export const nearestDigit = (z: [number, number]) =>
  VAE_CLASSES.reduce((best, c) =>
    Math.hypot(z[0] - c.mu[0], z[1] - c.mu[1]) < Math.hypot(z[0] - best.mu[0], z[1] - best.mu[1])
      ? c
      : best,
  ).digit

// ---------------------------------------------------------------- lesson 55: diffusion

export const T_STEPS = 1000

/** DDPM's linear schedule: ᾱ_t for t = 1 … T (index t − 1), as cell 1 computes it. */
export function alphaBar(T = T_STEPS, b0 = 1e-4, b1 = 0.02): number[] {
  const out: number[] = []
  let prod = 1
  for (let i = 0; i < T; i++) {
    const beta = b0 + ((b1 - b0) * i) / (T - 1)
    prod *= 1 - beta
    out.push(prod)
  }
  return out
}
export const ALPHA_BAR = alphaBar()
export const abarAt = (t: number) => (t === 0 ? 1 : ALPHA_BAR[t - 1]!)

/** A small seeded generator (mulberry32) and Box–Muller normals, so the picture is fixed. */
function mulberry32(seed: number) {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}
export function normals(n: number, seed: number): number[] {
  const rand = mulberry32(seed)
  const out: number[] = []
  while (out.length < n) {
    const u = Math.max(rand(), 1e-12)
    const v = rand()
    const r = Math.sqrt(-2 * Math.log(u))
    out.push(r * Math.cos(2 * Math.PI * v), r * Math.sin(2 * Math.PI * v))
  }
  return out.slice(0, n)
}

/** Two moons like sklearn's make_moons(noise = 0.05), standardised to mean 0 and std 1 per axis. */
export function moons(n = 240, seed = 7): { x: [number, number]; label: number }[] {
  const noise = normals(2 * n, seed)
  const raw = Array.from({ length: n }, (_, i) => {
    const half = i < n / 2
    const k = half ? i : i - n / 2
    const a = (Math.PI * k) / (n / 2 - 1)
    const x = half ? Math.cos(a) : 1 - Math.cos(a)
    const y = half ? Math.sin(a) : 0.5 - Math.sin(a)
    return {
      x: [x + 0.05 * noise[2 * i]!, y + 0.05 * noise[2 * i + 1]!] as [number, number],
      label: half ? 0 : 1,
    }
  })
  const mean = [0, 1].map((d) => raw.reduce((s, p) => s + p.x[d]!, 0) / n)
  const std = [0, 1].map((d) =>
    Math.sqrt(raw.reduce((s, p) => s + (p.x[d]! - mean[d]!) ** 2, 0) / n),
  )
  return raw.map((p) => ({
    ...p,
    x: [(p.x[0] - mean[0]!) / std[0]!, (p.x[1] - mean[1]!) / std[1]!],
  }))
}

export const MOONS = moons()
export const MOON_NOISE = normals(2 * MOONS.length, 11)

/** x_t = √ᾱ_t x_0 + √(1 − ᾱ_t) ε, with the same ε for every t (the forward process in one jump). */
export function noised(t: number): [number, number][] {
  const a = abarAt(t)
  return MOONS.map((p, i) => [
    Math.sqrt(a) * p.x[0] + Math.sqrt(1 - a) * MOON_NOISE[2 * i]!,
    Math.sqrt(a) * p.x[1] + Math.sqrt(1 - a) * MOON_NOISE[2 * i + 1]!,
  ])
}
