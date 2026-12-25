"use client"

import { VizFrame, useViz, type VizStep } from "../../_shared/viz-frame"
import {
  abarAt,
  clipLoss,
  columnSoftmax,
  klNormal,
  latentWalk,
  MOONS,
  nearestDigit,
  noised,
  normals,
  REPARAM,
  reparamZ,
  similarity,
  softmaxRows,
  VAE_CLASSES,
} from "./model"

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

// ---------------------------------------------------------------- lesson 53: ClipMatrixViz

export const CLIP_S = similarity()
export const CLIP_LOSS = clipLoss(CLIP_S, 0.1)
export const CLIP_LOSS_T1 = clipLoss(CLIP_S, 1).loss
export const CLIP_LOSS_T001 = clipLoss(CLIP_S, 0.01).loss
const ROW_P = softmaxRows(CLIP_S, 0.1)
const COL_P = columnSoftmax(CLIP_S, 0.1)

type CmFrame = VizStep & {
  values: "none" | "sim" | "row" | "col"
  /** Temperature for the softmax tables (default 0.1). */
  tau?: number
  readout: string
  focusRow?: number
  focusCol?: number
}
const CM_FRAMES: CmFrame[] = [
  {
    label: "A batch of pairs",
    narration:
      "A batch of 4 image–caption pairs. Each image and each caption is encoded and L2-normalised; the true pairs sit on the diagonal of the 4 × 4 table of every image against every caption.",
    values: "none",
    readout: "4 images × 4 captions · targets: the diagonal",
  },
  {
    label: "Similarities",
    narration: `Cosine similarities S = U Vᵀ. The diagonal is near 0.98; the biggest wrong match is image 2 with caption 4 (${f3(CLIP_S[1]![3]!)}), because image 4 and caption 4 sit between images 1 and 2.`,
    values: "sim",
    readout: `diagonal ${CLIP_S.map((r, i) => f3(r[i]!)).join(", ")}`,
  },
  {
    label: "Rows: image → caption",
    narration: `Divide by τ = 0.1 and softmax each row: each image picks a caption. Image 1 gives its own caption ${f3(ROW_P[0]![0]!)}; image 4 is the least sure (${f3(ROW_P[3]![3]!)}). The image → text loss is the mean of −log(diagonal) = ${CLIP_LOSS.i2t.toFixed(4)}.`,
    values: "row",
    readout: `loss image→text ${CLIP_LOSS.i2t.toFixed(4)}`,
    focusRow: 3,
  },
  {
    label: "Columns: caption → image",
    narration: `The same over each column: each caption picks an image. The text → image loss is ${CLIP_LOSS.t2i.toFixed(4)}; CLIP's loss is the average of both directions, ${CLIP_LOSS.loss.toFixed(4)}.`,
    values: "col",
    readout: `CLIP loss (${CLIP_LOSS.i2t.toFixed(4)} + ${CLIP_LOSS.t2i.toFixed(4)}) / 2 = ${CLIP_LOSS.loss.toFixed(4)}`,
    focusCol: 3,
  },
  {
    label: "Temperature",
    narration: `The same similarities with τ = 1 give a loss of ${CLIP_LOSS_T1.toFixed(4)}: the softmax is too flat to separate 0.98 from 0.78. With τ = 0.01 the loss is ${CLIP_LOSS_T001.toFixed(4)}. CLIP learns τ; it ends at 1/τ = 100.`,
    values: "row",
    tau: 1,
    readout: `τ = 1: ${CLIP_LOSS_T1.toFixed(4)} · τ = 0.1: ${CLIP_LOSS.loss.toFixed(4)} · τ = 0.01: ${CLIP_LOSS_T001.toFixed(4)}`,
  },
  {
    label: "Zero-shot",
    narration:
      "Zero-shot classification reuses one row: replace the captions with one per class ('a photo of a dog.'), embed a new image, and predict the class whose caption it matches best. No training images of those classes are needed.",
    values: "row",
    readout: "ŷ = argmax over classes of cos(image, caption of class c)",
    focusRow: 0,
  },
]

