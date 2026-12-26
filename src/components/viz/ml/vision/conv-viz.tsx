"use client"

import dynamic from "next/dynamic"
import { VizFrame, useViz } from "../../_shared/viz-frame"
import { CONV_FRAMES } from "./conv-frames"
import { convOutSize } from "./model"

const ConvScene3D = dynamic(() => import("./conv-scene-3d"), {
  ssr: false,
  loading: () => <div className="bg-surface-2 h-72 animate-pulse sm:h-80" />,
})

/** Fallback: the front channel of the (padded) input and the output map, seen face-on. */
function ConvFallback() {
  const { step } = useViz()
  const f = CONV_FRAMES[step]!
  const full = f.n + 2 * f.p
  const out = convOutSize(f.n, f.k, f.p, f.s)
  const cell = 22
  return (
    <div className="space-y-2 px-4 py-5">
      <p className="text-center">
        <code className="bg-surface-2 inline-block max-w-full rounded-md px-3 py-1 font-mono text-xs break-words whitespace-normal sm:text-sm">
          {f.readout}
        </code>
      </p>
      <svg
        viewBox="0 0 400 210"
        className="mx-auto h-auto w-full max-w-lg"
        role="img"
        aria-label={f.narration}
      >
        <text x={14} y={14} fontSize={11} fill="var(--ink)">
          input {f.n}×{f.n}×{f.cIn}
          {f.p ? ` + padding ${f.p}` : ""}
        </text>
        {Array.from({ length: full * full }, (_, k) => {
          const i = Math.floor(k / full)
          const j = k % full
          const pad = i < f.p || j < f.p || i >= full - f.p || j >= full - f.p
          const win =
            f.pos !== null &&
            i >= f.pos[0] * f.s &&
            i < f.pos[0] * f.s + f.k &&
            j >= f.pos[1] * f.s &&
            j < f.pos[1] * f.s + f.k
          return (
            <rect
              key={k}
              x={14 + j * cell}
              y={22 + i * cell}
              width={cell - 2}
              height={cell - 2}
              fill={win ? "var(--hard)" : pad ? "none" : "var(--accent)"}
              fillOpacity={win ? 0.8 : 0.3}
              stroke={pad ? "var(--muted)" : "none"}
              strokeDasharray={pad ? "3 2" : undefined}
            />
          )
        })}
        {step > 0 && (
          <g>
            <text x={250} y={14} fontSize={11} fill="var(--ink)">
              output {out}×{out}×{f.cOut}
            </text>
            {Array.from({ length: out * out }, (_, k) => {
              const i = Math.floor(k / out)
              const j = k % out
              const hot = f.pos !== null && f.pos[0] === i && f.pos[1] === j
              return (
                <rect
                  key={k}
                  x={250 + j * cell}
                  y={22 + i * cell}
                  width={cell - 2}
                  height={cell - 2}
                  fill={hot ? "var(--hard)" : "var(--easy)"}
                  fillOpacity={hot ? 0.9 : 0.45}
                />
              )
            })}
          </g>
        )}
      </svg>
    </div>
  )
}

export function ConvVolumeViz() {
  return (
    <VizFrame
      title="A convolution, as volumes"
      caption="Left: the input volume (height × width × channels). The red cells are the filter's current window, always the full depth. Right: the output volume, one channel per filter. The readout applies the output-size and parameter formulas."
      steps={CONV_FRAMES}
      kind="3d"
      intervalMs={3800}
      fallback={<ConvFallback />}
    >
      <ConvScene3D />
    </VizFrame>
  )
}
