"use client"

import { VizFrame, useViz, type VizStep } from "../../_shared/viz-frame"
import {
  averagePrecision,
  confusion,
  EMAILS,
  metrics,
  pairwiseAuc,
  prCurve,
  rocAuc,
  rocCurve,
  type Counts,
} from "./model"

const f2 = (v: number) => v.toFixed(2)
const f3 = (v: number) => v.toFixed(3)

function Matrix({ c, focus }: { c: Counts; focus?: "row" | "col" | "diag" | "all" }) {
  const cell = (label: string, value: number, x: number, y: number, on: boolean, good: boolean) => (
    <g>
      <rect
        x={x}
        y={y}
        width={64}
        height={46}
        rx={6}
        fill={good ? "var(--easy)" : "var(--hard)"}
        fillOpacity={on ? 0.3 : 0.08}
        stroke={on ? "var(--ink)" : "var(--rule)"}
        strokeWidth={on ? 2 : 1}
      />
      <text x={x + 32} y={y + 20} fontSize={11} textAnchor="middle" fill="var(--muted)">
        {label}
      </text>
      <text
        x={x + 32}
        y={y + 38}
        fontSize={16}
        fontWeight={700}
        textAnchor="middle"
        fill="var(--ink)"
      >
        {value}
      </text>
    </g>
  )
  const on = (k: "tp" | "fp" | "fn" | "tn") =>
    focus === "all" ||
    (focus === "diag" && (k === "tp" || k === "tn")) ||
    (focus === "col" && (k === "tp" || k === "fp")) ||
    (focus === "row" && (k === "tp" || k === "fn"))
  return (
    <svg
      viewBox="0 0 220 150"
      className="mx-auto h-auto w-full max-w-[15rem]"
      role="img"
      aria-label={`Confusion matrix: TP ${c.tp}, FP ${c.fp}, FN ${c.fn}, TN ${c.tn}`}
    >
      <text x={150} y={12} fontSize={11} textAnchor="middle" fill="var(--ink)">
        predicted
      </text>
      <text x={116} y={28} fontSize={10} textAnchor="middle" fill="var(--muted)">
        spam
      </text>
      <text x={184} y={28} fontSize={10} textAnchor="middle" fill="var(--muted)">
        not spam
      </text>
      <text x={6} y={60} fontSize={10} fill="var(--muted)">
        actual spam
      </text>
      <text x={6} y={110} fontSize={10} fill="var(--muted)">
        actual not
      </text>
      {cell("TP", c.tp, 84, 34, on("tp"), true)}
      {cell("FN", c.fn, 152, 34, on("fn"), false)}
      {cell("FP", c.fp, 84, 84, on("fp"), false)}
      {cell("TN", c.tn, 152, 84, on("tn"), true)}
    </svg>
  )
}

/** The 20 emails as a ranked strip: shape = true class, filled = predicted spam at the threshold. */
function Strip({ threshold }: { threshold: number | null }) {
  const sx = (s: number) => 14 + (1 - s) * 292
  return (
    <svg
      viewBox="0 0 320 64"
      className="mx-auto h-auto w-full max-w-md"
      role="img"
      aria-label="Emails ranked by spam score"
    >
      <line x1={14} y1={34} x2={306} y2={34} stroke="var(--muted)" />
      {EMAILS.map((e, i) => {
        const predicted = threshold !== null && e.score >= threshold
        const x = sx(e.score)
        const y = 34 + (i % 2 ? 9 : -9)
        return e.label === 1 ? (
          <circle
            key={i}
            cx={x}
            cy={y}
            r={5}
            fill={predicted ? "var(--accent)" : "none"}
            stroke="var(--accent)"
            strokeWidth={1.6}
          />
        ) : (
          <rect
            key={i}
            x={x - 4.5}
            y={y - 4.5}
            width={9}
            height={9}
            fill={predicted ? "var(--hard)" : "none"}
            stroke="var(--hard)"
            strokeWidth={1.6}
          />
        )
      })}
      {threshold !== null && (
        <g>
          <line
            x1={sx(threshold)}
            y1={10}
            x2={sx(threshold)}
            y2={56}
            stroke="var(--ink)"
            strokeWidth={1.5}
            strokeDasharray="4 3"
          />
          <text x={sx(threshold) + 4} y={62} fontSize={10} fill="var(--ink)">
            threshold {threshold}
          </text>
        </g>
      )}
      <text x={14} y={10} fontSize={10} fill="var(--muted)">
        score 1.0 (most spam-like)
      </text>
      <text x={306} y={10} fontSize={10} textAnchor="end" fill="var(--muted)">
        0.0
      </text>
    </svg>
  )
}

// ---------------------------------------------------------------- lesson 14

