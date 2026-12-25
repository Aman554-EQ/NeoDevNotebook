"use client"

import { VizFrame, useViz, type VizStep } from "../../_shared/viz-frame"
import { crossEntropy, entropy, klDivergence } from "../model"

type Case = { outcomes: string[]; p: number[]; q?: number[] }
const CASES: Case[] = [
  { outcomes: ["heads", "tails"], p: [0.5, 0.5] },
  { outcomes: ["heads", "tails"], p: [0.9, 0.1] },
  { outcomes: ["heads", "tails"], p: [1, 0] },
  { outcomes: ["1", "2", "3", "4", "5", "6"], p: [1, 1, 1, 1, 1, 1].map((v) => v / 6) },
  { outcomes: ["spam", "not spam"], p: [0.9, 0.1], q: [0.6, 0.4] },
  { outcomes: ["spam", "not spam"], p: [0.9, 0.1], q: [0.85, 0.15] },
]

const fmt = (v: number) => v.toFixed(3)

const STEPS: VizStep[] = [
  {
    label: "Fair coin",
    narration: `Both sides equally likely: entropy H = ${fmt(entropy(CASES[0]!.p))} bit. Each flip is maximally surprising for two outcomes.`,
  },
  {
    label: "Biased coin",
    narration: `Heads 90% of the time: H = ${fmt(entropy(CASES[1]!.p))} bits. You can mostly predict it, so a flip tells you less.`,
  },
  {
    label: "No uncertainty",
    narration: "A two-headed coin: H = 0. An outcome you already know carries no information.",
  },
  {
    label: "Fair die",
    narration: `Six equal outcomes: H = log₂ 6 = ${fmt(entropy(CASES[3]!.p))} bits. More equally likely outcomes means more uncertainty.`,
  },
  {
    label: "Cross-entropy",
    narration: `Truth p = (0.9, 0.1), model q = (0.6, 0.4). Cross-entropy H(p, q) = ${fmt(crossEntropy(CASES[4]!.p, CASES[4]!.q!))} bits, more than H(p) = ${fmt(entropy(CASES[4]!.p))}. The gap is KL = ${fmt(klDivergence(CASES[4]!.p, CASES[4]!.q!))}.`,
  },
  {
    label: "Better model",
    narration: `Model q = (0.85, 0.15) is closer to the truth: H(p, q) = ${fmt(crossEntropy(CASES[5]!.p, CASES[5]!.q!))}, KL = ${fmt(klDivergence(CASES[5]!.p, CASES[5]!.q!))}. Training a classifier pushes this gap towards 0.`,
  },
]

function Scene() {
  const { step } = useViz()
  const c = CASES[step]!
  const n = c.outcomes.length
  const barW = Math.min(70, 300 / n - 10)
  const x0 = (400 - n * (barW + 10)) / 2
  return (
    <div className="space-y-2 p-4">
      <svg
        viewBox="0 0 400 220"
        className="mx-auto h-auto w-full max-w-md"
        role="img"
        aria-label={STEPS[step]!.narration}
      >
        <line x1={20} y1={180} x2={380} y2={180} stroke="var(--muted)" />
        {c.outcomes.map((o, i) => {
          const x = x0 + i * (barW + 10)
          const hp = c.p[i]! * 150
          const hq = (c.q?.[i] ?? 0) * 150
          return (
            <g key={o}>
              <rect
                x={x}
                y={180 - hp}
                width={c.q ? barW / 2 : barW}
                height={hp}
                fill="var(--accent)"
              />
              {c.q && (
                <rect
                  x={x + barW / 2}
                  y={180 - hq}
                  width={barW / 2}
                  height={hq}
                  fill="var(--medium)"
                  fillOpacity={0.85}
                />
              )}
              <text x={x + barW / 2} y={200} textAnchor="middle" fontSize={14} fill="var(--ink)">
                {o}
              </text>
              <text
                x={x + (c.q ? barW / 4 : barW / 2)}
                y={172 - hp}
                textAnchor="middle"
                fontSize={13}
                fill="var(--ink)"
              >
                {c.p[i]!.toFixed(2)}
              </text>
              {c.q && (
                <text
                  x={x + (3 * barW) / 4}
                  y={172 - hq}
                  textAnchor="middle"
                  fontSize={13}
                  fill="var(--ink)"
                >
                  {c.q[i]!.toFixed(2)}
                </text>
              )}
            </g>
          )
        })}
      </svg>
      <p className="flex flex-wrap justify-center gap-x-4 gap-y-1 font-mono text-sm">
        <span>
          <span
            className="bg-accent mr-1 inline-block size-3 rounded-sm align-middle"
            aria-hidden
          />
          p (truth)
        </span>
        {c.q && (
          <span>
            <span
              className="bg-medium mr-1 inline-block size-3 rounded-sm align-middle"
              aria-hidden
            />
            q (model)
          </span>
        )}
        <span>H(p) = {fmt(entropy(c.p))} bits</span>
        {c.q && <span>H(p,q) = {fmt(crossEntropy(c.p, c.q))}</span>}
        {c.q && <span className="text-hard">KL = {fmt(klDivergence(c.p, c.q))}</span>}
      </p>
    </div>
  )
}

export function EntropyViz() {
  return (
    <VizFrame
      title="Entropy, cross-entropy and KL"
      caption="Entropy measures how unpredictable the truth is. Cross-entropy measures how surprised a model is by the truth. Their difference, KL divergence, is the price of the model being wrong, and it is never negative."
      steps={STEPS}
      intervalMs={3200}
    >
      <Scene />
    </VizFrame>
  )
}
