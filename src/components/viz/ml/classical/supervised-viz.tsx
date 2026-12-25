"use client"

import { VizFrame, useViz, type VizStep } from "../../_shared/viz-frame"
import {
  accuracy,
  boost,
  BOOST_X,
  BOOST_Y,
  buildTree,
  countLeaves,
  distanceContrast,
  fitSvm,
  forest,
  knnProb,
  moons,
  neighbours,
  predictTree,
  spamPosterior,
  SVM_POINTS,
  type Node,
  type P2,
} from "./model"
import { Plot, Readout, SceneGrid, sx, sy } from "./plot"

const pct = (v: number) => `${Math.round(v * 100)}%`
const f2 = (v: number) => v.toFixed(2)

// ---------------------------------------------------------------- lesson 18: kNN

export const MOONS = moons(60)
const MOONS_TEST = moons(200, 0.14, 17)
const Q = { x: 0.52, y: 0.55 }
type KnnFrame = VizStep & { k: number | null; showQuery: boolean; contrast?: boolean }
export const KNN = {
  near5: neighbours(MOONS, Q, 5),
  acc: Object.fromEntries(
    [1, 5, 25].map((k) => [k, accuracy(MOONS_TEST, (q) => knnProb(MOONS, q, k))]),
  ) as Record<number, number>,
  contrast: [2, 10, 100, 1000].map((d) => ({ d, ratio: distanceContrast(d) })),
}
const votes5 = KNN.near5.filter((n) => n.p.label === 1).length

const KNN_FRAMES: KnnFrame[] = [
  {
    label: "A new point",
    narration:
      "Sixty labelled points in two interleaving moons, and one new point (the cross). kNN doesn't train a model; it keeps the data and decides when asked.",
    k: null,
    showQuery: true,
  },
  {
    label: "Its 5 nearest",
    narration: `Find the 5 training points closest to the cross. ${votes5} of them are circles and ${5 - votes5} squares, so the vote says ${votes5 >= 3 ? "circle" : "square"} with probability ${votes5}/5.`,
    k: 5,
    showQuery: true,
  },
  {
    label: "k = 1",
    narration: `Do that for every point of the plane. With k = 1 each training point owns its own little region: a jagged boundary that follows every noisy point. Accuracy on 200 new points: ${pct(KNN.acc[1]!)}.`,
    k: 1,
    showQuery: false,
  },
  {
    label: "k = 5",
    narration: `k = 5 averages out single noisy points: a smoother boundary, accuracy ${pct(KNN.acc[5]!)} on new points.`,
    k: 5,
    showQuery: false,
  },
  {
    label: "k = 25",
    narration: `k = 25 averages over almost half of each class: the boundary is too smooth to follow the moons' curve, accuracy ${pct(KNN.acc[25]!)}. Small k = high variance, large k = high bias (lesson 13).`,
    k: 25,
    showQuery: false,
  },
  {
    label: "Many dimensions",
    narration: `The catch: in high dimensions "nearest" stops meaning much. For 500 random points, the farthest is ${f2(KNN.contrast[0]!.ratio)}× as far as the nearest in 2D, but only ${f2(KNN.contrast[3]!.ratio)}× in 1,000 dimensions: everything is about equally far. That's the curse of dimensionality.`,
    k: null,
    showQuery: false,
    contrast: true,
  },
]

