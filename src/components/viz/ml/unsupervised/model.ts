/**
 * Maths behind the Section E visuals (lessons 26–31): k-means and k-means++, DBSCAN, a Gaussian
 * mixture fitted by EM, PCA in 3D, a Gaussian density anomaly detector, matrix factorisation and
 * self-training. Deterministic data; numbers quoted by the lessons are pinned in
 * tests/unit/ml-viz-sections-de.test.ts.
 */
import { gaussian, rng } from "../model"

export type Pt = { x: number; y: number }

/** Gaussian blobs in the unit square: `centers` with a per-blob spread, `per` points each. */
export function blobs(
  centers: [number, number, number][],
  per: number,
  seed = 2,
): (Pt & { k: number })[] {
  const rand = rng(seed)
  return centers.flatMap(([cx, cy, s], k) =>
    Array.from({ length: per }, () => ({
      x: cx + s * gaussian(rand),
      y: cy + s * gaussian(rand),
      k,
    })),
  )
}

/** Three round clusters: the k-means visual (lesson 26). */
export const THREE_BLOBS = blobs(
  [
    [0.25, 0.7, 0.07],
    [0.7, 0.75, 0.07],
    [0.55, 0.25, 0.08],
  ],
  25,
)

const d2 = (a: Pt, b: Pt) => (a.x - b.x) ** 2 + (a.y - b.y) ** 2

export const inertia = (pts: Pt[], centers: Pt[], assign: number[]) =>
  pts.reduce((s, p, i) => s + d2(p, centers[assign[i]!]!), 0)

export const assignTo = (pts: Pt[], centers: Pt[]) =>
  pts.map((p) => {
    let best = 0
    for (let c = 1; c < centers.length; c++)
      if (d2(p, centers[c]!) < d2(p, centers[best]!)) best = c
    return best
  })

/** Lloyd's algorithm from given starting centres; records every assign and update step. */
export function lloyd(pts: Pt[], init: Pt[], maxIter = 20) {
  let centers = init.map((c) => ({ ...c }))
  const steps: { centers: Pt[]; assign: number[]; inertia: number }[] = []
  for (let it = 0; it < maxIter; it++) {
    const assign = assignTo(pts, centers)
    steps.push({ centers, assign, inertia: inertia(pts, centers, assign) })
    const next = centers.map((c, k) => {
      const members = pts.filter((_, i) => assign[i] === k)
      if (!members.length) return c
      return {
        x: members.reduce((s, p) => s + p.x, 0) / members.length,
        y: members.reduce((s, p) => s + p.y, 0) / members.length,
      }
    })
    const moved = next.some((c, k) => d2(c, centers[k]!) > 1e-14)
    centers = next
    if (!moved) break
  }
  const assign = assignTo(pts, centers)
  steps.push({ centers, assign, inertia: inertia(pts, centers, assign) })
  return steps
}

/** k-means++ seeding: each next centre is drawn with probability ∝ squared distance to the nearest one. */
export function kmeansPlusPlus(pts: Pt[], k: number, seed = 4) {
  const rand = rng(seed)
  const centers = [pts[Math.floor(rand() * pts.length)]!]
  while (centers.length < k) {
    const dist = pts.map((p) => Math.min(...centers.map((c) => d2(p, c))))
    const total = dist.reduce((s, v) => s + v, 0)
    let r = rand() * total
    let i = 0
    while (r > dist[i]! && i < pts.length - 1) r -= dist[i++]!
    centers.push(pts[i]!)
  }
  return centers.map((c) => ({ x: c.x, y: c.y }))
}

/** Mean silhouette: (b − a) / max(a, b) per point, a = mean distance in own cluster, b = nearest other. */
export function silhouette(pts: Pt[], assign: number[]) {
  const k = Math.max(...assign) + 1
  const scores = pts.map((p, i) => {
    const mean = (c: number) => {
      const others = pts.filter((_, j) => assign[j] === c && j !== i)
      return others.length ? others.reduce((s, q) => s + Math.sqrt(d2(p, q)), 0) / others.length : 0
    }
    const a = mean(assign[i]!)
    let b = Infinity
    for (let c = 0; c < k; c++) if (c !== assign[i]) b = Math.min(b, mean(c))
    return b === Infinity ? 0 : (b - a) / Math.max(a, b)
  })
  return scores.reduce((s, v) => s + v, 0) / scores.length
}

// ---------------------------------------------------------------- lesson 27: beyond k-means

const clamp01 = (v: number) => Math.min(0.97, Math.max(0.03, v))

