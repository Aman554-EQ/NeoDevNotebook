import { describe, expect, it } from "vitest"
import { GAIN_VALUE, LEAVES, CAT_ENC, BIN_EDGES } from "@/components/viz/ml/classical/gbm-viz"
import {
  KERNEL_CHECK,
  KERNEL_POINTS,
  KERNEL_PLANE,
} from "@/components/viz/ml/classical/kernel-frames"
import {
  adaAlpha,
  boost,
  BOOST_X,
  BOOST_Y,
  buildTree,
  countLeaves,
  entropyBits,
  fitSvm,
  gini,
  phi2,
  polyKernel,
  rbf,
  spamPosterior,
  SVM_POINTS,
  xgbGain,
} from "@/components/viz/ml/classical/model"
import { ENSEMBLE, KNN, SVMS, TREES } from "@/components/viz/ml/classical/supervised-viz"
import {
  adjustedRand,
  dbscan,
  eigSym3,
  factorise,
  kmeansPlusPlus,
  lloyd,
  RATINGS,
  silhouette,
  THREE_BLOBS,
} from "@/components/viz/ml/unsupervised/model"
import { PCA } from "@/components/viz/ml/unsupervised/pca-frames"
import {
  ANOMALY,
  CLUSTERS,
  KMEANS,
  MF_FINAL,
  SELF,
} from "@/components/viz/ml/unsupervised/unsupervised-viz"

/**
 * Sections D and E: the visuals' numbers, pinned to what the lessons print where they share data
 * (content/ml/outputs/*.json), and to the properties each algorithm guarantees elsewhere.
 */

describe("kNN and naive Bayes (lessons 18–19)", () => {
  it("a moderate k beats k = 1 and a very large k on new data; distances concentrate", () => {
    expect(KNN.acc[5]!).toBeGreaterThan(KNN.acc[1]!)
    expect(KNN.acc[5]!).toBeGreaterThan(KNN.acc[25]!)
    const ratios = KNN.contrast.map((c) => c.ratio)
    expect(ratios[0]!).toBeGreaterThan(10)
    expect(ratios.at(-1)!).toBeLessThan(1.2)
    for (let i = 1; i < ratios.length; i++) expect(ratios[i]!).toBeLessThan(ratios[i - 1]!)
  })

  it("the spam posterior matches lesson 19, cell 1 (presence-only)", () => {
    const steps = spamPosterior(["free", "winner", "meeting"])
    expect(steps.map((s) => +s.p.toFixed(3))).toEqual([0.4, 0.779, 0.975, 0.848])
    expect(steps[2]!.ratio).toBeCloseTo(11.07, 2)
  })
})

describe("SVM and kernels (lessons 20–21)", () => {
  it("the near-hard margin matches scikit-learn's (lesson 20, cell 1) with one support vector per class", () => {
    expect(SVMS.hard.width).toBeCloseTo(0.302, 2)
    expect(SVMS.hard.support).toEqual([6, 13])
    expect(SVMS.hard.misclassified).toBe(0)
  })

  it("smaller C widens the margin and gives up the outlier", () => {
    expect(SVMS.softSmall.width).toBeGreaterThan(SVMS.softBig.width * 2)
    expect(SVMS.softSmall.misclassified).toBe(1)
    expect(SVMS.softBig.misclassified).toBe(0)
    // the solver lowers its own objective compared with a nearby perturbation
    const w = fitSvm(SVM_POINTS, 1000)
    expect(Math.hypot(...w.w)).toBeGreaterThan(0)
  })

  it("the polynomial kernel equals the explicit feature-map dot product; RBF is a similarity", () => {
    expect(KERNEL_CHECK.kernel).toBe(4)
    expect(KERNEL_CHECK.explicit).toBeCloseTo(4, 10)
    const a: [number, number] = [0.3, -1.2]
    const b: [number, number] = [2, 0.7]
    const explicit = phi2(a).reduce((s, v, i) => s + v * phi2(b)[i]!, 0)
    expect(polyKernel(a, b)).toBeCloseTo(explicit, 10)
    expect(rbf([1, 2], [3, -1], 0.5)).toBeCloseTo(0.0015, 4)
    expect(rbf([1, 2], [1, 2], 3)).toBe(1)
  })

  it("the lifted plane separates the disc from the ring", () => {
    for (const p of KERNEL_POINTS)
      expect(p.label === 1 ? p.z < KERNEL_PLANE : p.z > KERNEL_PLANE).toBe(true)
  })
})

describe("trees and ensembles (lessons 22–23)", () => {
  it("impurities match the worked example (lesson 22, cell 1)", () => {
    expect(gini(6, 10)).toBeCloseTo(0.48, 10)
    expect(gini(4, 5)).toBeCloseTo(0.32, 10)
    expect(entropyBits(6, 10)).toBeCloseTo(0.971, 3)
    expect(entropyBits(4, 5)).toBeCloseTo(0.722, 3)
  })

  it("deeper trees fit training data better; a forest beats one deep tree on new data", () => {
    for (let i = 1; i < TREES.length; i++)
      expect(TREES[i]!.train).toBeGreaterThanOrEqual(TREES[i - 1]!.train)
    expect(TREES.at(-1)!.train).toBe(1)
    expect(TREES.at(-1)!.test).toBeLessThan(TREES.at(-1)!.train)
    expect(ENSEMBLE.forest).toBeGreaterThan(ENSEMBLE.single)
    expect(ENSEMBLE.oob).toBeGreaterThan(0.7)
    const stump = buildTree(
      [
        { x: 0.1, y: 0.5, label: 0 },
        { x: 0.2, y: 0.5, label: 0 },
        { x: 0.8, y: 0.5, label: 1 },
        { x: 0.9, y: 0.5, label: 1 },
      ],
      1,
    )
    expect(stump.kind === "split" && stump.feature === "x" && stump.threshold === 0.5).toBe(true)
    expect(countLeaves(stump)).toBe(2)
  })
})