function KnnScene() {
  const { step } = useViz()
  const f = KNN_FRAMES[step]!
  if (f.contrast) {
    return (
      <SceneGrid>
        <svg
          viewBox="0 0 260 170"
          className="mx-auto h-auto w-full max-w-sm"
          role="img"
          aria-label={f.narration}
        >
          {KNN.contrast.map((c, i) => {
            const w = Math.min(200, (c.ratio - 1) * 6 + 4)
            return (
              <g key={c.d}>
                <text x={58} y={30 + i * 36} fontSize={12} textAnchor="end" fill="var(--ink)">
                  {c.d} dims
                </text>
                <rect x={64} y={18 + i * 36} width={w} height={16} fill="var(--accent)" />
                <text x={70 + w} y={31 + i * 36} fontSize={11} fill="var(--ink)">
                  {f2(c.ratio)}×
                </text>
              </g>
            )
          })}
          <text x={130} y={164} fontSize={11} textAnchor="middle" fill="var(--muted)">
            farthest ÷ nearest distance
          </text>
        </svg>
        <Readout rows={[["meaning", "1× = all points equally far"]]} />
      </SceneGrid>
    )
  }
  const ns = f.showQuery && f.k ? neighbours(MOONS, Q, f.k) : []
  const radius = ns.length ? ns.at(-1)!.d : 0
  return (
    <SceneGrid>
      <Plot
        points={MOONS}
        prob={f.k && !f.showQuery ? (q) => knnProb(MOONS, q, f.k!) : undefined}
        label={f.narration}
        grid={f.k === 1 ? 50 : 40}
      >
        {ns.length > 0 && (
          <circle
            cx={sx(Q.x)}
            cy={sy(Q.y)}
            r={radius * 220}
            fill="none"
            stroke="var(--ink)"
            strokeDasharray="4 3"
          />
        )}
        {ns.map((n) => (
          <line
            key={n.i}
            x1={sx(Q.x)}
            y1={sy(Q.y)}
            x2={sx(n.p.x)}
            y2={sy(n.p.y)}
            stroke="var(--ink)"
            strokeWidth={1.2}
          />
        ))}
        {f.showQuery && (
          <path
            d={`M${sx(Q.x) - 6} ${sy(Q.y) - 6} l12 12 M${sx(Q.x) + 6} ${sy(Q.y) - 6} l-12 12`}
            stroke="var(--ink)"
            strokeWidth={2.5}
          />
        )}
      </Plot>
      <Readout
        rows={[
          ["k", f.k ? String(f.k) : "–"],
          ["test accuracy", f.k && !f.showQuery ? pct(KNN.acc[f.k]!) : "–"],
        ]}
      />
    </SceneGrid>
  )
}

export function KnnViz() {
  return (
    <VizFrame
      title="k-nearest neighbours: vote among the closest"
      caption="Circles and squares are the training data; the shading is the share of the k nearest neighbours that are circles. Change k and watch the boundary go from jagged to smooth."
      steps={KNN_FRAMES}
      intervalMs={3600}
    >
      <KnnScene />
    </VizFrame>
  )
}

// ---------------------------------------------------------------- lesson 19: naive Bayes

const EMAIL_WORDS = ["free", "winner", "meeting"] as const
export const BAYES = spamPosterior([...EMAIL_WORDS])
const BAYES_FRAMES: VizStep[] = BAYES.map((s, i) =>
  i === 0
    ? {
        label: "Prior",
        narration: `Before reading the email: 40 of the 100 training emails were spam, so P(spam) = ${f2(s.p)}.`,
      }
    : {
        label: `"${s.word}"`,
        narration: `The email contains "${s.word}". That word is ${f2(s.ratio)}× as likely in spam as in normal email, so the odds of spam are multiplied by ${f2(s.ratio)}: P(spam) = ${f2(s.p)}.${i === BAYES.length - 1 ? " Each word updates the belief independently: that's the naive assumption." : ""}`,
      },
)

