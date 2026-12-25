"use client"

import { VizFrame, useViz, type VizStep } from "../../_shared/viz-frame"
import { BILLS, bestConstant, LOSS_GRADS, LOSSES, MARGIN_LOSSES } from "./model"

type Key = keyof typeof LOSSES
const COLOUR: Record<Key, string> = {
  mse: "var(--accent)",
  mae: "var(--medium)",
  huber: "var(--easy)",
  logcosh: "var(--intuition)",
}
const NAME: Record<Key, string> = {
  mse: "MSE",
  mae: "MAE",
  huber: "Huber δ=1",
  logcosh: "log-cosh",
}

const sorted = [...BILLS].sort((a, b) => a - b)
export const BILL_STATS = {
  mean: BILLS.reduce((s, v) => s + v, 0) / BILLS.length,
  median: (sorted[3]! + sorted[4]!) / 2,
  huber: bestConstant(BILLS, (r) => LOSSES.huber(r)),
}

type Frame = VizStep & { mode: "regression" | "outlier" | "margin"; on: Key[] }
const FRAMES: Frame[] = [
  {
    label: "MSE",
    narration:
      "Squared error r². Its push on the model (the derivative, 2r, lower panel) grows with the error: a residual of 3 pushes 6 times harder than a residual of 0.5. Big misses dominate.",
    mode: "regression",
    on: ["mse"],
  },
  {
    label: "MAE",
    narration:
      "Absolute error |r|. The push is always ±1, whatever the size of the miss: an outlier counts no more than any other wrong point. But there's a kink at 0, where the derivative jumps.",
    mode: "regression",
    on: ["mse", "mae"],
  },
  {
    label: "Huber",
    narration:
      "Huber: squared for |r| ≤ δ, linear beyond. Smooth near the answer like MSE, robust to outliers like MAE. δ is in the target's units: residuals bigger than δ count as outliers.",
    mode: "regression",
    on: ["mse", "mae", "huber"],
  },
  {
    label: "log-cosh",
    narration:
      "log(cosh r) behaves like r²/2 for small r and like |r| − ln 2 for large r, with a derivative tanh(r) that is smooth everywhere: a twice-differentiable cousin of Huber.",
    mode: "regression",
    on: ["huber", "logcosh"],
  },
  {
    label: "Outlier test",
    narration: `Eight bills: 12, 15, 14, 13, 16, 15, 14 and one 95. The single best constant prediction is the mean (${BILL_STATS.mean.toFixed(2)}) under MSE, the median (${BILL_STATS.median}) under MAE, and ${BILL_STATS.huber.toFixed(2)} under Huber. The loss decides which statistic you estimate.`,
    mode: "outlier",
    on: ["mse", "mae", "huber"],
  },
  {
    label: "Classification",
    narration:
      "For classification, plot the loss against the margin y·z (positive = right side of the boundary). 0-1 loss only counts mistakes and has no gradient. Logistic loss and hinge are smooth(ish) upper bounds; hinge is exactly 0 once the margin passes 1. Focal loss (γ = 2) nearly ignores easy, correct examples.",
    mode: "margin",
    on: [],
  },
]

const W = 300
const sx = (r: number, lo: number, hi: number) => 36 + ((r - lo) / (hi - lo)) * (W - 48)

function Curves({ frame }: { frame: Frame }) {
  if (frame.mode === "margin") return <MarginPlot />
  if (frame.mode === "outlier") return <OutlierPlot />
  const lo = -3
  const hi = 3
  const xs = Array.from({ length: 121 }, (_, i) => lo + ((hi - lo) * i) / 120)
  const top = (v: number) => 120 - (Math.min(v, 4.5) / 4.5) * 108
  const bottom = (v: number) => 205 - (Math.max(Math.min(v, 3), -3) / 3) * 40
  return (
    <svg
      viewBox={`0 0 ${W} 262`}
      className="mx-auto h-auto w-full max-w-md"
      role="img"
      aria-label={frame.narration}
    >
      <text x={36} y={10} fontSize={11} fill="var(--ink)">
        loss L(r)
      </text>
      <line x1={36} y1={120} x2={W - 12} y2={120} stroke="var(--muted)" />
      <line x1={sx(0, lo, hi)} y1={12} x2={sx(0, lo, hi)} y2={248} stroke="var(--rule)" />
      <text x={36} y={160} fontSize={11} fill="var(--ink)">
        push on the model dL/dr
      </text>
      <line x1={36} y1={205} x2={W - 12} y2={205} stroke="var(--muted)" />
      {(Object.keys(LOSSES) as Key[])
        .filter((k) => frame.on.includes(k))
        .map((k) => (
          <g key={k}>
            <polyline
              points={xs.map((r) => `${sx(r, lo, hi)},${top(LOSSES[k](r))}`).join(" ")}
              fill="none"
              stroke={COLOUR[k]}
              strokeWidth={k === frame.on.at(-1) ? 3 : 1.6}
            />
            <polyline
              points={xs.map((r) => `${sx(r, lo, hi)},${bottom(LOSS_GRADS[k](r))}`).join(" ")}
              fill="none"
              stroke={COLOUR[k]}
              strokeWidth={k === frame.on.at(-1) ? 3 : 1.6}
            />
          </g>
        ))}
      {[-3, -1, 0, 1, 3].map((r) => (
        <text
          key={r}
          x={sx(r, lo, hi)}
          y={258}
          fontSize={10}
          textAnchor="middle"
          fill="var(--muted)"
        >
          {r}
        </text>
      ))}
      <text x={W - 12} y={246} fontSize={11} textAnchor="end" fill="var(--ink)">
        residual r = ŷ − y
      </text>
    </svg>
  )
}

