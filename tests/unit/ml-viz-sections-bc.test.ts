import { describe, expect, it } from "vitest"
import { BOWL_FRAMES, DESCENT_FRAMES } from "@/components/viz/ml/regression/cost-bowl-viz"
import { BEST, HESS, J_MIN, LR_MAX, PATHS, ellipse } from "@/components/viz/ml/regression/cost-bowl"
import {
  BILLS,
  bestConstant,
  biasVariance,
  cost,
  cost2,
  design2,
  eig2,
  EXAMS,
  fitLogistic,
  hessian2,
  HOUSES,
  logisticGD,
  LOSSES,
  MARGIN_LOSSES,
  ringData,
  solve,
  solve2,
} from "@/components/viz/ml/regression/model"
import { SCALING } from "@/components/viz/ml/regression/scaling-viz"
import {
  averagePrecision,
  confusion,
  DELIVERIES,
  EMAILS,
  fBeta,
  groupFolds,
  kfold,
  metrics,
  pairwiseAuc,
  randomSearchHit,
  regressionMetrics,
  rocAuc,
  SAMPLES,
  stratified,
  timeSeriesSplit,
} from "@/components/viz/ml/evaluation/model"

/**
 * Sections B and C: every number a visual shows is pinned to what the lesson's notebook cells
 * print (content/ml/outputs/*.json), so the visual and its lesson can't drift apart.
 */

describe("cost bowl (lessons 08–09)", () => {
  it("matches lesson 08's closed form, guesses, Hessian and condition number", () => {
    expect(BEST.w).toBeCloseTo(2.1174, 4)
    expect(BEST.b).toBeCloseTo(0.6256, 4)
    expect(J_MIN).toBeCloseTo(0.00863, 5)
    expect(cost(HOUSES, 0.5, 2.5)).toBeCloseTo(0.43, 3)
    expect(cost(HOUSES, 3, 0)).toBeCloseTo(0.298, 3)
    expect(cost(HOUSES, 2, 0.8)).toBeCloseTo(0.01, 3)
    expect(HESS.eig.l1).toBeCloseTo(3.1399, 4)
    expect(HESS.eig.l2).toBeCloseTo(0.0841, 4)
    expect(HESS.eig.l1 / HESS.eig.l2).toBeCloseTo(37.3, 1)
  })

  it("matches lesson 09's learning-rate sweep (cost after 40 steps) and stability limit", () => {
    expect(LR_MAX).toBeCloseTo(0.637, 3)
    expect(PATHS.slow.at(-1)!.cost).toBeCloseTo(0.02077, 5)
    expect(PATHS.good.at(-1)!.cost).toBeCloseTo(0.01083, 5)
    expect(PATHS.zigzag.at(-1)!.cost).toBeCloseTo(0.009264, 6)
    expect(PATHS.diverge.at(-1)!.cost).toBeGreaterThan(1e7)
    expect(PATHS.diverge.at(-1)!.cost).toBeLessThan(1.4e7)
  })

  it("contour ellipses sit exactly on the cost level they draw", () => {
    const { a, angle } = ellipse(1.5)
    const w = BEST.w + a * Math.cos(angle)
    const b = BEST.b + a * Math.sin(angle)
    expect(cost(HOUSES, w, b)).toBeCloseTo(1.5, 6)
  })

  it("SGD and mini-batch paths make the right number of updates and end near the minimum", () => {
    expect(PATHS.sgd).toHaveLength(1 + 4 * 10)
    expect(PATHS.mini).toHaveLength(1 + 4 * 3)
    expect(PATHS.sgd.at(-1)!.cost).toBeLessThan(0.1)
    for (const f of [...BOWL_FRAMES, ...DESCENT_FRAMES])
      expect(f.narration.length).toBeGreaterThan(40)
  })
})

describe("feature scaling (lesson 10)", () => {
  it("centred raw features have condition number 62.6, standardised 1.1, and the same model", () => {
    const raw = eig2(hessian2(design2(false)))
    const std = eig2(hessian2(design2(true)))
    expect(raw.l1 / raw.l2).toBeCloseTo(62.6, 1)
    expect(std.l1 / std.l2).toBeCloseTo(1.106, 2)
    const v = solve2(design2(true))
    const { sd } = design2(true)
    expect(v[0]).toBeCloseTo(0.9098, 4)
    expect(v[1]).toBeCloseTo(-0.6483, 4)
    // w = v / σ: the raw-unit weights of lesson 10, cell 5.
    expect(v[0] / sd[0]!).toBeCloseTo(1.799, 3)
    expect(v[1] / sd[1]!).toBeCloseTo(-0.1622, 4)
    expect(solve2(design2(false))[0]).toBeCloseTo(1.799, 3)
  })

  it("standardising cuts the steps to converge by a large factor", () => {
    expect(SCALING.raw.run.converged && SCALING.std.run.converged).toBe(true)
    expect(SCALING.std.run.steps).toBeLessThan(10)
    expect(SCALING.raw.run.steps / SCALING.std.run.steps).toBeGreaterThan(20)
    expect(cost2(design2(true), SCALING.std.run.path.at(-1)!)).toBeLessThan(
      cost2(design2(true), [0, 0]),
    )
  })
})

