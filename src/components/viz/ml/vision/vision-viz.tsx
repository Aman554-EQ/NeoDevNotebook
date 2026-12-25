"use client"

import { VizFrame, useViz, type VizStep } from "../../_shared/viz-frame"
import {
  conv2d,
  DETECTIONS,
  DIGIT,
  HUMAN_TOP5,
  ILSVRC,
  iou,
  maxPool2,
  nmsSteps,
  relu2d,
  SOBEL_X,
  SOBEL_Y,
  transposedOut,
  UNET_LEVELS,
  type Box,
} from "./model"

const f2 = (v: number) => v.toFixed(2)
const f3 = (v: number) => v.toFixed(3)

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

// ---------------------------------------------------------------- lesson 42: FeatureMapViewerViz

const VERT = conv2d(DIGIT, SOBEL_X, 1, 1)
const HORIZ = conv2d(DIGIT, SOBEL_Y, 1, 1)
const VERT_RELU = relu2d(VERT)
const POOLED = maxPool2(VERT_RELU)
export const FEATURE_MAPS = { vert: VERT, horiz: HORIZ, vertRelu: VERT_RELU, pooled: POOLED }
const maxAbs = (m: number[][]) => Math.max(...m.flat().map(Math.abs))

type FmFrame = VizStep & { map: number[][]; kernel?: number[][]; title: string }
const FM_FRAMES: FmFrame[] = [
  {
    label: "Input",
    narration:
      "A 12×12 hand-drawn 7: 1 for ink, 0 for paper. A CNN's first layer sees nothing more than this grid of numbers.",
    map: DIGIT,
    title: "input 12×12",
  },
  {
    label: "Vertical-edge filter",
    narration: `Slide the Sobel-x kernel (−1 0 1 / −2 0 2 / −1 0 1) over the image with padding 1. It responds to left-to-right changes: positive (accent) along the left edge of each stroke, where ink begins, negative (red) along its right edge, where ink ends. Values from ${Math.min(...VERT.flat())} to ${Math.max(...VERT.flat())}.`,
    map: VERT,
    kernel: SOBEL_X,
    title: "Sobel x → 12×12",
  },
  {
    label: "Horizontal-edge filter",
    narration:
      "The transposed kernel responds to top-to-bottom changes instead: the top and bottom of the 7's bar light up, the diagonal only weakly. Same input, different filter, different feature map.",
    map: HORIZ,
    kernel: SOBEL_Y,
    title: "Sobel y → 12×12",
  },
  {
    label: "ReLU",
    narration: `ReLU keeps the positive responses of the vertical-edge map and zeroes the rest: ${VERT_RELU.flat().filter((v) => v === 0).length} of 144 values become 0. The map now says only "an edge of this kind is here".`,
    map: VERT_RELU,
    title: "ReLU(Sobel x)",
  },
  {
    label: "Max pool 2×2",
    narration: `2×2 max pooling keeps the strongest response in each window: 12×12 → 6×6. The stroke's position is coarser but still there, and a shift of one pixel barely changes this map. The next layer combines maps like these into corners and loops.`,
    map: POOLED,
    title: "max pool → 6×6",
  },
]

function FeatureMapScene() {
  const { step } = useViz()
  const f = FM_FRAMES[step]!
  const n = f.map.length
  const cell = 180 / 12
  const scale = maxAbs(f.map) || 1
  const x0 = 200 - (n * cell) / 2 + (f.kernel ? 50 : 0)
  return (
    <div className="p-4">
      <Svg label={f.narration} h={225}>
        <text x={x0 + (n * cell) / 2} y={16} fontSize={12} textAnchor="middle" fill="var(--ink)">
          {f.title}
        </text>
        {f.map.map((row, i) =>
          row.map((v, j) => (
            <rect
              key={`${i}-${j}`}
              x={x0 + j * cell}
              y={26 + i * cell}
              width={cell - 1}
              height={cell - 1}
              fill={step === 0 ? "var(--ink)" : v >= 0 ? "var(--accent)" : "var(--hard)"}
              fillOpacity={step === 0 ? v * 0.85 + 0.04 : 0.06 + (Math.abs(v) / scale) * 0.9}
            />
          )),
        )}
        {f.kernel && (
          <g>
            <text x={60} y={86} fontSize={11} textAnchor="middle" fill="var(--muted)">
              kernel
            </text>
            {f.kernel.map((row, i) =>
              row.map((v, j) => (
                <g key={`k${i}${j}`}>
                  <rect
                    x={24 + j * 24}
                    y={94 + i * 24}
                    width={23}
                    height={23}
                    fill="var(--surface-2)"
                    stroke="var(--rule)"
                  />
                  <text
                    x={35.5 + j * 24}
                    y={110 + i * 24}
                    fontSize={11}
                    textAnchor="middle"
                    fill="var(--ink)"
                  >
                    {v}
                  </text>
                </g>
              )),
            )}
          </g>
        )}
      </Svg>
    </div>
  )
}

