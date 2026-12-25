/**
 * Numbers behind the Section K visuals (lessons 58–61). Each mirrors a cell of its lesson, and
 * tests/unit/ml-viz-sections-hk.test.ts pins it to the recorded output.
 */

// ---------------------------------------------------------------- lesson 58: LoRA

export const LORA_D = 512
export const LORA_K = 512
export const loraParams = (r: number, d = LORA_D, k = LORA_K) => r * (d + k)

/** Lesson 58, cell 4: adapting the digit-trained MLP to Fashion-MNIST (3 epochs each). */
export const LORA_RESULTS = [
  { method: "head only", r: 0, trainable: 5130, accuracy: 76.9 },
  { method: "LoRA r = 1", r: 1, trainable: 7450, accuracy: 81.75 },
  { method: "LoRA r = 4", r: 4, trainable: 14410, accuracy: 83.93 },
  { method: "LoRA r = 16", r: 16, trainable: 42250, accuracy: 85.86 },
  { method: "LoRA r = 64", r: 64, trainable: 153610, accuracy: 87.01 },
  { method: "full", r: 512, trainable: 669706, accuracy: 87.19 },
]

// ---------------------------------------------------------------- lesson 59: quantization

/** Lesson 59's worked example: six weights, one of them (1.27) much larger than the rest. */
export const QUANT_W = [-0.62, -0.31, 0.05, 0.18, 0.45, 1.27]

/** Symmetric quantization to `bits` bits: the integers, the scale and the dequantized values. */
export function quantizeSym(w: number[] = QUANT_W, bits: number) {
  const qmax = 2 ** (bits - 1) - 1
  const scale = Math.max(...w.map(Math.abs)) / qmax
  const q = w.map((x) => Math.max(-qmax, Math.min(qmax, Math.round(x / scale))) + 0) // + 0 turns −0 into 0
  return { qmax, scale, q, deq: q.map((v) => v * scale) }
}

/** Lesson 59, cell 8: test accuracy of the teacher CNN with all weights quantized. */
export const QUANT_TABLE = [
  { bits: 8, perTensor: 91.06, perChannel: 91.1 },
  { bits: 4, perTensor: 89.58, perChannel: 90.53 },
  { bits: 3, perTensor: 65.4, perChannel: 89.75 },
  { bits: 2, perTensor: 14.5, perChannel: 29.68 },
]
export const QUANT_FLOAT = 91.08

// ---------------------------------------------------------------- lesson 60: average precision

/** Lesson 60's worked example: four ranked detections against three objects. */
export const AP_TP = [true, false, true, true]
export const AP_GT = 3

export function prCurve(tp: boolean[] = AP_TP, nGt = AP_GT) {
  let ctp = 0
  let cfp = 0
  const points = tp.map((t) => {
    if (t) ctp++
    else cfp++
    return { precision: ctp / (ctp + cfp), recall: ctp / nGt }
  })
  const envelope = points.map((_, i) => Math.max(...points.slice(i).map((p) => p.precision)))
  return { points, envelope }
}

/** 101-point interpolated AP, as COCO computes it. */
export function ap101(tp: boolean[] = AP_TP, nGt = AP_GT): number {
  const { points, envelope } = prCurve(tp, nGt)
  let sum = 0
  for (let k = 0; k <= 100; k++) {
    const r = k / 100
    const i = points.findIndex((p) => p.recall >= r) // numpy's searchsorted(side="left")
    sum += i === -1 ? 0 : envelope[i]!
  }
  return sum / 101
}

/** Lesson 60, cell 2: the synthetic detection benchmark, ours = pycocotools. */
export const COCO_MAP = { at50: 0.7926, at75: 0.2779, all: 0.372 }

// ---------------------------------------------------------------- lesson 61: n-gram overlap

export const NG_HYP = "the cat sat on the mat"
export const NG_REF = "the cat is sitting on the mat"

function counts(tokens: string[], n: number): Map<string, number> {
  const m = new Map<string, number>()
  for (let i = 0; i + n <= tokens.length; i++) {
    const g = tokens.slice(i, i + n).join(" ")
    m.set(g, (m.get(g) ?? 0) + 1)
  }
  return m
}

/** Clipped n-gram matches of the hypothesis, for n = 1..4. */
export function ngramMatches(hyp = NG_HYP, ref = NG_REF) {
  const h = hyp.split(" ")
  const r = ref.split(" ")
  return [1, 2, 3, 4].map((n) => {
    const hc = counts(h, n)
    const rc = counts(r, n)
    let matched = 0
    const grams: { gram: string; hit: boolean }[] = []
    for (let i = 0; i + n <= h.length; i++)
      grams.push({ gram: h.slice(i, i + n).join(" "), hit: false })
    for (const [g, c] of hc) {
      const k = Math.min(c, rc.get(g) ?? 0)
      matched += k
      let left = k
      for (const item of grams) {
        if (item.gram === g && left > 0) {
          item.hit = true
          left--
        }
      }
    }
    return { n, matched, total: Math.max(0, h.length - n + 1), grams }
  })
}

export function sentenceBleu(hyp = NG_HYP, ref = NG_REF) {
  const m = ngramMatches(hyp, ref)
  const p = m.map((x) => x.matched / x.total)
  const c = hyp.split(" ").length
  const r = ref.split(" ").length
  const bp = c > r ? 1 : Math.exp(1 - r / c)
  const bleu = Math.min(...p) === 0 ? 0 : bp * Math.exp(p.reduce((s, x) => s + Math.log(x), 0) / 4)
  return { p, bp, bleu }
}

export function rouge1(hyp = NG_HYP, ref = NG_REF) {
  const { matched } = ngramMatches(hyp, ref)[0]!
  const P = matched / hyp.split(" ").length
  const R = matched / ref.split(" ").length
  return (2 * P * R) / (P + R)
}
