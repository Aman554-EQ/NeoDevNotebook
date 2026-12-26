import { closedForm, cost, gdPath, hessian, HOUSES, minibatchPath, type WB } from "./model"

/**
 * The cost J(w, b) of the 10-house dataset, shared by the 3D bowl (lessons 08 and 09) and its
 * contour-map fallback. Domain chosen so the start (0, 0) and the minimum are both inside.
 */
export const DOMAIN = { w: [-0.2, 4.2], b: [-1.6, 2.8] } as const
export const BEST = closedForm(HOUSES)
export const J_MIN = cost(HOUSES, BEST.w, BEST.b)
export const HESS = hessian(HOUSES)
/** Largest stable learning rate for gradient descent on this cost: 2 / λ_max. */
export const LR_MAX = 2 / HESS.eig.l1

export const inDomain = (p: { w: number; b: number }) =>
  p.w >= DOMAIN.w[0] && p.w <= DOMAIN.w[1] && p.b >= DOMAIN.b[0] && p.b <= DOMAIN.b[1]

/** Contour levels (cost values) for the map view. */
export const LEVELS = [0.05, 0.25, 0.75, 1.5, 3, 5]

/** Semi-axes and rotation of the ellipse J(w, b) = c (the cost is an exact quadratic). */
export function ellipse(c: number) {
  const { l1, l2, angle } = HESS.eig
  return {
    a: Math.sqrt((2 * (c - J_MIN)) / l1),
    b: Math.sqrt((2 * (c - J_MIN)) / l2),
    angle,
  }
}

export type BowlPath = { points: WB[]; tone: "accent" | "easy" | "medium" | "hard" }
export type BowlFrame = {
  label: string
  narration: string
  readout: string
  /** The (w, b) highlighted on the bowl and drawn as a line in the data panel. */
  point: { w: number; b: number }
  paths: BowlPath[]
}

export const PATHS = {
  slow: gdPath(HOUSES, 0.05, 40),
  good: gdPath(HOUSES, 0.3, 40),
  zigzag: gdPath(HOUSES, 0.6, 40),
  diverge: gdPath(HOUSES, 0.7, 40),
  sgd: minibatchPath(HOUSES, 0.1, 4, 1),
  mini: minibatchPath(HOUSES, 0.3, 4, 4),
}

/** The first points of a path that stay inside the plotted domain. */
export const visible = (points: WB[]) => {
  const out: WB[] = []
  for (const p of points) {
    if (!inDomain(p)) break
    out.push(p)
  }
  return out
}
