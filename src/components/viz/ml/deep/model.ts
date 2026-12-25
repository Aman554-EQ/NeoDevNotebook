/**
 * Pure maths behind the Section F visuals (lessons 32–40). Every number a visual shows comes from
 * here, and tests/unit/ml-viz-sections-fg.test.ts pins them to the lessons' recorded outputs.
 */

// ---------------------------------------------------------------- lesson 32: activations

/** Standard normal CDF (Abramowitz–Stegun 7.1.26 erf approximation, |error| < 1.5e-7). */
export function phi(z: number): number {
  const x = Math.abs(z) / Math.SQRT2
  const t = 1 / (1 + 0.3275911 * x)
  const y =
    1 -
    ((((1.061405429 * t - 1.453152027) * t + 1.421413741) * t - 0.284496736) * t + 0.254829592) *
      t *
      Math.exp(-x * x)
  return z >= 0 ? 0.5 * (1 + y) : 0.5 * (1 - y)
}
const pdf = (z: number) => Math.exp(-0.5 * z * z) / Math.sqrt(2 * Math.PI)
export const sigmoid = (z: number) => 1 / (1 + Math.exp(-z))

export type Activation = {
  name: string
  f: (z: number) => number
  df: (z: number) => number
  range: string
  note: string
}

export const ACTIVATIONS: Activation[] = [
  {
    name: "sigmoid",
    f: sigmoid,
    df: (z) => sigmoid(z) * (1 - sigmoid(z)),
    range: "(0, 1)",
    note: "Squashes to a probability. Its slope is at most 0.25 and almost 0 for |z| > 4: gradients shrink through every sigmoid layer.",
  },
  {
    name: "tanh",
    f: Math.tanh,
    df: (z) => 1 - Math.tanh(z) ** 2,
    range: "(−1, 1)",
    note: "Centred at 0, slope up to 1, but just as flat as sigmoid for large |z|. Used inside RNN and LSTM cells.",
  },
  {
    name: "ReLU",
    f: (z) => Math.max(0, z),
    df: (z) => (z > 0 ? 1 : 0),
    range: "[0, ∞)",
    note: "Slope exactly 1 for every positive input and 0 for negatives: no shrinking, very cheap. The default for hidden layers.",
  },
  {
    name: "Leaky ReLU",
    f: (z) => (z > 0 ? z : 0.1 * z),
    df: (z) => (z > 0 ? 1 : 0.1),
    range: "(−∞, ∞)",
    note: "A small slope for negatives (0.1 here, 0.01 by default) so a unit can never 'die' with zero gradient.",
  },
  {
    name: "GELU",
    f: (z) => z * phi(z),
    df: (z) => phi(z) + z * pdf(z),
    range: "≈ [−0.17, ∞)",
    note: "z·Φ(z): a smooth ReLU that dips slightly below 0. Used in BERT, GPT and most transformers.",
  },
  {
    name: "SiLU",
    f: (z) => z * sigmoid(z),
    df: (z) => sigmoid(z) * (1 + z * (1 - sigmoid(z))),
    range: "≈ [−0.28, ∞)",
    note: "z·σ(z) (also called Swish): like GELU, smooth and non-monotonic. Used in LLaMA-style models and EfficientNet.",
  },
]

// ---------------------------------------------------------------- lessons 34–35: the 2-2-1 network

/** The worked example shared by lessons 34 and 35. W1 rows = inputs, columns = hidden units. */
export const NET = {
  x: [1, 2] as const,
  y: 1,
  W1: [
    [0.1, 0.3],
    [0.2, -0.1],
  ] as const,
  b1: [0, 0.1] as const,
  W2: [0.6, -0.4] as const,
  b2: 0.05,
}

export function forward221(x: readonly number[] = NET.x) {
  const z1 = [0, 1].map((j) => x[0]! * NET.W1[0][j]! + x[1]! * NET.W1[1][j]! + NET.b1[j]!)
  const a1 = z1.map((v) => Math.max(0, v))
  const z2 = a1[0]! * NET.W2[0] + a1[1]! * NET.W2[1] + NET.b2
  const yHat = sigmoid(z2)
  const loss = -(NET.y * Math.log(yHat) + (1 - NET.y) * Math.log(1 - yHat))
  return { z1, a1, z2, yHat, loss }
}

