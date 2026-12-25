"use client"

import { VizFrame, useViz, type VizStep } from "../../_shared/viz-frame"
import {
  ACTIVATIONS,
  autogradExample,
  backward221,
  BATCH,
  CURVES,
  DEPTH_SETUPS,
  dropoutMasks,
  EPOCHS,
  invertedDropout,
  NET,
  RESNET18,
  RESNET18_TOTAL,
  sigmoid,
  signalAfter,
} from "./model"

const f2 = (v: number) => v.toFixed(2)
const f3 = (v: number) => v.toFixed(3)
const f4 = (v: number) => v.toFixed(4)
const sgn4 = (v: number) => (v >= 0 ? "+" : "−") + Math.abs(v).toFixed(4)
const int = (v: number) => v.toLocaleString("en-US")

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

// ---------------------------------------------------------------- lesson 32: ActivationGalleryViz

const Z0 = -0.2
const ACT_STEPS: VizStep[] = [
  ...ACTIVATIONS.map((a) => ({
    label: a.name,
    narration: `Output range ${a.range}. ${a.note} At z = −0.2 (the worked example): value ${sgn4(a.f(Z0))}, slope ${f4(a.df(Z0))}.`,
  })),
  {
    label: "Slopes at z = 3",
    narration: `Compare the slopes far from 0, at z = 3: sigmoid ${f4(ACTIVATIONS[0]!.df(3))}, tanh ${f4(ACTIVATIONS[1]!.df(3))}, ReLU ${f4(ACTIVATIONS[2]!.df(3))}, GELU ${f4(ACTIVATIONS[4]!.df(3))}. A gradient passing through 10 saturated sigmoid units is multiplied by 0.045 ten times; through active ReLUs, by 1.`,
  },
]

function ActivationScene() {
  const { step } = useViz()
  const all = step === ACTIVATIONS.length
  const shown = all
    ? [ACTIVATIONS[0]!, ACTIVATIONS[1]!, ACTIVATIONS[2]!, ACTIVATIONS[4]!]
    : [ACTIVATIONS[step]!]
  const px = (z: number) => 30 + ((z + 4) / 8) * 350
  const py = (v: number) => 200 - ((v + 1.2) / 4.4) * 185
  const zs = Array.from({ length: 161 }, (_, i) => -4 + i * 0.05)
  const tones = ["var(--accent)", "var(--medium)", "var(--easy)", "var(--intuition)"]
  const path = (g: (z: number) => number) =>
    zs
      .map(
        (z, i) =>
          `${i ? "L" : "M"}${px(z).toFixed(1)} ${py(Math.max(-1.6, Math.min(3.6, g(z)))).toFixed(1)}`,
      )
      .join(" ")
  return (
    <div className="space-y-2 p-4">
      <Svg label={ACT_STEPS[step]!.narration} h={226}>
        <defs>
          <clipPath id="activation-clip">
            <rect x={30} y={10} width={352} height={196} />
          </clipPath>
        </defs>
        <line x1={30} x2={380} y1={py(0)} y2={py(0)} stroke="var(--muted)" />
        <line x1={px(0)} x2={px(0)} y1={12} y2={205} stroke="var(--muted)" />
        {[-4, -2, 2, 4].map((z) => (
          <text
            key={z}
            x={px(z)}
            y={py(0) + 14}
            fontSize={10}
            textAnchor="middle"
            fill="var(--muted)"
          >
            {z}
          </text>
        ))}
        {[1, 2, 3].map((v) => (
          <text
            key={v}
            x={px(0) - 6}
            y={py(v) + 4}
            fontSize={10}
            textAnchor="end"
            fill="var(--muted)"
          >
            {v}
          </text>
        ))}
        {shown.map((a, i) => (
          <g key={a.name} clipPath="url(#activation-clip)">
            <path
              d={path(a.f)}
              fill="none"
              stroke={all ? tones[i] : "var(--accent)"}
              strokeWidth={2.6}
            />
            <path
              d={path(a.df)}
              fill="none"
              stroke={all ? tones[i] : "var(--medium)"}
              strokeWidth={1.8}
              strokeDasharray="5 4"
            />
            {all && (
              <circle
                cx={px(3)}
                cy={py(a.df(3))}
                r={4}
                fill={tones[i]}
                stroke="var(--ink)"
                strokeWidth={0.6}
              />
            )}
          </g>
        ))}
        {!all && <circle cx={px(Z0)} cy={py(shown[0]!.f(Z0))} r={4} fill="var(--hard)" />}
        <text x={372} y={py(0) - 6} fontSize={11} textAnchor="end" fill="var(--ink)">
          z
        </text>
      </Svg>
      <p className="flex flex-wrap justify-center gap-x-4 gap-y-1 font-mono text-xs sm:text-sm">
        {all ? (
          shown.map((a, i) => (
            <span key={a.name} style={{ color: tones[i] }}>
              {a.name}: slope at 3 = {f3(a.df(3))}
            </span>
          ))
        ) : (
          <>
            <span className="text-accent">— g(z)</span>
            <span className="text-medium">- - g′(z)</span>
            <span>range {shown[0]!.range}</span>
          </>
        )}
      </p>
    </div>
  )
}

