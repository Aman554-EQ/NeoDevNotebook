"use client"

import { VizFrame, useViz, type VizStep } from "../../_shared/viz-frame"
import {
  clippedGradient,
  clippedObjective,
  COLS,
  GOAL,
  greedyPolicy,
  PIT,
  PPO_CASES,
  policyAt,
  ROWS,
  START,
  terminalReward,
  valueAt,
  valueIteration,
  WALL,
  type Cell,
} from "./model"

function Svg({
  label,
  w = 400,
  h = 240,
  children,
}: {
  label: string
  w?: number
  h?: number
  children: React.ReactNode
}) {
  return (
    <svg
      viewBox={`0 0 ${w} ${h}`}
      className="mx-auto h-auto w-full max-w-lg"
      role="img"
      aria-label={label}
    >
      {children}
    </svg>
  )
}

function Readout({ text }: { text: string }) {
  return (
    <p className="text-center">
      <code className="bg-surface-2 inline-block max-w-full rounded-md px-3 py-1 font-mono text-xs break-words whitespace-normal sm:text-sm">
        {text}
      </code>
    </p>
  )
}

// ---------------------------------------------------------------- lesson 56: GridWorldViz

export const VI_HISTORY = valueIteration()
export const V_STAR = VI_HISTORY.at(-1)!
export const POLICY_STAR = greedyPolicy(V_STAR)
const SWEEPS = [1, 2, 3, 5, 10, VI_HISTORY.length]
const fmt = (v: number) => (v >= 0 ? "+" : "") + v.toFixed(3)

type GwFrame = VizStep & { sweep: number; arrows: boolean; readout: string }
const GW_FRAMES: GwFrame[] = [
  ...SWEEPS.map((sweep) => {
    const V = VI_HISTORY[sweep - 1]!
    const startV = valueAt(V, START)
    const done = sweep === VI_HISTORY.length
    return {
      sweep,
      arrows: false,
      label: done ? `Converged (${sweep})` : `Sweep ${sweep}`,
      narration: done
        ? `After ${sweep} sweeps nothing changes by more than 10⁻⁸: these are V*. The square left of the exit is worth ${fmt(valueAt(V, [0, 2]))}; the start ${fmt(startV)}.`
        : sweep === 1
          ? "Every square applies the Bellman equation once to V = 0. Only the squares next to an exit see its reward; all others just pay the step cost, −0.04."
          : `The exit's value spreads one more square per sweep. The start square is worth ${fmt(startV)}${startV < 0 ? ": the reward hasn't reached it yet" : ""}.`,
      readout: `V(start) = ${fmt(startV)} · γ = 0.9 · step reward −0.04 · slip 0.2`,
    }
  }),
  {
    sweep: VI_HISTORY.length,
    arrows: true,
    label: "Greedy policy",
    narration:
      "The greedy policy picks the action with the best backed-up value. From the start it goes up and round the top. Next to the pit it moves LEFT: moving up there could slip right into the pit, moving left risks only a sideways bump.",
    readout: `policy next to the pit: ${policyAt(POLICY_STAR, [2, 3])} · at the start: ${policyAt(POLICY_STAR, START)}`,
  },
]