function BayesScene() {
  const { step } = useViz()
  return (
    <SceneGrid>
      <svg
        viewBox="0 0 280 180"
        className="mx-auto h-auto w-full max-w-sm"
        role="img"
        aria-label={BAYES_FRAMES[step]!.narration}
      >
        {BAYES.slice(0, step + 1).map((s, i) => {
          const h = s.p * 130
          return (
            <g key={i}>
              <rect
                x={20 + i * 64}
                y={150 - h}
                width={44}
                height={h}
                fill="var(--hard)"
                fillOpacity={i === step ? 1 : 0.45}
              />
              <rect
                x={20 + i * 64}
                y={20}
                width={44}
                height={130 - h}
                fill="var(--accent)"
                fillOpacity={i === step ? 0.35 : 0.15}
              />
              <text x={42 + i * 64} y={145 - h} fontSize={11} textAnchor="middle" fill="var(--ink)">
                {pct(s.p)}
              </text>
              <text x={42 + i * 64} y={166} fontSize={11} textAnchor="middle" fill="var(--ink)">
                {s.word ?? "prior"}
              </text>
              {i > 0 && (
                <text x={42 + i * 64} y={14} fontSize={10} textAnchor="middle" fill="var(--muted)">
                  ×{f2(s.ratio)}
                </text>
              )}
            </g>
          )
        })}
      </svg>
      <Readout
        rows={[
          ["P(spam | words so far)", pct(BAYES[step]!.p)],
          ["red bar", "P(spam)"],
        ]}
      />
    </SceneGrid>
  )
}

export function BayesUpdateViz() {
  return (
    <VizFrame
      title="Naive Bayes: one word at a time"
      caption='A spam filter reads an email containing "free", "winner" and "meeting". Each word multiplies the odds of spam by how much more (or less) common it is in spam.'
      steps={BAYES_FRAMES}
      intervalMs={3200}
    >
      <BayesScene />
    </VizFrame>
  )
}

// ---------------------------------------------------------------- lesson 20: SVM

const WITH_OUTLIER: P2[] = [...SVM_POINTS, { x: 0.36, y: 0.6, label: 1 }]
export const SVMS = {
  hard: fitSvm(SVM_POINTS, 1000),
  softBig: fitSvm(WITH_OUTLIER, 100),
  softSmall: fitSvm(WITH_OUTLIER, 10),
}
type SvmFrame = VizStep & { data: P2[]; fit: ReturnType<typeof fitSvm> | null; others?: boolean }
const SVM_FRAMES: SvmFrame[] = [
  {
    label: "Many separators",
    narration:
      "Two classes, perfectly separable. Infinitely many lines separate them (three shown). Which is best?",
    data: SVM_POINTS,
    fit: null,
    others: true,
  },
  {
    label: "Maximum margin",
    narration: `The SVM picks the line with the widest empty band (the margin) between the classes: width ${f2(SVMS.hard.width)}. A wide margin means small changes to new points don't flip the decision.`,
    data: SVM_POINTS,
    fit: SVMS.hard,
  },
  {
    label: "Support vectors",
    narration: `Only the ${SVMS.hard.support.length} points on the margin's edges (ringed) decide where the line goes: the support vectors. Move any other point (without crossing the margin) and the answer doesn't change.`,
    data: SVM_POINTS,
    fit: SVMS.hard,
  },
  {
    label: "An outlier, large C",
    narration: `Add one circle deep among the squares. With a large C (100), every margin violation is expensive: the line tilts towards the outlier and the margin shrinks to ${f2(SVMS.softBig.width)}.`,
    data: WITH_OUTLIER,
    fit: SVMS.softBig,
  },
  {
    label: "Small C: soft margin",
    narration: `With C = 10, violations are cheaper than a narrow margin: the SVM gives up on the outlier (it ends up on the wrong side), lets ${SVMS.softSmall.violations} points sit inside the margin, and keeps a much wider band (${f2(SVMS.softSmall.width)}). C trades margin width against training mistakes, like 1/λ in lesson 13.`,
    data: WITH_OUTLIER,
    fit: SVMS.softSmall,
  },
]

function lineAt(w: [number, number], b: number, c: number) {
  // w₀x + w₁y + b = c → y = (c − b − w₀x)/w₁
  const y = (x: number) => (c - b - w[0] * x) / w[1]
  return { x1: sx(0), y1: sy(y(0)), x2: sx(1), y2: sy(y(1)) }
}