export function ActivationGalleryViz() {
  return (
    <VizFrame
      title="Activation functions and their slopes"
      caption="Solid: the activation g(z). Dashed: its derivative g′(z), the factor every gradient is multiplied by when it passes back through the unit. Flat regions mean tiny gradients."
      steps={ACT_STEPS}
      intervalMs={3600}
    >
      <ActivationScene />
    </VizFrame>
  )
}

// ---------------------------------------------------------------- lesson 33: AutogradGraphViz

const AG = autogradExample()
type AgNode = { id: string; x: number; y: number; label: string; leaf?: boolean }
const AG_NODES: AgNode[] = [
  { id: "w", x: 40, y: 50, label: "w", leaf: true },
  { id: "x", x: 40, y: 130, label: "x" },
  { id: "mul", x: 130, y: 90, label: "×" },
  { id: "b", x: 130, y: 190, label: "b", leaf: true },
  { id: "add", x: 215, y: 130, label: "+" },
  { id: "t", x: 215, y: 210, label: "t" },
  { id: "sub", x: 290, y: 160, label: "−" },
  { id: "sq", x: 360, y: 160, label: "²" },
]
const AG_EDGES: [string, string][] = [
  ["w", "mul"],
  ["x", "mul"],
  ["mul", "add"],
  ["b", "add"],
  ["add", "sub"],
  ["t", "sub"],
  ["sub", "sq"],
]
type AgFrame = VizStep & {
  values: Record<string, string>
  grads: Record<string, string>
  hot: string[]
}
const AG_FRAMES: AgFrame[] = [
  {
    label: "The graph",
    narration:
      "ŷ = w·x + b and L = (ŷ − t)². w and b are leaves with requires_grad=True; x and t are data. Each round node is one recorded operation.",
    values: {},
    grads: {},
    hot: [],
  },
  {
    label: "Forward",
    narration: `Forward, left to right: w·x = 2·3 = ${AG.wx}, ŷ = ${AG.wx} + 1 = ${AG.yHat}, e = ŷ − t = ${AG.e}, L = e² = ${AG.L}. Each node keeps what its backward step will need.`,
    values: {
      w: "2",
      x: "3",
      mul: String(AG.wx),
      b: "1",
      add: String(AG.yHat),
      t: "5",
      sub: String(AG.e),
      sq: String(AG.L),
    },
    grads: {},
    hot: ["mul", "add", "sub", "sq"],
  },
  {
    label: "Backward: start",
    narration: `loss.backward() starts at L with ∂L/∂L = 1. The square node's local derivative is 2e = ${AG.dL_de}, so ∂L/∂e = ${AG.dL_de}.`,
    values: {
      w: "2",
      x: "3",
      mul: String(AG.wx),
      b: "1",
      add: String(AG.yHat),
      t: "5",
      sub: String(AG.e),
      sq: String(AG.L),
    },
    grads: { sq: "1", sub: String(AG.dL_de) },
    hot: ["sq", "sub"],
  },
  {
    label: "Through + and −",
    narration: `Subtraction and addition pass the gradient through unchanged (local derivative 1): ∂L/∂ŷ = ${AG.dL_dyHat}, ∂L/∂(w·x) = ${AG.dL_dwx}, and ∂L/∂b = ${AG.dL_db}.`,
    values: {
      w: "2",
      x: "3",
      mul: String(AG.wx),
      b: "1",
      add: String(AG.yHat),
      t: "5",
      sub: String(AG.e),
      sq: String(AG.L),
    },
    grads: {
      sq: "1",
      sub: String(AG.dL_de),
      add: String(AG.dL_dyHat),
      mul: String(AG.dL_dwx),
      b: String(AG.dL_db),
    },
    hot: ["add", "mul", "b"],
  },
  {
    label: "Through ×",
    narration: `The multiply node's local derivative with respect to w is the other input, x = 3: ∂L/∂w = ${AG.dL_dwx} · 3 = ${AG.dL_dw}. Both leaves now hold .grad: w.grad = ${AG.dL_dw}, b.grad = ${AG.dL_db}.`,
    values: {
      w: "2",
      x: "3",
      mul: String(AG.wx),
      b: "1",
      add: String(AG.yHat),
      t: "5",
      sub: String(AG.e),
      sq: String(AG.L),
    },
    grads: {
      sq: "1",
      sub: String(AG.dL_de),
      add: String(AG.dL_dyHat),
      mul: String(AG.dL_dwx),
      b: String(AG.dL_db),
      w: String(AG.dL_dw),
    },
    hot: ["w", "b"],
  },
  {
    label: "optimizer.step()",
    narration: `SGD with lr 0.01: w = 2 − 0.01·${AG.dL_dw} = ${f2(AG.w2)}, b = 1 − 0.01·${AG.dL_db} = ${f2(AG.b2)}. The new loss is ${f2(AG.L2)}, down from ${AG.L}. Before the next backward, zero_grad() clears the .grad values, or they would add up.`,
    values: { w: f2(AG.w2), x: "3", b: f2(AG.b2), t: "5" },
    grads: {},
    hot: ["w", "b"],
  },
]

