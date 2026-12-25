import { cloud3d, pca3, type V3 } from "./model"

export const CLOUD = cloud3d(120)
export const PCA = pca3(CLOUD)
const pc = (k: number) => PCA.eig[k]!.vector

/** Coordinates of each point on the first two principal axes. */
export const SCORES = CLOUD.map((p) => {
  const c = p.map((v, j) => v - PCA.mean[j]!)
  return [0, 1].map((k) => c.reduce((s, v, j) => s + v * pc(k)[j]!, 0)) as [number, number]
})
/** The same points projected back into 3D onto the plane of PC1 and PC2. */
export const PROJECTED: V3[] = SCORES.map(
  ([a, b]) => [0, 1, 2].map((j) => PCA.mean[j]! + a * pc(0)[j]! + b * pc(1)[j]!) as V3,
)

const pct = (v: number) => `${(v * 100).toFixed(1)}%`
export type PcaFrame = {
  label: string
  narration: string
  readout: string
  axes: number
  project: boolean
}
export const PCA_FRAMES: PcaFrame[] = [
  {
    label: "A 3D cloud",
    narration:
      "120 points with three features. Rotate the view: the cloud is long in one direction, thinner in another, and almost flat in the third.",
    readout: "3 features per point",
    axes: 0,
    project: false,
  },
  {
    label: "PC1",
    narration: `The first principal component is the direction of greatest variance: the eigenvector of the covariance matrix with the largest eigenvalue. It alone carries ${pct(PCA.explained[0]!)} of the variance.`,
    readout: `PC1: ${pct(PCA.explained[0]!)} of the variance`,
    axes: 1,
    project: false,
  },
  {
    label: "PC2",
    narration: `The second is the direction of greatest remaining variance, at right angles to the first: ${pct(PCA.explained[1]!)}. Together ${pct(PCA.explained[0]! + PCA.explained[1]!)}.`,
    readout: `PC1 + PC2: ${pct(PCA.explained[0]! + PCA.explained[1]!)}`,
    axes: 2,
    project: false,
  },
  {
    label: "PC3",
    narration: `The third is what's left: only ${pct(PCA.explained[2]!)} of the variance, mostly noise. Dropping it loses almost nothing.`,
    readout: `PC3: ${pct(PCA.explained[2]!)}`,
    axes: 3,
    project: false,
  },
  {
    label: "Project to 2D",
    narration: `Project every point onto the plane of PC1 and PC2: 3 numbers per point become 2, keeping ${pct(PCA.explained[0]! + PCA.explained[1]!)} of the variance. The points barely move, because the cloud was almost flat.`,
    readout: "3D → 2D, nearly lossless",
    axes: 2,
    project: true,
  },
]