const T = 0.5
const C5 = confusion(EMAILS, T)
const M5 = metrics(C5)
/** The accuracy trap: 1,000 emails, 10 spam, a model that never says spam. */
const TRAP: Counts = { tp: 0, fp: 0, fn: 10, tn: 990 }
const MT = metrics(TRAP)
export const CM = { counts: C5, metrics: M5, trap: MT }

type CMFrame = VizStep & {
  threshold: number | null
  counts: Counts
  focus?: "row" | "col" | "diag" | "all"
  readout: string
}
const CM_FRAMES: CMFrame[] = [
  {
    label: "Scores",
    narration:
      "A spam filter scored 20 emails. Circles are real spam (8), squares are not (12). Higher scores look more like spam, but the two kinds overlap.",
    threshold: null,
    counts: C5,
    readout: "8 spam · 12 not spam",
  },
  {
    label: "Threshold 0.5",
    narration: `Call everything with score ≥ 0.5 spam (filled shapes). Every email lands in one of four cells: ${C5.tp} spam caught (TP), ${C5.fn} spam missed (FN), ${C5.fp} good emails flagged (FP), ${C5.tn} good emails passed (TN).`,
    threshold: T,
    counts: C5,
    focus: "all",
    readout: `TP ${C5.tp} · FN ${C5.fn} · FP ${C5.fp} · TN ${C5.tn}`,
  },
  {
    label: "Accuracy",
    narration: `Accuracy is the diagonal over everything: (${C5.tp} + ${C5.tn}) / 20 = ${f2(M5.accuracy)}. It treats both kinds of mistake as equally bad.`,
    threshold: T,
    counts: C5,
    focus: "diag",
    readout: `accuracy = ${f2(M5.accuracy)}`,
  },
  {
    label: "Precision",
    narration: `Precision looks down the "predicted spam" column: of the ${C5.tp + C5.fp} emails flagged, ${C5.tp} really were spam, so precision = ${f3(M5.precision)}. "When it says spam, how often is it right?"`,
    threshold: T,
    counts: C5,
    focus: "col",
    readout: `precision = TP / (TP + FP) = ${f3(M5.precision)}`,
  },
  {
    label: "Recall",
    narration: `Recall looks along the "actual spam" row: of the 8 spam emails, ${C5.tp} were caught, so recall = ${f3(M5.recall)}. "Of all the spam, how much did it find?"`,
    threshold: T,
    counts: C5,
    focus: "row",
    readout: `recall = TP / (TP + FN) = ${f3(M5.recall)}`,
  },
  {
    label: "F1 and MCC",
    narration: `F1 is the harmonic mean of precision and recall: ${f3(M5.f1)}. MCC uses all four cells, like a correlation between prediction and truth: ${f3(M5.mcc)} (1 is perfect, 0 is no better than chance).`,
    threshold: T,
    counts: C5,
    focus: "all",
    readout: `F1 = ${f3(M5.f1)} · MCC = ${f3(M5.mcc)}`,
  },
  {
    label: "The 99% trap",
    narration: `Different data: 1,000 emails, only 10 spam, and a "model" that never says spam. Accuracy ${(MT.accuracy * 100).toFixed(0)}%! But recall is ${MT.recall}, F1 is ${MT.f1} and MCC is ${MT.mcc}: it is useless. Accuracy hides failure on the rare class.`,
    threshold: null,
    counts: TRAP,
    focus: "diag",
    readout: `accuracy ${MT.accuracy} · recall ${MT.recall} · MCC ${MT.mcc}`,
  },
]

function CMScene() {
  const { step } = useViz()
  const f = CM_FRAMES[step]!
  return (
    <div className="space-y-2 p-4">
      <p className="text-center">
        <code className="bg-surface-2 inline-block max-w-full rounded-md px-3 py-1 font-mono text-sm break-words">
          {f.readout}
        </code>
      </p>
      {step < CM_FRAMES.length - 1 && <Strip threshold={f.threshold} />}
      <Matrix c={f.counts} focus={f.focus} />
    </div>
  )
}

export function ConfusionMatrixViz() {
  return (
    <VizFrame
      title="The confusion matrix and the metrics built from it"
      caption="Twenty emails ranked by a spam filter's score. A threshold turns scores into predictions; every metric in this lesson is a different way of reading the four counts."
      steps={CM_FRAMES}
      intervalMs={3600}
    >
      <CMScene />
    </VizFrame>
  )
}

// ---------------------------------------------------------------- lesson 15

const ROC = rocCurve(EMAILS)
const PR = prCurve(EMAILS)
export const CURVES = {
  auc: rocAuc(EMAILS),
  pairAuc: pairwiseAuc(EMAILS),
  ap: averagePrecision(EMAILS),
}
const THRESHOLDS = [0.9, 0.7, 0.5, 0.35, 0.2]