export function FeatureMapViewerViz() {
  return (
    <VizFrame
      title="One digit through edge filters, ReLU and pooling"
      caption="Each filter turns the same image into a different feature map. Accent = positive response, red = negative; stronger colour = larger value."
      steps={FM_FRAMES}
      intervalMs={3400}
    >
      <FeatureMapScene />
    </VizFrame>
  )
}

// ---------------------------------------------------------------- lesson 43: ArchGalleryViz

type Block = { w: number; h: number; tone: string; label?: string }
type Arch = { name: string; year: number; params: string; idea: string; blocks: Block[] }
/** n blocks whose height steps down every `every` blocks, then a tail. */
const stack = (
  n: number,
  w: number,
  h0: number,
  dh: number,
  every: number,
  tone: string,
  label: string,
  tail: Block[],
): Block[] => [
  ...Array.from({ length: n }, (_, i) => ({
    w,
    h: h0 - Math.floor(i / every) * dh,
    tone,
    label: i === 0 ? label : undefined,
  })),
  ...tail,
]
const ARCHS: Arch[] = [
  {
    name: "LeNet-5",
    year: 1998,
    params: "61,706 parameters",
    idea: "conv → pool → conv → pool → dense: the template of every CNN, for 28×28 digits, with tanh and average pooling.",
    blocks: [
      { w: 14, h: 60, tone: "accent", label: "conv 5×5" },
      { w: 8, h: 44, tone: "muted" },
      { w: 14, h: 44, tone: "accent" },
      { w: 8, h: 30, tone: "muted" },
      { w: 10, h: 24, tone: "medium", label: "dense" },
      { w: 10, h: 16, tone: "medium" },
    ],
  },
  {
    name: "AlexNet",
    year: 2012,
    params: "61.1M parameters · 0.71 GMACs",
    idea: "LeNet scaled up and trained on two GPUs, with ReLU, dropout and heavy augmentation: top-5 error 15.3%, 10 points ahead of every hand-engineered system.",
    blocks: [
      { w: 16, h: 80, tone: "accent", label: "conv 11×11, 5×5, 3×3" },
      { w: 14, h: 64, tone: "accent" },
      { w: 10, h: 48, tone: "accent" },
      { w: 10, h: 48, tone: "accent" },
      { w: 10, h: 48, tone: "accent" },
      { w: 14, h: 34, tone: "medium", label: "dense ×3" },
      { w: 14, h: 34, tone: "medium" },
      { w: 10, h: 18, tone: "medium" },
    ],
  },
  {
    name: "VGG-16",
    year: 2014,
    params: "138.4M parameters · 15.5 GMACs",
    idea: "Only 3×3 convolutions, stacked in blocks of 2–3 between poolings, 16 layers deep: simple and accurate (7.3%), but the heaviest network in the table.",
    blocks: stack(13, 7, 80, 12, 3, "accent", "3×3 ×13", [
      { w: 10, h: 30, tone: "medium", label: "dense" },
      { w: 10, h: 30, tone: "medium" },
      { w: 10, h: 18, tone: "medium" },
    ]),
  },
  {
    name: "GoogLeNet",
    year: 2014,
    params: "6.6M parameters · 1.5 GMACs",
    idea: "Inception modules: 1×1, 3×3, 5×5 convolutions and pooling in parallel, concatenated, with 1×1 bottlenecks to stay cheap. Won 2014 with 6.7% using 20× fewer parameters than VGG.",
    blocks: stack(9, 14, 64, 10, 3, "intuition", "inception ×9", [
      { w: 10, h: 18, tone: "medium", label: "GAP" },
    ]),
  },
  {
    name: "ResNet",
    year: 2015,
    params: "ResNet-18 11.7M · ResNet-50 25.6M (4.1 GMACs)",
    idea: "Residual blocks x + F(x): skip connections let gradients flow, so 50–152 layers train. 3.57% top-5 error, below the 5.1% human estimate.",
    blocks: stack(8, 16, 70, 12, 2, "easy", "res blocks", [
      { w: 10, h: 18, tone: "medium", label: "GAP" },
    ]),
  },
  {
    name: "MobileNetV2",
    year: 2018,
    params: "3.5M parameters · 0.30 GMACs",
    idea: "Depthwise separable convolutions (a 3×3 per channel, then a 1×1 to mix): about a ninth of the compute of standard convolutions, for phones.",
    blocks: stack(10, 9, 60, 10, 3, "simple", "dw + pw", [
      { w: 10, h: 18, tone: "medium", label: "GAP" },
    ]),
  },
  {
    name: "EfficientNet-B0",
    year: 2019,
    params: "5.3M parameters · 0.39 GMACs",
    idea: "Compound scaling: grow depth, width and resolution together by fixed ratios. B0 matches ResNet-50's accuracy with a tenth of its compute; B7 set a new ImageNet record.",
    blocks: stack(12, 8, 62, 9, 3, "simple", "MBConv", [
      { w: 10, h: 18, tone: "medium", label: "GAP" },
    ]),
  },
]
const ARCH_STEPS: VizStep[] = [
  ...ARCHS.map((a) => ({
    label: `${a.name} (${a.year})`,
    narration: `${a.idea} ${a.params}.`,
  })),
  {
    label: "The timeline",
    narration: `ILSVRC top-5 error by year: ${ILSVRC.map((r) => `${r.year} ${r.error}%`).join(", ")}. Human estimate: about ${HUMAN_TOP5}%. The 2012 drop is AlexNet; from 2015 on, networks beat the human estimate.`,
  },
]