/** Two interleaving moons (arcs) plus a few scattered noise points, inside the unit square. */
export function moonsWithNoise(n = 80, seed = 6) {
  const rand = rng(seed)
  const pts: (Pt & { k: number })[] = []
  for (let i = 0; i < n; i++) {
    const k = i % 2
    const t = Math.PI * (Math.floor(i / 2) / (n / 2 - 1))
    const [cx, cy] = k === 0 ? [Math.cos(t), Math.sin(t)] : [1 - Math.cos(t), 0.5 - Math.sin(t)]
    pts.push({
      x: clamp01((cx + 1.1) / 3.2 + 0.02 * gaussian(rand)),
      y: clamp01((cy + 0.7) / 1.9 + 0.02 * gaussian(rand)),
      k,
    })
  }
  for (let i = 0; i < 6; i++) pts.push({ x: 0.05 + 0.9 * rand(), y: 0.05 + 0.9 * rand(), k: -1 })
  return pts
}

/** DBSCAN: −1 = noise; clusters numbered from 0 in order of discovery. */
export function dbscan(pts: Pt[], eps: number, minPts: number) {
  const labels = new Array<number>(pts.length).fill(-2) // −2 unvisited
  const neighbours = (i: number) =>
    pts.map((_, j) => j).filter((j) => d2(pts[i]!, pts[j]!) <= eps * eps)
  let cluster = 0
  for (let i = 0; i < pts.length; i++) {
    if (labels[i] !== -2) continue
    const nb = neighbours(i)
    if (nb.length < minPts) {
      labels[i] = -1
      continue
    }
    labels[i] = cluster
    const queue = nb.filter((j) => j !== i)
    while (queue.length) {
      const j = queue.shift()!
      if (labels[j] === -1) labels[j] = cluster // border point
      if (labels[j] !== -2) continue
      labels[j] = cluster
      const nj = neighbours(j)
      if (nj.length >= minPts) queue.push(...nj)
    }
    cluster++
  }
  return labels
}

type Gauss = { mx: number; my: number; sxx: number; syy: number; sxy: number; w: number }
const pdf = (p: Pt, g: Gauss) => {
  const det = g.sxx * g.syy - g.sxy ** 2
  const dx = p.x - g.mx
  const dy = p.y - g.my
  const q = (g.syy * dx * dx - 2 * g.sxy * dx * dy + g.sxx * dy * dy) / det
  return Math.exp(-q / 2) / (2 * Math.PI * Math.sqrt(det))
}

/** Gaussian mixture with full covariances, fitted by EM from given starting means. */
export function gmm(pts: Pt[], init: Pt[], iterations = 60) {
  let comps: Gauss[] = init.map((m) => ({
    mx: m.x,
    my: m.y,
    sxx: 0.02,
    syy: 0.02,
    sxy: 0,
    w: 1 / init.length,
  }))
  let resp: number[][] = []
  const logLik: number[] = []
  for (let it = 0; it < iterations; it++) {
    // E-step: responsibilities
    let ll = 0
    resp = pts.map((p) => {
      const r = comps.map((g) => g.w * pdf(p, g))
      const s = r.reduce((a, b) => a + b, 0) || 1e-300
      ll += Math.log(s)
      return r.map((v) => v / s)
    })
    logLik.push(ll)
    // M-step
    comps = comps.map((_, k) => {
      const nk = resp.reduce((s, r) => s + r[k]!, 0)
      const mx = pts.reduce((s, p, i) => s + resp[i]![k]! * p.x, 0) / nk
      const my = pts.reduce((s, p, i) => s + resp[i]![k]! * p.y, 0) / nk
      const c = (f: (p: Pt) => number) => pts.reduce((s, p, i) => s + resp[i]![k]! * f(p), 0) / nk
      return {
        mx,
        my,
        sxx: c((p) => (p.x - mx) ** 2) + 1e-6,
        syy: c((p) => (p.y - my) ** 2) + 1e-6,
        sxy: c((p) => (p.x - mx) * (p.y - my)),
        w: nk / pts.length,
      }
    })
  }
  return { comps, resp, logLik, assign: resp.map((r) => r.indexOf(Math.max(...r))) }
}

