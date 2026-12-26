"use client"

import dynamic from "next/dynamic"
import { VizFrame, useViz } from "../../_shared/viz-frame"
import { BowlFrameView } from "./bowl-frame-view"
import { cost, HOUSES } from "./model"
import { BEST, HESS, J_MIN, PATHS, LR_MAX, visible, type BowlFrame } from "./cost-bowl"
import { ContourPanel, CostCurvePanel, DataPanel } from "./bowl-panels"

const BowlScene3D = dynamic(() => import("./bowl-scene-3d"), {
  ssr: false,
  loading: () => <div className="bg-surface-2 h-72 animate-pulse sm:h-80" />,
})

const f2 = (v: number) => v.toFixed(2)
const f3 = (v: number) => v.toFixed(3)
const J = (w: number, b: number) => cost(HOUSES, w, b)

function guess(label: string, w: number, b: number, narration: string): BowlFrame {
  return {
    label,
    narration,
    readout: `ŷ = ${f2(w)}·x + ${f2(b)}  ·  J = ${f3(J(w, b))}`,
    point: { w, b },
    paths: [],
  }
}

/** Lesson 08: every (w, b) is one line, and one point on the cost bowl. */
const BOWL_FRAMES: BowlFrame[] = [
  guess(
    "A line is a point",
    0.5,
    2.5,
    `The line ŷ = 0.5x + 2.5 is too flat: its squared misses (dashed) give J = ${f3(J(0.5, 2.5))}. That one number is the height of the red point on the bowl, above (w, b) = (0.5, 2.5).`,
  ),
  guess(
    "Another line",
    3,
    0,
    `ŷ = 3x is too steep: J = ${f3(J(3, 0))}. A different line is a different point on the same surface.`,
  ),
  guess(
    "Closer",
    2,
    0.8,
    `ŷ = 2x + 0.8 almost follows the houses: J = ${f3(J(2, 0.8))}, much lower on the bowl.`,
  ),
  guess(
    "The bottom",
    BEST.w,
    BEST.b,
    `The lowest point, w = ${f3(BEST.w)}, b = ${f3(BEST.b)}, J = ${J_MIN.toFixed(4)}: the least-squares line. The normal equation jumps straight here; gradient descent (lesson 09) walks down to it.`,
  ),
  {
    label: "One bowl, one bottom",
    narration: `J is a quadratic in (w, b) with positive curvatures ${f3(HESS.eig.l1)} and ${f3(HESS.eig.l2)} (the Hessian's eigenvalues), so it's convex: one bowl, one bottom, no local minima. It's a long valley because x isn't centred: raising w and lowering b together barely changes the fit.`,
    readout: `curvatures ${f3(HESS.eig.l1)} and ${f3(HESS.eig.l2)}: ratio ${(HESS.eig.l1 / HESS.eig.l2).toFixed(1)}`,
    point: { w: BEST.w, b: BEST.b },
    paths: [],
  },
]

function BowlScene() {
  const { step } = useViz()
  const f = BOWL_FRAMES[step]!
  return (
    <BowlFrameView
      side={<DataPanel point={f.point} label={`The houses and the line for ${f.label}`} />}
    >
      <BowlScene3D frames={BOWL_FRAMES} />
    </BowlFrameView>
  )
}

function BowlFallback() {
  const { step } = useViz()
  const f = BOWL_FRAMES[step]!
  return (
    <BowlFrameView
      readout={f.readout}
      side={<DataPanel point={f.point} label={`The houses and the line for ${f.label}`} />}
    >
      <ContourPanel frame={f} />
    </BowlFrameView>
  )
}

export function CostBowlViz() {
  return (
    <VizFrame
      title="Every line is a point on the cost bowl"
      caption="The flat chart shows the houses and one candidate line, with its errors dashed; the bowl shows the cost J(w, b) of every possible line. Each step picks a line and shows where it sits on the bowl; the best line is the bottom."
      steps={BOWL_FRAMES}
      kind="3d"
      intervalMs={3600}
      fallback={<BowlFallback />}
    >
      <BowlScene />
    </VizFrame>
  )
}

// ---------------------------------------------------------------- lesson 09

const end = (p: { w: number; b: number; cost: number }[]) => p.at(-1)!

