import { createHash } from "node:crypto"
import type { ContentBundle } from "./load"

/** A runnable Python snippet found in content, plus how to check it. */
export type CodeSample = {
  source: string
  /** Module slug: the verifier puts content/<module>/support/*.py next to the sample. */
  module: string
  code: string
  /** If set, stdout must equal this (from a following ```text title="Output" block). */
  expectedOutput?: string
  /** Fence meta flags: "norun" skips execution; "repl" allows >>> prompts. */
  flags: string[]
}

const FENCE = /^```(\w+)?([^\n]*)\n([\s\S]*?)^```[ \t]*$/gm

/** Extracts fenced code blocks from markdown/MDX, keeping their order. */
export function parseFences(md: string) {
  const blocks: { lang: string; meta: string; code: string }[] = []
  for (const m of md.matchAll(FENCE)) {
    blocks.push({ lang: (m[1] ?? "").toLowerCase(), meta: (m[2] ?? "").trim(), code: m[3] ?? "" })
  }
  return blocks
}

const isPython = (lang: string) => lang === "python" || lang === "py"
const flagsOf = (meta: string) =>
  meta
    .replace(/title="[^"]*"/, "")
    .replace(/\{[^}]*\}/, "")
    .split(/\s+/)
    .filter(Boolean)

function fromMarkdown(md: string, source: string, module: string): CodeSample[] {
  const blocks = parseFences(md)
  const samples: CodeSample[] = []
  blocks.forEach((b, i) => {
    // Notebook cells share one interpreter per lesson, so `pnpm notebooks` runs them, not this.
    if (!isPython(b.lang) || flagsOf(b.meta).includes("cell")) return
    const next = blocks[i + 1]
    const expectedOutput =
      next && next.lang === "text" && /title="Output"/i.test(next.meta) ? next.code : undefined
    samples.push({
      source: `${source}#block${i + 1}`,
      module,
      code: b.code,
      expectedOutput,
      flags: flagsOf(b.meta),
    })
  })
  return samples
}

export function extractSamples(bundles: ContentBundle[]): CodeSample[] {
  const samples: CodeSample[] = []
  for (const { module, lessons, problems, interview } of bundles) {
    const mod = module.slug
    for (const l of lessons)
      samples.push(...fromMarkdown(l.body, `lesson:${l.module}/${l.slug}`, mod))
    for (const p of problems) {
      if (p.solution.language === "python") {
        samples.push({
          source: `problem:${p.id}:solution`,
          module: mod,
          code: p.verify ? `${p.solution.code}\n\n# --- verify ---\n${p.verify}` : p.solution.code,
          flags: [],
        })
      }
      samples.push(
        ...fromMarkdown(p.statement, `problem:${p.id}:statement`, mod).map((s) => ({
          ...s,
          flags: [...s.flags, "norun"],
        })),
      )
    }
    for (const q of interview) {
      if (q.code?.language === "python") {
        samples.push({
          source: `interview:${q.id}:code`,
          module: mod,
          code: q.verify ? `${q.code.code}\n\n# --- verify ---\n${q.verify}` : q.code.code,
          flags: [],
        })
      }
      samples.push(...fromMarkdown(q.detailedAnswer, `interview:${q.id}:answer`, mod))
    }
  }
  return samples
}

/**
 * Notebook cells: ```python cell fences in a lesson run in order in ONE interpreter (like a Jupyter
 * kernel), so a later cell can use what an earlier one defined. Flags: `gpu` (needs or prefers a
 * GPU), `raises` (the cell is meant to fail and show its error).
 */
export type NotebookCell = { index: number; code: string; flags: string[]; hash: string }
export type LessonNotebook = {
  module: string
  lesson: string
  title: string
  cells: NotebookCell[]
}

/**
 * Chained hash: a cell's recorded output depends on every cell before it, so its hash does too.
 * scripts/run_notebooks.py computes the same value.
 */
export function cellHashes(cells: { code: string; flags: string[] }[]): string[] {
  let previous = ""
  return cells.map(({ code, flags }) => {
    const text = `${previous}\n${code.replace(/\n+$/, "")}\n${[...flags].sort().join(" ")}`
    previous = createHash("sha256").update(text, "utf8").digest("hex").slice(0, 16)
    return previous
  })
}

export function notebookCells(md: string): NotebookCell[] {
  const cells = parseFences(md)
    .filter((b) => isPython(b.lang) && flagsOf(b.meta).includes("cell"))
    .map((b) => ({ code: b.code, flags: flagsOf(b.meta).filter((f) => f !== "cell") }))
  const hashes = cellHashes(cells)
  return cells.map((c, i) => ({ index: i + 1, ...c, hash: hashes[i]! }))
}

export function extractNotebooks(bundles: ContentBundle[]): LessonNotebook[] {
  return bundles.flatMap(({ module, lessons }) =>
    lessons
      .map((l) => ({
        module: module.slug,
        lesson: l.slug,
        title: l.title,
        cells: notebookCells(l.body),
      }))
      .filter((n) => n.cells.length > 0),
  )
}