/** Adjusted Rand index between two labelings (noise = its own label). */
export function adjustedRand(a: number[], b: number[]) {
  const key = (x: number, y: number) => `${x}|${y}`
  const table = new Map<string, number>()
  const ra = new Map<number, number>()
  const rb = new Map<number, number>()
  a.forEach((x, i) => {
    const y = b[i]!
    table.set(key(x, y), (table.get(key(x, y)) ?? 0) + 1)
    ra.set(x, (ra.get(x) ?? 0) + 1)
    rb.set(y, (rb.get(y) ?? 0) + 1)
  })
  const c2 = (n: number) => (n * (n - 1)) / 2
  const sumIJ = [...table.values()].reduce((s, n) => s + c2(n), 0)
  const sumA = [...ra.values()].reduce((s, n) => s + c2(n), 0)
  const sumB = [...rb.values()].reduce((s, n) => s + c2(n), 0)
  const expected = (sumA * sumB) / c2(a.length)
  const max = (sumA + sumB) / 2
  return (sumIJ - expected) / (max - expected)
}

// ---------------------------------------------------------------- lesson 28: PCA

export type V3 = [number, number, number]

/** 120 points stretched along one direction, a little along a second, almost none along a third. */
export function cloud3d(n = 120, seed = 8): V3[] {
  const rand = rng(seed)
  const u: V3 = [0.8, 0.5, 0.33]
  const v: V3 = [-0.45, 0.82, -0.35]
  const w: V3 = [0.4, 0.27, -0.88]
  return Array.from({ length: n }, () => {
    const a = 1.1 * gaussian(rand)
    const b = 0.45 * gaussian(rand)
    const c = 0.08 * gaussian(rand)
    return [0, 1, 2].map((j) => a * u[j]! + b * v[j]! + c * w[j]!) as V3
  })
}

/** Eigen-decomposition of a symmetric 3×3 matrix by Jacobi rotations; eigenvalues sorted descending. */
export function eigSym3(A: number[][]) {
  const a = A.map((r) => [...r])
  const V = [
    [1, 0, 0],
    [0, 1, 0],
    [0, 0, 1],
  ]
  for (let sweep = 0; sweep < 50; sweep++) {
    for (const [p, q] of [
      [0, 1],
      [0, 2],
      [1, 2],
    ] as const) {
      if (Math.abs(a[p]![q]!) < 1e-14) continue
      const theta = (a[q]![q]! - a[p]![p]!) / (2 * a[p]![q]!)
      const t = Math.sign(theta || 1) / (Math.abs(theta) + Math.sqrt(theta * theta + 1))
      const c = 1 / Math.sqrt(t * t + 1)
      const s = t * c
      for (let k = 0; k < 3; k++) {
        const akp = a[k]![p]!
        const akq = a[k]![q]!
        a[k]![p] = c * akp - s * akq
        a[k]![q] = s * akp + c * akq
      }
      for (let k = 0; k < 3; k++) {
        const apk = a[p]![k]!
        const aqk = a[q]![k]!
        a[p]![k] = c * apk - s * aqk
        a[q]![k] = s * apk + c * aqk
      }
      for (let k = 0; k < 3; k++) {
        const vkp = V[k]![p]!
        const vkq = V[k]![q]!
        V[k]![p] = c * vkp - s * vkq
        V[k]![q] = s * vkp + c * vkq
      }
    }
  }
  return [0, 1, 2]
    .map((i) => ({ value: a[i]![i]!, vector: [V[0]![i]!, V[1]![i]!, V[2]![i]!] as V3 }))
    .sort((x, y) => y.value - x.value)
}

export function pca3(points: V3[]) {
  const n = points.length
  const mean = [0, 1, 2].map((j) => points.reduce((s, p) => s + p[j]!, 0) / n) as V3
  const C = [0, 1, 2].map((i) =>
    [0, 1, 2].map(
      (j) => points.reduce((s, p) => s + (p[i]! - mean[i]!) * (p[j]! - mean[j]!), 0) / (n - 1),
    ),
  )
  const eig = eigSym3(C)
  const total = eig.reduce((s, e) => s + e.value, 0)
  return { mean, eig, explained: eig.map((e) => e.value / total) }
}

// ---------------------------------------------------------------- lesson 29: anomaly detection

/** Normal operation of a server: latency and CPU load, independent Gaussians; 4 anomalies. */
export const SERVERS = (() => {
  const rand = rng(12)
  const normal = Array.from({ length: 60 }, () => ({
    x: 0.45 + 0.09 * gaussian(rand),
    y: 0.5 + 0.12 * gaussian(rand),
    anomaly: false,
  }))
  const odd = [
    [0.88, 0.55],
    [0.2, 0.92],
    [0.74, 0.12],
    [0.12, 0.2],
  ].map(([x, y]) => ({ x: x!, y: y!, anomaly: true }))
  return [...normal, ...odd]
})()

