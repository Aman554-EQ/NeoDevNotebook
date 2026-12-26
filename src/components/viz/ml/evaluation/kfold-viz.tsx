"use client"

import { VizFrame, useViz, type VizStep } from "../../_shared/viz-frame"
import { groupFolds, kfold, SAMPLES, stratified, timeSeriesSplit } from "./model"

type Role = "train" | "test" | "val" | "unused" | "leak"
type Row = { label: string; roles: Role[] }
type Frame = VizStep & { rows: Row[]; showGroups?: boolean; note: string }

const N = SAMPLES.length
const rolesFor = (test: number[], train?: number[]): Role[] =>
  SAMPLES.map((s) =>
    test.includes(s.id) ? "test" : !train || train.includes(s.id) ? "train" : "unused",
  )
const positivesIn = (ids: number[]) => ids.filter((i) => SAMPLES[i]!.label === 1).length

const KF = kfold(N, 5)
const ST = stratified(SAMPLES, 5)
const GR = groupFolds(SAMPLES)
const TS = timeSeriesSplit(N, 4)
export const FOLDS = { kfold: KF, stratified: ST, group: GR, time: TS }

const FRAMES: Frame[] = [
  {
    label: "Hold-out",
    narration:
      "The simplest split: train on 12 samples, tune on 4 (validation), report on 4 (test). Cheap, but the score depends on which 4 samples happened to land in validation, and only 60% of the data trains the model.",
    rows: [
      {
        label: "split",
        roles: SAMPLES.map((s) => (s.id < 12 ? "train" : s.id < 16 ? "val" : "test")),
      },
    ],
    note: "60 / 20 / 20",
  },
  {
    label: "5-fold CV",
    narration: `5-fold cross-validation: cut the data into 5 folds; train on 4, score on the 5th, five times. Every sample is scored exactly once, and the average of 5 scores is far less noisy than one hold-out score. But this file is sorted by label: the test folds hold ${KF.map(positivesIn).join(", ")} positives. Three folds never test a positive at all.`,
    rows: KF.map((t, f) => ({ label: `fold ${f + 1}`, roles: rolesFor(t) })),
    note: `positives per test fold: ${KF.map(positivesIn).join(" · ")}`,
  },
  {
    label: "Stratified",
    narration: `Stratified k-fold deals each class out across the folds, so every test fold has the same class balance as the whole dataset: ${ST.map(positivesIn).join(", ")} positives. Essential for imbalanced classification (scikit-learn uses it by default for classifiers).`,
    rows: ST.map((t, f) => ({ label: `fold ${f + 1}`, roles: rolesFor(t) })),
    note: `positives per test fold: ${ST.map(positivesIn).join(" · ")}`,
  },
  {
    label: "Group k-fold",
    narration:
      "The 20 rows are 5 patients with 4 visits each (outlined). If a patient's visits land in both training and test, the model can recognise the patient instead of learning the disease. Group k-fold keeps each patient entirely on one side.",
    rows: GR.map((t, f) => ({ label: `patient ${f + 1}`, roles: rolesFor(t) })),
    showGroups: true,
    note: "one patient per test fold",
  },
  {
    label: "Time-series split",
    narration:
      "When rows are in time order and you'll predict the future, never train on the future. Time-series split trains on everything before each test block (an expanding window) and leaves later rows unused.",
    rows: TS.map((s, f) => ({ label: `split ${f + 1}`, roles: rolesFor(s.test, s.train) })),
    note: "train only on the past",
  },
  {
    label: "Leakage inside CV",
    narration:
      "The classic bug: fit the scaler (or feature selection) on all 20 rows, then cross-validate. The test fold's values (striped) already shaped the preprocessing, so the score is optimistic. Fix: put the preprocessing in a Pipeline, so it's refitted on the 4 training folds every time.",
    rows: [
      { label: "scaler fit", roles: SAMPLES.map(() => "leak") },
      { label: "fold 1", roles: rolesFor(KF[0]!) },
    ],
    note: "preprocessing must see training folds only",
  },
]

const FILL: Record<Role, string> = {
  train: "var(--accent)",
  test: "var(--hard)",
  val: "var(--medium)",
  unused: "none",
  leak: "url(#kfold-stripes)",
}

function Grid({ frame }: { frame: Frame }) {
  const cell = 14
  const gap = 2
  const left = 72
  const top = 18
  const width = left + N * (cell + gap) + 4
  const height = top + frame.rows.length * (cell + 8) + 6
  return (
    <svg
      viewBox={`0 0 ${width} ${height}`}
      className="mx-auto h-auto w-full max-w-lg"
      role="img"
      aria-label={frame.narration}
    >
      <defs>
        <pattern
          id="kfold-stripes"
          width={4}
          height={4}
          patternUnits="userSpaceOnUse"
          patternTransform="rotate(45)"
        >
          <rect width={4} height={4} fill="var(--accent)" fillOpacity={0.35} />
          <line x1={0} y1={0} x2={0} y2={4} stroke="var(--hard)" strokeWidth={2} />
        </pattern>
      </defs>
      {SAMPLES.map((s) => (
        <text
          key={s.id}
          x={left + s.id * (cell + gap) + cell / 2}
          y={12}
          fontSize={9}
          textAnchor="middle"
          fill={s.label === 1 ? "var(--ink)" : "var(--muted)"}
          fontWeight={s.label === 1 ? 700 : 400}
        >
          {s.label === 1 ? "+" : "·"}
        </text>
      ))}
      {frame.rows.map((row, r) => (
        <g key={r}>
          <text
            x={left - 6}
            y={top + r * (cell + 8) + cell - 2}
            fontSize={11.5}
            textAnchor="end"
            fill="var(--ink)"
          >
            {row.label}
          </text>
          {row.roles.map((role, i) => (
            <rect
              key={i}
              x={left + i * (cell + gap)}
              y={top + r * (cell + 8)}
              width={cell}
              height={cell}
              rx={2}
              fill={FILL[role]}
              fillOpacity={role === "train" ? 0.45 : 1}
              stroke={frame.showGroups ? "var(--ink)" : "var(--rule)"}
              strokeWidth={frame.showGroups && SAMPLES[i]!.group % 2 === 0 ? 1.4 : 0.8}
            />
          ))}
        </g>
      ))}
    </svg>
  )
}

function Scene() {
  const { step } = useViz()
  const f = FRAMES[step]!
  return (
    <div className="space-y-3 p-4">
      <Grid frame={f} />
      <div className="flex flex-wrap justify-center gap-x-4 gap-y-1 text-xs">
        <span>
          <span className="bg-accent/45 mr-1 inline-block size-3 align-middle" aria-hidden />
          train
        </span>
        <span>
          <span className="bg-hard mr-1 inline-block size-3 align-middle" aria-hidden />
          test
        </span>
        <span>
          <span className="bg-medium mr-1 inline-block size-3 align-middle" aria-hidden />
          validation
        </span>
        <span>
          <span className="border-rule mr-1 inline-block size-3 border align-middle" aria-hidden />
          unused
        </span>
        <span className="text-muted">top row: + = positive sample</span>
      </div>
      <p className="text-center font-mono text-xs">{f.note}</p>
    </div>
  )
}

export function KFoldViz() {
  return (
    <VizFrame
      title="Splitting data for validation"
      caption="Twenty samples (columns) in file order. Each row is one train/test split; the strategies differ in which samples may be tested together and what training may see."
      steps={FRAMES}
      intervalMs={3800}
    >
      <Scene />
    </VizFrame>
  )
}
