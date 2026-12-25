"use client"

import dynamic from "next/dynamic"
import { VizFrame, useViz } from "../../_shared/viz-frame"
import { KINDS, NAMES, PATHS, RACE_FRAMES, TONES, X_RANGE, Y_RANGE } from "./race-frames"

const RaceScene3D = dynamic(() => import("./race-scene-3d"), {
  ssr: false,
  loading: () => <div className="bg-surface-2 h-72 animate-pulse sm:h-80" />,
})

/** Fallback: the valley seen from above, as contour ellipses, with the same paths. */
function RaceFallback() {
  const { step } = useViz()
  const f = RACE_FRAMES[step]!
  const [x0, x1] = X_RANGE
  const [y0, y1] = Y_RANGE
  const px = (x: number) => 20 + ((x - x0) / (x1 - x0)) * 360
  const py = (y: number) => 200 - ((y - y0) / (y1 - y0)) * 180
  return (
    <div className="space-y-2 px-4 py-5">
      <p className="text-center">
        <code className="bg-surface-2 inline-block max-w-full rounded-md px-3 py-1 font-mono text-xs break-words sm:text-sm">
          {f.readout}
        </code>
      </p>
      <svg
        viewBox="0 0 400 215"
        className="mx-auto h-auto w-full max-w-lg"
        role="img"
        aria-label={f.narration}
      >
        <defs>
          <clipPath id="race-clip">
            <rect x={20} y={20} width={360} height={180} />
          </clipPath>
        </defs>
        <rect x={20} y={20} width={360} height={180} fill="none" stroke="var(--muted)" />
        <g clipPath="url(#race-clip)">
          {[0.05, 0.25, 0.8, 2, 4, 7].map((level) => (
            <ellipse
              key={level}
              cx={px(0)}
              cy={py(0)}
              rx={(Math.sqrt(level / 0.05) / (x1 - x0)) * 360}
              ry={(Math.sqrt(level / 5) / (y1 - y0)) * 180}
              fill="none"
              stroke="var(--rule)"
            />
          ))}
          {f.show.map((k) => (
            <polyline
              key={k}
              points={PATHS[k].map((p) => `${px(p.x).toFixed(1)},${py(p.y).toFixed(1)}`).join(" ")}
              fill="none"
              stroke={`var(--${TONES[k]})`}
              strokeWidth={2}
            />
          ))}
        </g>
        <circle cx={px(-4)} cy={py(1)} r={4} fill="var(--ink)" />
        <circle cx={px(0)} cy={py(0)} r={3} fill="var(--ink)" />
      </svg>
      <p className="flex flex-wrap justify-center gap-x-4 font-mono text-xs sm:text-sm">
        {KINDS.filter((k) => f.show.includes(k)).map((k) => (
          <span key={k} style={{ color: `var(--${TONES[k]})` }}>
            {NAMES[k]}
          </span>
        ))}
      </p>
    </div>
  )
}

export function OptimizerRaceViz() {
  return (
    <VizFrame
      title="Optimizer race in a narrow valley"
      caption="Four optimizers, each at a good learning rate for it, 40 steps from the same start on the same surface. The paths are computed with the same update rules as the lesson's code."
      steps={RACE_FRAMES}
      kind="3d"
      intervalMs={3800}
      fallback={<RaceFallback />}
    >
      <RaceScene3D />
    </VizFrame>
  )
}
