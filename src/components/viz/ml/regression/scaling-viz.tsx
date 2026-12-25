"use client"

import { VizFrame, useViz, type VizStep } from "../../_shared/viz-frame"
import { cost2, design2, eig2, gd2, hessian2, solve2 } from "./model"

const RAW = design2(false)
const STD = design2(true)
export const SCALING = {
  raw: { d: RAW, h: eig2(hessian2(RAW)), best: solve2(RAW), lr: 0.1, run: gd2(RAW, 0.1, 5000) },
  std: { d: STD, h: eig2(hessian2(STD)), best: solve2(STD), lr: 1.0, run: gd2(STD, 1.0, 5000) },
}
const ratio = (h: { l1: number; l2: number }) => h.l1 / h.l2
const f2 = (v: number) => v.toFixed(2)

const STEPS: (VizStep & { panel: "raw" | "std"; path: number })[] = [
  {
    label: "Raw features",
    narration: `Size varies by about ${f2(RAW.sd[0]!)} (100 m²), distance by about ${f2(RAW.sd[1]!)} km. The cost over the two weights is a narrow ellipse: ${ratio(SCALING.raw.h).toFixed(1)} times more curved along the distance weight.`,
    panel: "raw",
    path: 0,
  },
  {
    label: "Descent on raw features",
    narration: `The steep direction caps the learning rate (here 0.1), so progress along the flat direction is slow: the path drops fast, then creeps along the valley. ${SCALING.raw.run.steps} steps to converge.`,
    panel: "raw",
    path: SCALING.raw.run.steps,
  },
  {
    label: "Standardise",
    narration: `Replace each feature by z = (x − mean) / std. Both now vary by 1, and the cost's contours are almost circles (curvature ratio ${ratio(SCALING.std.h).toFixed(2)}).`,
    panel: "std",
    path: 0,
  },
  {
    label: "Descent on standardised features",
    narration: `On round contours the gradient points almost straight at the minimum, so a large learning rate (1.0) is safe: ${SCALING.std.run.steps} steps to converge, about ${Math.round(SCALING.raw.run.steps / SCALING.std.run.steps)} times fewer.`,
    panel: "std",
    path: SCALING.std.run.steps,
  },
  {
    label: "Same model",
    narration: `Scaling changes the parameters, not the fitted model: w_size = ${f2(SCALING.std.best[0])} / ${f2(STD.sd[0]!)} = ${f2(SCALING.raw.best[0])} per 100 m², w_dist = ${f2(SCALING.std.best[1])} / ${f2(STD.sd[1]!)} = ${f2(SCALING.raw.best[1])} per km. Identical predictions.`,
    panel: "std",
    path: SCALING.std.run.steps,
  },
]

function Contours({ which, path }: { which: "raw" | "std"; path: number }) {
  const s = SCALING[which]
  const [c1, c2] = s.best
  // Equal scale on both axes, so the picture shows the true shape of the bowl.
  const half = which === "raw" ? 1.3 : 1.1
  const px = 110 / half
  const sx = (w: number) => 130 + (w - c1 / 2) * px
  const sy = (w: number) => 115 - (w - c2 / 2) * px
  const jmin = cost2(s.d, s.best)
  const levels = which === "raw" ? [0.02, 0.1, 0.3, 0.6] : [0.05, 0.2, 0.5, 0.9]
  const pts = s.run.path.slice(0, path + 1)
  return (
    <svg
      viewBox="0 0 260 236"
      className="mx-auto h-auto w-full max-w-sm"
      role="img"
      aria-label={`Cost contours over the two weights, ${which === "raw" ? "raw" : "standardised"} features`}
    >
      <defs>
        <clipPath id={`scale-clip-${which}`}>
          <rect x={10} y={8} width={240} height={206} />
        </clipPath>
      </defs>
      <rect x={10} y={8} width={240} height={206} fill="none" stroke="var(--muted)" />
      <g clipPath={`url(#scale-clip-${which})`}>
        <line x1={sx(0)} y1={8} x2={sx(0)} y2={214} stroke="var(--rule)" />
        <line x1={10} y1={sy(0)} x2={250} y2={sy(0)} stroke="var(--rule)" />
        {levels.map((c) => {
          const a = Math.sqrt((2 * (c - jmin)) / s.h.l1)
          const b = Math.sqrt((2 * (c - jmin)) / s.h.l2)
          return (
            <g
              key={c}
              transform={`translate(${sx(c1)} ${sy(c2)}) scale(${px} ${-px}) rotate(${(s.h.angle * 180) / Math.PI})`}
            >
              <ellipse
                rx={a}
                ry={b}
                fill="none"
                stroke="var(--accent)"
                strokeOpacity={0.6}
                strokeWidth={1.3}
                vectorEffect="non-scaling-stroke"
              />
            </g>
          )
        })}
        {pts.length > 1 && (
          <polyline
            points={pts.map((w) => `${sx(w[0])},${sy(w[1])}`).join(" ")}
            fill="none"
            stroke="var(--hard)"
            strokeWidth={2}
          />
        )}
        <circle cx={sx(pts.at(-1)![0])} cy={sy(pts.at(-1)![1])} r={4.5} fill="var(--hard)" />
        <path
          d={`M${sx(c1) - 5} ${sy(c2)} h10 M${sx(c1)} ${sy(c2) - 5} v10`}
          stroke="var(--ink)"
          strokeWidth={1.5}
        />
      </g>
      <text x={130} y={230} fontSize={11} textAnchor="middle" fill="var(--ink)">
        {which === "raw" ? "w_size" : "w for z_size"} (horizontal) ·{" "}
        {which === "raw" ? "w_dist" : "w for z_dist"} (vertical)
      </text>
    </svg>
  )
}

function Scene() {
  const { step } = useViz()
  const f = STEPS[step]!
  const s = SCALING[f.panel]
  return (
    <div className="grid gap-3 p-4 sm:grid-cols-[1fr_12rem] sm:items-center">
      <Contours which={f.panel} path={f.path} />
      <dl
        className="border-rule bg-surface space-y-1 rounded-md border p-3 font-mono text-sm"
        aria-label="Scaling readout"
      >
        <div>
          <dt className="text-muted text-xs">features</dt>
          <dd className="m-0">{f.panel === "raw" ? "raw (m², km)" : "standardised"}</dd>
        </div>
        <div>
          <dt className="text-muted text-xs">curvature ratio</dt>
          <dd className="m-0">{ratio(s.h).toFixed(2)}</dd>
        </div>
        <div>
          <dt className="text-muted text-xs">learning rate</dt>
          <dd className="m-0">{s.lr}</dd>
        </div>
        <div>
          <dt className="text-muted text-xs">steps to converge</dt>
          <dd className="m-0">{f.path > 0 ? s.run.steps : "?"}</dd>
        </div>
      </dl>
    </div>
  )
}

export function ContourScalingViz() {
  return (
    <VizFrame
      title="Why feature scaling speeds up gradient descent"
      caption="The cost of a two-feature linear model, seen from above, before and after standardising the features. Both axes use the same scale, so the ellipses show the bowl's real shape."
      steps={STEPS}
      intervalMs={3400}
    >
      <Scene />
    </VizFrame>
  )
}
