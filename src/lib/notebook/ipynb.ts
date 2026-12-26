import type { LessonFrontmatter } from "@/lib/content/schema"
import { notebookCells } from "@/lib/content/samples"
import type { CellOutput, NotebookOutput, TableResult } from "./outputs"

/**
 * Turns a lesson (MDX + recorded outputs) into a Jupyter notebook (nbformat 4.5) that opens as-is
 * in Kaggle, Colab or Jupyter: the lesson's text becomes markdown cells, its ```python cell blocks
 * become code cells with their recorded outputs. Generated files live in
 * public/notebooks/<module>/<lesson>.ipynb (`pnpm gen:notebooks`) and are checked for staleness.
 */

/** Fixed (not from env) so the generated files are identical on every machine. */
export const PUBLIC_SITE = "https://neodevnotebook.vercel.app"
export const GITHUB_REPO = "Aman554-EQ/NeoDevNotebook"

export const notebookPath = (module: string, lesson: string) =>
  `notebooks/${module}/${lesson}.ipynb`
export const colabUrl = (module: string, lesson: string) =>
  `https://colab.research.google.com/github/${GITHUB_REPO}/blob/main/public/${notebookPath(module, lesson)}`

/** The light theme's colours, so figures (drawn with the site's CSS variables) render anywhere. */
const LIGHT: Record<string, string> = {
  ink: "#1c1b19",
  muted: "#5f5b53",
  rule: "#e7e3da",
  accent: "#4f46e5",
  medium: "#b45309",
  simple: "#0f766e",
  hard: "#be123c",
  intuition: "#7c3aed",
  math: "#0369a1",
}
export const svgForNotebook = (svg: string) =>
  svg.replace(/var\(--([a-z]+)\)/g, (m, name: string) => LIGHT[name] ?? m)

const ACCELERATOR: Record<NonNullable<LessonFrontmatter["hardware"]>, string> = {
  cpu: "CPU is enough. Kaggle: Settings → Accelerator → None.",
  "cpu-gpu":
    "Runs on CPU; a GPU makes it faster. Kaggle: Settings → Accelerator → GPU T4 (optional).",
  gpu: "GPU recommended. Kaggle: Settings → Accelerator → GPU T4 ×2 (set SMALL = True to run on CPU).",
}

const attr = (attrs: string, name: string) => new RegExp(`\\b${name}="([^"]*)"`).exec(attrs)?.[1]

