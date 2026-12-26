"use client"

import { VizFrame, useViz, type VizStep } from "../../_shared/viz-frame"
import {
  AP_GT,
  AP_TP,
  ap101,
  COCO_MAP,
  LORA_D,
  LORA_K,
  LORA_RESULTS,
  loraParams,
  NG_HYP,
  NG_REF,
  ngramMatches,
  prCurve,
  QUANT_FLOAT,
  QUANT_TABLE,
  QUANT_W,
  quantizeSym,
  rouge1,
  sentenceBleu,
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

// ---------------------------------------------------------------- lesson 58: LowRankMatrixViz

const HEAD = LORA_RESULTS[0]!
const FULL = LORA_RESULTS.at(-1)!
type LrFrame = VizStep & { r: number | null; readout: string }
const LR_FRAMES: LrFrame[] = [
  {
    label: "Full fine-tuning",
    narration: `A ${LORA_D}×${LORA_K} weight has ${(LORA_D * LORA_K).toLocaleString("en-US")} numbers, and full fine-tuning updates all of them. On lesson 58's task it reached ${FULL.accuracy}%; a new head alone, ${HEAD.accuracy}%.`,
    r: null,
    readout: `ΔW: ${LORA_D} × ${LORA_K} = ${(LORA_D * LORA_K).toLocaleString("en-US")} numbers`,
  },
  ...[1, 4, 16, 64].map((r) => {
    const res = LORA_RESULTS.find((x) => x.r === r)!
    return {
      label: `Rank ${r}`,
      narration: `LoRA replaces ΔW with B (${LORA_D}×${r}) times A (${r}×${LORA_K}): ${loraParams(r).toLocaleString("en-US")} numbers, ${((100 * loraParams(r)) / (LORA_D * LORA_K)).toFixed(1)}% of the full matrix. The lesson's model with LoRA at rank ${r} on both hidden layers: ${res.accuracy}% (${res.trainable.toLocaleString("en-US")} trainable parameters with the head).`,
      r,
      readout: `r(d + k) = ${r} · ${LORA_D + LORA_K} = ${loraParams(r).toLocaleString("en-US")} · accuracy ${res.accuracy}%`,
    }
  }),
]

function LowRankScene() {
  const { step } = useViz()
  const f = LR_FRAMES[step]!
  const W = 130
  const thick = f.r === null ? 0 : Math.max(3, (f.r / LORA_D) * W * 2) // rank drawn ×2 for visibility
  return (
    <div className="space-y-2 p-4">
      <Readout text={f.readout} />
      <Svg label={f.narration} h={250}>
        <rect
          x={20}
          y={40}
          width={W}
          height={W}
          fill="var(--accent)"
          fillOpacity={f.r === null ? 0.55 : 0.08}
          stroke="var(--rule)"
        />
        <text x={20 + W / 2} y={30} fontSize={12} textAnchor="middle" fill="var(--ink)">
          ΔW ({LORA_D}×{LORA_K})
        </text>
        {f.r !== null && (
          <>
            <text x={190} y={120} fontSize={16} fill="var(--ink)">
              ≈
            </text>
            <rect x={215} y={40} width={thick} height={W} fill="var(--medium)" fillOpacity={0.7} />
            <text x={215 + thick / 2} y={184} fontSize={11} textAnchor="middle" fill="var(--ink)">
              B
            </text>
            <rect
              x={225 + thick}
              y={40}
              width={W}
              height={thick}
              fill="var(--easy)"
              fillOpacity={0.7}
            />
            <text
              x={225 + thick + W / 2}
              y={40 + thick + 14}
              fontSize={11}
              textAnchor="middle"
              fill="var(--ink)"
            >
              A
            </text>
          </>
        )}
        {LORA_RESULTS.map((res, k) => {
          const y = 205
          const x = 20 + k * 62
          const active = res.r === f.r || (f.r === null && (res.r === 0 || res.r === 512))
          return (
            <g key={res.method} opacity={active ? 1 : 0.4}>
              <text x={x} y={y + 12} fontSize={9} fill="var(--muted)">
                {res.method.replace("LoRA ", "")}
              </text>
              <text x={x} y={y + 26} fontSize={11} fill="var(--ink)">
                {res.accuracy}%
              </text>
            </g>
          )
        })}
      </Svg>
    </div>
  )
}

export function LowRankMatrixViz() {
  return (
    <VizFrame
      title="A low-rank update"
      caption="LoRA learns a weight update as the product of a tall matrix B and a wide matrix A. The rank r sets their thickness, the number of trainable parameters, and how much of full fine-tuning's accuracy is recovered (lesson 58's results along the bottom)."
      steps={LR_FRAMES}
      intervalMs={3400}
    >
      <LowRankScene />
    </VizFrame>
  )
}

// ---------------------------------------------------------------- lesson 59: QuantHistogramViz

type QhFrame = VizStep & { bits: number | null; readout: string }
const qText = (bits: number) => {
  const r = quantizeSym(QUANT_W, bits)
  return `${bits}-bit: scale ${r.scale.toFixed(4)}, q = (${r.q.join(", ")})`
}
const tableRow = (bits: number) => QUANT_TABLE.find((t) => t.bits === bits)!
const QH_FRAMES: QhFrame[] = [
  {
    label: "Six weights",
    narration: `Six weights in float32: ${QUANT_W.join(", ")}. The largest, 1.27, will set the scale for all of them.`,
    bits: null,
    readout: `w = (${QUANT_W.join(", ")})`,
  },
  ...[8, 4, 2].map((bits) => {
    const r = quantizeSym(QUANT_W, bits)
    const row = tableRow(bits)
    return {
      label: `${bits} bits`,
      narration:
        bits === 8
          ? `8 bits: ${2 * r.qmax + 1} levels, a step of ${r.scale.toFixed(4)}; every weight lands within ${(r.scale / 2).toFixed(4)} of its value. Lesson 59's CNN: ${row.perTensor}% (float32: ${QUANT_FLOAT}%).`
          : bits === 4
            ? `4 bits: 15 levels, a step of ${r.scale.toFixed(4)}. The worked example: q = (${r.q.join(", ")}). The CNN: ${row.perTensor}% per-tensor, ${row.perChannel}% per-channel.`
            : `2 bits: 3 levels (−1.27, 0, 1.27). Every weight smaller than half the step rounds to 0. The CNN: ${row.perTensor}% per-tensor, ${row.perChannel}% per-channel; one epoch of QAT brings it back to about 86%.`,
      bits,
      readout: qText(bits),
    }
  }),
]

function QuantScene() {
  const { step } = useViz()
  const f = QH_FRAMES[step]!
  const X = (v: number) => 200 + v * 130
  const r = f.bits === null ? null : quantizeSym(QUANT_W, f.bits)
  const levels =
    r === null || r.qmax > 20
      ? []
      : Array.from({ length: 2 * r.qmax + 1 }, (_, k) => (k - r.qmax) * r.scale)
  return (
    <div className="space-y-2 p-4">
      <Readout text={f.readout} />
      <Svg label={f.narration} h={200}>
        <line x1={X(-1.4)} y1={100} x2={X(1.4)} y2={100} stroke="var(--rule)" />
        {[-1, -0.5, 0, 0.5, 1].map((t) => (
          <text key={t} x={X(t)} y={190} fontSize={10} textAnchor="middle" fill="var(--muted)">
            {t}
          </text>
        ))}
        {r !== null && r.qmax > 20 && (
          <rect
            x={X(-1.27)}
            y={92}
            width={X(1.27) - X(-1.27)}
            height={16}
            fill="var(--accent)"
            fillOpacity={0.15}
          />
        )}
        {levels.map((l, k) => (
          <line
            key={k}
            x1={X(l)}
            y1={85}
            x2={X(l)}
            y2={115}
            stroke="var(--accent)"
            strokeOpacity={0.6}
          />
        ))}
        {QUANT_W.map((w, k) => (
          <g key={k}>
            <circle cx={X(w)} cy={70} r={5} fill="var(--ink)" />
            <text
              x={X(w)}
              y={56 - (k % 2) * 12}
              fontSize={10}
              textAnchor="middle"
              fill="var(--ink)"
            >
              {w}
            </text>
            {r !== null && (
              <>
                <line
                  x1={X(w)}
                  y1={75}
                  x2={X(r.deq[k]!)}
                  y2={130}
                  stroke="var(--muted)"
                  strokeDasharray="3 2"
                />
                <circle cx={X(r.deq[k]!)} cy={135} r={5} fill="var(--hard)" />
                <text
                  x={X(r.deq[k]!)}
                  y={155 + (k % 2) * 12}
                  fontSize={10}
                  textAnchor="middle"
                  fill="var(--hard)"
                >
                  {r.deq[k]!.toFixed(r.qmax > 20 ? 2 : 3)}
                </text>
              </>
            )}
          </g>
        ))}
      </Svg>
    </div>
  )
}

export function QuantHistogramViz() {
  return (
    <VizFrame
      title="Snapping weights to an integer grid"
      caption="Lesson 59's six weights, quantized symmetrically. Black: the float values; red: where they land after rounding to the grid (vertical lines). Fewer bits mean a coarser grid set by the largest weight."
      steps={QH_FRAMES}
      intervalMs={3600}
    >
      <QuantScene />
    </VizFrame>
  )
}

// ---------------------------------------------------------------- lesson 60: MapCalculatorViz

const PR = prCurve()
const AP = ap101()
type McFrame = VizStep & { shown: number; envelope: boolean; readout: string }
const MC_FRAMES: McFrame[] = [
  ...AP_TP.map((tp, k) => ({
    label: `Detection ${k + 1}`,
    narration: `Detection ${k + 1} (score rank ${k + 1}) is a ${tp ? "true positive: it overlaps an unmatched object enough" : "false positive: no unmatched object overlaps it enough"}. Precision ${PR.points[k]!.precision.toFixed(3)}, recall ${PR.points[k]!.recall.toFixed(3)} of the ${AP_GT} objects.`,
    shown: k + 1,
    envelope: false,
    readout: `${tp ? "TP" : "FP"} → P = ${PR.points[k]!.precision.toFixed(3)}, R = ${PR.points[k]!.recall.toFixed(3)}`,
  })),
  {
    label: "Envelope and AP",
    narration: `Replace each precision by the best one at higher recall (the dashed envelope), read it at 101 recall points and average: AP = ${AP.toFixed(4)}. The false positive ranked second costs less than it would ranked first.`,
    shown: AP_TP.length,
    envelope: true,
    readout: `101-point AP = ${AP.toFixed(4)}`,
  },
  {
    label: "Stricter IoU",
    narration: `Over a whole benchmark (lesson 60's 20 images), the same matching at IoU 0.5 gives mAP ${COCO_MAP.at50}; at 0.75, ${COCO_MAP.at75}; averaged over 0.5 to 0.95, ${COCO_MAP.all}. Loose boxes become false positives as the threshold rises.`,
    shown: AP_TP.length,
    envelope: true,
    readout: `mAP@.5 ${COCO_MAP.at50} · mAP@.75 ${COCO_MAP.at75} · mAP@[.5:.95] ${COCO_MAP.all}`,
  },
]

function MapScene() {
  const { step } = useViz()
  const f = MC_FRAMES[step]!
  const X = (r: number) => 60 + r * 300
  const Y = (p: number) => 190 - p * 160
  const pts = PR.points.slice(0, f.shown)
  return (
    <div className="space-y-2 p-4">
      <Readout text={f.readout} />
      <Svg label={f.narration} h={230}>
        <line x1={X(0)} y1={Y(0)} x2={X(1)} y2={Y(0)} stroke="var(--rule)" />
        <line x1={X(0)} y1={Y(0)} x2={X(0)} y2={Y(1)} stroke="var(--rule)" />
        <text x={X(1)} y={Y(0) + 16} fontSize={10} textAnchor="end" fill="var(--muted)">
          recall
        </text>
        <text x={X(0) - 6} y={Y(1) + 4} fontSize={10} textAnchor="end" fill="var(--muted)">
          precision 1
        </text>
        {pts.map((p, k) => (
          <g key={k}>
            <circle
              cx={X(p.recall)}
              cy={Y(p.precision)}
              r={5}
              fill={AP_TP[k] ? "var(--easy)" : "var(--hard)"}
            />
            <text x={X(p.recall) + 8} y={Y(p.precision) - 6} fontSize={10} fill="var(--ink)">
              {k + 1}
            </text>
          </g>
        ))}
        {f.envelope && (
          <polyline
            points={[
              `${X(0)},${Y(PR.envelope[0]!)}`,
              ...PR.points.map((p, k) => `${X(p.recall)},${Y(PR.envelope[k]!)}`),
            ].join(" ")}
            fill="none"
            stroke="var(--accent)"
            strokeDasharray="5 3"
            strokeWidth={2}
          />
        )}
        {AP_TP.map((tp, k) => (
          <text
            key={k}
            x={X(0) + k * 26}
            y={222}
            fontSize={10}
            fill={k < f.shown ? (tp ? "var(--easy)" : "var(--hard)") : "var(--muted)"}
          >
            {tp ? "TP" : "FP"}
          </text>
        ))}
      </Svg>
    </div>
  )
}

export function MapCalculatorViz() {
  return (
    <VizFrame
      title="From ranked detections to average precision"
      caption="Lesson 60's worked example: four detections, ranked by score, against three objects. Each one moves the precision–recall point; the envelope and a 101-point average give AP."
      steps={MC_FRAMES}
      intervalMs={3000}
    >
      <MapScene />
    </VizFrame>
  )
}

// ---------------------------------------------------------------- lesson 61: NgramOverlapViz

const NG = ngramMatches()
const BLEU = sentenceBleu()
type NoFrame = VizStep & { n: number | null; readout: string }
const NO_FRAMES: NoFrame[] = [
  ...NG.map((m) => ({
    label: `${m.n}-grams`,
    narration: `${m.matched} of the hypothesis's ${m.total} ${m.n === 1 ? "words" : `${m.n}-grams`} appear in the reference (clipped to the reference's counts): p${m.n} = ${m.matched}/${m.total}.${m.n === 4 ? " Not one 4-gram matches." : ""}`,
    n: m.n,
    readout: `p${m.n} = ${m.matched}/${m.total} = ${(m.matched / m.total).toFixed(3)}`,
  })),
  {
    label: "BLEU and ROUGE",
    narration: `Brevity penalty e^(1 − 7/6) = ${BLEU.bp.toFixed(4)}; the geometric mean of the four precisions is 0 because p4 = 0, so sentence BLEU = ${BLEU.bleu}. ROUGE-1 F1, which only needs single words, is ${rouge1().toFixed(4)}. Corpus-level pooling (or smoothing) is what makes BLEU usable.`,
    n: null,
    readout: `BP = ${BLEU.bp.toFixed(4)} · BLEU = ${BLEU.bleu} · ROUGE-1 = ${rouge1().toFixed(4)}`,
  },
]

function NgramScene() {
  const { step } = useViz()
  const f = NO_FRAMES[step]!
  const ref = NG_REF.split(" ")
  const m = f.n === null ? null : NG[f.n - 1]!
  return (
    <div className="space-y-2 p-4">
      <Readout text={f.readout} />
      <Svg label={f.narration} h={250}>
        <text x={4} y={22} fontSize={10} fill="var(--muted)">
          reference
        </text>
        {ref.map((w, k) => (
          <text key={k} x={76 + k * 46} y={22} fontSize={12} fill="var(--ink)">
            {w}
          </text>
        ))}
        <text x={4} y={46} fontSize={10} fill="var(--muted)">
          hypothesis
        </text>
        {NG_HYP.split(" ").map((w, k) => (
          <text key={k} x={76 + k * 46} y={46} fontSize={12} fill="var(--ink)">
            {w}
          </text>
        ))}
        {m?.grams.map((g, k) => (
          <g key={k}>
            <rect
              x={70}
              y={62 + k * 26}
              width={260}
              height={22}
              rx={5}
              fill={g.hit ? "var(--easy)" : "var(--hard)"}
              fillOpacity={0.18}
            />
            <text x={80} y={77 + k * 26} fontSize={12} fill="var(--ink)">
              {g.gram}
            </text>
            <text
              x={320}
              y={77 + k * 26}
              fontSize={12}
              textAnchor="end"
              fill={g.hit ? "var(--easy)" : "var(--hard)"}
            >
              {g.hit ? "in reference" : "not matched"}
            </text>
          </g>
        ))}
        {f.n === null &&
          NG.map((x, k) => (
            <g key={x.n}>
              <text x={80} y={82 + k * 26} fontSize={12} fill="var(--ink)">
                p{x.n} = {x.matched}/{x.total}
              </text>
              <rect
                x={160}
                y={70 + k * 26}
                width={Math.max(2, (x.matched / x.total) * 170)}
                height={16}
                rx={3}
                fill="var(--accent)"
                fillOpacity={0.6}
              />
            </g>
          ))}
      </Svg>
    </div>
  )
}

export function NgramOverlapViz() {
  return (
    <VizFrame
      title="BLEU's n-gram overlap"
      caption="Lesson 61's worked example: which 1-, 2-, 3- and 4-grams of the hypothesis appear in the reference, the clipped precisions, the brevity penalty and the resulting BLEU (and ROUGE-1)."
      steps={NO_FRAMES}
      intervalMs={3200}
    >
      <NgramScene />
    </VizFrame>
  )
}