function AutogradScene() {
  const { step } = useViz()
  const f = AG_FRAMES[step]!
  const at = (id: string) => AG_NODES.find((n) => n.id === id)!
  return (
    <div className="p-4">
      <Svg label={f.narration} h={240}>
        {AG_EDGES.map(([a, b]) => (
          <line
            key={a + b}
            x1={at(a).x}
            y1={at(a).y}
            x2={at(b).x}
            y2={at(b).y}
            stroke={
              Object.keys(f.grads).includes(b) && Object.keys(f.grads).includes(a)
                ? "var(--hard)"
                : "var(--muted)"
            }
            strokeWidth={Object.keys(f.grads).includes(a) ? 2.4 : 1.4}
          />
        ))}
        {AG_NODES.map((n) => {
          const hot = f.hot.includes(n.id)
          return (
            <g key={n.id}>
              {n.leaf || ["x", "t"].includes(n.id) ? (
                <rect
                  x={n.x - 17}
                  y={n.y - 14}
                  width={34}
                  height={28}
                  rx={5}
                  fill={n.leaf ? "var(--surface-2)" : "var(--surface)"}
                  stroke={hot ? "var(--accent)" : "var(--muted)"}
                  strokeWidth={hot ? 2.4 : 1}
                />
              ) : (
                <circle
                  cx={n.x}
                  cy={n.y}
                  r={16}
                  fill="var(--surface)"
                  stroke={hot ? "var(--accent)" : "var(--muted)"}
                  strokeWidth={hot ? 2.4 : 1}
                />
              )}
              <text x={n.x} y={n.y + 5} fontSize={14} textAnchor="middle" fill="var(--ink)">
                {n.label}
              </text>
              {f.values[n.id] !== undefined && (
                <text x={n.x} y={n.y - 21} fontSize={11} textAnchor="middle" fill="var(--accent)">
                  {f.values[n.id]}
                </text>
              )}
              {f.grads[n.id] !== undefined && (
                <text x={n.x} y={n.y + 32} fontSize={11} textAnchor="middle" fill="var(--hard)">
                  ∂ {f.grads[n.id]}
                </text>
              )}
            </g>
          )
        })}
        <text x={386} y={165} fontSize={12} textAnchor="start" fill="var(--ink)">
          L
        </text>
      </Svg>
      <p className="flex flex-wrap justify-center gap-x-4 font-mono text-xs sm:text-sm">
        <span className="text-accent">value (forward)</span>
        <span className="text-hard">∂L/∂node (backward)</span>
      </p>
    </div>
  )
}

export function AutogradGraphViz() {
  return (
    <VizFrame
      title="What autograd records, and what backward() does"
      caption="Forward: each operation computes its value and is recorded as a node. Backward: from L to the leaves, each node multiplies the incoming gradient by its own local derivative."
      steps={AG_FRAMES}
      intervalMs={3800}
    >
      <AutogradScene />
    </VizFrame>
  )
}

// ---------------------------------------------------------------- lesson 34: ForwardPassStepperViz

const relu = (v: number) => Math.max(0, v)
const Z1B = BATCH.map((x) =>
  [0, 1].map((j) => x[0]! * NET.W1[0][j]! + x[1]! * NET.W1[1][j]! + NET.b1[j]!),
)
const A1B = Z1B.map((r) => r.map(relu))
const Z2B = A1B.map((a) => [a[0]! * NET.W2[0] + a[1]! * NET.W2[1] + NET.b2])
const YB = [1, 0, 0, 1]
const PB = Z2B.map((r) => [sigmoid(r[0]!)])
export const FORWARD_BATCH = {
  predictions: PB.map((r) => r[0]!),
  bce: -PB.reduce((s, r, i) => s + (YB[i]! ? Math.log(r[0]!) : Math.log(1 - r[0]!)), 0) / 4,
}
type FpFrame = VizStep & { title: string; shape: string; m: number[][]; op: string }
const FP_FRAMES: FpFrame[] = [
  {
    label: "Input X",
    narration:
      "A batch of 4 examples with 2 features each: X has shape (4, 2). Row 1 is lesson 34's worked example, x = (1, 2).",
    title: "X",
    shape: "(4, 2)",
    m: BATCH.map((r) => [...r]),
    op: "A[0] = X",
  },
  {
    label: "Z1 = X W1 + b1",
    narration:
      "One matrix product computes both hidden units for all 4 examples: (4, 2)·(2, 2) = (4, 2), plus the bias broadcast down the rows. Row 1: (0.5, 0.2).",
    title: "Z1",
    shape: "(4, 2)",
    m: Z1B,
    op: "(4,2)·(2,2) + (2,) → (4,2)",
  },
  {
    label: "A1 = ReLU(Z1)",
    narration:
      "ReLU zeroes every negative entry, element by element; the shape doesn't change. Example 3 has both hidden units switched off.",
    title: "A1",
    shape: "(4, 2)",
    m: A1B,
    op: "ReLU, element-wise",
  },
  {
    label: "Z2 = A1 W2 + b2",
    narration:
      "The output layer: (4, 2)·(2, 1) = (4, 1), one logit per example. Example 3's logit is just the bias 0.05, whatever its input was.",
    title: "Z2",
    shape: "(4, 1)",
    m: Z2B,
    op: "(4,2)·(2,1) + (1,) → (4,1)",
  },
  {
    label: "ŷ = σ(Z2)",
    narration: `The sigmoid turns logits into probabilities: ${FORWARD_BATCH.predictions.map(f4).join(", ")}. Row 1 is the worked example's 0.5671.`,
    title: "ŷ",
    shape: "(4, 1)",
    m: PB,
    op: "sigmoid, element-wise",
  },
  {
    label: "Loss",
    narration: `With labels (1, 0, 0, 1), the mean binary cross-entropy over the batch is ${f4(FORWARD_BATCH.bce)}: one number, the start of the backward pass. The 4 rows stayed 4 rows all the way through; only the columns changed.`,
    title: "ℓ per example",
    shape: "(4,) → mean",
    m: PB.map((r, i) => [-(YB[i]! ? Math.log(r[0]!) : Math.log(1 - r[0]!))]),
    op: `mean = ${f4(FORWARD_BATCH.bce)}`,
  },
]