function SvmScene() {
  const { step } = useViz()
  const f = SVM_FRAMES[step]!
  return (
    <SceneGrid>
      <Plot points={f.data} label={f.narration}>
        {f.others &&
          [
            [1, 1.15],
            [0.4, 0.75],
            [2.2, 1.3],
          ].map(([a, c], i) => (
            <line key={i} {...lineAt([a!, 1], -c!, 0)} stroke="var(--muted)" strokeWidth={1.5} />
          ))}
        {f.fit && (
          <>
            <line {...lineAt(f.fit.w, f.fit.b, 0)} stroke="var(--ink)" strokeWidth={2} />
            <line {...lineAt(f.fit.w, f.fit.b, 1)} stroke="var(--ink)" strokeDasharray="5 4" />
            <line {...lineAt(f.fit.w, f.fit.b, -1)} stroke="var(--ink)" strokeDasharray="5 4" />
          </>
        )}
        {f.fit &&
          step >= 2 &&
          f.fit.support.map((i) => (
            <circle
              key={i}
              cx={sx(f.data[i]!.x)}
              cy={sy(f.data[i]!.y)}
              r={8}
              fill="none"
              stroke="var(--ink)"
              strokeWidth={1.5}
            />
          ))}
      </Plot>
      <Readout
        rows={[
          ["margin width", f.fit ? f2(f.fit.width) : "?"],
          ["support vectors", f.fit && step >= 2 ? String(f.fit.support.length) : "–"],
          ["C", step >= 3 ? (step === 3 ? "100" : "10") : "–"],
        ]}
      />
    </SceneGrid>
  )
}

export function MarginExplorerViz() {
  return (
    <VizFrame
      title="Support vector machines: the widest street"
      caption="The solid line is the decision boundary, the dashed lines are the edges of the margin. Then an outlier shows what the soft-margin parameter C does."
      steps={SVM_FRAMES}
      intervalMs={3600}
    >
      <SvmScene />
    </VizFrame>
  )
}

// ---------------------------------------------------------------- lesson 22: decision trees

const TREE_DEPTHS = [1, 2, 4, 8] as const
export const TREES = TREE_DEPTHS.map((d) => {
  const tree = buildTree(MOONS, d)
  return {
    depth: d,
    tree,
    leaves: countLeaves(tree),
    train: accuracy(MOONS, (q) => predictTree(tree, q)),
    test: accuracy(MOONS_TEST, (q) => predictTree(tree, q)),
  }
})

/** All split lines of a tree, each clipped to the region of its node. */
function splitLines(
  node: Node,
  box = { x0: 0, x1: 1, y0: 0, y1: 1 },
  out: React.ReactNode[] = [],
  depth = 0,
) {
  if (node.kind === "leaf") return out
  const t = node.threshold
  out.push(
    node.feature === "x" ? (
      <line
        key={out.length}
        x1={sx(t)}
        x2={sx(t)}
        y1={sy(box.y0)}
        y2={sy(box.y1)}
        stroke="var(--ink)"
        strokeWidth={Math.max(1, 2.6 - depth * 0.5)}
      />
    ) : (
      <line
        key={out.length}
        y1={sy(t)}
        y2={sy(t)}
        x1={sx(box.x0)}
        x2={sx(box.x1)}
        stroke="var(--ink)"
        strokeWidth={Math.max(1, 2.6 - depth * 0.5)}
      />
    ),
  )
  const [l, r] =
    node.feature === "x"
      ? [
          { ...box, x1: t },
          { ...box, x0: t },
        ]
      : [
          { ...box, y1: t },
          { ...box, y0: t },
        ]
  splitLines(node.left, l, out, depth + 1)
  splitLines(node.right, r, out, depth + 1)
  return out
}

