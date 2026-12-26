"use client"

import { VizFrame, useViz, type VizStep } from "../../_shared/viz-frame"
import { orderedTargetStat, quantileBins, xgbGain, xgbLeaf } from "./model"

const f2 = (v: number) => v.toFixed(2)

// Lesson 25, worked example: gradient/hessian sums for a candidate split (squared error: g = ŷ − y, h = 1).
export const GAIN = { GL: -6, HL: 4, GR: 5, HR: 3, lambda: 1 }
export const GAIN_VALUE = xgbGain(GAIN.GL, GAIN.HL, GAIN.GR, GAIN.HR, GAIN.lambda)
export const LEAVES = { left: xgbLeaf(GAIN.GL, GAIN.HL, 1), right: xgbLeaf(GAIN.GR, GAIN.HR, 1) }

const HIST_VALUES = [3, 7, 8, 12, 15, 15, 18, 22, 25, 31, 34, 40, 41, 47, 55, 62]
export const BIN_EDGES = quantileBins(HIST_VALUES, 4)

export const CAT_ROWS = { cats: ["A", "B", "A", "A", "B", "A"], y: [1, 0, 1, 0, 1, 1] }
export const CAT_ENC = orderedTargetStat(CAT_ROWS.cats, CAT_ROWS.y, 0.5)

type Shape = "level" | "leaf" | "hist" | "gain" | "cat"
const FRAMES: (VizStep & { shape: Shape })[] = [
  {
    label: "Level-wise (XGBoost)",
    narration:
      "XGBoost (by default) grows a tree level by level: every node at depth 1 is split before any at depth 2. Balanced trees, depth limited by max_depth.",
    shape: "level",
  },
  {
    label: "Leaf-wise (LightGBM)",
    narration:
      "LightGBM grows leaf-wise: it always splits the one leaf whose split lowers the loss most, wherever it is. Same number of leaves, deeper and lopsided where the data needs it, often more accurate per leaf; limit it with num_leaves and min_data_in_leaf.",
    shape: "leaf",
  },
  {
    label: "Histograms",
    narration: `Both bucket each feature into bins first (here 16 values into 4 equal-count bins, edges ${BIN_EDGES.join(", ")}), then only try splits between bins. Fewer candidates, and summing gradients per bin is fast: this is why they handle millions of rows.`,
    shape: "hist",
  },
  {
    label: "The gain formula",
    narration: `XGBoost scores a split with the gradient sums G and hessian sums H of each side: gain = ½[G_L²/(H_L+λ) + G_R²/(H_R+λ) − (G_L+G_R)²/(H_L+H_R+λ)] − γ. For G_L = −6, H_L = 4, G_R = 5, H_R = 3, λ = 1: gain ${f2(GAIN_VALUE)}; leaf values ${f2(LEAVES.left)} and ${f2(LEAVES.right)}.`,
    shape: "gain",
  },
  {
    label: "Ordered target stats (CatBoost)",
    narration: `CatBoost encodes a category by the mean target of earlier rows with the same category (smoothed towards the prior 0.5), so a row's own label never leaks into its own encoding. Rows A,B,A,A,B,A with targets 1,0,1,0,1,1 get ${CAT_ENC.map(f2).join(", ")}.`,
    shape: "cat",
  },
]

function Tree({
  edges,
  highlight,
}: {
  edges: [number, number, number, number][]
  highlight: number[]
}) {
  return (
    <svg
      viewBox="0 0 280 190"
      className="mx-auto h-auto w-full max-w-sm"
      role="img"
      aria-label="Tree growth order"
    >
      {edges.map(([x1, y1, x2, y2], i) => (
        <line key={i} x1={x1} y1={y1} x2={x2} y2={y2} stroke="var(--muted)" strokeWidth={1.5} />
      ))}
      {[...new Set(edges.flatMap(([a, b, c, d]) => [`${a},${b}`, `${c},${d}`]))].map((k, i) => {
        const [x, y] = k.split(",").map(Number)
        const leaf = !edges.some(([a, b]) => a === x && b === y)
        return (
          <circle
            key={k}
            cx={x}
            cy={y}
            r={9}
            fill={leaf ? "var(--accent)" : "var(--surface)"}
            fillOpacity={leaf ? (highlight.includes(i) ? 1 : 0.45) : 1}
            stroke="var(--ink)"
          />
        )
      })}
    </svg>
  )
}

