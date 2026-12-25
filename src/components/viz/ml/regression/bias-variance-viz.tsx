"use client"

import { VizFrame, useViz, type VizStep } from "../../_shared/viz-frame"
import { biasVariance, truth } from "./model"

const SETTINGS: { label: string; degree: number; lambda: number; text: string }[] = [
  {
    label: "Degree 1",
    degree: 1,
    lambda: 1e-9,
    text: "A straight line can't bend: every training set gives almost the same wrong line. High bias, low variance: underfitting.",
  },
  {
    label: "Degree 3",
    degree: 3,
    lambda: 1e-9,
    text: "A cubic follows the wave. The fits differ a little from sample to sample, and their average sits close to the truth: both errors small.",
  },
  {
    label: "Degree 9, no penalty",
    degree: 9,
    lambda: 1e-9,
    text: "A degree-9 polynomial chases each sample's noise: the fits swing wildly (especially at the edges). On average it's close to the truth (low bias), but any single fit is far off. High variance: overfitting.",
  },
  {
    label: "Degree 9, λ = 0.001",
    degree: 9,
    lambda: 1e-3,
    text: "Same degree 9, now with a small ridge penalty λ‖w‖². Large coefficients cost something, so most of the wild swings disappear (a little remains at the edges) and the variance drops several-fold.",
  },
  {
    label: "Degree 9, λ = 0.1",
    degree: 9,
    lambda: 0.1,
    text: "A stronger penalty trades a little bias for even less variance: the lowest total error of the penalised fits, close to the cubic's.",
  },
  {
    label: "Degree 9, λ = 10",
    degree: 9,
    lambda: 10,
    text: "Too much penalty: the coefficients are squeezed towards 0 and the fit flattens. Bias dominates again: regularisation can underfit too.",
  },
]

export const BV = SETTINGS.map((s) => ({ ...s, ...biasVariance(s.degree, s.lambda) }))

const STEPS: VizStep[] = BV.map((s) => ({
  label: s.label,
  narration: `${s.text} Bias² ${s.bias2.toFixed(3)}, variance ${s.variance.toFixed(3)}, noise ${s.noise2.toFixed(2)}.`,
}))

const sx = (x: number) => 20 + x * 240
const sy = (y: number) => 100 - Math.max(-1.9, Math.min(1.9, y)) * 46

function Scene() {
  const { step } = useViz()
  const s = BV[step]!
  const total = s.bias2 + s.variance + s.noise2
  const scale = 150 / Math.max(1.2, total)
  const bars: [string, number, string][] = [
    ["bias²", s.bias2, "var(--accent)"],
    ["variance", s.variance, "var(--hard)"],
    ["noise σ²", s.noise2, "var(--muted)"],
  ]
  const line = (ys: number[]) => s.xs.map((x, i) => `${sx(x)},${sy(ys[i]!)}`).join(" ")
  return (
    <div className="grid gap-3 p-4 sm:grid-cols-[1fr_13rem] sm:items-center">
      <svg
        viewBox="0 0 280 200"
        className="mx-auto h-auto w-full max-w-md"
        role="img"
        aria-label={STEPS[step]!.narration}
      >
        <rect x={20} y={12} width={240} height={176} fill="none" stroke="var(--muted)" />
        {s.fits.slice(0, 20).map((f, k) => (
          <polyline
            key={k}
            points={line(f)}
            fill="none"
            stroke="var(--hard)"
            strokeOpacity={0.35}
            strokeWidth={1}
          />
        ))}
        <polyline
          points={line(s.xs.map(truth))}
          fill="none"
          stroke="var(--ink)"
          strokeWidth={2}
          strokeDasharray="5 4"
        />
        <polyline points={line(s.avg)} fill="none" stroke="var(--accent)" strokeWidth={3} />
      </svg>
      <div className="space-y-2">
        <ul className="space-y-1 text-xs">
          <li>
            <span className="text-hard">━</span> 20 fits, each on a different 15-point sample
          </li>
          <li>
            <span className="text-accent">━</span> their average
          </li>
          <li>┅ the true function sin(2πx)</li>
        </ul>
        <svg
          viewBox="0 0 200 84"
          className="h-auto w-full"
          role="img"
          aria-label="Error decomposition"
        >
          {bars.map(([name, v, c], i) => (
            <g key={name}>
              <text x={0} y={14 + i * 24} fontSize={11} fill="var(--ink)">
                {name}
              </text>
              <rect x={62} y={4 + i * 24} width={Math.max(1, v * scale)} height={14} fill={c} />
              <text
                x={66 + Math.min(v * scale, 110)}
                y={15 + i * 24}
                fontSize={10}
                fill="var(--ink)"
              >
                {v.toFixed(3)}
              </text>
            </g>
          ))}
        </svg>
        <p className="font-mono text-xs">expected test error ≈ {total.toFixed(3)}</p>
      </div>
    </div>
  )
}

export function BiasVarianceViz() {
  return (
    <VizFrame
      title="Bias, variance and the ridge penalty"
      caption="60 training sets of 15 noisy points from the same curve; each is fitted with the same model. The spread of the fits is variance, the gap between their average and the truth is bias. Then a ridge penalty tames the degree-9 polynomial."
      steps={STEPS}
      intervalMs={3800}
    >
      <Scene />
    </VizFrame>
  )
}