function ClipMatrixScene() {
  const { step } = useViz()
  const f = CM_FRAMES[step]!
  const cell = 60
  const x0 = 100
  const y0 = 34
  const tau = f.tau ?? 0.1
  const table =
    f.values === "row"
      ? tau === 0.1
        ? ROW_P
        : softmaxRows(CLIP_S, tau)
      : f.values === "col"
        ? COL_P
        : CLIP_S
  return (
    <div className="space-y-2 p-4">
      <Readout text={f.readout} />
      <Svg label={f.narration} h={300}>
        {[0, 1, 2, 3].map((j) => (
          <text
            key={`c${j}`}
            x={x0 + j * cell + cell / 2}
            y={y0 - 10}
            fontSize={10}
            textAnchor="middle"
            fill="var(--ink)"
          >
            caption {j + 1}
          </text>
        ))}
        {[0, 1, 2, 3].map((i) => (
          <text
            key={`r${i}`}
            x={x0 - 10}
            y={y0 + i * cell + cell / 2 + 4}
            fontSize={11}
            textAnchor="end"
            fill="var(--ink)"
          >
            image {i + 1}
          </text>
        ))}
        {table.map((row, i) =>
          row.map((v, j) => {
            const diag = i === j
            const focus = f.focusRow === i || f.focusCol === j
            return (
              <g key={`${i}-${j}`}>
                <rect
                  x={x0 + j * cell + 1}
                  y={y0 + i * cell + 1}
                  width={cell - 2}
                  height={cell - 2}
                  rx={4}
                  fill={diag ? "var(--easy)" : "var(--accent)"}
                  fillOpacity={f.values === "none" ? (diag ? 0.35 : 0.08) : 0.12 + 0.75 * v}
                  stroke={focus ? "var(--hard)" : "var(--rule)"}
                  strokeWidth={focus ? 2 : 1}
                />
                {f.values !== "none" && (
                  <text
                    x={x0 + j * cell + cell / 2}
                    y={y0 + i * cell + cell / 2 + 4}
                    fontSize={11}
                    textAnchor="middle"
                    fill="var(--ink)"
                  >
                    {f3(v)}
                  </text>
                )}
              </g>
            )
          }),
        )}
        <text
          x={x0 + 2 * cell}
          y={y0 + 4 * cell + 22}
          fontSize={11}
          textAnchor="middle"
          fill="var(--muted)"
        >
          {f.values === "sim"
            ? "cosine similarity"
            : f.values === "row"
              ? `softmax over each row (τ = ${tau})`
              : f.values === "col"
                ? `softmax over each column (τ = ${tau})`
                : "green: matching pairs"}
        </text>
      </Svg>
    </div>
  )
}

export function ClipMatrixViz() {
  return (
    <VizFrame
      title="CLIP's similarity matrix"
      caption="Every image in a batch is compared with every caption. Training makes each row and each column pick its diagonal entry; zero-shot classification uses one row with captions you write."
      steps={CM_FRAMES}
      intervalMs={3800}
    >
      <ClipMatrixScene />
    </VizFrame>
  )
}

// ---------------------------------------------------------------- lesson 54: LatentSpaceWalkViz

export const WALK = latentWalk()
export const REPARAM_Z = reparamZ(REPARAM.mu, REPARAM.sigma, REPARAM.eps)
export const REPARAM_KL = klNormal(REPARAM.mu, REPARAM.sigma)
/** Six draws z ~ N(0, I) from a seeded generator, labelled by the nearest digit region. */
const PRIOR_DRAWS = normals(12, 5)
const PRIOR_SAMPLES: [number, number][] = Array.from({ length: 6 }, (_, k) => [
  PRIOR_DRAWS[2 * k]!,
  PRIOR_DRAWS[2 * k + 1]!,
])

type LwFrame = VizStep & {
  show: "prior" | "codes" | "reparam" | "walk" | "sample"
  readout: string
}
const LW_FRAMES: LwFrame[] = [
  {
    label: "The prior",
    narration:
      "A VAE's latent space with 2 numbers per image. The KL term pulls every code towards the prior N(0, I): the circles mark 1 and 2 standard deviations.",
    show: "prior",
    readout: "p(z) = N(0, I)",
  },
  {
    label: "Digit regions",
    narration:
      "The mean codes of each digit's test images (lesson 54, cell 4). Every digit has its own region; 0, 1 and 7 sit furthest out, about 2 from the origin. Each image is a small cloud, σ between 0.03 and 0.09; the ellipses mark ±2σ, to scale.",
    show: "codes",
    readout: "q(z | x) = N(μ(x), σ(x)²) per image",
  },
  {
    label: "Reparameterisation",
    narration: `The worked example in one dimension: μ = ${REPARAM.mu}, σ = ${REPARAM.sigma}, ε = ${REPARAM.eps} gives z = μ + σ·ε = ${REPARAM_Z.toFixed(2)}. The randomness sits in ε, so gradients reach μ and σ. Its KL to N(0, 1) is ${REPARAM_KL.toFixed(3)} nats.`,
    show: "reparam",
    readout: `z = ${REPARAM.mu} + ${REPARAM.sigma} × ${REPARAM.eps} = ${REPARAM_Z.toFixed(2)} · KL = ${REPARAM_KL.toFixed(3)}`,
  },
  {
    label: "A walk",
    narration: `A straight walk in 8 steps from the mean code of '1' to that of '0'. On the way it crosses the regions of ${[...new Set(WALK.map(nearestDigit))].join(", ")}; the decoded images in the lesson's figure morph through them.`,
    show: "walk",
    readout: `from (${VAE_CLASSES[1]!.mu.join(", ")}) to (${VAE_CLASSES[0]!.mu.join(", ")})`,
  },
  {
    label: "Sampling",
    narration:
      "Generating: draw z from N(0, I) and decode. Because the KL term filled the prior's area with digit regions, random points land in or between them and decode to digit-like images.",
    show: "sample",
    readout: `z ~ N(0, I) → nearest regions ${PRIOR_SAMPLES.map(nearestDigit).join(", ")}`,
  },
]

