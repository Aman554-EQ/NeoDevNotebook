import fs from "node:fs"
import path from "node:path"
import { z } from "zod"

/**
 * Recorded notebook outputs, written by `pnpm notebooks` (scripts/run_notebooks.py) on the owner's
 * machine: content/<module>/outputs/<lesson>.json plus one SVG per matplotlib figure in
 * content/<module>/outputs/<lesson>/. Pages render these at build time; CI only checks that each
 * cell's hash still matches its code (`pnpm verify:content`), because it has no ML packages.
 */

const tableSchema = z.object({
  kind: z.literal("table"),
  columns: z.array(z.string()),
  index: z.array(z.string()),
  rows: z.array(z.array(z.string())),
  /** e.g. "200 rows × 6 columns" when only the first rows are shown. */
  note: z.string().optional(),
})
const textSchema = z.object({ kind: z.literal("text"), text: z.string() })

export const cellOutputSchema = z.object({
  index: z.number().int().positive(),
  hash: z.string(),
  stdout: z.string(),
  /** The value of the cell's last expression, like Jupyter's Out[n]. */
  result: z.union([tableSchema, textSchema]).nullable(),
  /** SVG files (in the lesson's output folder) for the figures this cell drew. */
  images: z.array(z.string()),
  /** "ValueError: …" for cells flagged `raises`. */
  error: z.string().nullable(),
  /** Warnings the cell raised ("ConvergenceWarning: …"), each once, shown like Jupyter's stderr. */
  warnings: z.array(z.string()).optional(),
  seconds: z.number().nonnegative(),
  /** "cpu" or the GPU's name when the cell is flagged `gpu` and ran on one. */
  device: z.string(),
})
export type CellOutput = z.infer<typeof cellOutputSchema>
export type TableResult = z.infer<typeof tableSchema>

export const notebookOutputSchema = z.object({
  module: z.string(),
  lesson: z.string(),
  python: z.string(),
  packages: z.record(z.string(), z.string()),
  gpu: z.string().nullable(),
  cells: z.array(cellOutputSchema),
})
export type NotebookOutput = z.infer<typeof notebookOutputSchema>

const CONTENT_DIR = path.join(process.cwd(), "content")

export function outputsFile(moduleSlug: string, lesson: string, root = CONTENT_DIR) {
  return path.join(root, moduleSlug, "outputs", `${lesson}.json`)
}

export function loadNotebookOutput(
  moduleSlug: string,
  lesson: string,
  root = CONTENT_DIR,
): NotebookOutput | undefined {
  const file = outputsFile(moduleSlug, lesson, root)
  if (!fs.existsSync(/*turbopackIgnore: true*/ file)) return undefined
  const parsed = notebookOutputSchema.safeParse(
    JSON.parse(fs.readFileSync(/*turbopackIgnore: true*/ file, "utf8")),
  )
  if (!parsed.success) throw new Error(`Invalid notebook output ${file}: ${parsed.error.message}`)
  return parsed.data
}

export function loadFigure(moduleSlug: string, lesson: string, name: string, root = CONTENT_DIR) {
  if (!/^cell-\d{2}-\d+\.svg$/.test(name)) throw new Error(`Invalid figure name "${name}"`)
  return fs.readFileSync(
    /*turbopackIgnore: true*/ path.join(root, moduleSlug, "outputs", lesson, name),
    "utf8",
  )
}

/** Cells whose recording is missing or was made from different code (empty when all are fresh). */
export function staleCells(
  cells: { index: number; hash: string }[],
  output: NotebookOutput | undefined,
): number[] {
  return cells
    .filter((c) => output?.cells.find((o) => o.index === c.index)?.hash !== c.hash)
    .map((c) => c.index)
    .concat(
      // Recorded cells that no longer exist also mean the recording is out of date.
      (output?.cells ?? [])
        .filter((o) => !cells.some((c) => c.index === o.index))
        .map((o) => o.index),
    )
}
