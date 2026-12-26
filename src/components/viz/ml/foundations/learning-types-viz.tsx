"use client"

import { VizFrame, useViz, type VizStep } from "../../_shared/viz-frame"
import { twoBlobs } from "../model"

const POINTS = twoBlobs(24, 7)
/** Semi-supervised: only these points come with a label. */
const LABELLED = new Set([0, 1, 2, 3])

const STEPS: VizStep[] = [
  {
    label: "Supervised",
    narration:
      "Every example comes with the answer (its colour). The model learns a rule, here a boundary, that maps inputs to answers, so it can label new points.",
  },
  {
    label: "Unsupervised",
    narration:
      "Same points, no answers. The model can still find structure: two groups that sit close together. It can't name them; you decide what the groups mean.",
  },
  {
    label: "Semi-supervised",
    narration:
      "Only 4 of 24 points are labelled (filled). The unlabelled ones still help: labels spread to nearby points (faint fill), because close points usually share a label.",
  },
  {
    label: "Self-supervised",
    narration:
      "No human labels at all: the data labels itself. Hide a word and train the model to fill it in. This is how BERT and GPT are pre-trained on raw text.",
  },
  {
    label: "Reinforcement",
    narration:
      "No dataset of answers: an agent acts, the environment returns a new state and a reward, and the agent learns which actions lead to more reward over time.",
  },
]

const W = 420
const H = 250
const sx = (x: number) => 30 + x * 250
const sy = (y: number) => 230 - y * 210

function Scatter({ step }: { step: number }) {
  return (
    <>
      <rect x={30} y={20} width={250} height={210} fill="none" stroke="var(--rule)" />
      {step === 0 && (
        <>
          <line
            x1={sx(0.15)}
            y1={sy(0.95)}
            x2={sx(0.9)}
            y2={sy(0.05)}
            stroke="var(--ink)"
            strokeWidth={2}
            strokeDasharray="6 4"
          />
          <text x={sx(0.02)} y={sy(0.88)} fontSize={13} fill="var(--ink)">
            learned
          </text>
          <text x={sx(0.02)} y={sy(0.8)} fontSize={13} fill="var(--ink)">
            boundary
          </text>
        </>
      )}
      {step === 1 && (
        <>
          <ellipse
            cx={sx(0.3)}
            cy={sy(0.35)}
            rx={62}
            ry={52}
            fill="none"
            stroke="var(--accent)"
            strokeWidth={2}
            strokeDasharray="5 4"
          />
          <ellipse
            cx={sx(0.7)}
            cy={sy(0.65)}
            rx={62}
            ry={52}
            fill="none"
            stroke="var(--medium)"
            strokeWidth={2}
            strokeDasharray="5 4"
          />
          <text x={sx(0.08)} y={sy(0.05)} fontSize={13} fill="var(--accent)">
            group 1
          </text>
          <text x={sx(0.72)} y={sy(0.95)} fontSize={13} fill="var(--medium)">
            group 2
          </text>
        </>
      )}
      {POINTS.map((p, i) => {
        const colour = p.label === 0 ? "var(--accent)" : "var(--medium)"
        let fill = colour
        let opacity = 1
        let stroke = colour
        if (step === 1) {
          fill = "var(--muted)"
          stroke = "var(--muted)"
        }
        if (step === 2 && !LABELLED.has(i)) {
          opacity = 0.3
        }
        return (
          <g key={i}>
            <circle
              cx={sx(p.x)}
              cy={sy(p.y)}
              r={step === 2 && LABELLED.has(i) ? 8 : 6}
              fill={fill}
              fillOpacity={opacity}
              stroke={stroke}
              strokeWidth={2}
            />
          </g>
        )
      })}
    </>
  )
}

function Legend({ step }: { step: number }) {
  const rows =
    step === 0
      ? [
          ["var(--accent)", "class A"],
          ["var(--medium)", "class B"],
        ]
      : step === 1
        ? [["var(--muted)", "no label"]]
        : [
            ["var(--accent)", "labelled A"],
            ["var(--medium)", "labelled B"],
          ]
  return (
    <g>
      {rows.map(([c, t], i) => (
        <g key={t} transform={`translate(300 ${40 + i * 26})`}>
          <circle cx={8} cy={0} r={7} fill={c} />
          <text x={22} y={5} fontSize={14} fill="var(--ink)">
            {t}
          </text>
        </g>
      ))}
      {step === 2 && (
        <g transform="translate(300 92)">
          <circle
            cx={8}
            cy={0}
            r={7}
            fill="var(--accent)"
            fillOpacity={0.3}
            stroke="var(--accent)"
            strokeWidth={2}
          />
          <text x={22} y={5} fontSize={14} fill="var(--ink)">
            guessed
          </text>
        </g>
      )}
    </g>
  )
}

