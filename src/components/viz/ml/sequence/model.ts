/**
 * Numbers behind the Section H visuals (lessons 46–51). Each mirrors a cell of its lesson, and
 * tests/unit/ml-viz-sections-hk.test.ts pins it to the recorded output.
 */

const sigmoid = (a: number) => 1 / (1 + Math.exp(-a))

// ---------------------------------------------------------------- lesson 46: a one-number RNN

/** Lesson 46's worked example: one hidden unit, w_x = 0.5, w_h = 0.8, b = 0, h_0 = 0. */
export const RNN_WX = 0.5
export const RNN_WH = 0.8
export const RNN_X = [1, 0, 0]

/** Hidden states h_1..h_T for inputs x (h_t = tanh(w_x x_t + w_h h_{t-1})). */
export function rnnStates(x: number[] = RNN_X, wx = RNN_WX, wh = RNN_WH): number[] {
  const h: number[] = []
  let prev = 0
  for (const xt of x) {
    prev = Math.tanh(wx * xt + wh * prev)
    h.push(prev)
  }
  return h
}

/** Local factors ∂h_t/∂h_{t-1} = w_h (1 − h_t²), for t = 2..T. */
export function rnnFactors(h: number[], wh = RNN_WH): number[] {
  return h.slice(1).map((ht) => wh * (1 - ht * ht))
}

/** ∂h_T/∂h_k for k = T..1: the product of the factors between them (1 for k = T). */
export function rnnGradients(h: number[], wh = RNN_WH): number[] {
  const f = rnnFactors(h, wh)
  const out = [1]
  for (let i = f.length - 1; i >= 0; i--) out.push(out.at(-1)! * f[i]!)
  return out // index 0: k = T, index 1: k = T − 1, …
}

// ---------------------------------------------------------------- lesson 47: one LSTM step

/** Lesson 47's worked example: pre-activations for the forget, input, candidate and output gates. */
export const LSTM_PRE = { f: 2, i: 0, g: 1, o: 1 }
export const LSTM_C_PREV = 1

export function lstmStep(pre = LSTM_PRE, cPrev = LSTM_C_PREV) {
  const f = sigmoid(pre.f)
  const i = sigmoid(pre.i)
  const g = Math.tanh(pre.g)
  const o = sigmoid(pre.o)
  const c = f * cPrev + i * g
  return { f, i, g, o, c, h: o * Math.tanh(c) }
}

/** Lesson 47, cell 2: the gradient along the cell state after `steps` steps, f^steps. */
export const FORGET_BIASES = [0, 1, 2, 4.6]
export const cellHighway = (bias: number, steps = 50) => sigmoid(bias) ** steps

// ---------------------------------------------------------------- lesson 48: embeddings in 3D

/**
 * Lesson 48, cell 7: twelve skip-gram vectors (trained on text8), normalised, centred and projected
 * to 3 dimensions with PCA (57% of their variance).
 */
export const EMBED_3D: Record<string, [number, number, number]> = {
  man: [-0.48, 0.11, -0.02],
  woman: [-0.57, 0.09, 0.16],
  king: [-0.09, -0.6, -0.08],
  queen: [-0.22, -0.44, 0],
  boy: [-0.53, 0.29, -0.15],
  girl: [-0.6, 0.09, 0.14],
  france: [0.44, -0.25, 0.29],
  paris: [0.32, 0.25, 0.02],
  italy: [0.48, -0.2, 0.1],
  rome: [0.34, -0.06, -0.69],
  germany: [0.54, 0.2, 0.31],
  berlin: [0.39, 0.53, -0.09],
}
/** Words whose label is drawn below the point, so near neighbours (woman/girl, germany/rome) stay readable. */
export const LABEL_BELOW = ["girl", "rome"]
export const PEOPLE = ["man", "woman", "king", "queen", "boy", "girl"]
export const GENDER_PAIRS: [string, string][] = [
  ["man", "woman"],
  ["king", "queen"],
  ["boy", "girl"],
]
export const CAPITAL_PAIRS: [string, string][] = [
  ["france", "paris"],
  ["italy", "rome"],
  ["germany", "berlin"],
]
export const EMBED_VARIANCE = 0.57

export function offset(a: string, b: string): [number, number, number] {
  const p = EMBED_3D[a]!
  const q = EMBED_3D[b]!
  return [q[0] - p[0], q[1] - p[1], q[2] - p[2]]
}

