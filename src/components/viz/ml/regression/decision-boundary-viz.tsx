"use client"

import { VizFrame, useViz, type VizStep } from "../../_shared/viz-frame"
import { EXAMS, fitLogistic, logisticGD, ringData, sigmoid } from "./model"

const FIT = fitLogistic(EXAMS, 1.0, 3000)
const SNAPS = [0, 1, 10, 3000] as const
const RING = ringData()
const ringFeatures = (x1: number, x2: number) => [x1, x2, x1 * x1, x2 * x2]
const RING_LINEAR = logisticGD(
  RING.map((p) => [p.x1, p.x2]),
  RING.map((p) => p.y),
  1.0,
  3000,
)
const RING_POLY = logisticGD(
  RING.map((p) => ringFeatures(p.x1, p.x2)),
  RING.map((p) => p.y),
  1.0,
  3000,
)

const examProb = (k: number) => {
  const { w, b } = FIT.raw(FIT.history[k]!)
  return (x1: number, x2: number) => sigmoid(w[0] * x1 + w[1] * x2 + b)
}
const accuracyAt = (k: number) => {
  const p = examProb(k)
  return EXAMS.filter((d) => (p(d.x1, d.x2) > 0.5 ? 1 : 0) === d.y).length / EXAMS.length
}
export const EXAM_FINAL = { ...FIT.raw(FIT.history[3000]!), loss: FIT.history[3000]!.loss }
export const RING_ACC = { linear: RING_LINEAR.accuracy, poly: RING_POLY.accuracy }

type Frame = VizStep & { data: "exams" | "ring"; prob: (x1: number, x2: number) => number }
const pct = (v: number) => `${Math.round(v * 100)}%`
const f2 = (v: number) => v.toFixed(2)

const FRAMES: Frame[] = [
  ...SNAPS.map((k, i): Frame => {
    const h = FIT.history[k]!
    const { w, b } = FIT.raw(h)
    const narrations = [
      `All weights start at 0, so z = 0 and σ(0) = 0.5 for every student: no boundary yet. Log-loss = ln 2 = ${h.loss.toFixed(3)}.`,
      `After 1 gradient step the model already leans the right way: higher scores, higher probability. Loss ${h.loss.toFixed(3)}, accuracy ${pct(accuracyAt(k))}.`,
      `After 10 steps the boundary (where p = 0.5, the solid line) has turned to separate the groups; the dashed lines are p = 0.1 and p = 0.9. Loss ${h.loss.toFixed(3)}.`,
      `Converged (3000 steps): p = σ(${f2(w[0])}·x₁ + ${f2(w[1])}·x₂ ${b < 0 ? "−" : "+"} ${f2(Math.abs(b))}). Loss ${h.loss.toFixed(3)}, accuracy ${pct(accuracyAt(k))}: the 3 students on the wrong side can't be fixed by any straight line.`,
    ]
    return {
      label: ["Start", "1 step", "10 steps", "Converged"][i]!,
      narration: narrations[i]!,
      data: "exams",
      prob: examProb(k),
    }
  }),
  {
    label: "A ring: linear fails",
    narration: `Class 1 inside a circle, class 0 around it. With features x₁, x₂ the boundary must be a straight line: accuracy ${pct(RING_LINEAR.accuracy)}, about what always guessing gives.`,
    data: "ring",
    prob: (x1, x2) => RING_LINEAR.prob([x1, x2]),
  },
  {
    label: "Add x₁², x₂²",
    narration: `Add x₁² and x₂² as features. The model is still linear in its weights, but w₁x₁² + w₂x₂² + … = 0 is an ellipse in the original plane: accuracy ${pct(RING_POLY.accuracy)}.`,
    data: "ring",
    prob: (x1, x2) => RING_POLY.prob(ringFeatures(x1, x2)),
  },
]