const root = TREES[0]!.tree
const TREE_FRAMES: VizStep[] = TREES.map((t, i) => ({
  label: `Depth ${t.depth}`,
  narration:
    i === 0 && root.kind === "split"
      ? `The first split is the single question that best separates the classes: "${root.feature} ≤ ${f2(root.threshold)}?". It lowers the Gini impurity from ${f2(root.impurity)} by ${f2(root.gain)}. Training accuracy ${pct(t.train)}.`
      : i < 3
        ? `Depth ${t.depth}: each region is split again by its own best question. ${t.leaves} leaves; training accuracy ${pct(t.train)}, new data ${pct(t.test)}.`
        : `Depth ${t.depth}: ${t.leaves} leaves carve tiny boxes around single points. Training accuracy ${pct(t.train)}, but new data only ${pct(t.test)}: a deep tree overfits. Limit depth, leaf size, or prune.`,
}))

function TreeScene() {
  const { step } = useViz()
  const t = TREES[step]!
  return (
    <SceneGrid>
      <Plot
        points={MOONS}
        prob={(q) => predictTree(t.tree, q)}
        label={TREE_FRAMES[step]!.narration}
        grid={50}
      >
        {splitLines(t.tree)}
      </Plot>
      <Readout
        rows={[
          ["max depth", String(t.depth)],
          ["leaves", String(t.leaves)],
          ["train / new data", `${pct(t.train)} / ${pct(t.test)}`],
        ]}
      />
    </SceneGrid>
  )
}

export function TreeSplitBuilderViz() {
  return (
    <VizFrame
      title="A decision tree, one level at a time"
      caption="Each split is an axis-aligned question (x ≤ t or y ≤ t) chosen to make the two sides as pure as possible. The shading is each leaf's share of circles."
      steps={TREE_FRAMES}
      intervalMs={3600}
    >
      <TreeScene />
    </VizFrame>
  )
}

// ---------------------------------------------------------------- lesson 23: bagging

const RF = forest(MOONS, 25, 6, true)
const BAG = forest(MOONS, 25, 6, false)
const deep = TREES[3]!
export const ENSEMBLE = {
  single: deep.test,
  bagging: accuracy(MOONS_TEST, (q) => BAG.predict(q)),
  forest: accuracy(MOONS_TEST, (q) => RF.predict(q)),
  oob: RF.oob,
  first3: [0, 1, 2].map((k) => accuracy(MOONS_TEST, (q) => predictTree(RF.members[k]!.tree, q))),
}
type BagFrame = VizStep & { prob: (q: { x: number; y: number }) => number }
const BAG_FRAMES: BagFrame[] = [
  ...[0, 1, 2].map((k): BagFrame => ({
    label: `Tree ${k + 1}`,
    narration: `Tree ${k + 1} was grown on a bootstrap sample (60 draws with replacement, so about a third of the points are left out) and picks a random feature at each split. On its own: ${pct(ENSEMBLE.first3[k]!)} on new data, with its own odd quirks.`,
    prob: (q) => predictTree(RF.members[k]!.tree, q),
  })),
  {
    label: "Vote of 25",
    narration: `Let 25 such trees vote. Their quirks differ, so they cancel; what they agree on remains. Forest accuracy on new data: ${pct(ENSEMBLE.forest)}, against ${pct(ENSEMBLE.single)} for one deep tree.`,
    prob: (q) => RF.predict(q),
  },
  {
    label: "Out-of-bag",
    narration: `Free validation: each point is scored only by the trees that didn't see it (~9 of 25). The out-of-bag accuracy, ${pct(ENSEMBLE.oob)}, estimates new-data accuracy without a separate validation set.`,
    prob: (q) => RF.predict(q),
  },
]

function BagScene() {
  const { step } = useViz()
  const f = BAG_FRAMES[step]!
  return (
    <SceneGrid>
      <Plot points={MOONS} prob={f.prob} label={f.narration} grid={44} />
      <Readout
        rows={[
          ["one deep tree", pct(ENSEMBLE.single)],
          ["random forest (25)", pct(ENSEMBLE.forest)],
          ["out-of-bag estimate", step === 4 ? pct(ENSEMBLE.oob) : "–"],
        ]}
      />
    </SceneGrid>
  )
}

