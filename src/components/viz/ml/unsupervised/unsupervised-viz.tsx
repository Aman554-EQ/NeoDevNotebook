"use client"

import { VizFrame, useViz, type VizStep } from "../../_shared/viz-frame"
import { Readout, SceneGrid, sx, sy } from "../classical/plot"
import {
  adjustedRand,
  dbscan,
  factorise,
  FILMS,
  fitDensity,
  gmm,
  kmeansPlusPlus,
  lloyd,
  moonsWithNoise,
  RATINGS,
  selfTrain,
  SEMI,
  SERVERS,
  silhouette,
  THREE_BLOBS,
  type Pt,
} from "./model"

const f2 = (v: number) => v.toFixed(2)
const f3 = (v: number) => v.toFixed(3)
const pct = (v: number) => `${Math.round(v * 100)}%`
const PALETTE = ["var(--accent)", "var(--medium)", "var(--easy)", "var(--hard)", "var(--intuition)"]
const colour = (k: number) => (k < 0 ? "var(--muted)" : PALETTE[k % PALETTE.length]!)

function Frame({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <svg
      viewBox="0 0 260 244"
      className="mx-auto h-auto w-full max-w-sm"
      role="img"
      aria-label={label}
    >
      <rect x={20} y={10} width={220} height={220} fill="none" stroke="var(--muted)" />
      {children}
    </svg>
  )
}
const Dot = ({ p, k, r = 4 }: { p: Pt; k: number; r?: number }) => (
  <circle cx={sx(p.x)} cy={sy(p.y)} r={r} fill={colour(k)} stroke="var(--ink)" strokeWidth={0.6} />
)
const Centre = ({ p, k }: { p: Pt; k: number }) => (
  <path
    d={`M${sx(p.x) - 7} ${sy(p.y) - 7} l14 14 M${sx(p.x) + 7} ${sy(p.y) - 7} l-14 14`}
    stroke={colour(k)}
    strokeWidth={4}
    strokeLinecap="round"
  />
)

// ---------------------------------------------------------------- lesson 26: k-means

const GOOD = lloyd(THREE_BLOBS, kmeansPlusPlus(THREE_BLOBS, 3))
const BAD_INIT = [
  { x: 0.5, y: 0.2 },
  { x: 0.6, y: 0.3 },
  { x: 0.45, y: 0.75 },
]
const BAD = lloyd(THREE_BLOBS, BAD_INIT)
export const KMEANS = {
  good: GOOD.at(-1)!.inertia,
  bad: BAD.at(-1)!.inertia,
  goodSteps: GOOD.length - 1,
  silhouettes: [2, 3, 4, 5].map((k) => {
    const last = lloyd(THREE_BLOBS, kmeansPlusPlus(THREE_BLOBS, k)).at(-1)!
    return { k, inertia: last.inertia, sil: silhouette(THREE_BLOBS, last.assign) }
  }),
}
type KFrame = VizStep & { state?: (typeof GOOD)[number]; colourPoints: boolean; elbow?: boolean }
const K_FRAMES: KFrame[] = [
  {
    label: "Unlabelled data",
    narration:
      "75 points, no labels. We ask k-means for k = 3 groups. It starts from 3 centres (crosses) chosen by k-means++: spread out, far from each other.",
    state: GOOD[0],
    colourPoints: false,
  },
  {
    label: "Assign",
    narration: `Step 1: give every point to its nearest centre. Inertia (sum of squared distances to the assigned centre) = ${f3(GOOD[0]!.inertia)}.`,
    state: GOOD[0],
    colourPoints: true,
  },
  {
    label: "Update",
    narration: `Step 2: move each centre to the mean of its points. Re-assign: inertia falls to ${f3(GOOD[1]!.inertia)}. Repeat both steps until nothing changes.`,
    state: GOOD[1],
    colourPoints: true,
  },
  {
    label: "Converged",
    narration: `After ${KMEANS.goodSteps} rounds nothing moves: inertia ${f3(KMEANS.good)}. Each step can only lower the inertia, so Lloyd's algorithm always stops, but only at a local minimum.`,
    state: GOOD.at(-1),
    colourPoints: true,
  },
  {
    label: "A bad start",
    narration: `Start with two centres in the bottom cluster instead: the algorithm converges to splitting that cluster in two and merging the top two. Inertia ${f3(KMEANS.bad)}, ${(KMEANS.bad / KMEANS.good).toFixed(1)}× worse, and it can't escape. That's why k-means++ seeding and several restarts (n_init) are standard.`,
    state: BAD.at(-1),
    colourPoints: true,
  },
  {
    label: "Choosing k",
    narration: `Inertia always falls as k grows (${KMEANS.silhouettes.map((s) => `k=${s.k}: ${f2(s.inertia)}`).join(", ")}): look for the elbow. The silhouette score peaks at the right k: ${KMEANS.silhouettes.map((s) => `${s.k} → ${f2(s.sil)}`).join(", ")}.`,
    colourPoints: false,
    elbow: true,
  },
]