/** Digits whose label goes left of the cloud, so neighbours (9 and 4, 8 and 5) don't collide. */
const LABEL_LEFT = new Set([9, 8, 3])

function LatentScene() {
  const { step } = useViz()
  const f = LW_FRAMES[step]!
  const s = 54
  const cx = 200
  const cy = 136
  const X = (z: number) => cx + z * s
  const Y = (z: number) => cy - z * s
  return (
    <div className="space-y-2 p-4">
      <Readout text={f.readout} />
      <Svg label={f.narration} h={272}>
        <line x1={X(-3.2)} y1={Y(0)} x2={X(3.2)} y2={Y(0)} stroke="var(--rule)" />
        <line x1={X(0)} y1={Y(-2.4)} x2={X(0)} y2={Y(2.4)} stroke="var(--rule)" />
        <text x={X(3.2)} y={Y(0) - 4} fontSize={10} textAnchor="end" fill="var(--muted)">
          z₁
        </text>
        <text x={X(0) + 4} y={Y(2.4) + 10} fontSize={10} fill="var(--muted)">
          z₂
        </text>
        {[1, 2].map((r) => (
          <circle
            key={r}
            cx={X(0)}
            cy={Y(0)}
            r={r * s}
            fill="none"
            stroke="var(--muted)"
            strokeDasharray="4 3"
            opacity={f.show === "reparam" ? 0.3 : 0.8}
          />
        ))}
        {f.show !== "prior" &&
          f.show !== "reparam" &&
          VAE_CLASSES.map((c) => (
            <g key={c.digit}>
              <ellipse
                cx={X(c.mu[0])}
                cy={Y(c.mu[1])}
                rx={Math.max(2, 2 * c.sigma[0] * s)}
                ry={Math.max(2, 2 * c.sigma[1] * s)}
                fill="var(--accent)"
                fillOpacity={0.35}
                stroke="var(--accent)"
              />
              <text
                x={X(c.mu[0]) + (LABEL_LEFT.has(c.digit) ? -12 : 7)}
                y={Y(c.mu[1]) - 5}
                fontSize={11}
                fontWeight={600}
                fill="var(--ink)"
              >
                {c.digit}
              </text>
            </g>
          ))}
        {f.show === "reparam" && (
          <g>
            <line
              x1={X(REPARAM.mu - 2 * REPARAM.sigma)}
              y1={Y(0)}
              x2={X(REPARAM.mu + 2 * REPARAM.sigma)}
              y2={Y(0)}
              stroke="var(--accent)"
              strokeWidth={6}
              strokeOpacity={0.3}
            />
            <circle cx={X(REPARAM.mu)} cy={Y(0)} r={5} fill="var(--accent)" />
            <text
              x={X(REPARAM.mu)}
              y={Y(0) + 20}
              fontSize={11}
              textAnchor="middle"
              fill="var(--ink)"
            >
              μ = {REPARAM.mu}
            </text>
            <circle cx={X(REPARAM_Z)} cy={Y(0)} r={5} fill="var(--hard)" />
            <text
              x={X(REPARAM_Z)}
              y={Y(0) - 12}
              fontSize={11}
              textAnchor="middle"
              fill="var(--ink)"
            >
              z = {REPARAM_Z.toFixed(2)}
            </text>
            <text
              x={X(REPARAM.mu)}
              y={Y(0) + 36}
              fontSize={10}
              textAnchor="middle"
              fill="var(--muted)"
            >
              band: μ ± 2σ
            </text>
          </g>
        )}
        {f.show === "walk" && (
          <g>
            <polyline
              points={WALK.map(([a, b]) => `${X(a)},${Y(b)}`).join(" ")}
              fill="none"
              stroke="var(--hard)"
              strokeWidth={2}
            />
            {WALK.map(([a, b], k) => (
              <circle key={k} cx={X(a)} cy={Y(b)} r={3.5} fill="var(--hard)" />
            ))}
          </g>
        )}
        {f.show === "sample" &&
          PRIOR_SAMPLES.map(([a, b], k) => (
            <g key={k}>
              <circle
                cx={X(a)}
                cy={Y(b)}
                r={4}
                fill="var(--easy)"
                stroke="var(--ink)"
                strokeWidth={0.5}
              />
            </g>
          ))}
      </Svg>
    </div>
  )
}