type TFrame = VizStep & { threshold: number | null }
const T_FRAMES: TFrame[] = [
  ...THRESHOLDS.map((t, i): TFrame => {
    const c = confusion(EMAILS, t)
    const m = metrics(c)
    const notes = [
      "A strict threshold: few emails flagged, almost all of them spam (high precision), but most spam slips through (low recall).",
      "Lower the threshold and recall rises; the first good email gets flagged.",
      "The default 0.5: a balance, but nothing makes 0.5 special for a score.",
      "Lower still: nearly all spam caught, at the price of more false alarms.",
      "Very lenient: every spam caught (recall 1), but two thirds of the good emails are flagged too.",
    ]
    return {
      label: `t = ${t}`,
      narration: `${notes[i]} TPR (recall) ${f2(m.recall)}, FPR ${f2(m.fpr)}, precision ${f2(m.precision)}. TP ${c.tp}, FP ${c.fp}.`,
      threshold: t,
    }
  }),
  {
    label: "AUC and AP",
    narration: `Sweeping every threshold traces both curves. ROC AUC = ${f3(CURVES.auc)}: a random spam email outscores a random good one ${(CURVES.pairAuc * 100).toFixed(1)}% of the time. Average precision = ${f3(CURVES.ap)}, the area under the PR curve as scikit-learn computes it.`,
    threshold: null,
  },
]

function CurvePlot({ kind, threshold }: { kind: "roc" | "pr"; threshold: number | null }) {
  const S = 120
  const sx = (v: number) => 26 + v * S
  const sy = (v: number) => 8 + (1 - v) * S
  const pts =
    kind === "roc"
      ? ROC.map((p) => ({ x: p.fpr, y: p.tpr, t: p.threshold }))
      : [
          { x: 0, y: 1, t: Infinity },
          ...PR.map((p) => ({ x: p.recall, y: p.precision, t: p.threshold })),
        ]
  const current =
    threshold === null
      ? null
      : (() => {
          const m = metrics(confusion(EMAILS, threshold))
          return kind === "roc" ? { x: m.fpr, y: m.recall } : { x: m.recall, y: m.precision }
        })()
  // ROC is a step plot of the points; PR is drawn as sklearn's step (precision held until the next recall).
  const path = pts.map((p) => `${sx(p.x)},${sy(p.y)}`).join(" ")
  return (
    <svg
      viewBox="0 0 156 156"
      className="h-auto w-full"
      role="img"
      aria-label={kind === "roc" ? "ROC curve" : "Precision–recall curve"}
    >
      <rect x={26} y={8} width={S} height={S} fill="none" stroke="var(--muted)" />
      {kind === "roc" ? (
        <line
          x1={sx(0)}
          y1={sy(0)}
          x2={sx(1)}
          y2={sy(1)}
          stroke="var(--rule)"
          strokeDasharray="4 3"
        />
      ) : (
        <line
          x1={sx(0)}
          y1={sy(8 / 20)}
          x2={sx(1)}
          y2={sy(8 / 20)}
          stroke="var(--rule)"
          strokeDasharray="4 3"
        />
      )}
      <polyline points={path} fill="none" stroke="var(--accent)" strokeWidth={2.2} />
      {current && <circle cx={sx(current.x)} cy={sy(current.y)} r={5} fill="var(--hard)" />}
      <text x={86} y={150} fontSize={10} textAnchor="middle" fill="var(--ink)">
        {kind === "roc" ? "FPR" : "recall"}
      </text>
      <text
        x={10}
        y={70}
        fontSize={10}
        textAnchor="middle"
        fill="var(--ink)"
        transform="rotate(-90 10 70)"
      >
        {kind === "roc" ? "TPR (recall)" : "precision"}
      </text>
    </svg>
  )
}

function ThresholdScene() {
  const { step } = useViz()
  const f = T_FRAMES[step]!
  return (
    <div className="space-y-2 p-4">
      <Strip threshold={f.threshold} />
      <div className="mx-auto grid max-w-md grid-cols-2 gap-3">
        <div>
          <p className="text-muted text-center text-xs">ROC (dashed: random)</p>
          <CurvePlot kind="roc" threshold={f.threshold} />
        </div>
        <div>
          <p className="text-muted text-center text-xs">Precision–recall (dashed: share of spam)</p>
          <CurvePlot kind="pr" threshold={f.threshold} />
        </div>
      </div>
    </div>
  )
}

export function ThresholdRocPrViz() {
  return (
    <VizFrame
      title="One threshold, one point; all thresholds, two curves"
      caption="The same 20 emails as lesson 14. Each step moves the threshold; the red dot is that threshold's point on the ROC curve (left) and the precision–recall curve (right)."
      steps={T_FRAMES}
      intervalMs={3400}
    >
      <ThresholdScene />
    </VizFrame>
  )
}