export function BaggingVotesViz() {
  return (
    <VizFrame
      title="Bagging: many noisy trees, one steady vote"
      caption="Three trees from the forest, each trained on a different bootstrap sample, then the vote of all 25. Shading: the share of trees (or the tree's leaf) saying circle."
      steps={BAG_FRAMES}
      intervalMs={3600}
    >
      <BagScene />
    </VizFrame>
  )
}

// ---------------------------------------------------------------- lesson 24: boosting

const ETA = 0.5
export const BOOST = boost(BOOST_X, BOOST_Y, 40, ETA)
const SHOW = [0, 1, 2, 5, 40] as const
const BOOST_FRAMES: VizStep[] = SHOW.map((m, i) => ({
  label: m === 0 ? "Start" : `${m} stump${m > 1 ? "s" : ""}`,
  narration:
    i === 0
      ? `Start with the simplest prediction: the mean of y. MSE ${BOOST[0]!.mse.toFixed(3)}. The vertical lines are the residuals, what's still unexplained.`
      : i === 1
        ? `Fit a stump (one split) to the residuals, and add ${ETA} × its prediction. The model takes a step towards the data: MSE ${BOOST[1]!.mse.toFixed(3)}.`
        : i < 4
          ? `Each new stump fits what the model still gets wrong. After ${m}: MSE ${BOOST[m]!.mse.toFixed(3)}.`
          : `After 40 small corrections the staircase follows the curve and the jump: MSE ${BOOST[40]!.mse.toFixed(3)}. That's gradient boosting: gradient descent where each step is a tree.`,
}))

function BoostScene() {
  const { step } = useViz()
  const h = BOOST[SHOW[step]!]!
  const lo = -1.4
  const hi = 2.0
  const py = (v: number) => 10 + 220 - ((v - lo) / (hi - lo)) * 220
  return (
    <SceneGrid>
      <svg
        viewBox="0 0 260 244"
        className="mx-auto h-auto w-full max-w-sm"
        role="img"
        aria-label={BOOST_FRAMES[step]!.narration}
      >
        <rect x={20} y={10} width={220} height={220} fill="none" stroke="var(--muted)" />
        {BOOST_X.map((x, i) => (
          <line
            key={`r${i}`}
            x1={sx(x)}
            x2={sx(x)}
            y1={py(BOOST_Y[i]!)}
            y2={py(h.pred[i]!)}
            stroke="var(--hard)"
            strokeWidth={1.4}
          />
        ))}
        <polyline
          points={BOOST_X.flatMap((x, i) => [
            `${sx(x - 0.5 / 30)},${py(h.pred[i]!)}`,
            `${sx(x + 0.5 / 30)},${py(h.pred[i]!)}`,
          ]).join(" ")}
          fill="none"
          stroke="var(--accent)"
          strokeWidth={2.5}
        />
        {BOOST_X.map((x, i) => (
          <circle key={i} cx={sx(x)} cy={py(BOOST_Y[i]!)} r={3.2} fill="var(--ink)" />
        ))}
      </svg>
      <Readout
        rows={[
          ["stumps", String(SHOW[step])],
          ["learning rate η", String(ETA)],
          ["training MSE", h.mse.toFixed(3)],
        ]}
      />
    </SceneGrid>
  )
}

export function BoostingResidualsViz() {
  return (
    <VizFrame
      title="Gradient boosting: each tree fixes the last one's mistakes"
      caption="Dots are the data, the staircase is the model, red lines are the residuals. Every round adds a small one-split tree fitted to those residuals."
      steps={BOOST_FRAMES}
      intervalMs={3400}
    >
      <BoostScene />
    </VizFrame>
  )
}