export function LatentSpaceWalkViz() {
  return (
    <VizFrame
      title="A VAE's latent space"
      caption="Each digit occupies a region of the 2-D latent space, and each image is a small Gaussian cloud in it. The KL term keeps the regions inside the prior, so walks and random samples decode to digits."
      steps={LW_FRAMES}
      intervalMs={3800}
    >
      <LatentScene />
    </VizFrame>
  )
}

// ---------------------------------------------------------------- lesson 55: DiffusionSliderViz

export const DIFFUSION_TS = [0, 50, 100, 250, 500, 750, 1000]
type DsFrame = VizStep & { t: number; readout: string }
const DS_FRAMES: DsFrame[] = DIFFUSION_TS.map((t) => {
  const a = abarAt(t)
  const snr = t === 0 ? "∞" : (a / (1 - a)).toPrecision(3)
  return {
    t,
    label: `t = ${t}`,
    narration:
      t === 0
        ? "The data x₀: two moons, standardised. Every step of the forward process will shrink it a little and add a little Gaussian noise."
        : t === 1000
          ? `t = 1000: ᾱ = ${a.toExponential(1)}, essentially pure noise N(0, I). Sampling starts here and runs the learned denoiser backwards.`
          : `t = ${t}: ᾱ = ${a.toFixed(4)}, so x_t = ${Math.sqrt(a).toFixed(3)}·x₀ + ${Math.sqrt(1 - a).toFixed(3)}·ε in one jump. ${
              t <= 50
                ? "The moons are still clear."
                : t === 100
                  ? "The moons are still visible, blurred by the noise."
                  : t === 250
                    ? "Signal and noise now have about the same variance (SNR ≈ 1)."
                    : "Less than 8% of the variance is signal; the shape is gone."
            }`,
    readout:
      t === 0
        ? "x₀ ~ data"
        : `ᾱ_${t} = ${t === 1000 ? a.toExponential(2) : a.toFixed(4)} · √ᾱ = ${Math.sqrt(a).toFixed(4)} · √(1 − ᾱ) = ${Math.sqrt(1 - a).toFixed(4)} · SNR = ${snr}`,
  }
})

function DiffusionScene() {
  const { step } = useViz()
  const f = DS_FRAMES[step]!
  const pts = noised(f.t)
  const s = 42
  const X = (v: number) => 200 + v * s
  const Y = (v: number) => 104 - v * s
  return (
    <div className="space-y-2 p-4">
      <Readout text={f.readout} />
      <Svg label={f.narration} h={236}>
        <defs>
          <clipPath id="diffusion-clip">
            <rect x={0} y={0} width={400} height={204} />
          </clipPath>
        </defs>
        <g clipPath="url(#diffusion-clip)">
          {pts.map(([a, b], i) => (
            <circle
              key={i}
              cx={X(a)}
              cy={Y(b)}
              r={2.6}
              fill={MOONS[i]!.label === 0 ? "var(--accent)" : "var(--medium)"}
              fillOpacity={0.8}
            />
          ))}
        </g>
        <rect x={12} y={222} width={376} height={6} rx={3} fill="var(--surface-2)" />
        <rect x={12} y={222} width={(376 * f.t) / 1000} height={6} rx={3} fill="var(--hard)" />
        <text x={12} y={216} fontSize={10} fill="var(--muted)">
          t = 0
        </text>
        <text x={388} y={216} fontSize={10} textAnchor="end" fill="var(--muted)">
          t = 1000
        </text>
      </Svg>
    </div>
  )
}

export function DiffusionSliderViz() {
  return (
    <VizFrame
      title="The forward process, one jump at a time"
      caption="Each frame jumps straight from the data to step t with the closed form x_t = √ᾱ_t·x₀ + √(1 − ᾱ_t)·ε, using DDPM's linear schedule and the same noise ε for every point."
      steps={DS_FRAMES}
      intervalMs={2800}
    >
      <DiffusionScene />
    </VizFrame>
  )
}
