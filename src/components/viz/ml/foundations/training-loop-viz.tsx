"use client"

import { cn } from "@/lib/utils"
import { VizFrame, useViz, type VizStep } from "../../_shared/viz-frame"
import { stepsPerEpoch, trainingSchedule } from "../model"

const N = 10
const BATCH = 4
const EPOCHS = 2
const EVENTS = trainingSchedule(N, BATCH, EPOCHS, 1)
const PER_EPOCH = stepsPerEpoch(N, BATCH)

const CODE = [
  "for epoch in range(2):              # one pass over all 10 samples",
  "    for xb, yb in loader:           # batches of 4 (last one: 2)",
  "        loss = loss_fn(model(xb), yb)   # forward + loss",
  "        optimizer.zero_grad()",
  "        loss.backward()             # gradients",
  "        optimizer.step()            # ONE step: update weights",
  "    evaluate(model, val_loader)     # end of epoch: check validation",
]

const STEPS: VizStep[] = [
  {
    label: "Setup",
    narration: `10 training samples, batch size 4, 2 epochs. Steps per epoch = ceil(10 / 4) = ${PER_EPOCH}, so training makes ${PER_EPOCH * EPOCHS} optimizer steps in total.`,
  },
  ...EVENTS.map((e) => ({
    label: `Epoch ${e.epoch} · step ${e.step}`,
    narration:
      `Batch ${e.batch} of epoch ${e.epoch}: samples ${e.samples.map((s) => s + 1).join(", ")}. Forward, loss, backward, then optimizer.step() updates the weights once.` +
      (e.samples.length < BATCH
        ? ` This last batch has only ${e.samples.length} samples (10 = 4 + 4 + 2).`
        : "") +
      (e.batch === PER_EPOCH
        ? " The epoch ends: every sample was seen once, so the loop checks the validation set."
        : ""),
  })),
  {
    label: "Summary",
    narration: `${EPOCHS} epochs × ${PER_EPOCH} steps = ${PER_EPOCH * EPOCHS} steps; ${N * EPOCHS} sample visits. Epochs count passes over the data, steps count weight updates.`,
  },
]

function activeLines(step: number) {
  if (step === 0) return [0]
  if (step > EVENTS.length) return []
  const e = EVENTS[step - 1]!
  return e.batch === PER_EPOCH ? [1, 2, 3, 4, 5, 6] : [1, 2, 3, 4, 5]
}

function Scene() {
  const { step } = useViz()
  const e = step >= 1 && step <= EVENTS.length ? EVENTS[step - 1]! : undefined
  const done = step > EVENTS.length
  const lines = activeLines(step)
  return (
    <div className="space-y-3 p-4">
      <ol
        className="mx-auto flex max-w-lg flex-wrap justify-center gap-1.5"
        aria-label="Training samples"
      >
        {Array.from({ length: N }, (_, i) => (
          <li
            key={i}
            className={cn(
              "flex size-10 items-center justify-center rounded-md border-2 font-mono text-sm",
              e?.samples.includes(i)
                ? "border-accent bg-accent text-accent-ink font-bold"
                : "border-rule bg-surface",
            )}
          >
            {i + 1}
          </li>
        ))}
      </ol>
      <dl
        className="mx-auto grid max-w-lg grid-cols-2 gap-2 text-center sm:grid-cols-4"
        aria-label="Counters"
      >
        {[
          ["epoch", e ? `${e.epoch} / ${EPOCHS}` : done ? `${EPOCHS} / ${EPOCHS}` : "–"],
          ["batch in epoch", e ? `${e.batch} / ${PER_EPOCH}` : "–"],
          ["global step", e ? String(e.step) : done ? String(EVENTS.length) : "0"],
          ["samples seen", e ? String(e.seen) : done ? String(N * EPOCHS) : "0"],
        ].map(([k, v]) => (
          <div key={k} className="border-rule bg-surface rounded-md border px-2 py-1">
            <dt className="text-muted text-xs">{k}</dt>
            <dd className="m-0 font-mono text-lg font-semibold">{v}</dd>
          </div>
        ))}
      </dl>
      <pre
        tabIndex={0}
        aria-label="The training loop"
        className="border-rule bg-code-bg mx-auto max-w-lg overflow-x-auto rounded-md border py-2 font-mono text-[0.8rem] leading-relaxed"
      >
        {CODE.map((line, i) => (
          <span key={i} className={cn("block px-3", lines.includes(i) && "bg-highlight")}>
            {line}
          </span>
        ))}
      </pre>
    </div>
  )
}

export function TrainingLoopViz() {
  return (
    <VizFrame
      title="Epochs, batches and steps"
      caption="A step is one weight update from one batch. An epoch is one full pass over the training set. Batch size decides how many steps fit in an epoch, and shuffling means each epoch sees the samples in a new order."
      steps={STEPS}
      intervalMs={2200}
    >
      <Scene />
    </VizFrame>
  )
}