/** MDX text between code cells → plain Markdown (Jupyter renders $…$ / $$…$$ math itself). */
export function mdxToMarkdown(mdx: string, lessonUrl: string): string {
  return (
    mdx
      .replace(/\{\/\*[\s\S]*?\*\/\}/g, "")
      // Self-closing components: visuals become a link back to the interactive page.
      .replace(
        /<([A-Z]\w*)((?:\s+[\w-]+(?:=(?:"[^"]*"|\{[^}]*\}))?)*)\s*\/>/g,
        (_m, name: string, attrs: string) => {
          if (name.endsWith("Viz")) {
            const title = attr(attrs, "title")
            return `> 🖼️ Interactive visual${title ? ` (${title})` : ""}: open it on [the lesson page](${lessonUrl}).`
          }
          if (name === "KaggleSettings") {
            const acc = attr(attrs, "accelerator") ?? "None"
            const net = attr(attrs, "internet") ?? "Off"
            return `> ⚙️ Kaggle settings: Accelerator **${acc}** · Internet **${net}**`
          }
          return ""
        },
      )
      .replace(
        /<([A-Z]\w*)((?:\s+[\w-]+(?:=(?:"[^"]*"|\{[^}]*\}))?)*)\s*>/g,
        (_m, name: string, attrs: string) => {
          const title = attr(attrs, "title") ?? attr(attrs, "label")
          switch (name) {
            case "Reveal":
              return `<details><summary>${title ?? "Show"}</summary>\n`
            case "KeyTakeaways":
              return "### Key takeaways\n"
            case "References":
              return "### References & further reading\n"
            case "InPlainWords":
              return "**In plain words**\n"
            case "WorkedExample":
              return `**Worked example${title ? `: ${title}` : ""}**\n`
            default:
              return title ? `**${title}**\n` : ""
          }
        },
      )
      .replace(/<\/Reveal>/g, "\n</details>")
      .replace(/<\/[A-Z]\w*>/g, "")
      .replace(/\]\(\/(learn|practice|interview|projects)\//g, `](${PUBLIC_SITE}/$1/`)
      .replace(/\n{3,}/g, "\n\n")
      .trim()
  )
}

function tableText(t: TableResult): string {
  const header = ["", ...t.columns]
  const rows = t.rows.map((r, i) => [t.index[i] ?? "", ...r])
  const widths = header.map((h, c) => Math.max(h.length, ...rows.map((r) => (r[c] ?? "").length)))
  const line = (cells: string[]) =>
    cells.map((v, c) => (c === 0 ? v.padEnd(widths[c]!) : v.padStart(widths[c]!))).join("  ")
  const out = [line(header), ...rows.map(line)]
  if (t.note) out.push(`(${t.note})`)
  return out.join("\n")
}

const lines = (text: string) => text.split(/(?<=\n)/)

function cellOutputs(o: CellOutput | undefined, figures: Record<string, string>) {
  if (!o) return []
  const outputs: Record<string, unknown>[] = []
  if (o.stdout) outputs.push({ output_type: "stream", name: "stdout", text: lines(o.stdout) })
  if (o.warnings?.length) {
    outputs.push({
      output_type: "stream",
      name: "stderr",
      text: lines(o.warnings.join("\n") + "\n"),
    })
  }
  for (const name of o.images) {
    const svg = figures[name]
    if (svg) {
      outputs.push({
        output_type: "display_data",
        data: { "image/svg+xml": lines(svgForNotebook(svg)), "text/plain": ["<Figure>"] },
        metadata: {},
      })
    }
  }
  if (o.result) {
    const text = o.result.kind === "table" ? tableText(o.result) : o.result.text
    outputs.push({
      output_type: "execute_result",
      execution_count: o.index,
      data: { "text/plain": lines(text) },
      metadata: {},
    })
  }
  if (o.error) {
    const [ename, ...rest] = o.error.split(": ")
    outputs.push({
      output_type: "error",
      ename: ename ?? "Error",
      evalue: rest.join(": "),
      traceback: [o.error],
    })
  }
  return outputs
}

export function buildIpynb(input: {
  module: string
  lesson: string
  title: string
  summary: string
  hardware?: LessonFrontmatter["hardware"]
  body: string
  output?: NotebookOutput
  figures?: Record<string, string>
}) {
  const url = `${PUBLIC_SITE}/learn/${input.module}/${input.lesson}`
  const cells = notebookCells(input.body)
  const header = [
    `# ${input.title}`,
    "",
    input.summary,
    "",
    `From **NeoDevNotebook**. The interactive lesson (visuals, quizzes) is at ${url}.`,
    "",
    `**Hardware:** ${ACCELERATOR[input.hardware ?? "cpu"]}`,
    ...(input.output
      ? [
          "",
          `Outputs below were recorded with Python ${input.output.python}${
            input.output.packages.torch ? `, PyTorch ${input.output.packages.torch}` : ""
          }${input.output.packages.numpy ? `, NumPy ${input.output.packages.numpy}` : ""}.`,
        ]
      : []),
  ].join("\n")

  const nbCells: Record<string, unknown>[] = [
    { cell_type: "markdown", id: "md-00", metadata: {}, source: lines(header) },
  ]
  // Split the body at each ```python cell fence, keeping the text between them as markdown.
  const fence = /^```(?:python|py)[^\n]*\bcell\b[^\n]*\n[\s\S]*?^```[ \t]*$/gm
  let last = 0
  let n = 0
  const pushMarkdown = (text: string) => {
    const md = mdxToMarkdown(text, url)
    if (md)
      nbCells.push({
        cell_type: "markdown",
        id: `md-${String(n).padStart(2, "0")}b`,
        metadata: {},
        source: lines(md),
      })
  }
  for (const m of input.body.matchAll(fence)) {
    pushMarkdown(input.body.slice(last, m.index))
    const cell = cells[n]!
    n += 1
    const recorded = input.output?.cells.find((c) => c.index === cell.index)
    nbCells.push({
      cell_type: "code",
      id: `cell-${String(cell.index).padStart(2, "0")}`,
      metadata: cell.flags.length ? { tags: cell.flags } : {},
      execution_count: recorded ? cell.index : null,
      source: lines(cell.code.replace(/\n+$/, "")),
      outputs: cellOutputs(recorded, input.figures ?? {}),
    })
    last = m.index + m[0].length
  }
  pushMarkdown(input.body.slice(last))

  return {
    cells: nbCells,
    metadata: {
      kernelspec: { display_name: "Python 3", language: "python", name: "python3" },
      language_info: { name: "python" },
      kaggle: {
        accelerator: input.hardware === "gpu" ? "nvidiaTeslaT4" : "none",
        isGpuEnabled: input.hardware === "gpu",
      },
    },
    nbformat: 4,
    nbformat_minor: 5,
  }
}

export const serializeIpynb = (nb: ReturnType<typeof buildIpynb>) =>
  JSON.stringify(nb, null, 1) + "\n"