/** Lesson 09: four learning rates, then stochastic and mini-batch paths on the same bowl. */
const DESCENT_FRAMES: BowlFrame[] = [
  {
    label: "lr = 0.05: too small",
    narration: `Start at w = 0, b = 0 (J = ${f3(PATHS.slow[0]!.cost)}). With learning rate 0.05 each step is tiny: after 40 steps J = ${f3(end(PATHS.slow).cost)}, still far up the valley floor.`,
    readout: `lr 0.05 · step 40 · J = ${f3(end(PATHS.slow).cost)}`,
    point: end(PATHS.slow),
    paths: [{ points: PATHS.slow, tone: "medium" }],
  },
  {
    label: "lr = 0.3: good",
    narration: `Learning rate 0.3: a big first step into the valley, then steadily along it. After 40 steps J = ${f3(end(PATHS.good).cost)}.`,
    readout: `lr 0.3 · step 40 · J = ${f3(end(PATHS.good).cost)}`,
    point: end(PATHS.good),
    paths: [{ points: PATHS.good, tone: "easy" }],
  },
  {
    label: "lr = 0.6: zig-zag",
    narration: `Learning rate 0.6 overshoots across the steep direction every step (a zig-zag) but still converges, because 0.6 is below 2 / λ_max = ${f3(LR_MAX)}. After 40 steps J = ${f3(end(PATHS.zigzag).cost)}.`,
    readout: `lr 0.6 · step 40 · J = ${f3(end(PATHS.zigzag).cost)}`,
    point: end(PATHS.zigzag),
    paths: [{ points: PATHS.zigzag, tone: "accent" }],
  },
  {
    label: "lr = 0.7: diverges",
    narration: `Learning rate 0.7 is above ${f3(LR_MAX)}: every overshoot is bigger than the last. After 5 steps J = ${f3(PATHS.diverge[5]!.cost)}; after 40 it's ${end(PATHS.diverge).cost.toExponential(1)}. The path leaves the picture.`,
    readout: `lr 0.7 · step 5 · J = ${f3(PATHS.diverge[5]!.cost)}`,
    point: visible(PATHS.diverge).at(-1)!,
    paths: [{ points: PATHS.diverge, tone: "hard" }],
  },
  {
    label: "Stochastic GD",
    narration: `Stochastic GD (batch size 1, lr 0.1) updates after every single house: 10 noisy steps per epoch. After 4 epochs (40 updates) J = ${f3(end(PATHS.sgd).cost)}; it jitters around the valley because each step sees one point.`,
    readout: `SGD · 40 updates · J = ${f3(end(PATHS.sgd).cost)}`,
    point: end(PATHS.sgd),
    paths: [{ points: PATHS.sgd, tone: "medium" }],
  },
  {
    label: "Mini-batch GD",
    narration: `Mini-batches of 4 (lr 0.3): 3 updates per epoch (4 + 4 + 2 houses), smoother than SGD, cheaper per step than the full batch. After 4 epochs (12 updates) J = ${f3(end(PATHS.mini).cost)}.`,
    readout: `mini-batch 4 · 12 updates · J = ${f3(end(PATHS.mini).cost)}`,
    point: end(PATHS.mini),
    paths: [{ points: PATHS.mini, tone: "accent" }],
  },
]

function DescentScene() {
  const { step } = useViz()
  const f = DESCENT_FRAMES[step]!
  return (
    <BowlFrameView side={<CostCurvePanel frame={f} />}>
      <BowlScene3D frames={DESCENT_FRAMES} />
    </BowlFrameView>
  )
}

function DescentFallback() {
  const { step } = useViz()
  const f = DESCENT_FRAMES[step]!
  return (
    <BowlFrameView readout={f.readout} side={<CostCurvePanel frame={f} />}>
      <ContourPanel frame={f} />
    </BowlFrameView>
  )
}

export function DescentOnSurfaceViz() {
  return (
    <VizFrame
      title="Gradient descent on the cost bowl"
      caption="The same bowl as lesson 08. Each step starts at w = 0, b = 0 and runs gradient descent with a different learning rate or batch size; the small chart shows the cost after every update."
      steps={DESCENT_FRAMES}
      kind="3d"
      intervalMs={3600}
      fallback={<DescentFallback />}
    >
      <DescentScene />
    </VizFrame>
  )
}

export { BOWL_FRAMES, DESCENT_FRAMES }