function OutlierPlot() {
  const lo = 10
  const hi = 100
  const marks: [string, number, string][] = [
    ["mean (MSE)", BILL_STATS.mean, COLOUR.mse],
    ["median (MAE)", BILL_STATS.median, COLOUR.mae],
    ["Huber", BILL_STATS.huber, COLOUR.huber],
  ]
  return (
    <svg
      viewBox={`0 0 ${W} 170`}
      className="mx-auto h-auto w-full max-w-md"
      role="img"
      aria-label="Eight bills and the best constant under each loss"
    >
      <line x1={36} y1={90} x2={W - 12} y2={90} stroke="var(--muted)" />
      {BILLS.map((v, i) => (
        <circle key={i} cx={sx(v, lo, hi)} cy={90 - (i % 4) * 9} r={4.5} fill="var(--ink)" />
      ))}
      {marks.map(([name, v, c], i) => (
        <g key={name}>
          <line
            x1={sx(v, lo, hi)}
            y1={100}
            x2={sx(v, lo, hi)}
            y2={118 + i * 16}
            stroke={c}
            strokeWidth={2.5}
          />
          <text x={sx(v, lo, hi) + 4} y={122 + i * 16} fontSize={11} fill="var(--ink)">
            {name}: {v.toFixed(2)}
          </text>
        </g>
      ))}
      {[10, 40, 70, 100].map((v) => (
        <text
          key={v}
          x={sx(v, lo, hi)}
          y={30}
          fontSize={10}
          textAnchor="middle"
          fill="var(--muted)"
        >
          ${v}
        </text>
      ))}
    </svg>
  )
}

function MarginPlot() {
  const lo = -2
  const hi = 3
  const xs = Array.from({ length: 101 }, (_, i) => lo + ((hi - lo) * i) / 100)
  const sy = (v: number) => 200 - (Math.min(v, 3.2) / 3.2) * 180
  const lines: [string, (m: number) => number, string][] = [
    ["0-1", MARGIN_LOSSES.zeroOne, "var(--muted)"],
    ["logistic (bits)", MARGIN_LOSSES.logistic, COLOUR.mse],
    ["hinge", MARGIN_LOSSES.hinge, COLOUR.mae],
    ["focal γ=2", (m) => MARGIN_LOSSES.focal(m), COLOUR.huber],
  ]
  return (
    <svg
      viewBox={`0 0 ${W} 236`}
      className="mx-auto h-auto w-full max-w-md"
      role="img"
      aria-label="Classification losses against the margin"
    >
      <line x1={36} y1={200} x2={W - 12} y2={200} stroke="var(--muted)" />
      <line x1={sx(0, lo, hi)} y1={12} x2={sx(0, lo, hi)} y2={204} stroke="var(--rule)" />
      {lines.map(([name, f, c], k) => (
        <g key={name}>
          <polyline
            points={xs.map((m) => `${sx(m, lo, hi)},${sy(f(m))}`).join(" ")}
            fill="none"
            stroke={c}
            strokeWidth={2.2}
            strokeDasharray={k === 0 ? "5 3" : undefined}
          />
          <text x={W - 14} y={24 + k * 14} fontSize={11} textAnchor="end" fill={c}>
            {name}
          </text>
        </g>
      ))}
      {[-2, -1, 0, 1, 2, 3].map((m) => (
        <text
          key={m}
          x={sx(m, lo, hi)}
          y={214}
          fontSize={10}
          textAnchor="middle"
          fill="var(--muted)"
        >
          {m}
        </text>
      ))}
      <text x={W - 12} y={230} fontSize={11} textAnchor="end" fill="var(--ink)">
        margin y·z (right side →)
      </text>
    </svg>
  )
}

function Scene() {
  const { step } = useViz()
  const f = FRAMES[step]!
  return (
    <div className="grid gap-3 p-4 sm:grid-cols-[1fr_10rem] sm:items-center">
      <Curves frame={f} />
      {f.mode !== "margin" && (
        <ul className="border-rule bg-surface space-y-1 rounded-md border p-3 text-sm">
          {(Object.keys(LOSSES) as Key[]).map((k) => (
            <li key={k} className={f.on.includes(k) ? "" : "text-muted"}>
              <span
                className="mr-2 inline-block h-1 w-4 rounded align-middle"
                style={{ background: COLOUR[k] }}
                aria-hidden
              />
              {NAME[k]}
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}

export function LossShapesViz() {
  return (
    <VizFrame
      title="Loss functions: their shape and their push"
      caption="Top: how much each regression loss charges for a residual. Bottom: its derivative, which is how hard gradient descent pushes on that example. Then: what each loss does with an outlier, and the classification losses."
      steps={FRAMES}
      intervalMs={3800}
    >
      <Scene />
    </VizFrame>
  )
}
