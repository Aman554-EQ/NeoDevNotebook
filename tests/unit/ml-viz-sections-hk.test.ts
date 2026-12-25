import { describe, expect, it } from "vitest"
import {
  AP_GT,
  AP_TP,
  ap101,
  COCO_MAP,
  LORA_RESULTS,
  loraParams,
  ngramMatches,
  QUANT_FLOAT,
  QUANT_TABLE,
  QUANT_W,
  quantizeSym,
  rouge1,
  sentenceBleu,
} from "@/components/viz/ml/efficient/model"
import { EMBED_FRAMES } from "@/components/viz/ml/sequence/embedding-frames"
import {
  ALIGN_INPUT,
  ALIGN_OUTPUT,
  ALIGNMENT,
  alignmentPeaks,
  attention,
  cellHighway,
  EMBED_3D,
  EMBED_VARIANCE,
  FAMILIES,
  FORGET_BIASES,
  lstmStep,
  maskAllows,
  rnnGradients,
  rnnStates,
} from "@/components/viz/ml/sequence/model"
import { loadNotebookOutput } from "@/lib/notebook/outputs"

/**
 * Sections H and K: every number a visual shows, pinned to what the lessons print
 * (content/ml/outputs/*.json) where they share data, and to the maths elsewhere.
 */
const stdout = (lesson: string, cell: number) =>
  loadNotebookOutput("ml", lesson)!.cells.find((c) => c.index === cell)!.stdout
const nums = (s: string) => (s.match(/[-+]?\d+(?:\.\d+)?(?:e[-+]?\d+)?/g) ?? []).map(Number)
const pct = (s: string) => Number(s.replace("%", ""))

describe("RNN unrolled (lesson 46)", () => {
  it("forward states and backward factors match cells 1 and 2", () => {
    const h = rnnStates()
    const line = stdout("recurrent-neural-networks", 1).match(/h_1\.\.h_3: \[([^\]]+)\]/)![1]!
    expect(h.map((v) => +v.toFixed(4))).toEqual(nums(line))
    const g = rnnGradients(h)
    const out = stdout("recurrent-neural-networks", 2)
    expect(out).toContain(`dh3/dh2 = ${g[1]!.toFixed(4)}`)
    expect(out).toContain(`dh3/dh1 = ${g[2]!.toFixed(4)}`)
  })

  it("a longer chain stays below the 0.8^20 bound the lesson states", () => {
    const g = rnnGradients(rnnStates([1, ...Array.from({ length: 20 }, () => 0)])).at(-1)!
    expect(g).toBeLessThan(0.8 ** 20)
    expect(g).toBeGreaterThan(0)
  })
})

describe("LSTM gates (lesson 47)", () => {
  it("the worked example step matches cell 2", () => {
    const s = lstmStep()
    const out = stdout("lstm-and-gru", 2)
    expect(out).toContain(
      `f = ${s.f.toFixed(4)}, i = ${s.i.toFixed(4)}, g = ${s.g.toFixed(4)}, o = ${s.o.toFixed(4)} → c_t = ${s.c.toFixed(4)}, h_t = ${s.h.toFixed(4)}`,
    )
    for (const b of FORGET_BIASES)
      expect(out).toContain(
        `after 50 steps: ${cellHighway(b)
          .toExponential(2)
          .replace(/e([+-])(\d)$/, "e$10$2")}`,
      )
  })
})

describe("Embedding space (lesson 48)", () => {
  it("the 3D coordinates and explained variance are cell 7's", () => {
    const out = stdout("word-embeddings", 7)
    expect(out).toContain(
      `variance explained by 3 components: ${Math.round(EMBED_VARIANCE * 100)}%`,
    )
    for (const [w, xyz] of Object.entries(EMBED_3D)) {
      const line = out.split("\n").find((l) => l.trim().startsWith(`${w}:`))!
      nums(line.split(":")[1]!).forEach((v, k) => expect(v).toBeCloseTo(xyz[k]!, 2))
    }
  })

  it("every frame's arrows join words that exist", () => {
    for (const f of EMBED_FRAMES)
      for (const [a, b] of f.arrows) expect(EMBED_3D[a] && EMBED_3D[b]).toBeTruthy()
  })
})

describe("Alignment heatmap (lesson 49)", () => {
  it("the weights, input and output are cell 5's", () => {
    const out = stdout("encoder-decoder-and-attention", 5)
    expect(out).toContain(`input ${ALIGN_INPUT} → output ${ALIGN_OUTPUT}`)
    const rows = out
      .split("\n")
      .filter((l) => /^\s+\d\.\d\d( \d\.\d\d){9}$/.test(l))
      .map(nums)
    expect(rows).toEqual(ALIGNMENT)
  })

  it("the decoder walks back through the input, one step ahead after the first two", () => {
    expect(alignmentPeaks()).toEqual([10, 10, 9, 8, 7, 6, 5, 4, 3, 2, 1])
  })
})

