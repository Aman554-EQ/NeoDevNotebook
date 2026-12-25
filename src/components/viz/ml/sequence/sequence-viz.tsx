"use client"

import { VizFrame, useViz, type VizStep } from "../../_shared/viz-frame"
import {
  ALIGN_INPUT,
  ALIGN_OUTPUT,
  ALIGNMENT,
  alignmentPeaks,
  attention,
  ATT_V,
  cellHighway,
  FAMILIES,
  FORGET_BIASES,
  LSTM_C_PREV,
  LSTM_PRE,
  lstmStep,
  maskAllows,
  RNN_WH,
  RNN_WX,
  RNN_X,
  rnnGradients,
  rnnStates,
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

const f4 = (v: number) => v.toFixed(4)

// ---------------------------------------------------------------- lesson 46: RnnUnrollViz

const H3 = rnnStates()
const G3 = rnnGradients(H3) // ∂h3/∂h3, ∂h3/∂h2, ∂h3/∂h1
const LONG = rnnStates([1, ...Array.from({ length: 20 }, () => 0)])
const G_LONG = rnnGradients(LONG).at(-1)!

type RuFrame = VizStep & { shown: number; back: number; readout: string }
const RU_FRAMES: RuFrame[] = [
  {
    label: "Unrolled",
    narration: `One cell, drawn once per time step. Every copy uses the same three numbers: w_x = ${RNN_WX}, w_h = ${RNN_WH}, b = 0. The inputs are x = (${RNN_X.join(", ")}).`,
    shown: 0,
    back: 0,
    readout: "h_t = tanh(w_x·x_t + w_h·h_{t−1}), h_0 = 0",
  },
  ...[1, 2, 3].map((t) => ({
    label: `Forward, step ${t}`,
    narration:
      t === 1
        ? `h_1 = tanh(0.5 · 1) = ${f4(H3[0]!)}. The input is written into the state.`
        : `h_${t} = tanh(0.8 · ${f4(H3[t - 2]!)}) = ${f4(H3[t - 1]!)}. No new input: the state only carries, and fades, what it had.`,
    shown: t,
    back: 0,
    readout: `h_${t} = ${f4(H3[t - 1]!)}`,
  })),
  {
    label: "Backward, one step",
    narration: `Going back one step multiplies the gradient by w_h(1 − h_3²) = 0.8 · ${f4(1 - H3[2]! ** 2)} = ${f4(G3[1]!)}.`,
    shown: 3,
    back: 1,
    readout: `∂h_3/∂h_2 = ${f4(G3[1]!)}`,
  },
  {
    label: "Backward, two steps",
    narration: `Another step back multiplies again: ∂h_3/∂h_1 = ${f4(G3[1]!)} · ${f4(G3[2]! / G3[1]!)} = ${f4(G3[2]!)}. The first input's influence, as seen by the gradient, has already halved.`,
    shown: 3,
    back: 2,
    readout: `∂h_3/∂h_1 = ${f4(G3[2]!)}`,
  },
  {
    label: "20 steps",
    narration: `On a chain of 21 steps with the same weights, the product of 20 such factors is ${G_LONG.toExponential(1)}, below the bound 0.8²⁰ ≈ 0.012: the gradient from the end barely reaches the start. That's the vanishing gradient.`,
    shown: 3,
    back: 3,
    readout: `∂h_21/∂h_1 = ${G_LONG.toExponential(1)} ≤ 0.8²⁰ = ${(0.8 ** 20).toFixed(3)}`,
  },
]

function RnnScene() {
  const { step } = useViz()
  const f = RU_FRAMES[step]!
  const xs = [70, 200, 330]
  return (
    <div className="space-y-2 p-4">
      <Readout text={f.readout} />
      <Svg label={f.narration} h={210}>
        <defs>
          <marker
            id="ru-arrow"
            viewBox="0 0 10 10"
            refX="9"
            refY="5"
            markerWidth="6"
            markerHeight="6"
            orient="auto"
          >
            <path d="M0,0 L10,5 L0,10 z" fill="var(--muted)" />
          </marker>
        </defs>
        {xs.map((x, t) => (
          <g key={t}>
            <rect
              x={x - 42}
              y={70}
              width={84}
              height={56}
              rx={10}
              fill={t < f.shown ? "var(--accent)" : "var(--surface-2)"}
              fillOpacity={t < f.shown ? 0.18 : 1}
              stroke="var(--rule)"
            />
            <text x={x} y={93} fontSize={12} textAnchor="middle" fill="var(--muted)">
              cell
            </text>
            <text x={x} y={113} fontSize={13} textAnchor="middle" fill="var(--ink)">
              {t < f.shown ? `h${t + 1} = ${H3[t]!.toFixed(4)}` : `h${t + 1}`}
            </text>
            <text x={x} y={170} fontSize={12} textAnchor="middle" fill="var(--ink)">
              x{t + 1} = {RNN_X[t]}
            </text>
            <line
              x1={x}
              y1={155}
              x2={x}
              y2={130}
              stroke="var(--muted)"
              markerEnd="url(#ru-arrow)"
            />
            {t < 2 && (
              <line
                x1={x + 44}
                y1={98}
                x2={xs[t + 1]! - 46}
                y2={98}
                stroke="var(--muted)"
                markerEnd="url(#ru-arrow)"
              />
            )}
            {f.back > 0 && t >= 2 - Math.min(f.back, 2) && (
              <text x={x} y={50} fontSize={12} textAnchor="middle" fill="var(--hard)">
                ∂h3/∂h{t + 1} = {G3[2 - t]!.toFixed(4)}
              </text>
            )}
          </g>
        ))}
        <text x={14} y={102} fontSize={11} fill="var(--muted)">
          h0=0
        </text>
        {f.back === 3 && (
          <text x={200} y={22} fontSize={12} textAnchor="middle" fill="var(--hard)">
            × 18 more factors → {G_LONG.toExponential(1)}
          </text>
        )}
      </Svg>
    </div>
  )
}

export function RnnUnrollViz() {
  return (
    <VizFrame
      title="An RNN, unrolled: forward and backward"
      caption="Lesson 46's one-unit RNN over three steps. Forward, the same weights update the hidden state; backward, every step multiplies the gradient by w_h(1 − h²) < 1, so it shrinks exponentially with distance."
      steps={RU_FRAMES}
      intervalMs={3200}
    >
      <RnnScene />
    </VizFrame>
  )
}

// ---------------------------------------------------------------- lesson 47: LstmGatesViz

const L = lstmStep()
type LgFrame = VizStep & { stage: number; readout: string }
const LG_FRAMES: LgFrame[] = [
  {
    label: "Pre-activations",
    narration: `From x_t and h_{t−1}, four linear functions: forget ${LSTM_PRE.f}, input ${LSTM_PRE.i}, candidate ${LSTM_PRE.g}, output ${LSTM_PRE.o}. The old cell state is c = ${LSTM_C_PREV}.`,
    stage: 0,
    readout: `a_f = ${LSTM_PRE.f}, a_i = ${LSTM_PRE.i}, a_g = ${LSTM_PRE.g}, a_o = ${LSTM_PRE.o}, c_{t−1} = ${LSTM_C_PREV}`,
  },
  {
    label: "Forget gate",
    narration: `f = σ(2) = ${f4(L.f)}: keep 88% of the old cell state. This is the only multiplication on the path from c_{t−1} to c_t.`,
    stage: 1,
    readout: `f = σ(${LSTM_PRE.f}) = ${f4(L.f)}`,
  },
  {
    label: "Input gate and candidate",
    narration: `The candidate g = tanh(1) = ${f4(L.g)} is what could be written; the input gate i = σ(0) = ${f4(L.i)} lets half of it in.`,
    stage: 2,
    readout: `i = ${f4(L.i)}, g = ${f4(L.g)}, i·g = ${f4(L.i * L.g)}`,
  },
  {
    label: "New cell state",
    narration: `c_t = f·c_{t−1} + i·g = ${f4(L.f)} + ${f4(L.i * L.g)} = ${f4(L.c)}: a weighted sum, not a squashed matrix product. The gradient along this line is multiplied only by f.`,
    stage: 3,
    readout: `c_t = ${f4(L.c)} · ∂c_t/∂c_{t−1} = f = ${f4(L.f)}`,
  },
  {
    label: "Output",
    narration: `The output gate o = σ(1) = ${f4(L.o)} decides how much of tanh(c_t) = ${f4(Math.tanh(L.c))} is shown: h_t = ${f4(L.h)}.`,
    stage: 4,
    readout: `h_t = o·tanh(c_t) = ${f4(L.h)}`,
  },
  {
    label: "Over 50 steps",
    narration: `After 50 steps the gradient along the cell state is f⁵⁰: ${FORGET_BIASES.map((b) => `bias ${b} → ${cellHighway(b).toExponential(1)}`).join(", ")}. Only forget gates near 1 make a highway, hence a forget-gate bias of 1 or more.`,
    stage: 5,
    readout: FORGET_BIASES.map((b) => `σ(${b})⁵⁰ = ${cellHighway(b).toExponential(1)}`).join(" · "),
  },
]

function LstmScene() {
  const { step } = useViz()
  const f = LG_FRAMES[step]!
  const on = (s: number) => f.stage >= s
  const gate = (x: number, y: number, label: string, value: string, active: boolean) => (
    <g>
      <rect
        x={x - 34}
        y={y - 18}
        width={68}
        height={36}
        rx={8}
        fill={active ? "var(--accent)" : "var(--surface-2)"}
        fillOpacity={active ? 0.2 : 1}
        stroke="var(--rule)"
      />
      <text x={x} y={y - 3} fontSize={11} textAnchor="middle" fill="var(--muted)">
        {label}
      </text>
      <text x={x} y={y + 12} fontSize={12} textAnchor="middle" fill="var(--ink)">
        {active ? value : "·"}
      </text>
    </g>
  )
  if (f.stage === 5)
    return (
      <div className="space-y-2 p-4">
        <Readout text={f.readout} />
        <Svg label={f.narration} h={200}>
          {FORGET_BIASES.map((b, k) => {
            const v = cellHighway(b)
            const width = Math.max(2, ((Math.log10(v) + 16) / 16) * 250)
            return (
              <g key={b}>
                <text x={10} y={40 + k * 40} fontSize={12} fill="var(--ink)">
                  f = {(1 / (1 + Math.exp(-b))).toFixed(2)}
                </text>
                <rect
                  x={90}
                  y={26 + k * 40}
                  width={width}
                  height={20}
                  rx={4}
                  fill="var(--accent)"
                  fillOpacity={0.6}
                />
                <text x={96 + width} y={41 + k * 40} fontSize={12} fill="var(--ink)">
                  {v.toExponential(1)}
                </text>
              </g>
            )
          })}
          <text x={90} y={190} fontSize={10} fill="var(--muted)">
            gradient after 50 steps (log scale, 10⁻¹⁶ to 1)
          </text>
        </Svg>
      </div>
    )
  return (
    <div className="space-y-2 p-4">
      <Readout text={f.readout} />
      <Svg label={f.narration} h={230}>
        <line x1={20} y1={40} x2={380} y2={40} stroke="var(--easy)" strokeWidth={3} />
        <text x={20} y={30} fontSize={11} fill="var(--muted)">
          c_t−1 = {LSTM_C_PREV}
        </text>
        <text x={380} y={30} fontSize={11} textAnchor="end" fill="var(--ink)">
          {on(3) ? `c_t = ${f4(L.c)}` : "c_t"}
        </text>
        <circle cx={120} cy={40} r={12} fill="var(--surface)" stroke="var(--ink)" />
        <text x={120} y={45} fontSize={14} textAnchor="middle" fill="var(--ink)">
          ×
        </text>
        <circle cx={240} cy={40} r={12} fill="var(--surface)" stroke="var(--ink)" />
        <text x={240} y={45} fontSize={14} textAnchor="middle" fill="var(--ink)">
          +
        </text>
        <line x1={120} y1={100} x2={120} y2={53} stroke="var(--muted)" />
        <line x1={240} y1={100} x2={240} y2={53} stroke="var(--muted)" />
        {gate(120, 120, "forget f", f4(L.f), on(1))}
        {gate(205, 120, "input i", f4(L.i), on(2))}
        {gate(285, 120, "candidate g", f4(L.g), on(2))}
        {gate(350, 190, "output o", f4(L.o), on(4))}
        <line x1={205} y1={102} x2={240} y2={70} stroke="var(--muted)" />
        <line x1={285} y1={102} x2={240} y2={70} stroke="var(--muted)" />
        <line x1={350} y1={40} x2={350} y2={172} stroke="var(--muted)" strokeDasharray="3 3" />
        <text x={250} y={196} fontSize={12} textAnchor="end" fill="var(--ink)">
          {on(4) ? `h_t = o·tanh(c_t) = ${f4(L.h)}` : "h_t"}
        </text>
        <text x={20} y={165} fontSize={11} fill="var(--muted)">
          from x_t, h_t−1
        </text>
      </Svg>
    </div>
  )
}

export function LstmGatesViz() {
  return (
    <VizFrame
      title="One LSTM step"
      caption="Lesson 47's worked example. The cell state runs along the top, touched only by the forget gate's multiplication and the input's addition; that is the path along which gradients survive."
      steps={LG_FRAMES}
      intervalMs={3400}
    >
      <LstmScene />
    </VizFrame>
  )
}

// ---------------------------------------------------------------- lesson 49: AlignmentHeatmapViz

const PEAKS = alignmentPeaks()
type AhFrame = VizStep & { row: number | null; readout: string }
const AH_FRAMES: AhFrame[] = [
  {
    label: "All output steps",
    narration: `The attention weights for reversing ${ALIGN_INPUT} into ${ALIGN_OUTPUT}: one row per output step (the last writes EOS), one column per input digit. The bright cells run along the anti-diagonal.`,
    row: null,
    readout: `input ${ALIGN_INPUT} → output ${ALIGN_OUTPUT} + EOS`,
  },
  {
    label: "Output 1",
    narration: `To write its first digit (${ALIGN_OUTPUT[0]}), the decoder puts weight ${ALIGNMENT[0]![9]!.toFixed(2)} on input position 10, the last digit.`,
    row: 0,
    readout: `output 1 looks at position ${PEAKS[0]}`,
  },
  {
    label: "Output 2",
    narration: `The second digit (${ALIGN_OUTPUT[1]}) is input digit 9, but the decoder still looks at position 10. Attention is computed from the previous decoder state, and the encoder state at position 10 also carries digit 9.`,
    row: 1,
    readout: `output 2 looks at position ${PEAKS[1]}`,
  },
  {
    label: "Output 6",
    narration: `From then on, each step looks one position to the right of the digit it writes: output 6 (input digit 5) puts ${ALIGNMENT[5]![5]!.toFixed(2)} on position 6.`,
    row: 5,
    readout: `output 6 looks at position ${PEAKS[5]}`,
  },
  {
    label: "EOS",
    narration: `The EOS row spreads its weight over the start of the input (${ALIGNMENT[10]!
      .slice(0, 3)
      .map((v) => v.toFixed(2))
      .join(
        ", ",
      )}): the end is reached when the beginning has been read. An alignment is what the model found useful.`,
    row: 10,
    readout: `EOS row: ${ALIGNMENT[10]!
      .slice(0, 3)
      .map((v) => v.toFixed(2))
      .join(" ")} …`,
  },
]

function AlignmentScene() {
  const { step } = useViz()
  const f = AH_FRAMES[step]!
  const size = 17
  const x0 = 60
  const y0 = 26
  return (
    <div className="space-y-2 p-4">
      <Readout text={f.readout} />
      <Svg label={f.narration} w={300} h={240}>
        {ALIGNMENT.map((row, i) =>
          row.map((v, j) => (
            <rect
              key={`${i}-${j}`}
              x={x0 + j * size}
              y={y0 + i * size}
              width={size - 1}
              height={size - 1}
              fill="var(--accent)"
              fillOpacity={0.06 + 0.9 * v}
              stroke={f.row === i ? "var(--hard)" : "none"}
              strokeWidth={f.row === i ? 1.5 : 0}
            />
          )),
        )}
        {ALIGN_INPUT.split("").map((d, j) => (
          <text
            key={j}
            x={x0 + j * size + size / 2}
            y={y0 - 6}
            fontSize={10}
            textAnchor="middle"
            fill="var(--ink)"
          >
            {d}
          </text>
        ))}
        {[...ALIGN_OUTPUT.split(""), "EOS"].map((d, i) => (
          <text
            key={i}
            x={x0 - 6}
            y={y0 + i * size + 12}
            fontSize={10}
            textAnchor="end"
            fill="var(--ink)"
          >
            {d}
          </text>
        ))}
        <text
          x={x0 + 85}
          y={y0 + 11 * size + 14}
          fontSize={10}
          textAnchor="middle"
          fill="var(--muted)"
        >
          input digit
        </text>
        <text
          x={14}
          y={y0 + 5 * size}
          fontSize={10}
          fill="var(--muted)"
          transform={`rotate(-90 14 ${y0 + 5 * size})`}
        >
          output
        </text>
      </Svg>
    </div>
  )
}

export function AlignmentHeatmapViz() {
  return (
    <VizFrame
      title="Where the decoder looks"
      caption="Attention weights of lesson 49's model reversing a 10-digit sequence: rows are output steps, columns input positions, darker means more weight. The model learned this alignment from the loss alone."
      steps={AH_FRAMES}
      intervalMs={3400}
    >
      <AlignmentScene />
    </VizFrame>
  )
}

// ---------------------------------------------------------------- lesson 50: AttentionBasicViz

const ATT = attention(false)
const ATT_CAUSAL = attention(true)
type AbFrame = VizStep & {
  matrix: "raw" | "scaled" | "weights" | "causal" | "out"
  readout: string
}
const AB_FRAMES: AbFrame[] = [
  {
    label: "Scores",
    narration:
      "Each query is compared with every key by a dot product: a 3×3 table. Token 3's query (1, 1) matches key 1 best, with a score of 2.",
    matrix: "raw",
    readout: "S = QKᵀ",
  },
  {
    label: "Scale",
    narration:
      "Divide by √d_k = √2 so the scores' spread doesn't grow with the width. With d_k = 512 the raw scores would spread over tens of units and the softmax would saturate.",
    matrix: "scaled",
    readout: "S / √d_k, d_k = 2",
  },
  {
    label: "Softmax",
    narration: `Each row becomes weights that sum to 1. Token 3 gives ${ATT.weights[2]!.map((w) => w.toFixed(4)).join(", ")} to tokens 1, 2, 3.`,
    matrix: "weights",
    readout: "A = softmax(S / √d_k), row by row",
  },
  {
    label: "Causal mask",
    narration:
      "In a decoder, token i may not see tokens after it: the upper triangle is set to −∞ before the softmax. Token 1 now attends only to itself, token 2 equally to tokens 1 and 2; token 3's row is unchanged.",
    matrix: "causal",
    readout: "masked: −∞ above the diagonal",
  },
  {
    label: "Outputs",
    narration: `Each output is its row of weights times the values. With the causal mask: ${ATT_CAUSAL.out.map((o) => `(${o.map((v) => v.toFixed(2)).join(", ")})`).join(", ")}. Token 1's output is exactly its own value.`,
    matrix: "out",
    readout: "output = A V",
  },
]

function AttentionScene() {
  const { step } = useViz()
  const f = AB_FRAMES[step]!
  const M =
    f.matrix === "raw"
      ? ATT.raw
      : f.matrix === "scaled"
        ? ATT.scaled
        : f.matrix === "weights"
          ? ATT.weights
          : ATT_CAUSAL.weights
  const size = 54
  const x0 = 70
  const y0 = 34
  const isWeights = f.matrix === "weights" || f.matrix === "causal" || f.matrix === "out"
  return (
    <div className="space-y-2 p-4">
      <Readout text={f.readout} />
      <Svg label={f.narration} h={230}>
        <text x={x0 + 1.5 * size} y={y0 - 12} fontSize={11} textAnchor="middle" fill="var(--muted)">
          keys 1 · 2 · 3
        </text>
        {M.map((row, i) => (
          <g key={i}>
            <text
              x={x0 - 10}
              y={y0 + i * size + 32}
              fontSize={11}
              textAnchor="end"
              fill="var(--muted)"
            >
              q{i + 1}
            </text>
            {row.map((v, j) => {
              const masked =
                f.matrix !== "raw" && f.matrix !== "scaled" && f.matrix !== "weights" && j > i
              return (
                <g key={j}>
                  <rect
                    x={x0 + j * size}
                    y={y0 + i * size}
                    width={size - 3}
                    height={size - 3}
                    rx={6}
                    fill={masked ? "var(--muted)" : "var(--accent)"}
                    fillOpacity={masked ? 0.15 : isWeights ? 0.1 + 0.8 * v : 0.1 + 0.25 * v}
                    stroke="var(--rule)"
                  />
                  <text
                    x={x0 + j * size + 25}
                    y={y0 + i * size + 31}
                    fontSize={12}
                    textAnchor="middle"
                    fill="var(--ink)"
                  >
                    {masked ? "−∞" : isWeights ? v.toFixed(3) : v.toFixed(3).replace(/\.?0+$/, "")}
                  </text>
                </g>
              )
            })}
          </g>
        ))}
        {f.matrix === "out" &&
          ATT_CAUSAL.out.map((o, i) => (
            <text
              key={i}
              x={x0 + 3 * size + 16}
              y={y0 + i * size + 31}
              fontSize={12}
              fill="var(--ink)"
            >
              → ({o.map((v) => v.toFixed(2)).join(", ")})
            </text>
          ))}
        {f.matrix === "out" && (
          <text x={x0 + 3 * size + 16} y={y0 - 12} fontSize={11} fill="var(--muted)">
            V = {ATT_V.map((v) => `(${v.join(",")})`).join(" ")}
          </text>
        )}
      </Svg>
    </div>
  )
}

export function AttentionBasicViz() {
  return (
    <VizFrame
      title="Scaled dot-product attention, step by step"
      caption="Lesson 50's worked example: three tokens, d_k = 2. Scores, scaling, softmax, the causal mask, and the weighted sum of values that each token receives."
      steps={AB_FRAMES}
      intervalMs={3400}
    >
      <AttentionScene />
    </VizFrame>
  )
}

// ---------------------------------------------------------------- lesson 51: FamilyTreeViz

type FtFrame = VizStep & { hot: "encoder" | "decoder" | "encdec" | "all" }
const FT_FRAMES: FtFrame[] = [
  ...FAMILIES.map((fam) => ({
    label: fam.name,
    narration: `${fam.name} (${fam.examples}): pre-trained with ${fam.objective}. ${
      fam.key === "encoder"
        ? "Every token attends to every other: the full mask."
        : fam.key === "decoder"
          ? "Each token attends only to earlier tokens: the lower-triangular mask."
          : "A bidirectional encoder reads the input; a causal decoder writes the output and cross-attends to every encoder position."
    } The lesson's ${fam.model} has ${fam.params} parameters.`,
    hot: fam.key,
  })),
  {
    label: "Which for what",
    narration: `Encoder-only for ${FAMILIES[0].uses}; decoder-only for ${FAMILIES[1].uses}; encoder–decoder for ${FAMILIES[2].uses}.`,
    hot: "all",
  },
]

function Mask({
  x,
  y,
  kind,
  n = 4,
  cell = 12,
}: {
  x: number
  y: number
  kind: "full" | "causal"
  n?: number
  cell?: number
}) {
  return (
    <g>
      {Array.from({ length: n * n }, (_, k) => {
        const i = Math.floor(k / n)
        const j = k % n
        return (
          <rect
            key={k}
            x={x + j * cell}
            y={y + i * cell}
            width={cell - 2}
            height={cell - 2}
            fill={maskAllows(kind, i, j) ? "var(--accent)" : "var(--muted)"}
            fillOpacity={maskAllows(kind, i, j) ? 0.75 : 0.15}
          />
        )
      })}
    </g>
  )
}

function FamilyScene() {
  const { step } = useViz()
  const f = FT_FRAMES[step]!
  const cols = [70, 200, 330]
  return (
    <div className="space-y-2 p-4">
      <Readout
        text={
          f.hot === "all"
            ? "pick the family by the task"
            : FAMILIES.find((x) => x.key === f.hot)!.objective
        }
      />
      <Svg label={f.narration} h={250}>
        {FAMILIES.map((fam, k) => {
          const hot = f.hot === "all" || f.hot === fam.key
          const x = cols[k]!
          return (
            <g key={fam.key} opacity={hot ? 1 : 0.35}>
              <rect
                x={x - 60}
                y={8}
                width={120}
                height={232}
                rx={10}
                fill="var(--surface-2)"
                stroke={hot ? "var(--accent)" : "var(--rule)"}
              />
              <text
                x={x}
                y={30}
                fontSize={12}
                fontWeight={600}
                textAnchor="middle"
                fill="var(--ink)"
              >
                {fam.name}
              </text>
              <text x={x} y={46} fontSize={10} textAnchor="middle" fill="var(--muted)">
                {fam.model} · {fam.params}
              </text>
              {fam.key === "encdec" ? (
                <>
                  <Mask x={x - 50} y={64} kind="full" cell={11} />
                  <Mask x={x + 6} y={64} kind="causal" cell={11} />
                  <text x={x - 28} y={124} fontSize={9} textAnchor="middle" fill="var(--muted)">
                    encoder
                  </text>
                  <text x={x + 28} y={124} fontSize={9} textAnchor="middle" fill="var(--muted)">
                    decoder
                  </text>
                </>
              ) : (
                <>
                  <Mask x={x - 24} y={64} kind={fam.key === "encoder" ? "full" : "causal"} />
                  <text x={x} y={124} fontSize={9} textAnchor="middle" fill="var(--muted)">
                    {fam.key === "encoder" ? "full attention" : "causal attention"}
                  </text>
                </>
              )}
              <text x={x} y={152} fontSize={10} textAnchor="middle" fill="var(--ink)">
                {fam.objective}
              </text>
              {fam.uses.split(", ").map((u, i) => (
                <text
                  key={u}
                  x={x}
                  y={182 + i * 15}
                  fontSize={10}
                  textAnchor="middle"
                  fill="var(--muted)"
                >
                  {u}
                </text>
              ))}
            </g>
          )
        })}
      </Svg>
    </div>
  )
}

export function FamilyTreeViz() {
  return (
    <VizFrame
      title="Three transformer families"
      caption="The attention mask, the pre-training objective and the typical tasks of encoder-only, decoder-only and encoder–decoder transformers, with the three models lesson 51 runs."
      steps={FT_FRAMES}
      intervalMs={3600}
    >
      <FamilyScene />
    </VizFrame>
  )
}