function ForwardScene() {
  const { step } = useViz()
  const f = FP_FRAMES[step]!
  const cols = f.m[0]!.length
  const cw = 70
  const x0 = 200 - (cols * cw) / 2
  return (
    <div className="space-y-2 p-4">
      <Readout text={f.op} />
      <Svg label={f.narration} h={200}>
        <text x={200} y={22} fontSize={14} textAnchor="middle" fill="var(--ink)">
          {f.title} · shape {f.shape}
        </text>
        {f.m.map((row, i) =>
          row.map((v, j) => (
            <g key={`${i}-${j}`}>
              <rect
                x={x0 + j * cw}
                y={36 + i * 38}
                width={cw - 4}
                height={34}
                rx={4}
                fill={v === 0 && step === 2 ? "var(--surface-2)" : "var(--surface)"}
                stroke={i === 0 ? "var(--accent)" : "var(--rule)"}
                strokeWidth={i === 0 ? 2 : 1}
              />
              <text
                x={x0 + j * cw + (cw - 4) / 2}
                y={58 + i * 38}
                fontSize={13}
                textAnchor="middle"
                fill="var(--ink)"
              >
                {Number.isInteger(v) ? String(v) : f4(v)}
              </text>
            </g>
          )),
        )}
        {f.m.map((_, i) => (
          <text
            key={i}
            x={x0 - 10}
            y={58 + i * 38}
            fontSize={11}
            textAnchor="end"
            fill="var(--muted)"
          >
            ex {i + 1}
          </text>
        ))}
      </Svg>
    </div>
  )
}

export function ForwardPassStepperViz() {
  return (
    <VizFrame
      title="A forward pass, one matrix per layer"
      caption="The same 2-2-1 network as the worked example, run on a batch of 4. Each step is one line of the forward pass; the highlighted first row is the worked example."
      steps={FP_FRAMES}
      intervalMs={3400}
    >
      <ForwardScene />
    </VizFrame>
  )
}

// ---------------------------------------------------------------- lesson 35: BackpropFlowViz

const BP = backward221()
export const BACKPROP = BP
type BpFrame = VizStep & { show: { fwd: number; grads: boolean[] }; hot: string[]; readout: string }
const BP_FRAMES: BpFrame[] = [
  {
    label: "Forward: hidden layer",
    narration: `x = (1, 2) enters. Hidden unit 1: 1·0.1 + 2·0.2 + 0 = ${f2(BP.z1[0]!)}; unit 2: 1·0.3 + 2·(−0.1) + 0.1 = ${f2(BP.z1[1]!)}. Both positive, so ReLU keeps them: a1 = (${f2(BP.a1[0]!)}, ${f2(BP.a1[1]!)}).`,
    show: { fwd: 1, grads: [false, false, false, false] },
    hot: ["h1", "h2"],
    readout: `z1 = (${f2(BP.z1[0]!)}, ${f2(BP.z1[1]!)}) → a1 = (${f2(BP.a1[0]!)}, ${f2(BP.a1[1]!)})`,
  },
  {
    label: "Forward: output and loss",
    narration: `z2 = 0.5·0.6 + 0.2·(−0.4) + 0.05 = ${f2(BP.z2)}, ŷ = σ(${f2(BP.z2)}) = ${f4(BP.yHat)}, and with label y = 1 the loss is −ln ${f4(BP.yHat)} = ${f4(BP.loss)}. Every value is cached.`,
    show: { fwd: 2, grads: [false, false, false, false] },
    hot: ["o"],
    readout: `ŷ = ${f4(BP.yHat)} · L = ${f4(BP.loss)}`,
  },
  {
    label: "Backward: output error",
    narration: `Sigmoid with cross-entropy gives the simplest start: δ2 = ŷ − y = ${f4(BP.d2)}. Negative: a larger z2 would lower the loss.`,
    show: { fwd: 2, grads: [true, false, false, false] },
    hot: ["o"],
    readout: `δ2 = ŷ − y = ${f4(BP.d2)}`,
  },
  {
    label: "Backward: output weights",
    narration: `Each output weight's gradient is (what its hidden unit sent forward) × δ2: ∂L/∂W2 = (0.5, 0.2)·${f4(BP.d2)} = (${f4(BP.dW2[0]!)}, ${f4(BP.dW2[1]!)}); ∂L/∂b2 = ${f4(BP.db2)}.`,
    show: { fwd: 2, grads: [true, true, false, false] },
    hot: ["w2"],
    readout: `dW2 = (${f4(BP.dW2[0]!)}, ${f4(BP.dW2[1]!)})`,
  },
  {
    label: "Backward: into the hidden layer",
    narration: `Send δ2 back through the same weights: (0.6, −0.4)·${f4(BP.d2)} = (${f4(BP.da1[0]!)}, ${f4(BP.da1[1]!)}). ReLU's slope is 1 for both (z1 > 0), so δ1 = (${f4(BP.d1[0]!)}, ${f4(BP.d1[1]!)}). Unit 2 gets a positive error because its outgoing weight is negative.`,
    show: { fwd: 2, grads: [true, true, true, false] },
    hot: ["h1", "h2"],
    readout: `δ1 = (${f4(BP.d1[0]!)}, ${f4(BP.d1[1]!)})`,
  },
  {
    label: "Backward: hidden weights",
    narration: `∂L/∂W1[i][j] = x_i · δ1_j: row x1 = 1 → (${f4(BP.dW1[0]![0]!)}, ${f4(BP.dW1[0]![1]!)}); row x2 = 2 → (${f4(BP.dW1[1]![0]!)}, ${f4(BP.dW1[1]![1]!)}), twice as big. Every gradient came from one backward pass reusing the forward pass's cache.`,
    show: { fwd: 2, grads: [true, true, true, true] },
    hot: ["w1"],
    readout: `dW1 = [[${f4(BP.dW1[0]![0]!)}, ${f4(BP.dW1[0]![1]!)}], [${f4(BP.dW1[1]![0]!)}, ${f4(BP.dW1[1]![1]!)}]]`,
  },
]