function SelfSupervised() {
  const words = ["The", "cat", "sat", "on", "the", "[MASK]"]
  return (
    <g>
      {words.map((w, i) => (
        <g key={i} transform={`translate(${14 + i * 66} 70)`}>
          <rect
            width={60}
            height={36}
            rx={6}
            fill={w === "[MASK]" ? "var(--highlight)" : "var(--surface)"}
            stroke="var(--ink)"
          />
          <text
            x={30}
            y={23}
            textAnchor="middle"
            fontSize={w === "[MASK]" ? 12 : 15}
            fontFamily="var(--font-mono)"
            fill="var(--ink)"
          >
            {w}
          </text>
        </g>
      ))}
      <path
        d="M 375 110 L 375 150"
        stroke="var(--ink)"
        strokeWidth={2}
        markerEnd="url(#lt-arrow)"
      />
      <rect x={300} y={158} width={110} height={40} rx={6} fill="var(--accent)" />
      <text
        x={355}
        y={184}
        textAnchor="middle"
        fontSize={15}
        fontFamily="var(--font-mono)"
        fill="var(--accent-ink)"
      >
        mat (91%)
      </text>
      <text x={14} y={170} fontSize={14} fill="var(--ink)">
        input: the sentence with a word hidden
      </text>
      <text x={14} y={192} fontSize={14} fill="var(--ink)">
        target: the hidden word itself
      </text>
    </g>
  )
}

function Reinforcement() {
  return (
    <g>
      <rect x={20} y={80} width={130} height={70} rx={10} fill="var(--accent)" />
      <text
        x={85}
        y={121}
        textAnchor="middle"
        fontSize={16}
        fontWeight={700}
        fill="var(--accent-ink)"
      >
        Agent
      </text>
      <rect
        x={270}
        y={80}
        width={130}
        height={70}
        rx={10}
        fill="var(--surface)"
        stroke="var(--ink)"
        strokeWidth={2}
      />
      <text x={335} y={121} textAnchor="middle" fontSize={16} fontWeight={700} fill="var(--ink)">
        Environment
      </text>
      <path
        d="M 150 95 C 200 55, 220 55, 268 95"
        fill="none"
        stroke="var(--ink)"
        strokeWidth={2}
        markerEnd="url(#lt-arrow)"
      />
      <text x={210} y={50} textAnchor="middle" fontSize={14} fill="var(--ink)">
        action: move right
      </text>
      <path
        d="M 270 135 C 220 180, 200 180, 152 135"
        fill="none"
        stroke="var(--ink)"
        strokeWidth={2}
        markerEnd="url(#lt-arrow)"
      />
      <text x={210} y={190} textAnchor="middle" fontSize={14} fill="var(--ink)">
        new state + reward
      </text>
      <text x={210} y={212} textAnchor="middle" fontSize={15} fontWeight={700} fill="var(--easy)">
        +1 (closer to the goal)
      </text>
    </g>
  )
}

function Scene() {
  const { step } = useViz()
  return (
    <div className="p-4">
      <svg
        viewBox={`0 0 ${W} ${H}`}
        className="mx-auto h-auto w-full max-w-lg"
        role="img"
        aria-label={STEPS[step]!.narration}
      >
        <defs>
          <marker
            id="lt-arrow"
            viewBox="0 0 10 10"
            refX={9}
            refY={5}
            markerWidth={7}
            markerHeight={7}
            orient="auto"
          >
            <path d="M0 0 L10 5 L0 10 z" fill="var(--ink)" />
          </marker>
        </defs>
        {step <= 2 && (
          <>
            <Scatter step={step} />
            <Legend step={step} />
          </>
        )}
        {step === 3 && <SelfSupervised />}
        {step === 4 && <Reinforcement />}
      </svg>
    </div>
  )
}

export function LearningTypesViz() {
  return (
    <VizFrame
      title="Five ways a machine can learn"
      caption="What changes from step to step is the signal the model learns from: full answers, no answers, a few answers, answers hidden inside the data, or a reward for acting."
      steps={STEPS}
      intervalMs={3200}
    >
      <Scene />
    </VizFrame>
  )
}