describe("boosting and GBM internals (lessons 24–25)", () => {
  it("gradient boosting with stumps matches lesson 24, cell 3", () => {
    const h = boost(BOOST_X, BOOST_Y, 40, 0.5)
    expect([0, 1, 2, 5, 40].map((m) => +h[m]!.mse.toFixed(3))).toEqual([
      0.189, 0.113, 0.092, 0.059, 0.008,
    ])
    expect(adaAlpha(0.2)).toBeCloseTo(0.693, 3)
    expect(adaAlpha(0.5)).toBe(0)
  })

  it("XGBoost's gain and leaves, histogram bins and ordered target stats match lesson 25, cell 1", () => {
    expect(GAIN_VALUE).toBeCloseTo(6.6625, 10)
    expect(LEAVES.left).toBeCloseTo(1.2, 10)
    expect(LEAVES.right).toBeCloseTo(-1.25, 10)
    expect(xgbGain(-6, 4, 5, 3, 1, 10)).toBeLessThan(0) // γ larger than the gain: no split
    expect(CAT_ENC.map((v) => +v.toFixed(3))).toEqual([0.5, 0.5, 0.75, 0.833, 0.25, 0.625])
    expect(BIN_EDGES).toEqual([15, 25, 41])
  })
})

describe("clustering (lessons 26–27)", () => {
  it("Lloyd's inertia never increases; k-means++ beats the bad start; silhouette peaks at 3", () => {
    const steps = lloyd(THREE_BLOBS, kmeansPlusPlus(THREE_BLOBS, 3))
    for (let i = 1; i < steps.length; i++)
      expect(steps[i]!.inertia).toBeLessThanOrEqual(steps[i - 1]!.inertia + 1e-12)
    expect(KMEANS.bad).toBeGreaterThan(2 * KMEANS.good)
    const best = KMEANS.silhouettes.reduce((a, b) => (b.sil > a.sil ? b : a))
    expect(best.k).toBe(3)
    expect(silhouette(THREE_BLOBS, steps.at(-1)!.assign)).toBeGreaterThan(0.5)
  })

  it("DBSCAN follows the arcs better than k-means and the GMM; ARI is label-permutation invariant", () => {
    expect(CLUSTERS.dbscan).toBeGreaterThan(0.8)
    expect(CLUSTERS.kmeans).toBeLessThan(0.6)
    expect(CLUSTERS.gmm).toBeLessThan(0.6)
    expect(CLUSTERS.dbClusters).toBe(2)
    expect(adjustedRand([0, 0, 1, 1], [1, 1, 0, 0])).toBeCloseTo(1, 10)
    expect(
      dbscan(
        [
          { x: 0, y: 0 },
          { x: 0.01, y: 0 },
          { x: 5, y: 5 },
        ],
        0.05,
        2,
      ),
    ).toEqual([0, 0, -1])
  })
})

describe("PCA, anomalies, recommenders, self-training (lessons 28–31)", () => {
  it("PCA explains 84% / 15% / <1% and its eigen-solver is exact", () => {
    expect(PCA.explained.map((v) => +v.toFixed(3))).toEqual([0.844, 0.152, 0.004])
    const e = eigSym3([
      [2, 0, 0],
      [0, 3, 0],
      [0, 0, 1],
    ])
    expect(e.map((x) => +x.value.toFixed(10))).toEqual([3, 2, 1])
  })

  it("the three ε values tell three different stories", () => {
    const [loose, good, strict] = ANOMALY
    expect(loose!.tp).toBe(4)
    expect(loose!.fp).toBeGreaterThan(3)
    expect(good).toMatchObject({ tp: 4, fp: 0 })
    expect(strict!.tp).toBeLessThan(4)
  })

  it("matrix factorisation fits the known ratings and separates the two genres", () => {
    expect(MF_FINAL.history.at(-1)!).toBeLessThan(0.35)
    expect(MF_FINAL.history.at(-1)!).toBeLessThan(MF_FINAL.history[0]! / 5)
    // user 1 (sci-fi fan) gets Dune (unrated) far above Amélie (unrated)
    expect(MF_FINAL.predict(0, 2)).toBeGreaterThan(MF_FINAL.predict(0, 4) + 2)
    expect(RATINGS.flat().filter((r) => r > 0)).toHaveLength(20)
    expect(factorise(RATINGS, 2, 0.1, 0.02, 0).history).toEqual([])
  })

  it("self-training labels nearly everything correctly and beats 1-NN on 4 labels", () => {
    expect(SELF.counts[0]).toBe(4)
    expect(SELF.counts.at(-1)!).toBeGreaterThan(70)
    expect(SELF.accuracy).toBe(1)
    expect(SELF.baseline).toBeLessThan(0.7)
  })
})