describe("Attention (lesson 50)", () => {
  it("weights and outputs match cell 1, with and without the causal mask", () => {
    const out = stdout("the-transformer", 1)
    const [plain, causal] = out.split("causal:")
    const block = (s: string, name: string) =>
      nums(s.split(name)[1]!.split(name === "weights" ? "outputs" : "matches")[0]!)
    for (const [text, a] of [
      [plain!, attention(false)],
      [causal!, attention(true)],
    ] as const) {
      block(text, "weights").forEach((v, k) => expect(v).toBeCloseTo(a.weights.flat()[k]!, 4))
      block(text, "outputs").forEach((v, k) => expect(v).toBeCloseTo(a.out.flat()[k]!, 4))
    }
  })
})

describe("Transformer families (lesson 51)", () => {
  it("parameter counts are cell 1's and the masks are full vs causal", () => {
    const out = stdout("bert-gpt-and-t5", 1)
    for (const fam of FAMILIES) expect(out).toMatch(new RegExp(`${fam.model}.*${fam.params}`))
    expect(maskAllows("causal", 0, 1)).toBe(false)
    expect(maskAllows("full", 0, 1)).toBe(true)
  })
})

describe("Low-rank update (lesson 58)", () => {
  it("parameter counts follow r(d + k) and the accuracies are cell 4's table", () => {
    expect(loraParams(4)).toBe(4096)
    const out = stdout("lora-and-parameter-efficient-fine-tuning", 4)
    for (const r of LORA_RESULTS) {
      const line = out.split("\n").find((l) => l.trim().startsWith(r.method))!
      expect(line).toContain(r.trainable.toLocaleString("en-US"))
      expect(pct(line.trim().split(/\s+/).at(-1)!)).toBeCloseTo(r.accuracy, 2)
    }
  })
})

describe("Quantization grid (lesson 59)", () => {
  it("the int4 worked example matches cell 7", () => {
    const r = quantizeSym(QUANT_W, 4)
    const out = stdout("distillation-pruning-and-quantization", 7)
    expect(out).toContain(`scale ${r.scale.toFixed(4)} | q = [${r.q.join(", ")}]`)
  })

  it("the accuracy table is cell 8's", () => {
    const out = stdout("distillation-pruning-and-quantization", 8)
    expect(out).toContain(`float32: ${QUANT_FLOAT.toFixed(2)}%`)
    for (const row of QUANT_TABLE) {
      const line = out.split("\n").find((l) => l.trim().startsWith(`${row.bits} `))!
      const [pt, pc] = line.trim().split(/\s+/).slice(1, 3).map(pct)
      expect(pt).toBeCloseTo(row.perTensor, 2)
      expect(pc).toBeCloseTo(row.perChannel, 2)
    }
  })

  it("2 bits leave three levels and round the small weights to zero", () => {
    const r = quantizeSym(QUANT_W, 2)
    expect(r.qmax).toBe(1)
    expect(r.q).toEqual([0, 0, 0, 0, 0, 1])
  })
})

describe("Average precision (lesson 60)", () => {
  it("the tiny AP and the benchmark mAPs are cells 1 and 2's", () => {
    expect(AP_TP.length).toBe(4)
    expect(AP_GT).toBe(3)
    expect(stdout("deep-learning-metrics-vision", 1)).toContain(`3 objects): ${ap101().toFixed(4)}`)
    const out = stdout("deep-learning-metrics-vision", 2)
    expect(out).toContain(
      `pycocotools: mAP@[.5:.95] ${COCO_MAP.all.toFixed(4)} | mAP@.5 ${COCO_MAP.at50.toFixed(4)} | mAP@.75 ${COCO_MAP.at75.toFixed(4)}`,
    )
  })
})

describe("n-gram overlap (lesson 61)", () => {
  it("precisions, brevity penalty and BLEU match cell 2; ROUGE-1 matches cell 3", () => {
    const b = sentenceBleu()
    expect(stdout("deep-learning-metrics-language-and-generation", 2)).toContain(
      `first sentence alone: precisions [${b.p.map((x) => `'${x.toFixed(3)}'`).join(", ")}], BP ${b.bp.toFixed(4)} → BLEU ${(100 * b.bleu).toFixed(1)}`,
    )
    expect(stdout("deep-learning-metrics-language-and-generation", 3)).toContain(
      `the cat sat on the mat ${rouge1().toFixed(4)} / ${rouge1().toFixed(4)}`,
    )
    expect(ngramMatches().map((m) => `${m.matched}/${m.total}`)).toEqual([
      "5/6",
      "3/5",
      "1/4",
      "0/3",
    ])
  })
})