function ArchScene() {
  const { step } = useViz()
  if (step === ARCHS.length) {
    const px = (i: number) => 52 + i * 43
    const py = (e: number) => 200 - (e / 30) * 170
    return (
      <div className="p-4">
        <Svg label={ARCH_STEPS[step]!.narration} h={230}>
          <line x1={40} x2={392} y1={200} y2={200} stroke="var(--muted)" />
          <line
            x1={40}
            x2={392}
            y1={py(HUMAN_TOP5)}
            y2={py(HUMAN_TOP5)}
            stroke="var(--medium)"
            strokeDasharray="5 4"
          />
          <text x={390} y={py(HUMAN_TOP5) - 16} fontSize={10} textAnchor="end" fill="var(--medium)">
            human ≈ {HUMAN_TOP5}%
          </text>
          {ILSVRC.map((r, i) => (
            <g key={r.year}>
              <rect
                x={px(i) - 14}
                y={py(r.error)}
                width={28}
                height={200 - py(r.error)}
                fill={r.year === 2012 ? "var(--hard)" : "var(--accent)"}
              />
              <text
                x={px(i)}
                y={py(r.error) - 5}
                fontSize={10}
                textAnchor="middle"
                fill="var(--ink)"
              >
                {r.error}
              </text>
              <text x={px(i)} y={214} fontSize={10} textAnchor="middle" fill="var(--muted)">
                {r.year}
              </text>
            </g>
          ))}
        </Svg>
      </div>
    )
  }
  const a = ARCHS[step]!
  const total = a.blocks.reduce((s, b) => s + b.w + 4, 0)
  const lefts = a.blocks.map(
    (_, i) => 200 - total / 2 + a.blocks.slice(0, i).reduce((s, b) => s + b.w + 4, 0),
  )
  return (
    <div className="space-y-2 p-4">
      <Readout text={`${a.name} · ${a.year} · ${a.params}`} />
      <Svg label={ARCH_STEPS[step]!.narration} h={150}>
        <rect x={14} y={60} width={16} height={30} fill="var(--surface-2)" stroke="var(--muted)" />
        <text x={22} y={104} fontSize={9} textAnchor="middle" fill="var(--muted)">
          image
        </text>
        {a.blocks.map((b, i) => {
          const x = lefts[i]!
          return (
            <g key={i}>
              <rect
                x={x}
                y={75 - b.h / 2}
                width={b.w}
                height={b.h}
                rx={2}
                fill={b.tone === "muted" ? "var(--surface-2)" : `var(--${b.tone})`}
                fillOpacity={b.tone === "muted" ? 1 : 0.75}
                stroke={b.tone === "muted" ? "var(--muted)" : "none"}
              />
              {b.label && (
                <text x={x} y={75 + b.h / 2 + 14} fontSize={9.5} fill="var(--ink)">
                  {b.label}
                </text>
              )}
              {a.name === "ResNet" && i % 2 === 0 && i < a.blocks.length - 1 && (
                <path
                  d={`M${x + b.w / 2} ${75 - b.h / 2 - 2} q${b.w + 2} -16 ${2 * b.w + 4} 0`}
                  fill="none"
                  stroke="var(--easy)"
                  strokeWidth={1.4}
                />
              )}
            </g>
          )
        })}
      </Svg>
    </div>
  )
}

