import { RACE_LR, racePath, raceF, type OptimizerKind } from "./model"

export const KINDS: OptimizerKind[] = ["sgd", "momentum", "rmsprop", "adam"]
export const NAMES: Record<OptimizerKind, string> = {
  sgd: "SGD",
  momentum: "Momentum",
  rmsprop: "RMSProp",
  adam: "Adam",
}
export const TONES: Record<OptimizerKind, "hard" | "medium" | "easy" | "accent"> = {
  sgd: "hard",
  momentum: "medium",
  rmsprop: "easy",
  adam: "accent",
}
export const PATHS = Object.fromEntries(KINDS.map((k) => [k, racePath(k)])) as Record<
  OptimizerKind,
  ReturnType<typeof racePath>
>
/** Final loss after 40 steps, per optimizer (lesson 36, cell 1). */
export const RACE_FINAL = Object.fromEntries(KINDS.map((k) => [k, PATHS[k].at(-1)!.f])) as Record<
  OptimizerKind,
  number
>
export const SGD_DIVERGES = racePath("sgd", 0.21).at(-1)!.f

/** World mapping: x → three x (×0.7), y → three −z (×1.4), f → three y (×0.22). */
export const SX = 0.7
export const SZ = 1.4
export const SH = 0.22
export const X_RANGE: [number, number] = [-4.6, 2]
export const Y_RANGE: [number, number] = [-1.2, 1.2]

export type RaceFrame = { label: string; narration: string; readout: string; show: OptimizerKind[] }

const f = (v: number) => (v < 0.01 ? v.toFixed(4) : v.toFixed(3))
const describe = (k: OptimizerKind, text: string): RaceFrame => ({
  label: NAMES[k],
  narration: `Learning rate ${RACE_LR[k]}: ${text} After 40 steps f = ${f(RACE_FINAL[k])}.`,
  readout: `${NAMES[k]}, lr ${RACE_LR[k]}: f after 40 steps = ${f(RACE_FINAL[k])}`,
  show: [k],
})

export const RACE_FRAMES: RaceFrame[] = [
  {
    label: "The valley",
    narration: `f(x, y) = 0.05x² + 5y²: a long valley, 100 times steeper across (y) than along (x). Every optimizer starts at (−4, 1), where f = ${raceF(-4, 1).toFixed(1)}; the minimum is at (0, 0).`,
    readout: "f(x, y) = 0.05x² + 5y² · start (−4, 1)",
    show: [],
  },
  describe(
    "sgd",
    `the steep y-direction limits the learning rate to below 0.2 (at 0.21 it diverges to f = ${SGD_DIVERGES.toFixed(0)}). At 0.19 it zig-zags across the valley and crawls along it.`,
  ),
  describe(
    "momentum",
    "the velocity adds up along the valley floor and cancels across it. It rolls past the minimum and back, but ends lowest.",
  ),
  describe(
    "rmsprop",
    "dividing each direction's step by its recent gradient size makes both directions shrink at a similar rate: a steady, nearly straight descent.",
  ),
  describe(
    "adam",
    "momentum plus RMSProp's scaling plus bias correction. Its first steps are about lr in size in every direction.",
  ),
  {
    label: "All four",
    narration: `Side by side after 40 steps: SGD ${f(RACE_FINAL.sgd)}, momentum ${f(RACE_FINAL.momentum)}, RMSProp ${f(RACE_FINAL.rmsprop)}, Adam ${f(RACE_FINAL.adam)}. On an ill-conditioned problem, plain SGD loses; each fix attacks the conditioning in its own way.`,
    readout: KINDS.map((k) => `${NAMES[k]} ${f(RACE_FINAL[k])}`).join(" · "),
    show: KINDS,
  },
]
