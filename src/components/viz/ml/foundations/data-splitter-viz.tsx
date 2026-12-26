"use client"

import { cn } from "@/lib/utils"
import { VizFrame, useViz, type VizStep } from "../../_shared/viz-frame"
import { rng } from "../model"

/** Floor areas (m²) of 20 listed flats, in the order they were listed. */
export const AREAS = [
  52, 75, 61, 120, 88, 45, 99, 130, 67, 72, 58, 110, 95, 83, 49, 140, 77, 64, 101, 90,
]

function shuffledOrder(n: number, seed: number) {
  const rand = rng(seed)
  const order = Array.from({ length: n }, (_, i) => i)
  for (let i = n - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1))
    ;[order[i], order[j]] = [order[j]!, order[i]!]
  }
  return order
}
const ORDER = shuffledOrder(AREAS.length, 42)
const SPLIT = (i: number) => (i < 12 ? "train" : i < 16 ? "val" : "test")
const mean = (v: number[]) => v.reduce((a, b) => a + b, 0) / v.length
const std = (v: number[]) => {
  const m = mean(v)
  return Math.sqrt(mean(v.map((x) => (x - m) ** 2)))
}
const trainValues = ORDER.slice(0, 12).map((i) => AREAS[i]!)
const MU = mean(trainValues)
const SIGMA = std(trainValues)
const MU_ALL = mean(AREAS)

const STEPS: VizStep[] = [
  {
    label: "The dataset",
    narration:
      "20 flats in the order they were listed. Each box is one row (its floor area in m²).",
  },
  {
    label: "Shuffle",
    narration:
      "Shuffle first. Listing order can hide a pattern (e.g. bigger flats listed later), and a split by position would then give a biased test set.",
  },
  {
    label: "Split 60 / 20 / 20",
    narration:
      "12 rows to train on, 4 to tune choices on (validation), 4 kept locked away for one final check (test).",
  },
  {
    label: "Fit on train only",
    narration: `Learn the scaling from the training rows only: mean ${MU.toFixed(1)} m², std ${SIGMA.toFixed(1)} m². Validation and test rows are not looked at.`,
  },
  {
    label: "Transform every split",
    narration:
      "Apply the SAME mean and std to all three splits: z = (x − mean) / std. The test rows are scaled as if they were brand-new data.",
  },
  {
    label: "Leakage",
    narration: `Fitting the scaler on all 20 rows uses the test rows' values (mean becomes ${MU_ALL.toFixed(1)} m²). The test score then looks better than it will be on truly new data.`,
  },
]

const SPLIT_STYLE = {
  train: "border-accent bg-accent-soft",
  val: "border-medium bg-medium-soft",
  test: "border-hard bg-hard-soft",
} as const

function Scene() {
  const { step } = useViz()
  const order = step === 0 ? AREAS.map((_, i) => i) : ORDER
  return (
    <div className="space-y-3 p-4">
      <ol
        className="mx-auto grid max-w-xl grid-cols-5 gap-1.5 sm:grid-cols-10"
        aria-label="Rows of the dataset"
      >
        {order.map((row, pos) => {
          const split = SPLIT(pos)
          const coloured = step >= 2
          const dim = step === 3 && split !== "train"
          const z = (AREAS[row]! - MU) / SIGMA
          return (
            <li
              key={row}
              className={cn(
                "flex flex-col items-center rounded-md border-2 px-1 py-1 font-mono text-sm transition-colors",
                coloured ? SPLIT_STYLE[split] : "border-rule bg-surface",
                dim && "opacity-35",
                step === 5 && split === "test" && "ring-hard ring-2",
              )}
            >
              <span className="font-semibold">{step === 4 ? z.toFixed(2) : AREAS[row]}</span>
              <span className="text-muted text-[0.65rem]">#{row + 1}</span>
            </li>
          )
        })}
      </ol>
      {step >= 2 && (
        <p className="flex flex-wrap justify-center gap-3 text-sm">
          <span className="border-accent bg-accent-soft rounded border-2 px-2">train 12</span>
          <span className="border-medium bg-medium-soft rounded border-2 px-2">validation 4</span>
          <span className="border-hard bg-hard-soft rounded border-2 px-2">test 4</span>
        </p>
      )}
      {step >= 3 && (
        <p className="text-center font-mono text-sm">
          {step === 5 ? (
            <span className="text-hard">mean(all 20) = {MU_ALL.toFixed(1)} ✗ uses test rows</span>
          ) : (
            <>
              mean(train) = {MU.toFixed(1)} · std(train) = {SIGMA.toFixed(1)}
            </>
          )}
        </p>
      )}
    </div>
  )
}

export function DataSplitterViz() {
  return (
    <VizFrame
      title="Shuffle, split, then fit on train only"
      caption="Anything learned from data (a model, but also a mean for scaling or a list of categories) must be learned from the training split alone, then applied unchanged to validation and test."
      steps={STEPS}
      intervalMs={3000}
    >
      <Scene />
    </VizFrame>
  )
}