function BackpropScene() {
  const { step } = useViz()
  const f = BP_FRAMES[step]!
  const pos = {
    x1: [40, 50],
    x2: [40, 200],
    h1: [215, 50],
    h2: [215, 200],
    o: [360, 125],
  } as Record<string, [number, number]>
  const edges: { a: string; b: string; w: number; g: number; layer: 1 | 2 }[] = [
    { a: "x1", b: "h1", w: NET.W1[0][0], g: BP.dW1[0]![0]!, layer: 1 },
    { a: "x1", b: "h2", w: NET.W1[0][1], g: BP.dW1[0]![1]!, layer: 1 },
    { a: "x2", b: "h1", w: NET.W1[1][0], g: BP.dW1[1]![0]!, layer: 1 },
    { a: "x2", b: "h2", w: NET.W1[1][1], g: BP.dW1[1]![1]!, layer: 1 },
    { a: "h1", b: "o", w: NET.W2[0], g: BP.dW2[0]!, layer: 2 },
    { a: "h2", b: "o", w: NET.W2[1], g: BP.dW2[1]!, layer: 2 },
  ]
  const node: Record<string, { v?: string; d?: string }> = {
    x1: { v: "1" },
    x2: { v: "2" },
    h1: {
      v: f.show.fwd >= 1 ? f2(BP.a1[0]!) : undefined,
      d: f.show.grads[2] ? f4(BP.d1[0]!) : undefined,
    },
    h2: {
      v: f.show.fwd >= 1 ? f2(BP.a1[1]!) : undefined,
      d: f.show.grads[2] ? f4(BP.d1[1]!) : undefined,
    },
    o: { v: f.show.fwd >= 2 ? f4(BP.yHat) : undefined, d: f.show.grads[0] ? f4(BP.d2) : undefined },
  }
  return (
    <div className="space-y-2 p-4">
      <Readout text={f.readout} />
      <Svg label={f.narration} h={250}>
        {edges.map((e) => {
          const [x1, y1] = pos[e.a]!
          const [x2, y2] = pos[e.b]!
          const showG = e.layer === 2 ? f.show.grads[1] : f.show.grads[3]
          const hot = f.hot.includes(e.layer === 2 ? "w2" : "w1")
          // straight edges: label in the middle; crossing edges: near their source, apart from each other
          const crossing = e.layer === 1 && e.a.slice(1) !== e.b.slice(1)
          const t = crossing ? 0.3 : 0.5
          const mx = x1 + (x2 - x1) * t
          const my = y1 + (y2 - y1) * t
          return (
            <g key={e.a + e.b}>
              <line
                x1={x1}
                y1={y1}
                x2={x2}
                y2={y2}
                stroke={hot ? "var(--hard)" : "var(--muted)"}
                strokeWidth={hot ? 2.4 : 1.3}
              />
              <rect
                x={mx - 30}
                y={my - 9}
                width={60}
                height={showG ? 30 : 17}
                rx={3}
                fill="var(--surface)"
              />
              <text x={mx} y={my + 4} fontSize={10.5} textAnchor="middle" fill="var(--ink)">
                w {e.w}
              </text>
              {showG && (
                <text x={mx} y={my + 17} fontSize={10.5} textAnchor="middle" fill="var(--hard)">
                  ∂ {f4(e.g)}
                </text>
              )}
            </g>
          )
        })}
        {Object.entries(pos).map(([id, [x, y]]) => (
          <g key={id}>
            <circle
              cx={x}
              cy={y}
              r={22}
              fill="var(--surface)"
              stroke={f.hot.includes(id) ? "var(--accent)" : "var(--muted)"}
              strokeWidth={f.hot.includes(id) ? 2.6 : 1.2}
            />
            <text x={x} y={y + 4} fontSize={12} textAnchor="middle" fill="var(--accent)">
              {node[id]!.v ?? (id.startsWith("x") ? "" : "?")}
            </text>
            {node[id]!.d && (
              <text x={x} y={y + 38} fontSize={10.5} textAnchor="middle" fill="var(--hard)">
                δ {node[id]!.d}
              </text>
            )}
            <text x={x} y={y - 27} fontSize={10.5} textAnchor="middle" fill="var(--muted)">
              {id === "o" ? "ŷ (sigmoid)" : id.startsWith("h") ? `${id} (ReLU)` : id}
            </text>
          </g>
        ))}
      </Svg>
      <p className="flex flex-wrap justify-center gap-x-4 font-mono text-xs sm:text-sm">
        <span className="text-accent">activation (forward)</span>
        <span className="text-hard">δ and ∂L/∂w (backward)</span>
      </p>
    </div>
  )
}

