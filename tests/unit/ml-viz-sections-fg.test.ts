import { describe, expect, it } from "vitest"
import {
  ACTIVATIONS,
  autogradExample,
  backward221,
  dropoutMasks,
  forward221,
  invertedDropout,
  phi,
  racePath,
  RESNET18,
  RESNET18_TOTAL,
  signalAfter,
} from "@/components/viz/ml/deep/model"
import { FORWARD_BATCH } from "@/components/viz/ml/deep/deep-viz"
import { RACE_FINAL, SGD_DIVERGES } from "@/components/viz/ml/deep/race-frames"
import { CONV_FRAMES, WORKED } from "@/components/viz/ml/vision/conv-frames"
import {
  conv2d,
  convOutSize,
  convParams,
  DUMOULIN_K,
  DUMOULIN_X,
  iou,
  maxPool2,
  nmsSteps,
  transposedOut,
} from "@/components/viz/ml/vision/model"
import { FEATURE_MAPS, IOU_EXAMPLE, NMS_KEPT } from "@/components/viz/ml/vision/vision-viz"
import { loadNotebookOutput } from "@/lib/notebook/outputs"

/**
 * Sections F and G: every number a visual shows, pinned to what the lessons print
 * (content/ml/outputs/*.json) where they share data, and to the maths elsewhere.
 */
const stdout = (lesson: string, cell: number) =>
  loadNotebookOutput("ml", lesson)!.cells.find((c) => c.index === cell)!.stdout

describe("activations (lesson 32)", () => {
  it("values and slopes at z = −0.2 and z = 3 match lesson 32's cells 1 and 2", () => {
    const by = Object.fromEntries(ACTIVATIONS.map((a) => [a.name, a]))
    expect(by.sigmoid!.f(-0.2)).toBeCloseTo(0.4502, 4)
    expect(by.tanh!.f(-0.2)).toBeCloseTo(-0.1974, 4)
    expect(by.GELU!.f(-0.2)).toBeCloseTo(-0.0841, 4)
    expect(by.SiLU!.f(-0.2)).toBeCloseTo(-0.09, 4)
    expect(by.sigmoid!.df(3)).toBeCloseTo(0.0452, 4)
    expect(by.tanh!.df(3)).toBeCloseTo(0.0099, 4)
    expect(by.GELU!.df(3)).toBeCloseTo(1.0119, 3)
    const out = stdout("from-neuron-to-neural-network", 2)
    expect(out).toContain("0.0452")
    expect(out).toContain("1.0119")
  })

  it("every derivative agrees with a central difference, and Φ is accurate", () => {
    for (const a of ACTIVATIONS)
      for (const z of [-2.5, -0.7, 0.4, 1.9]) {
        const h = 1e-5
        expect(a.df(z), `${a.name} at ${z}`).toBeCloseTo((a.f(z + h) - a.f(z - h)) / (2 * h), 5)
      }
    expect(phi(0)).toBeCloseTo(0.5, 7)
    expect(phi(-0.2)).toBeCloseTo(0.42074, 5)
  })
})

describe("autograd, forward and backward (lessons 33–35)", () => {
  it("the autograd graph's numbers are lesson 33's worked example (cell 2)", () => {
    const a = autogradExample()
    expect([a.yHat, a.L, a.dL_dw, a.dL_db]).toEqual([7, 4, 12, 4])
    expect(a.w2).toBeCloseTo(1.88, 10)
    expect(a.L2).toBeCloseTo(2.56, 10)
    expect(stdout("pytorch-essentials", 2)).toContain("dL/dw = 12.0, dL/db = 4.0")
  })

  it("the 2-2-1 forward pass and the batch match lesson 34 (cells 1 and 2)", () => {
    const f = forward221()
    expect(f.z1.map((v) => +v.toFixed(4))).toEqual([0.5, 0.2])
    expect(f.yHat).toBeCloseTo(0.5671, 4)
    expect(f.loss).toBeCloseTo(0.5672, 4)
    expect(FORWARD_BATCH.predictions.map((v) => +v.toFixed(4))).toEqual([
      0.5671, 0.4775, 0.5125, 0.4725,
    ])
    expect(FORWARD_BATCH.bce).toBeCloseTo(0.6711, 4)
    expect(stdout("forward-propagation-and-computation-graphs", 2)).toContain(
      "0.5671 0.4775 0.5125 0.4725",
    )
  })

  it("every gradient in the backprop visual matches lesson 35, cell 1", () => {
    const b = backward221()
    expect(b.d2).toBeCloseTo(-0.4329, 4)
    expect(b.dW2.map((v) => +v.toFixed(4))).toEqual([-0.2165, -0.0866])
    expect(b.d1.map((v) => +v.toFixed(4))).toEqual([-0.2597, 0.1732])
    expect(b.dW1.flat().map((v) => +v.toFixed(4))).toEqual([-0.2597, 0.1732, -0.5195, 0.3463])
    expect(stdout("backpropagation", 1)).toContain("dW1 [[-0.2597, 0.1732], [-0.5195, 0.3463]]")
  })
})