const N = 36
function Plot({ frame }: { frame: Frame }) {
  const exams = frame.data === "exams"
  const [lo, hi] = exams ? [0, 10] : [-2, 2]
  const S = 220
  const sx = (v: number) => 30 + ((v - lo) / (hi - lo)) * S
  const sy = (v: number) => 10 + S - ((v - lo) / (hi - lo)) * S
  const cell = S / N
  const pts = exams ? EXAMS : RING
  return (
    <svg
      viewBox="0 0 260 262"
      className="mx-auto h-auto w-full max-w-sm"
      role="img"
      aria-label={frame.narration}
    >
      {Array.from({ length: N * N }, (_, k) => {
        const i = k % N
        const j = Math.floor(k / N)
        const x1 = lo + ((i + 0.5) / N) * (hi - lo)
        const x2 = lo + ((j + 0.5) / N) * (hi - lo)
        const p = frame.prob(x1, x2)
        return (
          <rect
            key={k}
            x={30 + i * cell}
            y={10 + S - (j + 1) * cell}
            width={cell + 0.4}
            height={cell + 0.4}
            fill={p > 0.5 ? "var(--accent)" : "var(--hard)"}
            fillOpacity={Math.abs(p - 0.5) * 0.5}
          />
        )
      })}
      <defs>
        <clipPath id="db-clip">
          <rect x={30} y={10} width={S} height={S} />
        </clipPath>
      </defs>
      <g clipPath="url(#db-clip)">
        {exams &&
          (() => {
            // p = 0.5 line (solid) and p = 0.1 / 0.9 lines (dashed): w₁x₁ + w₂x₂ + b = logit(p).
            const prob = frame.prob
            const z0 = Math.log(prob(0, 0) / (1 - prob(0, 0)))
            const z1 = Math.log(prob(1, 0) / (1 - prob(1, 0))) - z0
            const z2 = Math.log(prob(0, 1) / (1 - prob(0, 1))) - z0
            if (Math.abs(z2) < 1e-9) return null
            return [0, Math.log(9), -Math.log(9)].map((c, k) => {
              const x2At = (x1: number) => (c - z0 - z1 * x1) / z2
              return (
                <line
                  key={k}
                  x1={sx(lo)}
                  y1={sy(x2At(lo))}
                  x2={sx(hi)}
                  y2={sy(x2At(hi))}
                  stroke="var(--ink)"
                  strokeWidth={k === 0 ? 2 : 1}
                  strokeDasharray={k === 0 ? undefined : "4 3"}
                />
              )
            })
          })()}
      </g>
      <rect x={30} y={10} width={S} height={S} fill="none" stroke="var(--muted)" />
      {pts.map((d, k) =>
        d.y === 1 ? (
          <circle
            key={k}
            cx={sx(d.x1)}
            cy={sy(d.x2)}
            r={4.5}
            fill="var(--accent)"
            stroke="var(--ink)"
          />
        ) : (
          <rect
            key={k}
            x={sx(d.x1) - 4}
            y={sy(d.x2) - 4}
            width={8}
            height={8}
            fill="var(--hard)"
            stroke="var(--ink)"
          />
        ),
      )}
      <text x={140} y={256} fontSize={11} textAnchor="middle" fill="var(--ink)">
        {exams ? "exam 1 score (x₁) · exam 2 score (x₂) up" : "x₁ across · x₂ up"}
      </text>
    </svg>
  )
}

function Scene() {
  const { step } = useViz()
  const f = FRAMES[step]!
  return (
    <div className="grid gap-3 p-4 sm:grid-cols-[1fr_11rem] sm:items-center">
      <Plot frame={f} />
      <ul className="border-rule bg-surface space-y-1 rounded-md border p-3 text-sm">
        <li className="flex items-center gap-2">
          <span className="bg-accent inline-block size-3 rounded-full" aria-hidden /> y = 1{" "}
          {f.data === "exams" ? "(admitted)" : "(inside)"}
        </li>
        <li className="flex items-center gap-2">
          <span className="bg-hard inline-block size-3" aria-hidden /> y = 0
        </li>
        <li className="text-muted text-xs">
          Shading: the model&apos;s p(y = 1); stronger = more sure.
        </li>
      </ul>
    </div>
  )
}

export function DecisionBoundaryViz() {
  return (
    <VizFrame
      title="Logistic regression: probabilities and the decision boundary"
      caption="The shading is the predicted probability of class 1 at every point; the decision boundary is where it crosses 0.5. Watch gradient descent turn it, then see what one extra pair of features can do."
      steps={FRAMES}
      intervalMs={3400}
    >
      <Scene />
    </VizFrame>
  )
}