export function BackpropFlowViz() {
  return (
    <VizFrame
      title="Backpropagation on a 2-2-1 network, every number"
      caption="Values flow forward (left to right) and are cached; errors flow backward through the same weights. Each weight's gradient is the value that entered it times the error that came out of it."
      steps={BP_FRAMES}
      intervalMs={4200}
    >
      <BackpropScene />
    </VizFrame>
  )
}

// ---------------------------------------------------------------- lesson 37: GradientFlowDepthViz

const LAYERS = 20
const GF_STEPS: VizStep[] = DEPTH_SETUPS.map((s) => {
  const end = signalAfter(s.gain, LAYERS)
  return {
    label: s.name,
    narration: `Each layer multiplies the signal's scale by about ${s.gain.toFixed(3)}. After ${LAYERS} layers: ×${end.toExponential(1)}. ${
      s.gain === 1
        ? "He initialisation is derived to make this factor 1 for ReLU: every layer's signal and gradient keep the same size."
        : s.gain > 1
          ? "It explodes: activations and gradients overflow, the loss becomes NaN."
          : "It vanishes: the first layers get gradients too small to learn from."
    }`,
  }
})

function GradientFlowScene() {
  const { step } = useViz()
  const s = DEPTH_SETUPS[step]!
  const decades = (v: number) => Math.max(-24, Math.min(24, Math.log10(v)))
  const py = (d: number) => 120 - d * 4.4
  const bw = 340 / LAYERS
  return (
    <div className="p-4">
      <Svg label={GF_STEPS[step]!.narration} h={240}>
        <line x1={40} x2={385} y1={py(0)} y2={py(0)} stroke="var(--muted)" />
        {[-20, -10, 10, 20].map((d) => (
          <g key={d}>
            <line
              x1={40}
              x2={385}
              y1={py(d)}
              y2={py(d)}
              stroke="var(--rule)"
              strokeDasharray="2 4"
            />
            <text x={36} y={py(d) + 4} fontSize={10} textAnchor="end" fill="var(--muted)">
              {`10${String(d)
                .replace("-", "⁻")
                .replace(/\d/g, (c) => "⁰¹²³⁴⁵⁶⁷⁸⁹"[Number(c)]!)}`}
            </text>
          </g>
        ))}
        <text x={36} y={py(0) + 4} fontSize={10} textAnchor="end" fill="var(--muted)">
          1
        </text>
        {Array.from({ length: LAYERS }, (_, l) => {
          const d = decades(signalAfter(s.gain, l + 1))
          return (
            <rect
              key={l}
              x={44 + l * bw}
              y={d >= 0 ? py(d) : py(0)}
              width={bw - 3}
              height={Math.max(1.5, Math.abs(py(d) - py(0)))}
              fill={`var(--${s.tone})`}
            />
          )
        })}
        <text x={212} y={234} fontSize={11} textAnchor="middle" fill="var(--ink)">
          layer 1 → {LAYERS} (log scale: signal size relative to the input)
        </text>
      </Svg>
    </div>
  )
}

export function GradientFlowDepthViz() {
  return (
    <VizFrame
      title="What depth does to a per-layer factor"
      caption="The size of the signal after each of 20 layers, on a log scale, for the setups measured in the lesson. The backward gradient obeys the same product."
      steps={GF_STEPS}
      intervalMs={3400}
    >
      <GradientFlowScene />
    </VizFrame>
  )
}

// ---------------------------------------------------------------- lesson 38: DropoutMaskViz

