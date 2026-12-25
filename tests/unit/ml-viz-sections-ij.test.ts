import { describe, expect, it } from "vitest"
import {
  CLIP_LOSS,
  CLIP_LOSS_T001,
  CLIP_LOSS_T1,
  CLIP_S,
  REPARAM_KL,
  REPARAM_Z,
  WALK,
} from "@/components/viz/ml/generative/generative-viz"
import {
  abarAt,
  klNormal,
  moons,
  noised,
  patchTokens,
  softmaxRows,
  VAE_CLASSES,
  vitTokens,
} from "@/components/viz/ml/generative/model"
import { N_PATCHES, PATCH_FRAMES } from "@/components/viz/ml/generative/patch-frames"
import {
  backup,
  clippedGradient,
  clippedObjective,
  greedyPolicy,
  policyAt,
  PPO_CASES,
  START,
  valueAt,
  valueIteration,
} from "@/components/viz/ml/rl/model"
import { POLICY_STAR, V_STAR, VI_HISTORY } from "@/components/viz/ml/rl/rl-viz"
import { loadNotebookOutput } from "@/lib/notebook/outputs"

/**
 * Sections I and J: every number a visual shows, pinned to what the lessons print
 * (content/ml/outputs/*.json) where they share data, and to the maths elsewhere.
 */
const stdout = (lesson: string, cell: number) =>
  loadNotebookOutput("ml", lesson)!.cells.find((c) => c.index === cell)!.stdout

describe("Vision Transformer patches (lesson 52)", () => {
  it("patchify order and token counts match cell 1", () => {
    const img = [0, 1, 2, 3].map((r) => [0, 1, 2, 3].map((c) => 4 * r + c))
    expect(patchTokens(img, 2)).toEqual([
      [0, 1, 4, 5],
      [2, 3, 6, 7],
      [8, 9, 12, 13],
      [10, 11, 14, 15],
    ])
    expect(vitTokens(224, 16, 3)).toEqual({ patches: 196, patchLength: 768, withCls: 197 })
    const out = stdout("vision-transformer", 1)
    expect(out).toContain("[[ 0  1  4  5]")
    expect(out).toContain("(1, 196, 768)")
  })

  it("the visual's digit gives the tiny ViT's 16 patches + [CLS] = 17 tokens (cell 4)", () => {
    expect(N_PATCHES).toBe(16)
    expect(vitTokens(28, 7, 1).withCls).toBe(17)
    expect(stdout("vision-transformer", 4)).toContain("with [CLS] (2, 17, 64)")
    expect(PATCH_FRAMES.map((f) => f.stage)).toEqual([
      "image",
      "split",
      "tokens",
      "project",
      "cls",
      "pos",
      "encoder",
    ])
  })
})

describe("CLIP's similarity matrix (lesson 53)", () => {
  it("similarities, row softmax and losses match cell 1", () => {
    const out = stdout("vision-language-models", 1)
    expect(CLIP_S.map((r) => r.map((v) => +v.toFixed(3)))).toEqual([
      [0.987, 0.148, 0.32, 0.713],
      [0.15, 0.98, 0.449, 0.782],
      [0.306, 0.395, 0.987, 0.299],
      [0.762, 0.656, 0.246, 0.982],
    ])
    expect(out).toContain("[[0.987 0.148 0.32  0.713]")
    expect(+softmaxRows(CLIP_S, 0.1)[0]![0]!.toFixed(3)).toBe(0.938)
    expect(+softmaxRows(CLIP_S, 0.1)[3]![3]!.toFixed(3)).toBe(0.871)
    expect(CLIP_LOSS.loss.toFixed(4)).toBe("0.0843")
    expect(CLIP_LOSS_T1.toFixed(4)).toBe("1.0199")
    expect(CLIP_LOSS_T001.toFixed(4)).toBe("0.0000")
    for (const v of [
      "τ = 1.0: CLIP loss 1.0199",
      "τ = 0.1: CLIP loss 0.0843",
      "τ = 0.01: CLIP loss 0.0000",
    ])
      expect(out).toContain(v)
  })
})

describe("the VAE latent space (lesson 54)", () => {
  it("class means and σ are cell 4's printout", () => {
    const out = stdout("autoencoders-vaes-and-gans", 4)
    const sign = (v: number) => (v >= 0 ? "+" : "-") + Math.abs(v).toFixed(2)
    for (const c of VAE_CLASSES)
      expect(out).toContain(
        `digit ${c.digit}: mean μ = (${sign(c.mu[0])}, ${sign(c.mu[1])}) | mean σ = (${c.sigma[0].toFixed(2)}, ${c.sigma[1].toFixed(2)})`,
      )
  })

  it("KL and the reparameterised sample match cell 3, and the walk spans '1' to '0'", () => {
    expect(REPARAM_KL).toBeCloseTo(0.8181, 4)
    expect(klNormal(0, 1)).toBe(0)
    expect(klNormal(2, 1)).toBeCloseTo(2, 10)
    expect(REPARAM_Z).toBeCloseTo(1.4, 10)
    const out = stdout("autoencoders-vaes-and-gans", 3)
    expect(out).toContain("KL closed form 0.8181")
    expect(out).toContain("z = 1.40")
    expect(WALK[0]).toEqual(VAE_CLASSES[1]!.mu)
    expect(WALK.at(-1)![0]).toBeCloseTo(VAE_CLASSES[0]!.mu[0], 10)
  })
})