function GridScene() {
  const { step } = useViz()
  const f = GW_FRAMES[step]!
  const V = VI_HISTORY[f.sweep - 1]!
  const size = 82
  const x0 = 200 - (COLS * size) / 2
  const y0 = 8
  const sameCell = (a: Cell, b: Cell) => a[0] === b[0] && a[1] === b[1]
  return (
    <div className="space-y-2 p-4">
      <Readout text={f.readout} />
      <Svg label={f.narration} h={262}>
        {Array.from({ length: ROWS * COLS }, (_, k) => {
          const s: Cell = [Math.floor(k / COLS), k % COLS]
          const x = x0 + s[1] * size
          const y = y0 + s[0] * size
          const wall = sameCell(s, WALL)
          const term = terminalReward(s)
          const v = wall || term !== null ? 0 : valueAt(V, s)
          const fill =
            term === 1
              ? "var(--easy)"
              : term === -1
                ? "var(--hard)"
                : wall
                  ? "var(--muted)"
                  : v >= 0
                    ? "var(--accent)"
                    : "var(--medium)"
          const opacity = wall ? 0.5 : term !== null ? 0.7 : 0.08 + Math.min(1, Math.abs(v)) * 0.6
          return (
            <g key={k}>
              <rect
                x={x + 2}
                y={y + 2}
                width={size - 4}
                height={size - 4}
                rx={6}
                fill={fill}
                fillOpacity={opacity}
                stroke="var(--rule)"
              />
              {term !== null && (
                <text
                  x={x + size / 2}
                  y={y + size / 2 + 5}
                  fontSize={14}
                  fontWeight={600}
                  textAnchor="middle"
                  fill="var(--ink)"
                >
                  {sameCell(s, GOAL) ? "+1" : sameCell(s, PIT) ? "−1" : ""}
                </text>
              )}
              {!wall && term === null && (
                <>
                  <text
                    x={x + size / 2}
                    y={y + (f.arrows ? 30 : size / 2 + 5)}
                    fontSize={13}
                    textAnchor="middle"
                    fill="var(--ink)"
                  >
                    {fmt(v)}
                  </text>
                  {f.arrows && (
                    <text
                      x={x + size / 2}
                      y={y + 60}
                      fontSize={22}
                      textAnchor="middle"
                      fill="var(--ink)"
                    >
                      {policyAt(POLICY_STAR, s)}
                    </text>
                  )}
                  {sameCell(s, START) && (
                    <text x={x + 6} y={y + size - 8} fontSize={10} fill="var(--muted)">
                      start
                    </text>
                  )}
                </>
              )}
            </g>
          )
        })}
      </Svg>
    </div>
  )
}

export function GridWorldViz() {
  return (
    <VizFrame
      title="Value iteration on a slippery grid"
      caption="Each sweep applies the Bellman optimality equation to every square. Value flows backwards from the +1 exit one square per sweep; the greedy policy then follows it, steering clear of the pit."
      steps={GW_FRAMES}
      intervalMs={3000}
    >
      <GridScene />
    </VizFrame>
  )
}

// ---------------------------------------------------------------- lesson 57: PpoClipViz

type PcFrame = VizStep & { A: number | null; eps: number; points: boolean; readout: string }
const caseText = PPO_CASES.map(
  ([r, A]) =>
    `r = ${r}, A = ${A > 0 ? "+" : ""}${A}: ${clippedObjective(r, A).toFixed(2)} (gradient ${clippedGradient(r, A)})`,
)
const PC_FRAMES: PcFrame[] = [
  {
    label: "Unclipped",
    narration:
      "The importance-weighted objective r·A is a straight line in the probability ratio r = π_new/π_old. Maximising it freely, a single batch could push r as far as it likes.",
    A: null,
    eps: 0.2,
    points: false,
    readout: "L = r · A",
  },
  {
    label: "A good action (A > 0)",
    narration:
      "With A = +2 the clipped objective follows r·A up to r = 1 + ε = 1.2 and then goes flat: no reward for making a good action more than 20% more likely in this update.",
    A: 2,
    eps: 0.2,
    points: false,
    readout: "A = +2: min(r·A, clip(r, 0.8, 1.2)·A)",
  },
  {
    label: "A bad action (A < 0)",
    narration:
      "With A = −1 it is flat below r = 1 − ε = 0.8: no reward for pushing a bad action's probability down by more than 20%. Above, the penalty grows without limit, so a bad action that became more likely is always pushed back.",
    A: -1,
    eps: 0.2,
    points: false,
    readout: "A = −1: min(r·A, clip(r, 0.8, 1.2)·A)",
  },
  {
    label: "The worked cases",
    narration: `Lesson 57's cases: ${caseText.slice(0, 4).join("; ")}. Where the clip binds, the gradient is exactly 0.`,
    A: 2,
    eps: 0.2,
    points: true,
    readout: caseText.slice(0, 2).join(" · "),
  },
  {
    label: "Smaller ε",
    narration:
      "With ε = 0.05 the flat part starts at r = 1.05: every update moves the policy only a little. Safe, but slow; ε = 0.2 is the usual default.",
    A: 2,
    eps: 0.05,
    points: false,
    readout: "ε = 0.05: flat beyond r = 1.05",
  },
]