/** Ng's model: fit an independent Gaussian per feature on the normal examples; p(x) = Π p(x_j). */
export function fitDensity(pts: Pt[]) {
  const n = pts.length
  const mx = pts.reduce((s, p) => s + p.x, 0) / n
  const my = pts.reduce((s, p) => s + p.y, 0) / n
  const vx = pts.reduce((s, p) => s + (p.x - mx) ** 2, 0) / n
  const vy = pts.reduce((s, p) => s + (p.y - my) ** 2, 0) / n
  const g = (v: number, m: number, s2: number) =>
    Math.exp(-((v - m) ** 2) / (2 * s2)) / Math.sqrt(2 * Math.PI * s2)
  return { mx, my, vx, vy, p: (q: Pt) => g(q.x, mx, vx) * g(q.y, my, vy) }
}

// ---------------------------------------------------------------- lesson 30: recommenders

/** 5 users × 6 films, ratings 1–5, 0 = not rated. Lesson 30, cell 1. */
export const RATINGS = [
  [5, 4, 0, 1, 0, 1],
  [4, 0, 5, 1, 1, 0],
  [0, 5, 4, 0, 2, 1],
  [1, 0, 1, 5, 4, 0],
  [0, 1, 2, 4, 0, 5],
]
export const FILMS = ["Alien", "Blade Runner", "Dune", "Notting Hill", "Amélie", "Love Actually"]

/**
 * Matrix factorisation R ≈ U Vᵀ (k factors) by full-batch gradient descent on the squared error of the
 * known ratings plus λ(‖U‖² + ‖V‖²). Deterministic small random start.
 */
export function factorise(
  R: number[][],
  k: number,
  lambda: number,
  lr: number,
  epochs: number,
  seed = 3,
) {
  const rand = rng(seed)
  const U = R.map(() => Array.from({ length: k }, () => 0.5 + 0.2 * (rand() - 0.5)))
  const V = R[0]!.map(() => Array.from({ length: k }, () => 0.5 + 0.2 * (rand() - 0.5)))
  const predict = (i: number, j: number) => U[i]!.reduce((s, u, f) => s + u * V[j]![f]!, 0)
  const history: number[] = []
  for (let e = 0; e < epochs; e++) {
    const gU = U.map((r) => r.map(() => 0))
    const gV = V.map((r) => r.map(() => 0))
    let sse = 0
    let n = 0
    R.forEach((row, i) =>
      row.forEach((r, j) => {
        if (!r) return
        const err = predict(i, j) - r
        sse += err * err
        n++
        for (let f = 0; f < k; f++) {
          gU[i]![f]! += err * V[j]![f]!
          gV[j]![f]! += err * U[i]![f]!
        }
      }),
    )
    history.push(Math.sqrt(sse / n))
    U.forEach((r, i) => r.forEach((_, f) => (r[f]! -= lr * (gU[i]![f]! + lambda * r[f]!))))
    V.forEach((r, j) => r.forEach((_, f) => (r[f]! -= lr * (gV[j]![f]! + lambda * r[f]!))))
  }
  return { U, V, predict, history }
}

// ---------------------------------------------------------------- lesson 31: semi-supervised

/** Two curved groups with only 2 labelled points each; the rest unlabelled (label −1). */
export const SEMI = (() => {
  const pts = moonsWithNoise(80, 9).filter((p) => p.k >= 0)
  const labelled = new Set([0, 1, 40, 41])
  return pts.map((p, i) => ({
    x: p.x,
    y: p.y,
    truth: p.k as 0 | 1,
    label: labelled.has(i) ? (p.k as 0 | 1) : -1,
  }))
})()

/**
 * Self-training with a 1-nearest-labelled-neighbour classifier: each round, label the unlabelled points
 * whose nearest labelled neighbour is within `radius`, then repeat with the grown labelled set.
 */
export function selfTrain(pts: typeof SEMI, radius: number, rounds: number) {
  let labels = pts.map((p) => p.label)
  const history = [labels]
  for (let r = 0; r < rounds; r++) {
    const next = [...labels]
    pts.forEach((p, i) => {
      if (labels[i] !== -1) return
      let best = -1
      let bestD = Infinity
      pts.forEach((q, j) => {
        if (labels[j] === -1) return
        const d = Math.sqrt(d2(p, q))
        if (d < bestD) {
          bestD = d
          best = j
        }
      })
      if (best >= 0 && bestD <= radius) next[i] = labels[best]!
    })
    labels = next
    history.push(labels)
  }
  return history
}