describe("the diffusion schedule (lesson 55)", () => {
  it("ᾱ_t of the linear schedule matches cell 1", () => {
    const out = stdout("diffusion-models", 1)
    for (const t of [1, 100, 250, 500, 750])
      expect(out).toContain(`t = ${String(t).padStart(4)}: linear ᾱ = ${abarAt(t).toFixed(4)}`)
    expect(abarAt(100)).toBeCloseTo(0.897, 3)
    expect(abarAt(500)).toBeCloseTo(0.0786, 4)
    expect(Math.sqrt(abarAt(1000))).toBeCloseTo(0.0064, 4)
  })

  it("the moons are standardised, deterministic, and fully noised at t = 1000", () => {
    const m = moons()
    expect(m).toEqual(moons())
    const mean = (d: 0 | 1) => m.reduce((s, p) => s + p.x[d], 0) / m.length
    expect(mean(0)).toBeCloseTo(0, 10)
    expect(mean(1)).toBeCloseTo(0, 10)
    expect(noised(0).map((p) => p[0])).toEqual(m.map((p) => p.x[0]))
    const late = noised(1000)
    const cov = late.reduce((s, p, i) => s + p[0] * m[i]!.x[0], 0) / m.length
    expect(Math.abs(cov)).toBeLessThan(0.05)
  })
})

describe("value iteration on the gridworld (lesson 56)", () => {
  it("converges in 26 sweeps to cell 3's values and policy", () => {
    const out = stdout("rl-fundamentals-and-q-learning", 3)
    expect(VI_HISTORY.length).toBe(26)
    expect(out).toContain("converged after 26 sweeps")
    const grid = [
      ["+0.581 →", "+0.732 →", "+0.890 →"],
      ["+0.461 ↑", "+0.550 ↑"],
      ["+0.351 ↑", "+0.300 →", "+0.397 ↑", "+0.161 ←"],
    ]
    for (const cell of grid.flat()) expect(out).toContain(cell)
    expect(valueAt(V_STAR, [0, 2])).toBeCloseTo(0.89, 3)
    expect(policyAt(POLICY_STAR, [2, 3])).toBe("←")
    expect(policyAt(POLICY_STAR, START)).toBe("↑")
    expect(VI_HISTORY.slice(0, 5).map((V) => +valueAt(V, START).toFixed(4))).toEqual([
      -0.04, -0.076, -0.1084, -0.1376, 0.0736,
    ])
    expect(out).toContain("[-0.04, -0.076, -0.1084, -0.1376, 0.0736]")
  })

  it("the worked Bellman backup is consistent, and γ = 1 takes the long way round (cell 4)", () => {
    expect(backup(V_STAR, [0, 2], "→", 0.9, -0.04)).toBeCloseTo(valueAt(V_STAR, [0, 2]), 6)
    const V1 = valueIteration(0.9999999, -0.04).at(-1)!
    const P1 = greedyPolicy(V1, 1, -0.04)
    expect([policyAt(P1, [2, 1]), policyAt(P1, [2, 2]), policyAt(P1, [2, 3])]).toEqual([
      "←",
      "←",
      "←",
    ])
    expect(stdout("rl-fundamentals-and-q-learning", 4)).toContain(
      "+0.705 ↑ | +0.655 ← | +0.611 ← | +0.388 ←",
    )
  })
})

describe("PPO's clipped objective (lesson 57)", () => {
  it("values and gradients match cell 4", () => {
    const out = stdout("policy-gradients-actor-critic-and-ppo", 4)
    for (const [r, A] of PPO_CASES) {
      const L = clippedObjective(r, A)
      const g = clippedGradient(r, A)
      const s = (v: number) => (v >= 0 ? "+" : "-") + Math.abs(v).toFixed(2)
      expect(out).toContain(`clipped objective ${s(L)} | gradient ${s(g)}`)
    }
    expect(clippedObjective(1.5, 2)).toBeCloseTo(2.4, 10)
    expect(clippedObjective(0.5, -1)).toBeCloseTo(-0.8, 10)
    expect(clippedGradient(1.5, 2)).toBe(0)
    expect(clippedGradient(0.5, 2)).toBe(2)
  })
})