const ACTS = [2, 4, 6, 8, 1, 3, 5, 7]
const P_DROP = 0.5
const MASKS = dropoutMasks(ACTS.length, P_DROP, 3)
const SUM = ACTS.reduce((s, v) => s + v, 0)
type DmFrame = VizStep & { mask?: boolean[]; eval?: boolean }
const DM_FRAMES: DmFrame[] = [
  {
    label: "Without dropout",
    narration: `A hidden layer of 8 units with outputs ${ACTS.join(", ")}: the next layer receives a total of ${SUM}.`,
  },
  ...MASKS.map((m, i) => {
    const out = invertedDropout(ACTS, m, P_DROP)
    const kept = m.filter(Boolean).length
    return {
      label: `Training step ${i + 1}`,
      narration: `With p = 0.5, a fresh random mask keeps ${kept} of 8 units and multiplies them by 1/(1 − p) = 2. The total this time is ${out.reduce((s, v) => s + v, 0)}; on average over masks it stays ${SUM}.`,
      mask: m,
    }
  }),
  {
    label: "Test time",
    narration: `model.eval(): dropout does nothing. All 8 units pass their outputs unchanged, total ${SUM}, the same as the training average, which is why the scaling happens during training (inverted dropout).`,
    eval: true,
  },
]

function DropoutScene() {
  const { step } = useViz()
  const f = DM_FRAMES[step]!
  const out = f.mask ? invertedDropout(ACTS, f.mask, P_DROP) : ACTS
  return (
    <div className="space-y-2 p-4">
      <Readout
        text={`next layer receives Σ = ${out.reduce((s, v) => s + v, 0)}${f.mask ? " (average over masks: " + SUM + ")" : ""}`}
      />
      <Svg label={f.narration} h={190}>
        {ACTS.map((a, i) => {
          const x = 30 + i * 45
          const on = !f.mask || f.mask[i]
          return (
            <g key={i}>
              <line
                x1={x + 17}
                y1={70}
                x2={200}
                y2={170}
                stroke={on ? "var(--accent)" : "var(--rule)"}
                strokeWidth={on ? 1.6 : 0.8}
                strokeDasharray={on ? undefined : "3 3"}
              />
              <rect
                x={x}
                y={20}
                width={34}
                height={50}
                rx={6}
                fill={on ? "var(--surface)" : "var(--surface-2)"}
                stroke={on ? "var(--accent)" : "var(--muted)"}
                strokeDasharray={on ? undefined : "4 3"}
              />
              <text x={x + 17} y={42} fontSize={12} textAnchor="middle" fill="var(--muted)">
                {a}
              </text>
              <text
                x={x + 17}
                y={61}
                fontSize={13}
                textAnchor="middle"
                fill={on ? "var(--ink)" : "var(--muted)"}
              >
                {on ? out[i] : "0"}
              </text>
            </g>
          )
        })}
        <circle cx={200} cy={172} r={12} fill="var(--surface)" stroke="var(--ink)" />
      </Svg>
      <p className="text-muted text-center font-mono text-xs">
        top number: unit output a · bottom: what is passed on
      </p>
    </div>
  )
}

export function DropoutMaskViz() {
  return (
    <VizFrame
      title="Inverted dropout, step by step"
      caption="Each training step drops a different random half of the units and doubles the rest; at test time everything is kept and nothing is scaled."
      steps={DM_FRAMES}
      intervalMs={3000}
    >
      <DropoutScene />
    </VizFrame>
  )
}

// ---------------------------------------------------------------- lesson 39: LossCurveDoctorViz

const LC_STEPS: VizStep[] = CURVES.map((c) => ({
  label: c.label,
  narration: `What you see: ${c.diagnosis} What to do: ${c.fix}`,
}))

function LossCurveScene() {
  const { step } = useViz()
  const c = CURVES[step]!
  const px = (e: number) => 40 + (e / (EPOCHS.length - 1)) * 340
  const py = (v: number) => 200 - (Math.min(4.5, v) / 3.2) * 180
  const path = (g: (e: number) => number) =>
    EPOCHS.map((e, i) => `${i ? "L" : "M"}${px(e).toFixed(1)} ${py(g(e)).toFixed(1)}`).join(" ")
  return (
    <div className="space-y-2 p-4">
      <Svg label={LC_STEPS[step]!.narration} h={226}>
        <defs>
          <clipPath id="loss-clip">
            <rect x={40} y={14} width={346} height={188} />
          </clipPath>
        </defs>
        <line x1={40} x2={385} y1={200} y2={200} stroke="var(--muted)" />
        <line x1={40} x2={40} y1={14} y2={200} stroke="var(--muted)" />
        <line
          x1={40}
          x2={385}
          y1={py(Math.log(10))}
          y2={py(Math.log(10))}
          stroke="var(--rule)"
          strokeDasharray="3 4"
        />
        <text x={382} y={py(Math.log(10)) - 4} fontSize={10} textAnchor="end" fill="var(--muted)">
          ln 10
        </text>
        <path
          d={path(c.train)}
          fill="none"
          stroke="var(--accent)"
          strokeWidth={2.4}
          clipPath="url(#loss-clip)"
        />
        {step === 1 && (
          <text x={380} y={30} fontSize={11} textAnchor="end" fill="var(--hard)">
            → NaN
          </text>
        )}
        {c.val && (
          <path
            d={path(c.val)}
            fill="none"
            stroke="var(--medium)"
            strokeWidth={2.2}
            strokeDasharray="6 4"
          />
        )}
        <text x={212} y={218} fontSize={11} textAnchor="middle" fill="var(--ink)">
          epoch
        </text>
        <text x={34} y={20} fontSize={11} textAnchor="end" fill="var(--ink)">
          loss
        </text>
      </Svg>
      <p className="flex flex-wrap justify-center gap-x-4 font-mono text-xs sm:text-sm">
        <span className="text-accent">— training</span>
        {c.val && <span className="text-medium">- - validation</span>}
      </p>
    </div>
  )
}