export function ArchGalleryViz() {
  return (
    <VizFrame
      title="ImageNet winners, one idea each"
      caption="Schematic layer stacks (not to scale) with real parameter and compute counts from torchvision, then the ILSVRC error timeline."
      steps={ARCH_STEPS}
      intervalMs={4200}
    >
      <ArchScene />
    </VizFrame>
  )
}

// ---------------------------------------------------------------- lesson 44: IouNmsViz

const A_BOX: Box = [0, 0, 4, 4]
const B_BOX: Box = [2, 2, 6, 6]
export const IOU_EXAMPLE = iou(A_BOX, B_BOX)
const NMS = nmsSteps()
export const NMS_KEPT = NMS.map((s) => s.kept)
type IoFrame = VizStep & {
  removed: Set<number>
  kept: Set<number>
  current?: number
  pair?: boolean
}
const IO_FRAMES: IoFrame[] = [
  {
    label: "IoU",
    narration: `IoU of A = (0, 0, 4, 4) and B = (2, 2, 6, 6): the intersection is the 2×2 square (2, 2, 4, 4), area 4; the union is 16 + 16 − 4 = 28; IoU = 4/28 = ${f3(IOU_EXAMPLE)}.`,
    removed: new Set(),
    kept: new Set(),
    pair: true,
  },
  {
    label: "Raw detections",
    narration: `A detector outputs ${DETECTIONS.length} boxes for 2 objects, with scores ${DETECTIONS.map((d) => d.score).join(", ")}. Several boxes describe the same object.`,
    removed: new Set(),
    kept: new Set(),
  },
  ...NMS.map((s, k) => {
    const kept = new Set(NMS.slice(0, k + 1).map((t) => t.kept))
    const removed = new Set(NMS.slice(0, k + 1).flatMap((t) => t.removed.map((r) => r.index)))
    return {
      label: `NMS step ${k + 1}`,
      narration: `Take the highest-scoring remaining box, ${s.kept} (score ${DETECTIONS[s.kept]!.score}), and keep it. ${
        s.removed.length
          ? `Remove boxes whose IoU with it exceeds 0.5: ${s.removed.map((r) => `box ${r.index} (IoU ${f2(r.iou)})`).join(", ")}.`
          : "No remaining box overlaps it by more than 0.5."
      }`,
      kept,
      removed,
      current: s.kept,
    }
  }),
  {
    label: "Result",
    narration: `Done: boxes ${NMS_KEPT.join(" and ")} remain, one per object, the same as torchvision.ops.nms in the lesson.`,
    kept: new Set(NMS_KEPT),
    removed: new Set(DETECTIONS.map((_, i) => i).filter((i) => !NMS_KEPT.includes(i))),
  },
]