describe("logistic regression (lesson 11)", () => {
  it("gradient descent reaches lesson 11's weights and log-loss", () => {
    const fit = fitLogistic(EXAMS, 1.0, 3000)
    const { w, b } = fit.raw(fit.history.at(-1)!)
    expect(fit.history[0]!.loss).toBeCloseTo(Math.LN2, 6)
    expect(fit.history.at(-1)!.loss).toBeCloseTo(0.2088, 4)
    expect(w[0]).toBeCloseTo(2.147, 2)
    expect(w[1]).toBeCloseTo(1.444, 2)
    expect(b).toBeCloseTo(-17.93, 1)
  })

  it("the ring needs squared features: a line fails, an ellipse separates it", () => {
    const ring = ringData()
    expect(ring.filter((p) => p.y === 1)).toHaveLength(20)
    const y = ring.map((p) => p.y)
    const linear = logisticGD(
      ring.map((p) => [p.x1, p.x2]),
      y,
      1,
      3000,
    )
    const curved = logisticGD(
      ring.map((p) => [p.x1, p.x2, p.x1 ** 2, p.x2 ** 2]),
      y,
      1,
      3000,
    )
    expect(linear.accuracy).toBeLessThan(0.7)
    expect(curved.accuracy).toBe(1)
  })
})

describe("loss functions (lesson 12)", () => {
  it("reproduces the worked example and the best constants", () => {
    const r = [0.5, -2, 4]
    const mean = (f: (v: number) => number) => r.reduce((s, v) => s + f(v), 0) / r.length
    expect(mean(LOSSES.mse)).toBeCloseTo(6.75, 6)
    expect(mean(LOSSES.mae)).toBeCloseTo(2.1667, 4)
    expect(mean((v) => LOSSES.huber(v))).toBeCloseTo(1.7083, 4)
    expect(mean(LOSSES.logcosh)).toBeCloseTo(1.5841, 4)
    expect(bestConstant(BILLS, LOSSES.mse)).toBeCloseTo(24.25, 2)
    expect(bestConstant(BILLS, (v) => LOSSES.huber(v))).toBeCloseTo(14.5, 1)
    const mae = bestConstant(BILLS, LOSSES.mae)
    expect(mae).toBeGreaterThanOrEqual(14)
    expect(mae).toBeLessThanOrEqual(15)
  })

  it("margin losses: logistic passes 1 bit at 0, hinge is 0 past margin 1, focal is smallest when right", () => {
    expect(MARGIN_LOSSES.logistic(0)).toBeCloseTo(1, 10)
    expect(MARGIN_LOSSES.hinge(1)).toBe(0)
    expect(MARGIN_LOSSES.hinge(-1)).toBe(2)
    expect(MARGIN_LOSSES.focal(2)).toBeLessThan(MARGIN_LOSSES.logistic(2))
  })
})

describe("bias–variance (lesson 13)", () => {
  it("Gaussian elimination solves a small system", () => {
    expect(
      solve(
        [
          [2, 1],
          [1, 3],
        ],
        [3, 5],
      ).map((v) => +v.toFixed(10)),
    ).toEqual([0.8, 1.4])
  })

  it("matches lesson 13's table within simulation noise", () => {
    const d1 = biasVariance(1, 1e-9)
    const d3 = biasVariance(3, 1e-9)
    const d9 = biasVariance(9, 1e-9)
    const d9r = biasVariance(9, 0.1)
    const d9big = biasVariance(9, 10)
    // Lesson 13, cell 2 (300 training sets): bias² 0.195 / 0.004 / 0.004 / 0.027 / 0.328.
    expect(d1.bias2).toBeCloseTo(0.195, 1)
    expect(d3.bias2).toBeLessThan(0.02)
    expect(d9.variance).toBeGreaterThan(0.3)
    expect(d9r.variance).toBeLessThan(d9.variance / 5)
    expect(d9big.bias2).toBeCloseTo(0.33, 1)
    const total = (r: ReturnType<typeof biasVariance>) => r.bias2 + r.variance + r.noise2
    expect(total(d9r)).toBeLessThan(total(d1))
    expect(total(d9r)).toBeLessThan(total(d9))
  })
})