function Scene() {
  const { step } = useViz()
  const f = FRAMES[step]!
  if (f.shape === "level") {
    return (
      <Tree
        edges={[
          [140, 20, 70, 80],
          [140, 20, 210, 80],
          [70, 80, 35, 150],
          [70, 80, 105, 150],
          [210, 80, 175, 150],
          [210, 80, 245, 150],
        ]}
        highlight={[]}
      />
    )
  }
  if (f.shape === "leaf") {
    return (
      <Tree
        edges={[
          [140, 20, 70, 65],
          [140, 20, 210, 65],
          [70, 65, 35, 110],
          [70, 65, 105, 110],
          [105, 110, 80, 155],
          [105, 110, 130, 155],
        ]}
        highlight={[]}
      />
    )
  }
  if (f.shape === "hist") {
    const px = (v: number) => 20 + (v / 64) * 240
    return (
      <svg
        viewBox="0 0 280 120"
        className="mx-auto h-auto w-full max-w-sm"
        role="img"
        aria-label={f.narration}
      >
        <line x1={20} y1={60} x2={260} y2={60} stroke="var(--muted)" />
        {BIN_EDGES.map((e) => (
          <line
            key={e}
            x1={px(e)}
            x2={px(e)}
            y1={25}
            y2={95}
            stroke="var(--accent)"
            strokeWidth={2}
            strokeDasharray="4 3"
          />
        ))}
        {HIST_VALUES.map((v, i) => (
          <circle key={i} cx={px(v)} cy={60 + (i % 2 ? 8 : -8)} r={4} fill="var(--ink)" />
        ))}
        <text x={140} y={115} fontSize={11} textAnchor="middle" fill="var(--muted)">
          16 values → 4 bins → only 3 split candidates
        </text>
      </svg>
    )
  }
  if (f.shape === "gain") {
    return (
      <div className="mx-auto max-w-sm p-4 font-mono text-sm">
        <p>
          left: G = {GAIN.GL}, H = {GAIN.HL} → w* = −G/(H+λ) = {f2(LEAVES.left)}
        </p>
        <p>
          right: G = {GAIN.GR}, H = {GAIN.HR} → w* = {f2(LEAVES.right)}
        </p>
        <p className="mt-2">gain = {f2(GAIN_VALUE)} (split if gain &gt; γ)</p>
      </div>
    )
  }
  return (
    <table className="mx-auto my-4 font-mono text-sm">
      <thead>
        <tr className="text-muted text-xs">
          <th className="px-2">row</th>
          <th className="px-2">category</th>
          <th className="px-2">target</th>
          <th className="px-2">encoding</th>
        </tr>
      </thead>
      <tbody>
        {CAT_ROWS.cats.map((c, i) => (
          <tr key={i}>
            <td className="px-2 text-center">{i + 1}</td>
            <td className="px-2 text-center">{c}</td>
            <td className="px-2 text-center">{CAT_ROWS.y[i]}</td>
            <td className="px-2 text-center">{f2(CAT_ENC[i]!)}</td>
          </tr>
        ))}
      </tbody>
    </table>
  )
}

export function GbmCompareViz() {
  return (
    <VizFrame
      title="What XGBoost, LightGBM and CatBoost add"
      caption="The same gradient-boosting idea, with different engineering: how each tree grows, how splits are found fast, how a split is scored, and how categories are encoded without leaking the target."
      steps={FRAMES}
      intervalMs={4200}
    >
      <Scene />
    </VizFrame>
  )
}