function IouNmsScene() {
  const { step } = useViz()
  const f = IO_FRAMES[step]!
  if (f.pair) {
    const s = 32
    const px = (v: number) => 100 + v * s
    const py = (v: number) => 20 + v * s
    return (
      <div className="p-4">
        <Svg label={f.narration} h={230}>
          <rect
            x={px(0)}
            y={py(0)}
            width={4 * s}
            height={4 * s}
            fill="var(--accent)"
            fillOpacity={0.2}
            stroke="var(--accent)"
            strokeWidth={2}
          />
          <rect
            x={px(2)}
            y={py(2)}
            width={4 * s}
            height={4 * s}
            fill="var(--medium)"
            fillOpacity={0.2}
            stroke="var(--medium)"
            strokeWidth={2}
          />
          <rect
            x={px(2)}
            y={py(2)}
            width={2 * s}
            height={2 * s}
            fill="var(--hard)"
            fillOpacity={0.45}
          />
          <text x={px(0) + 6} y={py(0) + 16} fontSize={12} fill="var(--ink)">
            A
          </text>
          <text x={px(6) - 14} y={py(6) - 8} fontSize={12} fill="var(--ink)">
            B
          </text>
          <text x={px(3)} y={py(3) + 4} fontSize={11} textAnchor="middle" fill="var(--ink)">
            4
          </text>
        </Svg>
      </div>
    )
  }
  const sc = 7.2
  const px = (v: number) => 60 + v * sc
  const py = (v: number) => 8 + v * sc
  // label anchors chosen so the three overlapping boxes' labels never collide: [x, y, side]
  const labelAt: [number, number, "start" | "end"][] = [
    [px(0) - 4, py(0) + 10, "end"],
    [px(11) + 4, py(11) + 4, "start"],
    [px(11) + 4, py(0) + 10, "start"],
    [px(20) - 4, py(20) + 10, "end"],
    [px(31) + 4, py(19) + 10, "start"],
  ]
  return (
    <div className="p-4">
      <Svg label={f.narration} h={240}>
        {DETECTIONS.map((d, i) => {
          const removed = f.removed.has(i)
          const kept = f.kept.has(i)
          const tone = kept ? "var(--easy)" : removed ? "var(--muted)" : "var(--accent)"
          return (
            <g key={i} opacity={removed ? 0.45 : 1}>
              <rect
                x={px(d.box[0])}
                y={py(d.box[1])}
                width={(d.box[2] - d.box[0]) * sc}
                height={(d.box[3] - d.box[1]) * sc}
                fill="none"
                stroke={tone}
                strokeWidth={f.current === i ? 3.4 : 1.8}
                strokeDasharray={removed ? "4 3" : undefined}
              />
              <text
                x={labelAt[i]![0]}
                y={labelAt[i]![1]}
                textAnchor={labelAt[i]![2]}
                fontSize={10.5}
                fill={tone}
              >
                {i}: {d.score}
              </text>
            </g>
          )
        })}
      </Svg>
      <p className="flex flex-wrap justify-center gap-x-4 font-mono text-xs sm:text-sm">
        <span className="text-easy">kept</span>
        <span className="text-accent">not decided yet</span>
        <span className="text-muted">suppressed</span>
      </p>
    </div>
  )
}

export function IouNmsViz() {
  return (
    <VizFrame
      title="IoU, then non-max suppression"
      caption="IoU measures how much two boxes agree. NMS keeps the most confident box for each object and removes the boxes that overlap it too much (IoU > 0.5)."
      steps={IO_FRAMES}
      intervalMs={3600}
    >
      <IouNmsScene />
    </VizFrame>
  )
}

// ---------------------------------------------------------------- lesson 45: UNetDiagramViz

type UnFrame = VizStep & { hot: "enc" | "bottleneck" | "dec" | "skip" | "head" | "all" }
const UN_FRAMES: UnFrame[] = [
  {
    label: "Encoder",
    narration: `The encoder: two 3×3 convs per level, then 2×2 max pooling. ${UNET_LEVELS.slice(
      0,
      3,
    )
      .map((l) => `${l.channels} channels at ${l.size}×${l.size}`)
      .join(", ")}: resolution halves, channels double.`,
    hot: "enc",
  },
  {
    label: "Bottleneck",
    narration:
      "The bottleneck: 128 channels at 8×8. Each value summarises a large part of the image: lots of 'what', little 'where'.",
    hot: "bottleneck",
  },
  {
    label: "Decoder",
    narration: `The decoder upsamples with 2×2 transposed convolutions, stride 2: 8 → ${transposedOut(8, 2, 2)} → ${transposedOut(16, 2, 2)} → ${transposedOut(32, 2, 2)}, halving the channels each time.`,
    hot: "dec",
  },
  {
    label: "Skip connections",
    narration:
      "At each level the decoder concatenates the encoder's feature maps of the same size: 64 + 64 channels at 16×16, 32 + 32 at 32×32, 16 + 16 at 64×64. They carry back the fine detail (exact edges) that pooling threw away.",
    hot: "skip",
  },
  {
    label: "Output",
    narration:
      "A final 1×1 convolution turns the 16 channels at each pixel into 3 class logits (background, square, disc): output (batch, 3, 64, 64), the same height and width as the input.",
    hot: "head",
  },
]