describe("optimizers, depth, dropout, transfer (lessons 36–40)", () => {
  it("the optimizer race reproduces lesson 36, cell 1, step by step", () => {
    const out = stdout("optimizers-and-learning-rate-schedules", 1)
    expect(RACE_FINAL.sgd).toBeCloseTo(0.17352, 5)
    expect(RACE_FINAL.momentum).toBeCloseTo(0.00364, 5)
    expect(RACE_FINAL.rmsprop).toBeCloseTo(0.00754, 5)
    expect(RACE_FINAL.adam).toBeCloseTo(0.03487, 5)
    for (const v of ["0.17352", "0.00364", "0.00754", "0.03487"]) expect(out).toContain(v)
    expect(SGD_DIVERGES).toBeCloseTo(10242.1, 0)
    expect(racePath("sgd")[10]!.f).toBeCloseTo(1.153, 3)
  })

  it("signal scale after 20 layers follows the per-layer gain", () => {
    expect(signalAfter(1, 20)).toBe(1)
    expect(signalAfter(0.25, 10)).toBeCloseTo(9.54e-7, 9)
    expect(signalAfter(Math.SQRT1_2, 20)).toBeCloseTo(2 ** -10, 12)
  })

  it("inverted dropout keeps outputs 0 or doubled, and masks are deterministic", () => {
    const masks = dropoutMasks(8, 0.5, 3)
    expect(masks).toEqual(dropoutMasks(8, 0.5, 3))
    const a = [2, 4, 6, 8, 1, 3, 5, 7]
    for (const m of masks)
      invertedDropout(a, m, 0.5).forEach((v, i) => expect([0, 2 * a[i]!]).toContain(v))
    expect(invertedDropout([2, 4, 6, 8], [true, false, true, false], 0.5)).toEqual([4, 0, 12, 0])
  })

  it("ResNet-18's stage counts are lesson 40's (cell 5)", () => {
    expect(RESNET18_TOTAL).toBe(11_181_642)
    expect(RESNET18.at(-1)!.params).toBe(5130)
    expect(stdout("training-fine-tuning-and-transfer-learning", 5)).toContain("total 11,181,642")
  })
})

describe("convolutions (lessons 41–42)", () => {
  it("the worked convolution and sizes match lesson 41 (cells 2 and 3)", () => {
    expect(conv2d(DUMOULIN_X, DUMOULIN_K)).toEqual([
      [12, 12, 17],
      [10, 17, 19],
      [9, 6, 14],
    ])
    expect(WORKED[0]![0]).toBe(12)
    expect(conv2d(DUMOULIN_X, DUMOULIN_K, 2, 1)).toEqual([
      [6, 17, 3],
      [8, 17, 13],
      [6, 4, 4],
    ])
    expect(maxPool2(DUMOULIN_X)).toEqual([
      [3, 3],
      [3, 2],
    ])
    for (const [n, k, p, s, out] of [
      [224, 7, 3, 2, 112],
      [224, 11, 2, 4, 55],
      [32, 4, 0, 3, 10],
    ])
      expect(convOutSize(n!, k!, p!, s!)).toBe(out)
    expect(convParams(3, 3, 64)).toBe(1792)
  })

  it("every ConvVolume frame's readout applies the formulas", () => {
    for (const f of CONV_FRAMES) {
      expect(f.readout).toContain(`= ${convOutSize(f.n, f.k, f.p, f.s)} ·`)
      expect(f.readout).toContain(`${convParams(f.k, f.cIn, f.cOut)} params`)
    }
  })

  it("the feature-map viewer's maps keep their sizes through ReLU and pooling", () => {
    expect(FEATURE_MAPS.vert.length).toBe(12)
    expect(FEATURE_MAPS.pooled.length).toBe(6)
    expect(Math.min(...FEATURE_MAPS.vertRelu.flat())).toBe(0)
    expect(Math.max(...FEATURE_MAPS.vert.flat())).toBeGreaterThan(0)
    expect(Math.min(...FEATURE_MAPS.vert.flat())).toBeLessThan(0)
  })
})

describe("detection and segmentation (lessons 44–45)", () => {
  it("IoU and NMS match lesson 44 (cells 1 and 2) and torchvision", () => {
    expect(IOU_EXAMPLE).toBeCloseTo(0.1429, 4)
    expect(iou([0, 0, 10, 10], [1, 1, 11, 11])).toBeCloseTo(0.681, 3)
    expect(NMS_KEPT).toEqual([4, 0])
    expect(stdout("object-detection", 2)).toContain("ours: [4, 0] | torchvision: [4, 0]")
    expect(
      nmsSteps()[1]!
        .removed.map((r) => r.index)
        .sort(),
    ).toEqual([1, 2])
  })

  it("transposed convolution sizes match lesson 45, cell 1", () => {
    expect(transposedOut(8, 2, 2)).toBe(16)
    expect(transposedOut(8, 3, 2, 1)).toBe(15)
    expect(transposedOut(8, 3, 2, 1, 1)).toBe(16)
    expect(transposedOut(8, 4, 2, 1)).toBe(16)
  })
})
