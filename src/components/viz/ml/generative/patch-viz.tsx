"use client"

import dynamic from "next/dynamic"
import { VizFrame, useViz } from "../../_shared/viz-frame"
import { GRID, PATCH, PATCH_IMAGE } from "./model"
import { D_DRAWN, N_PATCHES, PATCH_FRAMES, TOKENS } from "./patch-frames"

const PatchScene3D = dynamic(() => import("./patch-scene-3d"), {
  ssr: false,
  loading: () => <div className="bg-surface-2 h-72 animate-pulse sm:h-80" />,
})

/** Fallback: the same stages drawn flat. */
function PatchFallback() {
  const { step } = useViz()
  const f = PATCH_FRAMES[step]!
  const order = ["image", "split", "tokens", "project", "cls", "pos", "encoder"]
  const at = order.indexOf(f.stage)
  const H = PATCH_IMAGE.length
  const px = 12
  const items: React.ReactNode[] = []
  if (at <= 1) {
    const gap = at === 1 ? 6 : 0
    const x0 = 200 - (H * px + (GRID - 1) * gap) / 2
    for (let i = 0; i < H; i++)
      for (let j = 0; j < H; j++)
        items.push(
          <rect
            key={`${i}-${j}`}
            x={x0 + j * px + Math.floor(j / PATCH) * gap}
            y={14 + i * px + Math.floor(i / PATCH) * gap}
            width={px - 1}
            height={px - 1}
            fill={PATCH_IMAGE[i]![j]! > 0 ? "var(--ink)" : "var(--muted)"}
            fillOpacity={PATCH_IMAGE[i]![j]! > 0 ? 1 : 0.15}
          />,
        )
  } else {
    const w = 20
    const n = N_PATCHES + (at >= 4 ? 1 : 0)
    const x0 = 200 - (n * w) / 2
    const col = (k: number, cls: boolean, values: number[] | null) => {
      const x = x0 + (k + (at >= 4 ? 1 : 0)) * w
      const cells = values ?? Array.from({ length: D_DRAWN }, () => 1)
      return (
        <g key={cls ? "cls" : k}>
          {at >= 5 && <rect x={x + 2} y={18} width={w - 5} height={9} fill="var(--easy)" />}
          {cells.map((v, d) => (
            <rect
              key={d}
              x={x + 2}
              y={32 + d * (values ? 16 : 18)}
              width={w - 5}
              height={(values ? 16 : 18) - 2}
              fill={
                cls
                  ? "var(--hard)"
                  : values
                    ? v > 0
                      ? "var(--ink)"
                      : "var(--muted)"
                    : "var(--accent)"
              }
              fillOpacity={values && v === 0 ? 0.15 : cls ? 0.9 : values ? 1 : 0.55}
            />
          ))}
        </g>
      )
    }
    if (at >= 4) items.push(col(-1, true, null))
    TOKENS.forEach((t, k) => items.push(col(k, false, at === 2 ? t : null)))
    if (at === 6)
      items.push(
        <rect
          key="enc"
          x={x0 - 4}
          y={12}
          width={n * w + 6}
          height={190}
          rx={8}
          fill="var(--medium)"
          fillOpacity={0.12}
          stroke="var(--medium)"
        />,
      )
  }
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
        {items}
      </svg>
    </div>
  )
}

export function PatchEmbedViz() {
  return (
    <VizFrame
      title="From an image to a sequence of tokens"
      caption="A ViT cuts the image into patches, flattens and projects each one into a token, puts a [CLS] token in front, adds position embeddings, and only then runs the transformer encoder."
      steps={PATCH_FRAMES}
      kind="3d"
      intervalMs={3800}
      fallback={<PatchFallback />}
    >
      <PatchScene3D />
    </VizFrame>
  )
}