function KMeansScene() {
  const { step } = useViz()
  const f = K_FRAMES[step]!
  if (f.elbow) {
    const max = KMEANS.silhouettes[0]!.inertia
    return (
      <SceneGrid>
        <svg
          viewBox="0 0 260 200"
          className="mx-auto h-auto w-full max-w-sm"
          role="img"
          aria-label={f.narration}
        >
          {KMEANS.silhouettes.map((s, i) => {
            const x = 50 + i * 55
            return (
              <g key={s.k}>
                <rect
                  x={x - 14}
                  y={170 - (s.inertia / max) * 140}
                  width={12}
                  height={(s.inertia / max) * 140}
                  fill="var(--accent)"
                />
                <rect
                  x={x + 2}
                  y={170 - s.sil * 140}
                  width={12}
                  height={s.sil * 140}
                  fill="var(--easy)"
                />
                <text x={x} y={186} fontSize={11} textAnchor="middle" fill="var(--ink)">
                  k={s.k}
                </text>
              </g>
            )
          })}
        </svg>
        <Readout
          rows={[
            ["blue", "inertia (scaled)"],
            ["green", "silhouette"],
            ["best k", "3"],
          ]}
        />
      </SceneGrid>
    )
  }
  const st = f.state!
  return (
    <SceneGrid>
      <Frame label={f.narration}>
        {THREE_BLOBS.map((p, i) => (
          <Dot key={i} p={p} k={f.colourPoints ? st.assign[i]! : -1} />
        ))}
        {st.centers.map((c, k) => (
          <Centre key={k} p={c} k={k} />
        ))}
      </Frame>
      <Readout rows={[["inertia", f3(st.inertia)]]} />
    </SceneGrid>
  )
}

export function KMeansStepperViz() {
  return (
    <VizFrame
      title="k-means, one assign/update round at a time"
      caption="Crosses are the cluster centres. Each round assigns every point to its nearest centre, then moves each centre to the mean of its points. Then: a bad start, and how to choose k."
      steps={K_FRAMES}
      intervalMs={3400}
    >
      <KMeansScene />
    </VizFrame>
  )
}

// ---------------------------------------------------------------- lesson 27: beyond k-means

const MOONS = moonsWithNoise(80)
const TRUTH = MOONS.map((p) => p.k)
const KM = lloyd(MOONS, [
  { x: 0.3, y: 0.6 },
  { x: 0.7, y: 0.4 },
]).at(-1)!
const GM = gmm(MOONS, [
  { x: 0.3, y: 0.6 },
  { x: 0.7, y: 0.4 },
])
const DB = dbscan(MOONS, 0.1, 4)
export const CLUSTERS = {
  kmeans: adjustedRand(TRUTH, KM.assign),
  gmm: adjustedRand(TRUTH, GM.assign),
  dbscan: adjustedRand(TRUTH, DB),
  dbNoise: DB.filter((v) => v === -1).length,
  dbClusters: new Set(DB.filter((v) => v >= 0)).size,
}
const C_FRAMES: (VizStep & { labels: number[]; soft?: boolean })[] = [
  {
    label: "The data",
    narration:
      "Two interleaving arcs and 6 scattered noise points. Humans see two curved groups instantly. Which algorithms do?",
    labels: MOONS.map(() => -1),
  },
  {
    label: "k-means",
    narration: `k-means (k = 2) cuts the plane with a straight line between two centres: it assumes round, similar-sized blobs. Agreement with the true arcs (adjusted Rand index) ${f2(CLUSTERS.kmeans)}, where 1 is perfect and 0 is chance.`,
    labels: KM.assign,
  },
  {
    label: "Gaussian mixture",
    narration: `A Gaussian mixture fitted by EM allows stretched, tilted ellipses and soft (probabilistic) membership: paler points are less certain. Still ellipses, so it can't follow an arc either: ARI ${f2(CLUSTERS.gmm)}.`,
    labels: GM.assign,
    soft: true,
  },
  {
    label: "DBSCAN",
    narration: `DBSCAN grows clusters from dense neighbourhoods (eps = 0.1, at least 4 points): it follows each arc, finds ${CLUSTERS.dbClusters} clusters without being told k, and marks ${CLUSTERS.dbNoise} points as noise (grey). ARI ${f2(CLUSTERS.dbscan)}.`,
    labels: DB,
  },
]