describe("classification metrics and curves (lessons 14–15)", () => {
  it("threshold 0.5 on the 20 emails gives lesson 14's confusion matrix and metrics", () => {
    expect(EMAILS).toHaveLength(20)
    const c = confusion(EMAILS, 0.5)
    expect(c).toEqual({ tp: 6, fp: 3, fn: 2, tn: 9 })
    const m = metrics(c)
    expect(m.accuracy).toBeCloseTo(0.75, 6)
    expect(m.precision).toBeCloseTo(0.667, 3)
    expect(m.recall).toBeCloseTo(0.75, 6)
    expect(m.specificity).toBeCloseTo(0.75, 6)
    expect(m.f1).toBeCloseTo(0.706, 3)
    expect(m.mcc).toBeCloseTo(0.492, 3)
  })

  it("the fraud worked example and the accuracy trap", () => {
    const m = metrics({ tp: 40, fp: 10, fn: 20, tn: 930 })
    expect(m.accuracy).toBeCloseTo(0.97, 6)
    expect(m.f1).toBeCloseTo(0.727, 3)
    expect(m.mcc).toBeCloseTo(0.715, 3)
    expect(fBeta(m.precision, m.recall, 2)).toBeCloseTo(0.69, 3)
    expect(fBeta(m.precision, m.recall, 0.5)).toBeCloseTo(0.769, 3)
    const trap = metrics({ tp: 0, fp: 0, fn: 10, tn: 990 })
    expect(trap.accuracy).toBe(0.99)
    expect(trap.mcc).toBe(0)
    expect(trap.f1).toBe(0)
  })

  it("ROC AUC equals the pair-ranking probability, and AP matches scikit-learn (lesson 15)", () => {
    expect(rocAuc(EMAILS)).toBeCloseTo(0.8438, 4)
    expect(pairwiseAuc(EMAILS)).toBeCloseTo(0.8438, 4)
    expect(averagePrecision(EMAILS)).toBeCloseTo(0.7926, 4)
    const tiny = [0.9, 0.7, 0.4].map((score) => ({ score, label: 1 as const }))
    const neg = [0.8, 0.3].map((score) => ({ score, label: 0 as const }))
    expect(pairwiseAuc([...tiny, ...neg])).toBeCloseTo(0.667, 3)
  })
})

describe("regression metrics (lesson 16)", () => {
  it("the deliveries: one big miss and a negative R²", () => {
    const all = regressionMetrics(DELIVERIES)
    const without = regressionMetrics(DELIVERIES.slice(0, -1))
    expect(all.mae).toBeCloseTo(6.2, 6)
    expect(all.rmse).toBeCloseTo(12.91, 2)
    expect(all.r2).toBeCloseTo(-0.498, 3)
    expect(all.mape).toBeCloseTo(0.187, 3)
    expect(without.mae).toBeCloseTo(2.44, 2)
    expect(without.rmse).toBeCloseTo(2.71, 2)
    expect(without.r2).toBeCloseTo(0.94, 2)
  })
})

describe("splits (lesson 17)", () => {
  const positives = (ids: number[]) => ids.filter((i) => SAMPLES[i]!.label === 1).length

  it("plain k-fold on label-sorted data vs stratified folds", () => {
    const kf = kfold(20, 5)
    expect(kf.flat().sort((a, b) => a - b)).toEqual(Array.from({ length: 20 }, (_, i) => i))
    expect(kf.map(positives)).toEqual([0, 0, 0, 2, 4])
    expect(stratified(SAMPLES, 5).map(positives)).toEqual([2, 1, 1, 1, 1])
  })

  it("group folds keep a patient together; time-series folds only train on the past", () => {
    for (const fold of groupFolds(SAMPLES)) {
      expect(new Set(fold.map((i) => SAMPLES[i]!.group)).size).toBe(1)
    }
    const ts = timeSeriesSplit(20, 4)
    // scikit-learn's TimeSeriesSplit(4) on 20 rows: test windows 4–7, 8–11, 12–15, 16–19.
    expect(ts.map((s) => [s.test[0], s.test.at(-1)])).toEqual([
      [4, 7],
      [8, 11],
      [12, 15],
      [16, 19],
    ])
    for (const s of ts) expect(Math.max(...s.train)).toBeLessThan(s.test[0]!)
  })

  it("random-search odds: 60 trials hit the top 5% with probability 0.954", () => {
    expect(randomSearchHit(60)).toBeCloseTo(0.954, 3)
  })
})