function PpoScene() {
  const { step } = useViz()
  const f = PC_FRAMES[step]!
  const X = (r: number) => 40 + r * 165
  const Y = (v: number) => 150 - v * 32
  const rs = Array.from({ length: 201 }, (_, i) => i / 100)
  const line = (A: number, clipped: boolean) =>
    rs.map((r) => `${X(r)},${Y(clipped ? clippedObjective(r, A, f.eps) : r * A)}`).join(" ")
  const As = f.A === null ? [2, -1] : [f.A]
  return (
    <div className="space-y-2 p-4">
      <Readout text={f.readout} />
      <Svg label={f.narration} h={250}>
        <line x1={X(0)} y1={Y(0)} x2={X(2)} y2={Y(0)} stroke="var(--rule)" />
        <line x1={X(0)} y1={Y(4.4)} x2={X(0)} y2={Y(-2.6)} stroke="var(--rule)" />
        {[0.5, 1, 1.5, 2].map((r) => (
          <text
            key={r}
            x={X(r)}
            y={Y(0) + 14}
            fontSize={10}
            textAnchor="middle"
            fill="var(--muted)"
          >
            {r}
          </text>
        ))}
        <text x={X(2)} y={Y(0) - 6} fontSize={10} textAnchor="end" fill="var(--muted)">
          ratio r
        </text>
        <rect
          x={X(1 - f.eps)}
          y={Y(4.4)}
          width={X(1 + f.eps) - X(1 - f.eps)}
          height={Y(-2.6) - Y(4.4)}
          fill="var(--easy)"
          fillOpacity={0.1}
        />
        <text x={X(1)} y={Y(4.4) + 10} fontSize={10} textAnchor="middle" fill="var(--muted)">
          [1 − ε, 1 + ε]
        </text>
        {As.map((A) => (
          <g key={A}>
            <polyline
              points={line(A, false)}
              fill="none"
              stroke="var(--muted)"
              strokeDasharray="4 3"
            />
            {f.A !== null && (
              <polyline
                points={line(A, true)}
                fill="none"
                stroke={A > 0 ? "var(--accent)" : "var(--hard)"}
                strokeWidth={2.5}
              />
            )}
            <text x={X(2) - 4} y={Y(2 * A) + 16} fontSize={10} textAnchor="end" fill="var(--ink)">
              r·A, A = {A > 0 ? "+" : ""}
              {A}
            </text>
          </g>
        ))}
        {f.points &&
          PPO_CASES.filter(([, A]) => A === f.A).map(([r, A]) => (
            <g key={r}>
              <circle
                cx={X(r)}
                cy={Y(clippedObjective(r, A))}
                r={5}
                fill={clippedGradient(r, A) === 0 ? "var(--hard)" : "var(--easy)"}
                stroke="var(--ink)"
              />
              <text
                x={X(r)}
                y={Y(clippedObjective(r, A)) - 9}
                fontSize={10}
                textAnchor="middle"
                fill="var(--ink)"
              >
                {clippedObjective(r, A).toFixed(2)}
              </text>
            </g>
          ))}
      </Svg>
    </div>
  )
}

export function PpoClipViz() {
  return (
    <VizFrame
      title="PPO's clipped objective"
      caption="The objective as a function of the probability ratio r. Dashed: the unclipped r·A. Solid: PPO's min with the clipped version, which goes flat (zero gradient) once the policy has moved far enough in the direction the advantage favours."
      steps={PC_FRAMES}
      intervalMs={3800}
    >
      <PpoScene />
    </VizFrame>
  )
}