function ClusterScene() {
  const { step } = useViz()
  const f = C_FRAMES[step]!
  return (
    <SceneGrid>
      <Frame label={f.narration}>
        {MOONS.map((p, i) => {
          const r = f.soft ? Math.max(...GM.resp[i]!) : 1
          return (
            <circle
              key={i}
              cx={sx(p.x)}
              cy={sy(p.y)}
              r={4}
              fill={colour(f.labels[i]!)}
              fillOpacity={f.soft ? 0.25 + 0.75 * (r - 0.5) * 2 : 1}
              stroke="var(--ink)"
              strokeWidth={0.6}
            />
          )
        })}
      </Frame>
      <Readout
        rows={[
          ["k-means ARI", step >= 1 ? f2(CLUSTERS.kmeans) : "–"],
          ["GMM ARI", step >= 2 ? f2(CLUSTERS.gmm) : "–"],
          ["DBSCAN ARI", step >= 3 ? f2(CLUSTERS.dbscan) : "–"],
        ]}
      />
    </SceneGrid>
  )
}

export function ClusterCompareViz() {
  return (
    <VizFrame
      title="Three clustering algorithms, one dataset"
      caption="The same points clustered three ways. Colour = assigned cluster, grey = noise. The adjusted Rand index compares each result with the true arcs."
      steps={C_FRAMES}
      intervalMs={3800}
    >
      <ClusterScene />
    </VizFrame>
  )
}

// ---------------------------------------------------------------- lesson 29: anomaly detection

const NORMAL = SERVERS.filter((p) => !p.anomaly)
const DENS = fitDensity(NORMAL)
const EPS = [2, 0.05, 0.002] as const
export const ANOMALY = EPS.map((eps) => {
  const flagged = SERVERS.map((p) => DENS.p(p) < eps)
  const tp = SERVERS.filter((p, i) => flagged[i] && p.anomaly).length
  const fp = SERVERS.filter((p, i) => flagged[i] && !p.anomaly).length
  return { eps, flagged, tp, fp }
})
const A_FRAMES: (VizStep & { eps: number | null })[] = [
  {
    label: "Normal servers",
    narration: `Latency (across) and CPU load (up) for 60 servers behaving normally, plus 4 we'll find out about. Fit one Gaussian per feature to the normal data: mean latency ${f2(DENS.mx)}, mean load ${f2(DENS.my)}.`,
    eps: null,
  },
  ...ANOMALY.map((a, i) => ({
    label: `ε = ${a.eps}`,
    narration: [
      `p(x) is the product of the two Gaussians; contours are ellipses. Flag a point if p(x) < ε. With ε = ${a.eps}, ${a.tp} anomalies are caught but ${a.fp} normal servers are flagged too: too many false alarms.`,
      `ε = ${a.eps}: all ${a.tp} anomalies caught, ${a.fp} false alarms. ε is chosen on a small labelled validation set, by F1 (lesson 14).`,
      `ε = ${a.eps}: too strict, ${a.tp} of 4 anomalies caught. Anomaly detection learns what "normal" looks like and flags what's unlikely under it, so it needs few or no anomaly labels.`,
    ][i]!,
    eps: a.eps,
  })),
]