export function backward221() {
  const f = forward221()
  const d2 = f.yHat - NET.y
  const dW2 = f.a1.map((a) => a * d2)
  const da1 = NET.W2.map((w) => w * d2)
  const d1 = da1.map((v, j) => (f.z1[j]! > 0 ? v : 0))
  const dW1 = NET.x.map((xi) => d1.map((d) => xi * d))
  return { ...f, d2, dW2, db2: d2, da1, d1, dW1, db1: d1 }
}

/** The batch of 4 from lesson 34, cell 2. */
export const BATCH = [
  [1, 2],
  [0.5, -1],
  [-1, 0.3],
  [2, 0],
] as const

// ---------------------------------------------------------------- lesson 33: autograd graph

/** ŷ = w·x + b, L = (ŷ − t)², with w = 2, b = 1, x = 3, t = 5 (lesson 33's worked example). */
export function autogradExample(w = 2, b = 1, x = 3, t = 5, lr = 0.01) {
  const wx = w * x
  const yHat = wx + b
  const e = yHat - t
  const L = e * e
  const dL_de = 2 * e
  const dL_dw = dL_de * x
  const dL_db = dL_de
  const w2 = w - lr * dL_dw
  const b2 = b - lr * dL_db
  return {
    wx,
    yHat,
    e,
    L,
    dL_de,
    dL_dyHat: dL_de,
    dL_dwx: dL_de,
    dL_dw,
    dL_db,
    w2,
    b2,
    L2: (w2 * x + b2 - t) ** 2,
  }
}

// ---------------------------------------------------------------- lesson 36: optimizer race

export const RACE_START: [number, number] = [-4, 1]
export const raceF = (x: number, y: number) => 0.05 * x * x + 5 * y * y
const raceGrad = (x: number, y: number): [number, number] => [0.1 * x, 10 * y]

export type OptimizerKind = "sgd" | "momentum" | "rmsprop" | "adam"
export const RACE_LR: Record<OptimizerKind, number> = {
  sgd: 0.19,
  momentum: 0.05,
  rmsprop: 0.1,
  adam: 0.3,
}

/** The same from-scratch optimizers as lesson 36, cell 1 (β = 0.9, ρ = 0.9, β1 = 0.9, β2 = 0.999). */
export function racePath(kind: OptimizerKind, lr = RACE_LR[kind], steps = 40) {
  let [x, y] = RACE_START
  let v = [0, 0]
  let s = [0, 0]
  let m = [0, 0]
  const path = [{ x, y, f: raceF(x, y) }]
  for (let t = 1; t <= steps; t++) {
    const g = raceGrad(x, y)
    let d: number[]
    if (kind === "sgd") d = g.map((gi) => lr * gi)
    else if (kind === "momentum") {
      v = v.map((vi, i) => 0.9 * vi + g[i]!)
      d = v.map((vi) => lr * vi)
    } else if (kind === "rmsprop") {
      s = s.map((si, i) => 0.9 * si + 0.1 * g[i]! ** 2)
      d = g.map((gi, i) => (lr * gi) / (Math.sqrt(s[i]!) + 1e-8))
    } else {
      m = m.map((mi, i) => 0.9 * mi + 0.1 * g[i]!)
      s = s.map((si, i) => 0.999 * si + 0.001 * g[i]! ** 2)
      d = m.map(
        (mi, i) => (lr * (mi / (1 - 0.9 ** t))) / (Math.sqrt(s[i]! / (1 - 0.999 ** t)) + 1e-8),
      )
    }
    x -= d[0]!
    y -= d[1]!
    path.push({ x, y, f: raceF(x, y) })
  }
  return path
}

// ---------------------------------------------------------------- lesson 37: signal through depth

/** Per-layer gain of the signal's scale for each setup (lesson 37, cell 2's story). */
export const DEPTH_SETUPS = [
  { name: "N(0, 1) weights, ReLU", gain: Math.sqrt(256 / 2), tone: "hard" },
  { name: "N(0, 0.01) weights, ReLU", gain: 0.01 * Math.sqrt(256 / 2), tone: "hard" },
  { name: "Xavier, ReLU", gain: Math.SQRT1_2, tone: "medium" },
  { name: "He, ReLU", gain: 1, tone: "easy" },
  { name: "sigmoid's best case (slope 0.25)", gain: 0.25, tone: "hard" },
] as const
export const signalAfter = (gain: number, layers: number) => gain ** layers

// ---------------------------------------------------------------- lesson 38: dropout masks

