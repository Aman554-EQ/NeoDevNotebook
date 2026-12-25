import { describe, expect, it } from "vitest"
import {
  bowlGrad,
  cosine,
  crossEntropy,
  descentPath,
  dot,
  entropy,
  fitLine,
  klDivergence,
  lineData,
  numericalGrad,
  bowl,
  rng,
  stepsPerEpoch,
  trainingSchedule,
} from "@/components/viz/ml/model"
import { SURFACE_FRAMES } from "@/components/viz/ml/surface/model"
import {
  A,
  ANGLE_DEG,
  B,
  COS,
  DOT,
  PROJ,
  ROTATED,
  VECTOR_FRAMES,
} from "@/components/viz/ml/vectors/model"

/**
 * The ML visuals compute their numbers in TypeScript. These tests pin them to the values the
 * lessons' notebook cells print (content/ml/outputs/*.json), so a visual and its lesson agree.
 */

describe("vectors (lesson 03, cell 1)", () => {
  it("dot product, cosine, angle, projection and rotation", () => {
    expect(A).toEqual([2, 1, 1])
    expect(B).toEqual([1, 2, 0])
    expect(DOT).toBe(4)
    expect(COS).toBeCloseTo(0.73, 3)
    expect(ANGLE_DEG).toBeCloseTo(43.1, 1)
    expect(PROJ.map((v) => +v.toFixed(3))).toEqual([0.8, 1.6, 0])
    expect(ROTATED).toEqual([-1, 2, 1])
    expect(cosine([1, 0], [0, 3])).toBe(0)
    expect(dot([1, 2, 3], [4, 5, 6])).toBe(32)
  })

  it("every frame has a label, narration and at least one arrow", () => {
    for (const f of VECTOR_FRAMES) {
      expect(f.label && f.narration && f.readout).toBeTruthy()
      expect(f.arrows.length).toBeGreaterThan(0)
    }
  })
})

describe("gradient descent on the bowl (lesson 04, cells 2–3)", () => {
  it("gradient at P = (1.6, 0.8) is (3.2, 4.8) and matches a central difference", () => {
    const [gx, gy] = bowlGrad(1.6, 0.8)
    expect(gx).toBeCloseTo(3.2, 10)
    expect(gy).toBeCloseTo(4.8, 10)
    const [nx, ny] = numericalGrad(bowl, 1.6, 0.8)
    expect(nx).toBeCloseTo(3.2, 6)
    expect(ny).toBeCloseTo(4.8, 6)
  })

  it("matches the notebook: lr 0.1 converges, 0.3 zig-zags, 0.35 diverges", () => {
    const good = descentPath([1.6, 0.8], 0.1, 12).at(-1)!
    expect(good.x).toBeCloseTo(0.11, 4)
    expect(good.f).toBeCloseTo(0.0121, 4)
    const zig = descentPath([1.6, 0.8], 0.3, 12)
    expect(zig.at(-1)!.y).toBeCloseTo(0.055, 4)
    expect(zig.at(-1)!.f).toBeCloseTo(0.0091, 4)
    expect(Math.sign(zig[1]!.y)).toBe(-Math.sign(zig[0]!.y)) // overshoots across the valley
    expect(descentPath([1.6, 0.8], 0.35, 12).at(-1)!.f).toBeCloseTo(18.9115, 3)
  })

  it("the visual's frames tell the same story", () => {
    expect(SURFACE_FRAMES).toHaveLength(7)
    expect(SURFACE_FRAMES[3]!.readout).toContain("(3.20, 4.80)")
    expect(SURFACE_FRAMES[4]!.readout).toContain("(1.28, 0.32)")
  })
})

describe("information theory (lesson 05, cell 5)", () => {
  it("entropy, cross-entropy and KL in bits", () => {
    expect(entropy([0.5, 0.5])).toBeCloseTo(1, 10)
    expect(entropy([0.9, 0.1])).toBeCloseTo(0.469, 3)
    expect(entropy([1, 0])).toBe(0)
    expect(entropy(Array(6).fill(1 / 6))).toBeCloseTo(2.585, 3)
    expect(crossEntropy([0.9, 0.1], [0.6, 0.4])).toBeCloseTo(0.795, 3)
    expect(klDivergence([0.9, 0.1], [0.6, 0.4])).toBeCloseTo(0.326, 3)
    expect(klDivergence([0.3, 0.7], [0.3, 0.7])).toBeCloseTo(0, 12)
  })
})

describe("training schedule (lesson 06)", () => {
  it("counts steps like ceil(n / B) and visits every sample once per epoch", () => {
    expect(stepsPerEpoch(10, 4)).toBe(3)
    expect(stepsPerEpoch(800, 32)).toBe(25)
    expect(stepsPerEpoch(10_000, 32)).toBe(313)
    const events = trainingSchedule(10, 4, 2)
    expect(events).toHaveLength(6)
    expect(events.map((e) => e.samples.length)).toEqual([4, 4, 2, 4, 4, 2])
    expect(events.at(-1)!).toMatchObject({ epoch: 2, step: 6, seen: 20 })
    for (const epoch of [1, 2]) {
      const seen = events.filter((e) => e.epoch === epoch).flatMap((e) => e.samples)
      expect([...seen].sort((a, b) => a - b)).toEqual([0, 1, 2, 3, 4, 5, 6, 7, 8, 9])
    }
    // Shuffled differently per epoch, deterministically across runs.
    expect(events[0]!.samples).not.toEqual(events[3]!.samples)
    expect(trainingSchedule(10, 4, 2)).toEqual(events)
  })
})

describe("recipe (lesson 07 visual)", () => {
  it("gradient descent on noisy line data approaches w ≈ 2, b ≈ 1 and lowers the loss", () => {
    const pts = lineData(12, 3)
    const h = fitLine(pts, 0.5, 300)
    expect(h.at(-1)!.loss).toBeLessThan(h[0]!.loss / 20)
    expect(h.at(-1)!.w).toBeGreaterThan(1.4)
    expect(h.at(-1)!.w).toBeLessThan(2.6)
    for (let i = 1; i < h.length; i++)
      expect(h[i]!.loss).toBeLessThanOrEqual(h[i - 1]!.loss + 1e-12)
  })

  it("the PRNG is deterministic and in [0, 1)", () => {
    const a = rng(7)
    const b = rng(7)
    const xs = Array.from({ length: 1000 }, () => a())
    expect(xs).toEqual(Array.from({ length: 1000 }, () => b()))
    expect(Math.min(...xs)).toBeGreaterThanOrEqual(0)
    expect(Math.max(...xs)).toBeLessThan(1)
  })
})