/** Cosine similarity of two 3D offsets: 1 means exactly parallel arrows. */
export function cosine(u: [number, number, number], v: [number, number, number]): number {
  const d = u[0] * v[0] + u[1] * v[1] + u[2] * v[2]
  return d / (Math.hypot(...u) * Math.hypot(...v))
}

// ---------------------------------------------------------------- lesson 49: an alignment

/** Lesson 49, cell 5: the attention weights for reversing a 10-digit input (rows: output steps). */
export const ALIGN_INPUT = "6672774728"
export const ALIGN_OUTPUT = "8274772766"
export const ALIGNMENT: number[][] = [
  [0, 0, 0, 0, 0, 0, 0, 0, 0, 1],
  [0, 0, 0, 0, 0, 0, 0, 0, 0, 1],
  [0, 0, 0, 0, 0, 0, 0, 0, 1, 0],
  [0, 0, 0, 0, 0, 0, 0, 1, 0, 0],
  [0, 0, 0, 0, 0, 0, 0.97, 0.03, 0, 0],
  [0, 0, 0, 0, 0.05, 0.95, 0, 0, 0, 0],
  [0, 0, 0, 0.05, 0.94, 0.01, 0, 0, 0, 0],
  [0, 0, 0, 0.99, 0.01, 0, 0, 0, 0, 0],
  [0, 0, 1, 0, 0, 0, 0, 0, 0, 0],
  [0.07, 0.92, 0, 0, 0, 0, 0, 0, 0, 0],
  [0.63, 0.3, 0.07, 0, 0, 0, 0, 0, 0, 0],
]

/** The input position (1-based) each output step looked at most. */
export const alignmentPeaks = (A: number[][] = ALIGNMENT) =>
  A.map((row) => row.indexOf(Math.max(...row)) + 1)

// ---------------------------------------------------------------- lesson 50: attention

/** Lesson 50's worked example: three tokens with d_k = 2. */
export const ATT_Q = [
  [1, 0],
  [0, 1],
  [1, 1],
]
export const ATT_K = [
  [1, 1],
  [0, 1],
  [1, 0],
]
export const ATT_V = [
  [1, 2],
  [3, 4],
  [5, 6],
]

export function attention(causal: boolean, Q = ATT_Q, K = ATT_K, V = ATT_V) {
  const dk = K[0]!.length
  const raw = Q.map((q) => K.map((k) => q.reduce((s, x, i) => s + x * k[i]!, 0)))
  const scaled = raw.map((row) => row.map((s) => s / Math.sqrt(dk)))
  const weights = scaled.map((row, i) => {
    const allowed = row.map((s, j) => (causal && j > i ? -Infinity : s))
    const m = Math.max(...allowed)
    const e = allowed.map((s) => Math.exp(s - m))
    const z = e.reduce((a, b) => a + b, 0)
    return e.map((x) => x / z)
  })
  const out = weights.map((w) => V[0]!.map((_, c) => w.reduce((s, wj, j) => s + wj * V[j]![c]!, 0)))
  return { raw, scaled, weights, out }
}

// ---------------------------------------------------------------- lesson 51: the three families

/** Lesson 51, cell 1: the three pretrained checkpoints the lesson loads. */
export const FAMILIES = [
  {
    key: "encoder",
    name: "Encoder-only",
    model: "DistilBERT",
    params: "67.0M",
    layers: "6",
    objective: "masked language modelling",
    examples: "BERT, RoBERTa, DistilBERT",
    uses: "classification, tagging, embeddings",
  },
  {
    key: "decoder",
    name: "Decoder-only",
    model: "DistilGPT-2",
    params: "81.9M",
    layers: "6",
    objective: "next-token prediction",
    examples: "GPT-2, GPT-3, LLaMA",
    uses: "generation, chat, prompting",
  },
  {
    key: "encdec",
    name: "Encoder–decoder",
    model: "T5-small",
    params: "60.5M",
    layers: "6 + 6",
    objective: "span corruption",
    examples: "T5, BART, Whisper",
    uses: "translation, summarisation",
  },
] as const

/** Which positions may attend to which: "full" (bidirectional) or "causal" (lower-triangular). */
export const maskAllows = (kind: "full" | "causal", i: number, j: number) =>
  kind === "full" || j <= i
