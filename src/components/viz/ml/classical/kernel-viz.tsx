"use client"

import dynamic from "next/dynamic"
import { VizFrame, useViz } from "../../_shared/viz-frame"
import { KERNEL_FRAMES, KERNEL_PLANE, KERNEL_POINTS } from "./kernel-frames"

const KernelScene3D = dynamic(() => import("./kernel-scene-3d"), {
  ssr: false,
  loading: () => <div className="bg-surface-2 h-72 animate-pulse sm:h-80" />,
})

/** Fallback: a side view, distance from the centre across, the lifted feature x² + y² up. */
function KernelFallback() {
  const { step } = useViz()
  const f = KERNEL_FRAMES[step]!
  const px = (r: number) => 30 + (r / 1.6) * 220
  const py = (z: number) => 200 - (z / 2.6) * 180
  return (
    <div className="space-y-2 px-4 py-5">
      <p className="text-center">
        <code className="bg-surface-2 rounded-md px-3 py-1 font-mono text-sm">{f.readout}</code>
      </p>
      <svg
        viewBox="0 0 270 226"
        className="mx-auto h-auto w-full max-w-sm"
        role="img"
        aria-label={f.narration}
      >
        <line x1={30} y1={200} x2={256} y2={200} stroke="var(--muted)" />
        <line x1={30} y1={14} x2={30} y2={200} stroke="var(--muted)" />
        {(f.plane || f.circle) && (
          <line
            x1={f.circle ? px(Math.sqrt(KERNEL_PLANE)) : 30}
            x2={f.circle ? px(Math.sqrt(KERNEL_PLANE)) : 256}
            y1={f.circle ? 14 : py(KERNEL_PLANE)}
            y2={f.circle ? 200 : py(KERNEL_PLANE)}
            stroke="var(--easy)"
            strokeWidth={2.5}
          />
        )}
        {KERNEL_POINTS.map((p, i) => {
          const r = Math.hypot(p.x, p.y)
          const y = f.lift ? py(p.z) : 200 - 6 - (i % 4) * 5
          return p.label === 1 ? (
            <circle key={i} cx={px(r)} cy={y} r={4} fill="var(--accent)" />
          ) : (
            <rect key={i} x={px(r) - 3.5} y={y - 3.5} width={7} height={7} fill="var(--hard)" />
          )
        })}
        <text x={250} y={218} fontSize={11} textAnchor="end" fill="var(--ink)">
          distance from centre
        </text>
        <text x={36} y={12} fontSize={11} fill="var(--ink)">
          z = x² + y²
        </text>
      </svg>
    </div>
  )
}

export function KernelLiftViz() {
  return (
    <VizFrame
      title="The kernel trick: lift, separate, come back"
      caption="Data that no line can separate in 2D, lifted into 3D by one extra feature, where a flat plane does it. The kernel gets the same result without ever computing the lift."
      steps={KERNEL_FRAMES}
      kind="3d"
      intervalMs={3800}
      fallback={<KernelFallback />}
    >
      <KernelScene3D />
    </VizFrame>
  )
}