function AnomalyScene() {
  const { step } = useViz()
  const f = A_FRAMES[step]!
  const a = ANOMALY.find((x) => x.eps === f.eps)
  // Contour of p(x) = ε: an axis-aligned ellipse (the features are modelled as independent).
  const ellipse = (eps: number) => {
    const c = -2 * Math.log(eps * 2 * Math.PI * Math.sqrt(DENS.vx * DENS.vy))
    return c > 0 ? { rx: Math.sqrt(c * DENS.vx) * 220, ry: Math.sqrt(c * DENS.vy) * 220 } : null
  }
  const e = f.eps ? ellipse(f.eps) : null
  return (
    <SceneGrid>
      <Frame label={f.narration}>
        <defs>
          <clipPath id="anomaly-clip">
            <rect x={20} y={10} width={220} height={220} />
          </clipPath>
        </defs>
        <g clipPath="url(#anomaly-clip)">
          {EPS.map((eps) => {
            const el = ellipse(eps)
            return el ? (
              <ellipse
                key={eps}
                cx={sx(DENS.mx)}
                cy={sy(DENS.my)}
                rx={el.rx}
                ry={el.ry}
                fill="none"
                stroke="var(--rule)"
              />
            ) : null
          })}
          {e && (
            <ellipse
              cx={sx(DENS.mx)}
              cy={sy(DENS.my)}
              rx={e.rx}
              ry={e.ry}
              fill="var(--easy)"
              fillOpacity={0.08}
              stroke="var(--easy)"
              strokeWidth={2}
            />
          )}
        </g>
        {SERVERS.map((p, i) => {
          const flagged = a?.flagged[i]
          return p.anomaly ? (
            <rect
              key={i}
              x={sx(p.x) - 4.5}
              y={sy(p.y) - 4.5}
              width={9}
              height={9}
              fill="var(--hard)"
              stroke={flagged ? "var(--ink)" : "none"}
              strokeWidth={2}
            />
          ) : (
            <circle
              key={i}
              cx={sx(p.x)}
              cy={sy(p.y)}
              r={3.6}
              fill="var(--accent)"
              stroke={flagged ? "var(--hard)" : "none"}
              strokeWidth={2}
            />
          )
        })}
      </Frame>
      <Readout
        rows={[
          ["ε", f.eps ? String(f.eps) : "–"],
          ["anomalies caught", a ? `${a.tp} of 4` : "–"],
          ["false alarms", a ? String(a.fp) : "–"],
        ]}
      />
    </SceneGrid>
  )
}

export function DensityThresholdViz() {
  return (
    <VizFrame
      title="Anomaly detection with a density threshold"
      caption="Circles are normal servers, squares are the anomalies (which the model never saw labelled). A ringed point has been flagged. The green ellipse is the boundary p(x) = ε."
      steps={A_FRAMES}
      intervalMs={3600}
    >
      <AnomalyScene />
    </VizFrame>
  )
}

// ---------------------------------------------------------------- lesson 30: matrix factorisation

const MF_EPOCHS = [0, 30, 300, 3000] as const
const MF = MF_EPOCHS.map((e) => factorise(RATINGS, 2, 0.1, 0.02, e))
export const MF_FINAL = MF.at(-1)!
const rmseAt = (k: number) => (MF[k]!.history.at(-1) ?? 0).toFixed(2)
const MF_FRAMES: VizStep[] = [
  {
    label: "Sparse ratings",
    narration:
      "5 users rated some of 6 films (1–5 stars); blanks are unknown. We want to predict the blanks: that's recommendation.",
  },
  {
    label: "Start",
    narration:
      "Give every user and every film 2 small random numbers (latent factors). A predicted rating is the dot product of the user's and the film's factors. At the start the predictions are meaningless.",
  },
  {
    label: "30 steps",
    narration: `Gradient descent on the squared error of the known ratings (plus a small penalty on the factor sizes). After 30 steps the RMSE on known ratings is ${rmseAt(1)}.`,
  },
  {
    label: "300 steps",
    narration: `After 300 steps, RMSE ${rmseAt(2)}: the factors have started to separate sci-fi from romance.`,
  },
  {
    label: "Predictions",
    narration: `After 3,000 steps, RMSE ${rmseAt(3)}. The blanks are now filled with predictions (italic): users who loved the sci-fi films get high scores for the sci-fi film they haven't seen, low ones for romance. Nobody told the model which film is which genre.`,
  },
]

