import { bowl, bowlGrad, descentPath } from "../model"

/** Lesson 04: f(x, y) = x² + 3y², starting point P = (1.6, 0.8). */
export const P: [number, number] = [1.6, 0.8]
export const GRAD_P = bowlGrad(...P)
export const GOOD = descentPath(P, 0.1, 12)
export const ZIGZAG = descentPath(P, 0.3, 12)

export type SurfaceFrame = {
  label: string
  narration: string
  readout: string
  point: [number, number]
  /** Tangent / gradient arrows drawn at the point, in the (x, y) plane. */
  arrows: { dir: [number, number]; tone: "x" | "y" | "grad" | "down" }[]
  path?: { x: number; y: number }[]
}

const f2 = (v: number) => v.toFixed(2)

export const SURFACE_FRAMES: SurfaceFrame[] = [
  {
    label: "The function",
    narration: `f(x, y) = x² + 3y² is a bowl, steeper along y than along x. At P = (1.6, 0.8) its height is f = ${f2(bowl(...P))}.`,
    readout: `f(1.6, 0.8) = ${f2(bowl(...P))}`,
    point: P,
    arrows: [],
  },
  {
    label: "Partial derivative in x",
    narration: `Hold y fixed and walk along x: the slope there is ∂f/∂x = 2x = ${f2(GRAD_P[0])}.`,
    readout: `∂f/∂x = 2x = ${f2(GRAD_P[0])}`,
    point: P,
    arrows: [{ dir: [1, 0], tone: "x" }],
  },
  {
    label: "Partial derivative in y",
    narration: `Hold x fixed and walk along y: ∂f/∂y = 6y = ${f2(GRAD_P[1])}. Steeper, because of the 3 in 3y².`,
    readout: `∂f/∂y = 6y = ${f2(GRAD_P[1])}`,
    point: P,
    arrows: [{ dir: [0, 1], tone: "y" }],
  },
  {
    label: "The gradient",
    narration: `Stack the partials: ∇f = (${f2(GRAD_P[0])}, ${f2(GRAD_P[1])}). It points in the direction of steepest ASCENT, uphill.`,
    readout: `∇f(P) = (${f2(GRAD_P[0])}, ${f2(GRAD_P[1])})`,
    point: P,
    arrows: [{ dir: GRAD_P, tone: "grad" }],
  },
  {
    label: "One step downhill",
    narration: `To minimise, step against the gradient: P − 0.1·∇f = (${f2(GOOD[1]!.x)}, ${f2(GOOD[1]!.y)}). Height drops from ${f2(GOOD[0]!.f)} to ${f2(GOOD[1]!.f)}.`,
    readout: `new P = (${f2(GOOD[1]!.x)}, ${f2(GOOD[1]!.y)}) · f = ${f2(GOOD[1]!.f)}`,
    point: [GOOD[1]!.x, GOOD[1]!.y],
    arrows: [{ dir: [-GRAD_P[0], -GRAD_P[1]], tone: "down" }],
    path: GOOD.slice(0, 2),
  },
  {
    label: "Repeat: gradient descent",
    narration: `12 steps with learning rate 0.1 slide to the minimum at (0, 0): f = ${GOOD.at(-1)!.f.toFixed(4)}. This loop is how every model in the course is trained.`,
    readout: `after 12 steps: f = ${GOOD.at(-1)!.f.toFixed(4)}`,
    point: [GOOD.at(-1)!.x, GOOD.at(-1)!.y],
    arrows: [],
    path: GOOD,
  },
  {
    label: "Too big a step",
    narration: `With learning rate 0.3 the y-coordinate overshoots each time (it is multiplied by 1 − 0.3·6 = −0.8): a zig-zag. Above 1/3 it would grow and diverge.`,
    readout: `lr = 0.3: f after 12 steps = ${ZIGZAG.at(-1)!.f.toFixed(4)}`,
    point: [ZIGZAG.at(-1)!.x, ZIGZAG.at(-1)!.y],
    arrows: [],
    path: ZIGZAG,
  },
]
