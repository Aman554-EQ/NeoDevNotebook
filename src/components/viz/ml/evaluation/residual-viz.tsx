"use client"

import { VizFrame, useViz, type VizStep } from "../../_shared/viz-frame"
import { DELIVERIES, regressionMetrics } from "./model"

export const ALL = regressionMetrics(DELIVERIES)
export const WITHOUT = regressionMetrics(DELIVERIES.slice(0, -1))
const f1 = (v: number) => v.toFixed(1)
const f2 = (v: number) => v.toFixed(2)

type Frame = VizStep & {
  show: "residuals" | "mean" | "all"
  dropOutlier?: boolean
  readout: string
}
const FRAMES: Frame[] = [
  {
    label: "Residuals",
    narration:
      "Ten delivery-time forecasts against what actually happened. Points on the diagonal are perfect; the vertical gap to it is the residual. Nine are within 5 minutes; one forecast said 70 minutes for a 30-minute delivery.",
    show: "residuals",
    readout: "residual = predicted − actual",
  },
  {
    label: "MAE",
    narration: `Mean absolute error: the average size of the gaps, ${f1(ALL.mae)} minutes. Easy to explain ("off by about 6 minutes on average") and each minute counts the same.`,
    show: "residuals",
    readout: `MAE = ${f2(ALL.mae)} min`,
  },
  {
    label: "MSE and RMSE",
    narration: `Squaring first: MSE = ${f1(ALL.mse)} min², and its square root RMSE = ${f1(ALL.rmse)} min, back in minutes. The one 40-minute miss contributes 1,600 of the 1,666 total squared error.`,
    show: "residuals",
    readout: `MSE = ${f1(ALL.mse)} · RMSE = ${f2(ALL.rmse)} min`,
  },
  {
    label: "Without the big miss",
    narration: `Drop that single forecast: MAE falls from ${f1(ALL.mae)} to ${f2(WITHOUT.mae)} (×${(ALL.mae / WITHOUT.mae).toFixed(1)}), RMSE from ${f1(ALL.rmse)} to ${f2(WITHOUT.rmse)} (×${(ALL.rmse / WITHOUT.rmse).toFixed(1)}). RMSE is far more sensitive to rare large errors. A large RMSE/MAE ratio is a hint that a few big misses dominate.`,
    show: "residuals",
    dropOutlier: true,
    readout: `MAE ${f2(WITHOUT.mae)} · RMSE ${f2(WITHOUT.rmse)}`,
  },
  {
    label: "R²",
    narration: `R² compares the model with the dumbest baseline: always predicting the mean, ${f1(ALL.mean)} min (dashed). R² = 1 − SSE/SST = ${f2(ALL.r2)}: negative, so this model is worse than the baseline, entirely because of one forecast. Without it, R² = ${f2(WITHOUT.r2)}.`,
    show: "mean",
    readout: `R² = ${f2(ALL.r2)} (without the miss: ${f2(WITHOUT.r2)})`,
  },
  {
    label: "MAPE",
    narration: `Mean absolute percentage error: ${(ALL.mape * 100).toFixed(1)}%. The big miss alone is a 133% error on a 30-minute delivery and adds 13 points to the average. Percentages are easy to communicate but explode when actual values are small.`,
    show: "all",
    readout: `MAPE = ${(ALL.mape * 100).toFixed(1)}%`,
  },
]

function Scene() {
  const { step } = useViz()
  const f = FRAMES[step]!
  const rows = f.dropOutlier ? DELIVERIES.slice(0, -1) : DELIVERIES
  const lo = 20
  const hi = 75
  const sx = (v: number) => 34 + ((v - lo) / (hi - lo)) * 220
  const sy = (v: number) => 230 - ((v - lo) / (hi - lo)) * 220
  return (
    <div className="space-y-2 p-4">
      <p className="text-center">
        <code className="bg-surface-2 inline-block max-w-full rounded-md px-3 py-1 font-mono text-sm break-words">
          {f.readout}
        </code>
      </p>
      <svg
        viewBox="0 0 270 258"
        className="mx-auto h-auto w-full max-w-sm"
        role="img"
        aria-label={f.narration}
      >
        <rect x={34} y={10} width={220} height={220} fill="none" stroke="var(--muted)" />
        <line
          x1={sx(lo)}
          y1={sy(lo)}
          x2={sx(hi)}
          y2={sy(hi)}
          stroke="var(--rule)"
          strokeWidth={1.5}
        />
        {f.show === "mean" && (
          <line
            x1={sx(lo)}
            y1={sy(ALL.mean)}
            x2={sx(hi)}
            y2={sy(ALL.mean)}
            stroke="var(--medium)"
            strokeWidth={1.5}
            strokeDasharray="5 4"
          />
        )}
        {rows.map((r, i) => (
          <g key={i}>
            <line
              x1={sx(r.actual)}
              y1={sy(r.actual)}
              x2={sx(r.actual)}
              y2={sy(r.predicted)}
              stroke={Math.abs(r.predicted - r.actual) > 20 ? "var(--hard)" : "var(--accent)"}
              strokeWidth={2}
            />
            <circle cx={sx(r.actual)} cy={sy(r.predicted)} r={4.5} fill="var(--ink)" />
          </g>
        ))}
        {[30, 50, 70].map((v) => (
          <g key={v}>
            <text x={sx(v)} y={244} fontSize={10} textAnchor="middle" fill="var(--muted)">
              {v}
            </text>
            <text x={28} y={sy(v) + 4} fontSize={10} textAnchor="end" fill="var(--muted)">
              {v}
            </text>
          </g>
        ))}
        <text x={144} y={256} fontSize={11} textAnchor="middle" fill="var(--ink)">
          actual minutes
        </text>
        <text x={36} y={8} fontSize={10} fill="var(--ink)">
          predicted minutes
        </text>
      </svg>
    </div>
  )
}

export function ResidualViz() {
  return (
    <VizFrame
      title="One forecast, five metrics"
      caption="Predicted against actual delivery times, with each residual drawn as a vertical line. Each step reads the same ten residuals through a different metric."
      steps={FRAMES}
      intervalMs={3600}
    >
      <Scene />
    </VizFrame>
  )
}