function MatrixScene() {
  const { step } = useViz()
  const model = step === 0 ? null : MF[step - 1]!
  return (
    <div className="overflow-x-auto p-4">
      <table
        className="mx-auto font-mono text-xs sm:text-sm"
        aria-label={MF_FRAMES[step]!.narration}
      >
        <thead>
          <tr>
            <th />
            {FILMS.map((f) => (
              <th key={f} className="text-muted px-1 font-normal">
                {f.split(" ")[0]!.slice(0, 5)}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {RATINGS.map((row, i) => (
            <tr key={i}>
              <td className="text-muted pr-1 sm:pr-2">u{i + 1}</td>
              {row.map((r, j) => {
                const p = model ? Math.min(5, Math.max(1, model.predict(i, j))) : null
                return (
                  <td
                    key={j}
                    className={`border-rule border px-1 py-1 text-center sm:px-2 ${r ? "" : "italic"}`}
                    style={{ background: r ? "var(--accent-soft)" : undefined }}
                  >
                    {r ? (
                      <>
                        <span className="block font-bold">{r}</span>
                        {model && <span className="text-muted block">{p!.toFixed(1)}</span>}
                      </>
                    ) : p !== null && step === 4 ? (
                      p.toFixed(1)
                    ) : (
                      "·"
                    )}
                  </td>
                )
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

export function MatrixFactorViz() {
  return (
    <VizFrame
      title="Matrix factorisation fills in the blanks"
      caption="Known ratings are shaded, with the model's fit underneath; blanks show the prediction (italic). The model learns 2 hidden numbers per user and per film whose dot products reproduce the known ratings, then uses them to predict the rest."
      steps={MF_FRAMES}
      intervalMs={3600}
    >
      <MatrixScene />
    </VizFrame>
  )
}

// ---------------------------------------------------------------- lesson 31: self-training

const ST = selfTrain(SEMI, 0.1, 8)
const labelledIdx = SEMI.map((p, i) => (p.label !== -1 ? i : -1)).filter((i) => i >= 0)
export const SELF = {
  counts: ST.map((l) => l.filter((v) => v !== -1).length),
  accuracy: (() => {
    const last = ST.at(-1)!
    const lab = last.filter((v) => v !== -1).length
    return SEMI.filter((p, i) => last[i] !== -1 && last[i] === p.truth).length / lab
  })(),
  baseline:
    SEMI.filter((p) => {
      let best = labelledIdx[0]!
      for (const j of labelledIdx) {
        if (
          (p.x - SEMI[j]!.x) ** 2 + (p.y - SEMI[j]!.y) ** 2 <
          (p.x - SEMI[best]!.x) ** 2 + (p.y - SEMI[best]!.y) ** 2
        )
          best = j
      }
      return SEMI[best]!.label === p.truth
    }).length / SEMI.length,
}
const SHOW = [0, 1, 2, 4, 8] as const
const S_FRAMES: VizStep[] = SHOW.map((r, i) => ({
  label: r === 0 ? "4 labels" : `Round ${r}`,
  narration:
    i === 0
      ? `80 points, only 4 labelled (large dots). A nearest-neighbour classifier using just those 4 gets ${pct(SELF.baseline)} of the points right: the labels are too few to reveal the curved shape.`
      : i < 4
        ? `Round ${r}: every unlabelled point close (within 0.1) to a labelled one takes its label, the confident pseudo-labels. ${SELF.counts[r]} points labelled now.`
        : `After 8 rounds, ${SELF.counts[8]} of 80 points carry a label, ${pct(SELF.accuracy)} of them correct: the labels spread along each arc because the unlabelled points reveal the shape. That's the cluster assumption behind semi-supervised learning.`,
}))

function SelfTrainScene() {
  const { step } = useViz()
  const labels = ST[SHOW[step]!]!
  return (
    <SceneGrid>
      <Frame label={S_FRAMES[step]!.narration}>
        {SEMI.map((p, i) => (
          <Dot key={i} p={p} k={labels[i]!} r={p.label !== -1 ? 7 : 3.6} />
        ))}
      </Frame>
      <Readout
        rows={[
          ["labelled points", `${SELF.counts[SHOW[step]!]} of 80`],
          ["grey", "unlabelled"],
        ]}
      />
    </SceneGrid>
  )
}

export function PseudoLabelRoundsViz() {
  return (
    <VizFrame
      title="Self-training: labels spread through the data"
      caption="Four labelled points and 76 unlabelled ones. Each round, the model labels the unlabelled points it is most sure about and treats them as training data for the next round."
      steps={S_FRAMES}
      intervalMs={3200}
    >
      <SelfTrainScene />
    </VizFrame>
  )
}
