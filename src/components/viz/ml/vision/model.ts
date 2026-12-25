/**
 * Pure maths behind the Section G visuals (lessons 41–45). tests/unit/ml-viz-sections-fg.test.ts
 * pins these numbers to the lessons' recorded outputs.
 */

// ---------------------------------------------------------------- lesson 41: convolution

export const convOutSize = (n: number, k: number, p: number, s: number) =>
  Math.floor((n + 2 * p - k) / s) + 1
export const convParams = (k: number, cIn: number, cOut: number) => (k * k * cIn + 1) * cOut

/** Single-channel cross-correlation, as F.conv2d computes it. */
export function conv2d(X: number[][], K: number[][], stride = 1, pad = 0): number[][] {
  const n = X.length
  const k = K.length
  const at = (i: number, j: number) => (i < 0 || j < 0 || i >= n || j >= n ? 0 : X[i]![j]!)
  const m = convOutSize(n, k, pad, stride)
  return Array.from({ length: m }, (_, i) =>
    Array.from({ length: m }, (_, j) => {
      let s = 0
      for (let u = 0; u < k; u++)
        for (let v = 0; v < k; v++) s += K[u]![v]! * at(i * stride + u - pad, j * stride + v - pad)
      return s
    }),
  )
}

/** The worked example of lesson 41 (from Dumoulin & Visin's convolution-arithmetic guide). */
export const DUMOULIN_X = [
  [3, 3, 2, 1, 0],
  [0, 0, 1, 3, 1],
  [3, 1, 2, 2, 3],
  [2, 0, 0, 2, 2],
  [2, 0, 0, 0, 1],
]
export const DUMOULIN_K = [
  [0, 1, 2],
  [2, 2, 0],
  [0, 1, 2],
]

// ---------------------------------------------------------------- lesson 42: feature maps

/** A 12×12 hand-drawn "7" (1 = ink). */
export const DIGIT: number[][] = [
  "............",
  "............",
  "..########..",
  "..########..",
  "........##..",
  ".......##...",
  "......##....",
  ".....##.....",
  ".....##.....",
  "....##......",
  "....##......",
  "............",
].map((row) => [...row].map((c) => (c === "#" ? 1 : 0)))

export const SOBEL_X = [
  [-1, 0, 1],
  [-2, 0, 2],
  [-1, 0, 1],
]
export const SOBEL_Y = SOBEL_X.map((_, i) => SOBEL_X.map((r) => r[i]!))
export const relu2d = (m: number[][]) => m.map((r) => r.map((v) => Math.max(0, v)))
export function maxPool2(m: number[][]): number[][] {
  const n = Math.floor(m.length / 2)
  return Array.from({ length: n }, (_, i) =>
    Array.from({ length: n }, (_, j) =>
      Math.max(
        m[2 * i]![2 * j]!,
        m[2 * i]![2 * j + 1]!,
        m[2 * i + 1]![2 * j]!,
        m[2 * i + 1]![2 * j + 1]!,
      ),
    ),
  )
}

// ---------------------------------------------------------------- lesson 43: ImageNet timeline

/** ILSVRC classification winners, top-5 error (%). */
export const ILSVRC = [
  { year: 2010, error: 28.2, who: "NEC (hand-engineered features)" },
  { year: 2011, error: 25.8, who: "XRCE (Fisher vectors)" },
  { year: 2012, error: 15.3, who: "AlexNet" },
  { year: 2013, error: 11.7, who: "ZFNet / Clarifai" },
  { year: 2014, error: 6.7, who: "GoogLeNet (VGG 7.3%)" },
  { year: 2015, error: 3.57, who: "ResNet" },
  { year: 2016, error: 2.99, who: "ensembles (Trimps-Soushen)" },
  { year: 2017, error: 2.25, who: "SENet" },
] as const
export const HUMAN_TOP5 = 5.1

// ---------------------------------------------------------------- lesson 44: IoU and NMS

export type Box = [number, number, number, number]
export function iou(a: Box, b: Box): number {
  const iw = Math.max(0, Math.min(a[2], b[2]) - Math.max(a[0], b[0]))
  const ih = Math.max(0, Math.min(a[3], b[3]) - Math.max(a[1], b[1]))
  const inter = iw * ih
  const area = (r: Box) => (r[2] - r[0]) * (r[3] - r[1])
  return inter / (area(a) + area(b) - inter)
}

/** Lesson 44, cell 2's detections. */
export const DETECTIONS: { box: Box; score: number }[] = [
  { box: [0, 0, 10, 10], score: 0.9 },
  { box: [1, 1, 11, 11], score: 0.8 },
  { box: [2, 0, 11, 9], score: 0.75 },
  { box: [20, 20, 30, 30], score: 0.7 },
  { box: [21, 19, 31, 29], score: 0.95 },
]

/** NMS, recording each decision: which box won and which ones it suppressed. */
export function nmsSteps(dets = DETECTIONS, threshold = 0.5) {
  let order = dets.map((_, i) => i).sort((a, b) => dets[b]!.score - dets[a]!.score)
  const steps: { kept: number; removed: { index: number; iou: number }[] }[] = []
  while (order.length) {
    const best = order.shift()!
    const removed: { index: number; iou: number }[] = []
    order = order.filter((i) => {
      const o = iou(dets[best]!.box, dets[i]!.box)
      if (o > threshold) removed.push({ index: i, iou: o })
      return o <= threshold
    })
    steps.push({ kept: best, removed })
  }
  return steps
}

// ---------------------------------------------------------------- lesson 45: U-Net

/** The lesson's U-Net (base 16) on a 64×64 input. */
export const UNET_LEVELS = [
  { name: "enc1", channels: 16, size: 64 },
  { name: "enc2", channels: 32, size: 32 },
  { name: "enc3", channels: 64, size: 16 },
  { name: "bottleneck", channels: 128, size: 8 },
] as const
export const transposedOut = (n: number, k: number, s: number, p = 0, op = 0) =>
  (n - 1) * s - 2 * p + k + op
