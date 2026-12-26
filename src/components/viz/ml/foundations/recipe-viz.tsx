"use client"

import { VizFrame, useViz, type VizStep } from "../../_shared/viz-frame"
import { fitLine, lineData, mse } from "../model"

const TRAIN = lineData(12, 3)
const TEST = lineData(8, 11).map((p) => ({ x: p.x * 0.96 + 0.02, y: p.y }))
const LR = 0.5
const HISTORY = fitLine(TRAIN, LR, 300)
const SNAP = [0, 0, 0, 5, 30, 300, 300]

const at = (k: number) => HISTORY[k]!
const f3 = (v: number) => v.toFixed(3)

const STEPS: VizStep[] = [
  {
    label: "Data",
    narration:
      "12 training pairs (x, y). We believe y depends on x roughly along a straight line, plus noise.",
  },
  {
    label: "Model",
    narration:
      "The model is ŷ = w·x + b. Two parameters. We start from a bad guess: w = 0, b = 0 (a flat line at zero).",
  },
  {
    label: "Loss",
    narration: `The loss measures how wrong the model is: the mean of the squared vertical gaps (MSE) = ${f3(at(0).loss)}. Lower is better.`,
  },
  {
    label: "Optimizer: 5 steps",
    narration: `Gradient descent nudges w and b downhill on the loss, lr = ${LR}. After 5 steps: w = ${f3(at(5).w)}, b = ${f3(at(5).b)}, loss = ${f3(at(5).loss)}.`,
  },
  {
    label: "30 steps",
    narration: `After 30 steps: w = ${f3(at(30).w)}, b = ${f3(at(30).b)}, loss = ${f3(at(30).loss)}. The line is close to the cloud.`,
  },
  {
    label: "300 steps",
    narration: `After 300 steps the loss stops falling (${f3(at(300).loss)}): w = ${f3(at(300).w)}, b = ${f3(at(300).b)}, near the true 2 and 1. What's left is noise no line can explain.`,
  },
  {
    label: "Generalise",
    narration: `The real test: 8 new points the model never saw (diamonds). Their MSE is ${f3(mse(TEST, at(300).w, at(300).b))}, close to the training loss, so the model generalises.`,
  },
]

const sx = (x: number) => 40 + x * 260
const sy = (y: number) => 200 - y * 50

function Scene() {
  const { step } = useViz()
  const { w, b, loss } = at(SNAP[step]!)
  return (
    <div className="grid gap-3 p-4 sm:grid-cols-[1fr_12rem] sm:items-center">
      <svg
        viewBox="0 0 320 220"
        className="mx-auto h-auto w-full max-w-md"
        role="img"
        aria-label={STEPS[step]!.narration}
      >
        <line x1={40} y1={200} x2={310} y2={200} stroke="var(--muted)" />
        <line x1={40} y1={10} x2={40} y2={200} stroke="var(--muted)" />
        <text x={300} y={215} fontSize={13} fill="var(--ink)">
          x
        </text>
        <text x={26} y={20} fontSize={13} fill="var(--ink)">
          y
        </text>
        {step >= 1 && (
          <line
            x1={sx(0)}
            y1={sy(b)}
            x2={sx(1)}
            y2={sy(w + b)}
            stroke="var(--accent)"
            strokeWidth={3}
          />
        )}
        {step === 2 &&
          TRAIN.map((p, i) => (
            <line
              key={`r${i}`}
              x1={sx(p.x)}
              y1={sy(p.y)}
              x2={sx(p.x)}
              y2={sy(w * p.x + b)}
              stroke="var(--hard)"
              strokeWidth={1.5}
              strokeDasharray="3 3"
            />
          ))}
        {TRAIN.map((p, i) => (
          <circle key={i} cx={sx(p.x)} cy={sy(p.y)} r={5} fill="var(--ink)" />
        ))}
        {step === 6 &&
          TEST.map((p, i) => (
            <rect
              key={`t${i}`}
              x={sx(p.x) - 5}
              y={sy(p.y) - 5}
              width={10}
              height={10}
              transform={`rotate(45 ${sx(p.x)} ${sy(p.y)})`}
              fill="var(--medium)"
            />
          ))}
      </svg>
      <dl
        className="border-rule bg-surface space-y-1 rounded-md border p-3 font-mono text-sm"
        aria-label="The recipe"
      >
        <div>
          <dt className="text-muted text-xs">model</dt>
          <dd className="m-0">ŷ = {step >= 1 ? `${w.toFixed(2)}·x + ${b.toFixed(2)}` : "?"}</dd>
        </div>
        <div>
          <dt className="text-muted text-xs">loss (MSE)</dt>
          <dd className="m-0">{step >= 2 ? f3(loss) : "?"}</dd>
        </div>
        <div>
          <dt className="text-muted text-xs">optimizer</dt>
          <dd className="m-0">{step >= 3 ? `GD, lr ${LR}, step ${SNAP[step]}` : "?"}</dd>
        </div>
      </dl>
    </div>
  )
}

export function RecipeViz() {
  return (
    <VizFrame
      title="Model + loss + optimizer"
      caption="Every supervised model in this course is built from the same three parts: a model with parameters, a loss that scores its mistakes, and an optimizer that changes the parameters to lower the loss. Then you check it on data it never saw."
      steps={STEPS}
      intervalMs={2800}
    >
      <Scene />
    </VizFrame>
  )
}