/** Deterministic pseudo-random masks (a small LCG) so the visual is the same on every render. */
export function dropoutMasks(units: number, p: number, draws: number, seed = 7) {
  let state = seed
  const rand = () => {
    state = (state * 1103515245 + 12345) % 2147483648
    return state / 2147483648
  }
  return Array.from({ length: draws }, () => Array.from({ length: units }, () => rand() >= p))
}
export const invertedDropout = (a: number[], mask: boolean[], p: number) =>
  a.map((v, i) => (mask[i] ? v / (1 - p) : 0))

// ---------------------------------------------------------------- lesson 39: loss-curve shapes

export type CurveShape = {
  label: string
  diagnosis: string
  fix: string
  train: (e: number) => number
  val?: (e: number) => number
}
const E = 30
export const EPOCHS = Array.from({ length: E }, (_, i) => i)
const ln10 = Math.log(10)
export const CURVES: CurveShape[] = [
  {
    label: "Healthy",
    diagnosis: "Both losses fall and level off together; a small gap.",
    fix: "Nothing urgent: train longer or try a bigger model if the level is too high.",
    train: (e) => 0.15 + 2.1 * Math.exp(-e / 5),
    val: (e) => 0.22 + 2.05 * Math.exp(-e / 5),
  },
  {
    label: "Learning rate too high",
    diagnosis: "The loss jumps around and then explodes (often to NaN).",
    fix: "Lower the learning rate (÷3 to ÷10), add warmup and gradient clipping.",
    train: (e) => (e < 18 ? 1.6 + 0.5 * Math.sin(e * 1.7) + e * 0.03 : 2 + (e - 17) ** 1.6 * 0.25),
  },
  {
    label: "Learning rate too low",
    diagnosis: "A slow, almost straight decline that is nowhere near converged.",
    fix: "Raise the learning rate (×3 to ×10); run an LR range test.",
    train: (e) => 2.3 - e * 0.025,
    val: (e) => 2.32 - e * 0.024,
  },
  {
    label: "Overfitting",
    diagnosis: "Training loss keeps falling; validation loss turns up.",
    fix: "More data or augmentation, regularisation, early stopping at the minimum.",
    train: (e) => 0.03 + 2.2 * Math.exp(-e / 4),
    val: (e) => 0.45 + 1.8 * Math.exp(-e / 4) + 0.018 * Math.max(0, e - 8) ** 1.25,
  },
  {
    label: "Underfitting",
    diagnosis: "Both losses plateau high, close together.",
    fix: "A bigger model, longer training, less regularisation, better features.",
    train: (e) => 1.1 + 1.2 * Math.exp(-e / 3),
    val: (e) => 1.15 + 1.2 * Math.exp(-e / 3),
  },
  {
    label: "Stuck at ln K",
    diagnosis: `Flat at ln 10 = ${ln10.toFixed(3)}: the model still predicts uniformly. Nothing is learning.`,
    fix: "A bug: check the optimizer gets the parameters, labels match inputs, the loss gets logits. Overfit one batch.",
    train: () => ln10,
    val: () => ln10 + 0.004,
  },
  {
    label: "Spiky",
    diagnosis: "A good trend with sudden spikes.",
    fix: "Clip gradients, lower the learning rate, check for bad examples; larger batches smooth the curve.",
    train: (e) => 0.25 + 2 * Math.exp(-e / 5) + ([9, 17, 24].includes(e) ? 1.1 : 0),
  },
  {
    label: "Validation below training",
    diagnosis: "Validation loss lower than training loss throughout.",
    fix: "Often harmless: dropout and augmentation are on only in training. If large, suspect leakage or an easier validation set.",
    train: (e) => 0.45 + 1.8 * Math.exp(-e / 5),
    val: (e) => 0.3 + 1.8 * Math.exp(-e / 5),
  },
]

// ---------------------------------------------------------------- lesson 40: ResNet-18 stages

/** Parameter counts of torchvision's ResNet-18 with a 10-class head (lesson 40, cell 5). */
export const RESNET18 = [
  { name: "stem (conv1, bn1)", params: 9536 },
  { name: "layer1", params: 147968 },
  { name: "layer2", params: 525568 },
  { name: "layer3", params: 2099712 },
  { name: "layer4", params: 8393728 },
  { name: "fc (new head)", params: 5130 },
] as const
export const RESNET18_TOTAL = RESNET18.reduce((s, g) => s + g.params, 0)
