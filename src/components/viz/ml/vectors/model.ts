import { add, cosine, dot, matVec, norm, project, type Vec3 } from "../model"

/** The vectors of lesson 03 (the notebook cells print the same numbers). */
export const A: Vec3 = [2, 1, 1]
export const B: Vec3 = [1, 2, 0]
/** Rotates 90° around the z-axis: x → y, y → −x. */
export const ROT_Z: number[][] = [
  [0, -1, 0],
  [1, 0, 0],
  [0, 0, 1],
]

export type VectorFrame = {
  label: string
  narration: string
  /** Named arrows to draw (from the origin unless `from` is given). */
  arrows: { name: string; to: Vec3; from?: Vec3; tone: "a" | "b" | "result" | "ghost" }[]
  readout: string
}

const fmt = (v: number) => (Number.isInteger(v) ? String(v) : v.toFixed(2))
const vec = (v: number[]) => `[${v.map(fmt).join(", ")}]`

export const SUM = add(A, B)
export const DOT = dot(A, B)
export const COS = cosine(A, B)
export const ANGLE_DEG = (Math.acos(COS) * 180) / Math.PI
export const PROJ = project(A, B)
export const ROTATED = matVec(ROT_Z, A) as Vec3

export const VECTOR_FRAMES: VectorFrame[] = [
  {
    label: "A vector",
    narration: `a = ${vec(A)} is one data point with 3 features, drawn as an arrow from the origin. Its length (L2 norm) is √(2² + 1² + 1²) = ${fmt(norm(A))}.`,
    arrows: [{ name: "a", to: A, tone: "a" }],
    readout: `a = ${vec(A)} · ‖a‖ = ${fmt(norm(A))}`,
  },
  {
    label: "Another vector",
    narration: `b = ${vec(B)}, length ${fmt(norm(B))}. In ML, b could be another sample, or a weight vector.`,
    arrows: [
      { name: "a", to: A, tone: "a" },
      { name: "b", to: B, tone: "b" },
    ],
    readout: `b = ${vec(B)} · ‖b‖ = ${fmt(norm(B))}`,
  },
  {
    label: "Addition",
    narration: `a + b = ${vec(SUM)}: add matching coordinates, or put b's tail on a's tip. Updating weights (w ← w + Δw) is vector addition.`,
    arrows: [
      { name: "a", to: A, tone: "a" },
      { name: "b", to: SUM, from: A, tone: "ghost" },
      { name: "a+b", to: SUM, tone: "result" },
    ],
    readout: `a + b = ${vec(SUM)}`,
  },
  {
    label: "Dot product",
    narration: `a·b = 2·1 + 1·2 + 1·0 = ${fmt(DOT)} = ‖a‖‖b‖cos θ. So cos θ = ${fmt(COS)} and θ ≈ ${ANGLE_DEG.toFixed(1)}°. The dashed arrow is a's shadow (projection) on b.`,
    arrows: [
      { name: "a", to: A, tone: "a" },
      { name: "b", to: B, tone: "b" },
      { name: "proj", to: PROJ, tone: "result" },
    ],
    readout: `a·b = ${fmt(DOT)} · cos θ = ${fmt(COS)}`,
  },
  {
    label: "Matrix × vector",
    narration: `A matrix is a function on vectors. This one rotates 90° around the z-axis: W a = ${vec(ROTATED)}. Each output entry is one row of W dotted with a.`,
    arrows: [
      { name: "a", to: A, tone: "ghost" },
      { name: "Wa", to: ROTATED, tone: "result" },
    ],
    readout: `W a = ${vec(ROTATED)} (length still ${fmt(norm(ROTATED))})`,
  },
]