function UNetScene() {
  const { step } = useViz()
  const f = UN_FRAMES[step]!
  const lv = UNET_LEVELS
  const colY = [30, 80, 125, 170]
  const encX = (i: number) => 40 + i * 46
  const decX = (i: number) => 336 - i * 46
  const box = (
    x: number,
    y: number,
    ch: number,
    size: number,
    tone: string,
    on: boolean,
    key: string,
  ) => (
    <g key={key}>
      <rect
        x={x - (6 + ch / 12)}
        y={y - 5 - size / 12}
        width={12 + ch / 6}
        height={10 + size / 6}
        rx={2}
        fill={`var(--${tone})`}
        fillOpacity={on ? 0.85 : 0.22}
      />
      <text x={x} y={y + size / 12 + 17} fontSize={9.5} textAnchor="middle" fill="var(--ink)">
        {ch}@{size}
      </text>
    </g>
  )
  return (
    <div className="p-4">
      <Svg label={f.narration} h={230}>
        {lv
          .slice(0, 3)
          .map((l, i) =>
            box(
              encX(i),
              colY[i]!,
              l.channels,
              l.size,
              "accent",
              f.hot === "enc" || f.hot === "all",
              `e${i}`,
            ),
          )}
        {box(
          188,
          colY[3]!,
          lv[3].channels,
          lv[3].size,
          "intuition",
          f.hot === "bottleneck" || f.hot === "all",
          "b",
        )}
        {lv
          .slice(0, 3)
          .map((l, i) =>
            box(
              decX(i),
              colY[i]!,
              l.channels,
              l.size,
              "easy",
              f.hot === "dec" || f.hot === "all",
              `d${i}`,
            ),
          )}
        {lv.slice(0, 3).map((_, i) => (
          <line
            key={`s${i}`}
            x1={encX(i) + 22}
            x2={decX(i) - 22}
            y1={colY[i]!}
            y2={colY[i]!}
            stroke={f.hot === "skip" ? "var(--hard)" : "var(--muted)"}
            strokeWidth={f.hot === "skip" ? 2.6 : 1.2}
            strokeDasharray="6 4"
          />
        ))}
        <polyline
          points={`${encX(0)},${colY[0]! + 22} ${encX(1)},${colY[1]! - 14} ${encX(1)},${colY[1]! + 14} ${encX(2)},${colY[2]! - 10} ${encX(2)},${colY[2]! + 10} 178,${colY[3]! - 6}`}
          fill="none"
          stroke="var(--muted)"
        />
        <polyline
          points={`198,${colY[3]! - 6} ${decX(2)},${colY[2]! + 10} ${decX(2)},${colY[2]! - 10} ${decX(1)},${colY[1]! + 14} ${decX(1)},${colY[1]! - 14} ${decX(0)},${colY[0]! + 22}`}
          fill="none"
          stroke="var(--muted)"
        />
        <rect
          x={378}
          y={colY[0]! - 12}
          width={8}
          height={24}
          fill="var(--medium)"
          fillOpacity={f.hot === "head" ? 0.9 : 0.25}
        />
        <text x={382} y={colY[0]! + 26} fontSize={9.5} textAnchor="middle" fill="var(--ink)">
          3@64
        </text>
        <text x={18} y={222} fontSize={10} fill="var(--muted)">
          encoder ↓ (pool)
        </text>
        <text x={384} y={222} fontSize={10} textAnchor="end" fill="var(--muted)">
          decoder ↑ (transposed conv)
        </text>
      </Svg>
    </div>
  )
}

export function UNetDiagramViz() {
  return (
    <VizFrame
      title="U-Net: down, across and up"
      caption="The lesson's U-Net on a 64×64 input, labelled channels@size. Encoder (left), bottleneck (bottom), decoder (right), skip connections (dashed)."
      steps={UN_FRAMES}
      intervalMs={3600}
    >
      <UNetScene />
    </VizFrame>
  )
}
