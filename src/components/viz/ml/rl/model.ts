/**
 * Numbers behind the Section J visuals (lessons 56–57), mirroring the lessons' cells; pinned to
 * the recorded outputs by tests/unit/ml-viz-sections-ij.test.ts.
 */

// ---------------------------------------------------------------- lesson 56: the 4×3 gridworld

export const ROWS = 3
export const COLS = 4
export type Cell = [number, number] // (row, column), row 0 at the top
export const WALL: Cell = [1, 1]
export const GOAL: Cell = [0, 3]
export const PIT: Cell = [1, 3]
export const START: Cell = [2, 0]
export const ARROWS = ["↑", "→", "↓", "←"] as const
export type Arrow = (typeof ARROWS)[number]
const DELTA: Record<Arrow, Cell> = { "↑": [-1, 0], "→": [0, 1], "↓": [1, 0], "←": [0, -1] }

const key = (s: Cell) => `${s[0]},${s[1]}`
const same = (a: Cell, b: Cell) => a[0] === b[0] && a[1] === b[1]
export const STATES: Cell[] = []
for (let r = 0; r < ROWS; r++)
  for (let c = 0; c < COLS; c++) if (!same([r, c], WALL)) STATES.push([r, c])
export const terminalReward = (s: Cell) => (same(s, GOAL) ? 1 : same(s, PIT) ? -1 : null)

function move(s: Cell, a: Arrow): Cell {
  const r = s[0] + DELTA[a][0]
  const c = s[1] + DELTA[a][1]
  return r < 0 || r >= ROWS || c < 0 || c >= COLS || same([r, c], WALL) ? s : [r, c]
}

/** The intended move with probability 1 − slip, each sideways move with slip / 2 (cell 2). */
export function transitions(s: Cell, a: Arrow, slip = 0.2): { to: Cell; p: number }[] {
  const i = ARROWS.indexOf(a)
  const out = new Map<string, { to: Cell; p: number }>()
  for (const [b, p] of [
    [a, 1 - slip],
    [ARROWS[(i + 1) % 4]!, slip / 2],
    [ARROWS[(i + 3) % 4]!, slip / 2],
  ] as [Arrow, number][]) {
    const to = move(s, b)
    const prev = out.get(key(to))
    out.set(key(to), { to, p: (prev?.p ?? 0) + p })
  }
  return [...out.values()]
}

export type Values = Record<string, number>

export function backup(V: Values, s: Cell, a: Arrow, gamma: number, step: number) {
  return transitions(s, a).reduce((sum, { to, p }) => {
    const term = terminalReward(to)
    return sum + p * (step + (term ?? 0) + (term === null ? gamma * V[key(to)]! : 0))
  }, 0)
}

/** Value iteration from V = 0 (cell 3): every sweep's values, until the largest change < tol. */
export function valueIteration(gamma = 0.9, step = -0.04, tol = 1e-8): Values[] {
  let V: Values = Object.fromEntries(STATES.map((s) => [key(s), 0]))
  const history: Values[] = []
  for (let sweep = 0; sweep < 10_000; sweep++) {
    const next: Values = {}
    for (const s of STATES)
      next[key(s)] =
        terminalReward(s) !== null
          ? 0
          : Math.max(...ARROWS.map((a) => backup(V, s, a, gamma, step)))
    history.push(next)
    if (STATES.every((s) => Math.abs(next[key(s)]! - V[key(s)]!) < tol)) break
    V = next
  }
  return history
}

export function greedyPolicy(V: Values, gamma = 0.9, step = -0.04): Record<string, Arrow> {
  const pol: Record<string, Arrow> = {}
  for (const s of STATES)
    if (terminalReward(s) === null)
      pol[key(s)] = ARROWS.reduce((best, a) =>
        backup(V, s, a, gamma, step) > backup(V, s, best, gamma, step) ? a : best,
      )
  return pol
}

export const valueAt = (V: Values, s: Cell) => V[key(s)]!
export const policyAt = (P: Record<string, Arrow>, s: Cell) => P[key(s)]

// ---------------------------------------------------------------- lesson 57: PPO's clipped objective

export const clippedObjective = (r: number, A: number, eps = 0.2) =>
  Math.min(r * A, Math.min(Math.max(r, 1 - eps), 1 + eps) * A)

/** d/dr of the clipped objective: A where the unclipped term is the minimum, 0 where the clip binds. */
export function clippedGradient(r: number, A: number, eps = 0.2) {
  const clippedR = Math.min(Math.max(r, 1 - eps), 1 + eps)
  return r * A <= clippedR * A ? A : 0
}

/** Lesson 57, cell 4's five cases. */
export const PPO_CASES: [number, number][] = [
  [1.5, 2],
  [0.5, 2],
  [1.5, -1],
  [0.5, -1],
  [1.1, 2],
]