export function LossCurveDoctorViz() {
  return (
    <VizFrame
      title="Reading loss curves"
      caption="Eight shapes you will meet, what each one tells you, and what to change. Stylised curves; lesson 39's cells show real ones."
      steps={LC_STEPS}
      intervalMs={4200}
    >
      <LossCurveScene />
    </VizFrame>
  )
}

// ---------------------------------------------------------------- lesson 40: FreezeLayersViz

type FzFrame = VizStep & { trainable: boolean[]; lr?: string[] }
const N_STAGES = RESNET18.length
const trainableOf = (t: boolean[]) => RESNET18.reduce((s, g, i) => s + (t[i] ? g.params : 0), 0)
const fzNarr = (t: boolean[], text: string) =>
  `${text} Trainable: ${int(trainableOf(t))} of ${int(RESNET18_TOTAL)} parameters (${((trainableOf(t) / RESNET18_TOTAL) * 100).toFixed(trainableOf(t) / RESNET18_TOTAL < 0.01 ? 3 : 0)}%).`
const FZ_FRAMES: FzFrame[] = [
  {
    label: "Pretrained",
    narration: `ResNet-18 trained on ImageNet: a stem, four stages and a head. We replace the 1,000-class head with a new 10-class one (512·10 + 10 = 5,130 weights); everything else keeps its ImageNet weights. Total ${int(RESNET18_TOTAL)} parameters.`,
    trainable: Array(N_STAGES).fill(false),
  },
  {
    label: "Feature extraction",
    narration: fzNarr(
      [false, false, false, false, false, true],
      "Freeze the backbone, train only the new head: fast, needs few labels, can't forget.",
    ),
    trainable: [false, false, false, false, false, true],
  },
  {
    label: "Unfreeze the last stage",
    narration: fzNarr(
      [false, false, false, false, true, true],
      "Also train layer4, the most task-specific features. It holds three quarters of all the weights.",
    ),
    trainable: [false, false, false, false, true, true],
  },
  {
    label: "Full fine-tuning",
    narration: fzNarr(
      Array(N_STAGES).fill(true),
      "Train everything, starting from the pretrained weights: the most accurate with enough data, the most compute, the most risk of forgetting.",
    ),
    trainable: Array(N_STAGES).fill(true),
  },
  {
    label: "Discriminative learning rates",
    narration:
      "Full fine-tuning with a learning rate per group: early, general layers move 100× less than the new head. A middle ground that keeps the useful early features close to where they were.",
    trainable: Array(N_STAGES).fill(true),
    lr: ["1e-5", "1e-5", "1e-5", "1e-5", "1e-4", "1e-3"],
  },
]

function FreezeScene() {
  const { step } = useViz()
  const f = FZ_FRAMES[step]!
  const maxLog = Math.log10(RESNET18[4].params)
  return (
    <div className="p-4">
      <Svg label={f.narration} h={250}>
        {RESNET18.map((g, i) => {
          const y = 14 + i * 38
          const w = 30 + (Math.log10(g.params) / maxLog) * 100
          const on = f.trainable[i]
          return (
            <g key={g.name}>
              <text x={120} y={y + 20} fontSize={11.5} textAnchor="end" fill="var(--ink)">
                {g.name}
              </text>
              <rect
                x={128}
                y={y}
                width={w}
                height={30}
                rx={4}
                fill={on ? "var(--accent)" : "var(--surface-2)"}
                fillOpacity={on ? 0.85 : 1}
                stroke={on ? "var(--accent)" : "var(--muted)"}
              />
              <text x={136} y={y + 20} fontSize={11} fill={on ? "var(--surface)" : "var(--muted)"}>
                {on ? "train" : "frozen"}
              </text>
              <text x={392} y={y + 20} fontSize={11} textAnchor="end" fill="var(--muted)">
                {int(g.params)}
                {f.lr ? ` · lr ${f.lr[i]}` : ""}
              </text>
            </g>
          )
        })}
      </Svg>
      <p className="text-muted text-center font-mono text-xs">
        bar length: log of the stage&apos;s parameter count
      </p>
    </div>
  )
}

export function FreezeLayersViz() {
  return (
    <VizFrame
      title="How much of a pretrained network to train"
      caption="ResNet-18's real stages and parameter counts. Moving down the steps trains more of the network: more accuracy with enough data, but more compute, more data needed and more forgetting."
      steps={FZ_FRAMES}
      intervalMs={3600}
    >
      <FreezeScene />
    </VizFrame>
  )
}
