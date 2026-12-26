import { describe, expect, it } from "vitest"
import { loadAllContent } from "@/lib/content/load"
import { cellHashes, extractSamples, notebookCells } from "@/lib/content/samples"
import { parseCodeMeta } from "@/lib/mdx/plugins"
import { notebookIssues } from "@/lib/notebook/export"
import {
  buildIpynb,
  colabUrl,
  mdxToMarkdown,
  notebookPath,
  svgForNotebook,
} from "@/lib/notebook/ipynb"
import { staleCells, type NotebookOutput } from "@/lib/notebook/outputs"

const BODY = [
  "## Intro",
  "",
  "Text with a [link](/learn/ml/calculus-for-ml).",
  "",
  "```python cell",
  "x = 1",
  "```",
  "",
  '<SurfaceGradientViz title="Bowl" />',
  "",
  '<Reveal kind="hint" label="Why?">',
  "",
  "Because.",
  "",
  "</Reveal>",
  "",
  "```python cell gpu",
  "y = x + 1",
  "y",
  "```",
  "",
  "```python",
  'print("not a cell")',
  "```",
  "",
  "```python cell raises",
  "1 / 0",
  "```",
].join("\n")

const output = (cells: { index: number; hash: string }[]): NotebookOutput => ({
  module: "m",
  lesson: "l",
  python: "3.13.5",
  packages: { numpy: "2.5.4", torch: "2.11.0" },
  gpu: null,
  cells: cells.map((c) => ({
    ...c,
    stdout: c.index === 1 ? "hello\n" : "",
    result: c.index === 2 ? { kind: "text" as const, text: "2" } : null,
    images: c.index === 1 ? ["cell-01-1.svg"] : [],
    error: c.index === 3 ? "ZeroDivisionError: division by zero" : null,
    seconds: 0.01,
    device: "cpu",
  })),
})

describe("notebook cells", () => {
  it("finds only ```python cell fences, numbered in order, with their flags", () => {
    const cells = notebookCells(BODY)
    expect(cells.map((c) => [c.index, c.code.trim(), c.flags])).toEqual([
      [1, "x = 1", []],
      [2, "y = x + 1\ny", ["gpu"]],
      [3, "1 / 0", ["raises"]],
    ])
  })

  it("chains hashes: changing an early cell invalidates every later one", () => {
    const base = cellHashes([
      { code: "a = 1", flags: [] },
      { code: "b = 2", flags: [] },
    ])
    const changed = cellHashes([
      { code: "a = 10", flags: [] },
      { code: "b = 2", flags: [] },
    ])
    expect(base[0]).not.toBe(changed[0])
    expect(base[1]).not.toBe(changed[1])
    expect(cellHashes([{ code: "a = 1\n\n", flags: [] }])[0]).toBe(base[0]) // trailing newlines ignored
    expect(cellHashes([{ code: "a = 1", flags: ["gpu"] }])[0]).not.toBe(base[0])
  })

  it("the per-sample verifier skips notebook cells but keeps ordinary python blocks", () => {
    const samples = extractSamples([
      {
        module: {
          slug: "m",
          title: "M",
          part: 1,
          order: 0,
          description: "d",
          icon: "ml",
          idPrefix: "mm",
        },
        lessons: [
          {
            title: "L",
            summary: "s",
            estimatedMinutes: 1,
            difficulty: "easy",
            objectives: ["o"],
            prerequisites: [],
            tags: [],
            practice: [],
            interview: [],
            kind: "lesson",
            module: "m",
            slug: "l",
            order: 1,
            number: "01",
            file: "x",
            body: BODY,
          },
        ],
        problems: [],
        interview: [],
        projects: [],
      },
    ])
    expect(samples.map((s) => s.code.trim())).toEqual(['print("not a cell")'])
  })

  it("parseCodeMeta exposes the flags the plugin numbers cells with", () => {
    expect(parseCodeMeta('cell gpu title="train.py" {2}')).toEqual({
      title: "train.py",
      highlightLines: "2",
      flags: ["cell", "gpu"],
    })
  })

  it("detects missing, stale and removed recordings", () => {
    const cells = notebookCells(BODY)
    expect(staleCells(cells, undefined)).toEqual([1, 2, 3])
    expect(staleCells(cells, output(cells))).toEqual([])
    const edited = cells.map((c, i) => (i === 1 ? { ...c, hash: "different" } : c))
    expect(staleCells(edited, output(cells))).toEqual([2])
    expect(staleCells(cells.slice(0, 2), output(cells))).toEqual([3])
  })
})

describe(".ipynb export", () => {
  it("turns MDX into plain markdown: visuals become links, reveals become <details>, links become absolute", () => {
    const md = mdxToMarkdown(BODY.split("```python cell")[0]!, "https://site/learn/m/l")
    expect(md).toContain("[link](https://neodevnotebook.vercel.app/learn/ml/calculus-for-ml)")
    const rest = mdxToMarkdown(
      '<SurfaceGradientViz title="Bowl" />\n\n<Reveal kind="hint" label="Why?">\n\nBecause.\n\n</Reveal>',
      "https://site/x",
    )
    expect(rest).toContain(
      "Interactive visual (Bowl): open it on [the lesson page](https://site/x).",
    )
    expect(rest).toContain("<details><summary>Why?</summary>")
    expect(rest).toContain("</details>")
    expect(rest).not.toMatch(/<Reveal|<\/Reveal|<SurfaceGradientViz/)
  })

  it("builds a valid nbformat 4.5 structure with recorded outputs", () => {
    const cells = notebookCells(BODY)
    const nb = buildIpynb({
      module: "ml",
      lesson: "demo",
      title: "Demo",
      summary: "A demo.",
      hardware: "gpu",
      body: BODY,
      output: output(cells),
      figures: { "cell-01-1.svg": '<svg><path style="stroke: var(--accent)"/></svg>\n' },
    })
    expect(nb.nbformat).toBe(4)
    expect(nb.nbformat_minor).toBe(5)
    const code = nb.cells.filter((c) => c.cell_type === "code") as {
      execution_count: number
      outputs: { output_type: string; [k: string]: unknown }[]
      metadata: { tags?: string[] }
    }[]
    expect(code).toHaveLength(3)
    expect(code.map((c) => c.execution_count)).toEqual([1, 2, 3])
    expect(code[0]!.outputs.map((o) => o.output_type)).toEqual(["stream", "display_data"])
    expect(JSON.stringify(code[0]!.outputs[1])).toContain("#4f46e5") // CSS variable → light colour
    expect(code[1]!.outputs[0]).toMatchObject({
      output_type: "execute_result",
      data: { "text/plain": ["2"] },
    })
    expect(code[1]!.metadata.tags).toEqual(["gpu"])
    expect(code[2]!.outputs[0]).toMatchObject({
      output_type: "error",
      ename: "ZeroDivisionError",
      evalue: "division by zero",
    })
    const ids = nb.cells.map((c) => c.id)
    expect(new Set(ids).size).toBe(ids.length)
    const header = (nb.cells[0]!.source as string[]).join("")
    expect(header).toContain("# Demo")
    expect(header).toContain("GPU T4")
    expect(header).toContain("PyTorch 2.11.0")
  })

  it("svgForNotebook swaps theme variables for fixed colours", () => {
    expect(svgForNotebook('<path style="fill: var(--ink); stroke: var(--unknown)"/>')).toBe(
      '<path style="fill: #1c1b19; stroke: var(--unknown)"/>',
    )
  })

  it("download and Colab links point at the exported file", () => {
    expect(notebookPath("ml", "x")).toBe("notebooks/ml/x.ipynb")
    expect(colabUrl("ml", "x")).toBe(
      "https://colab.research.google.com/github/Aman554-EQ/NeoDevNotebook/blob/main/public/notebooks/ml/x.ipynb",
    )
  })

  it("every lesson's recorded outputs and exported .ipynb on disk are up to date", () => {
    expect(notebookIssues(loadAllContent())).toEqual([])
  })
})
