import { Cpu, TriangleAlert, Zap } from "lucide-react"
import { highlight } from "@/lib/mdx/highlight"
import { loadFigure, loadNotebookOutput, type CellOutput } from "@/lib/notebook/outputs"
import { cn } from "@/lib/utils"
import { CopyButton } from "./copy-button"

type Props = {
  module: string
  lesson: string
  /** 1-based cell number, set by rehypeCodeBlocks. */
  cell: string
  cellFlags?: string
  /** Hash of this cell (and every cell before it); a recording made from other code is stale. */
  expectedHash?: string
  code: string
  title?: string
}

const seconds = (s: number) =>
  s < 0.01 ? "<0.01 s" : s < 10 ? `${s.toFixed(2)} s` : `${s.toFixed(1)} s`

/**
 * A Jupyter-style cell: `In [n]` + the code (copyable), then the output recorded by
 * `pnpm notebooks` on a real machine: printed text, the last expression's value (a table for
 * pandas objects), figures (inline SVG that follows the theme) or the error, plus where it ran.
 * Server-rendered: no client JavaScript except the copy button.
 */
export async function NotebookCell({
  module,
  lesson,
  cell,
  cellFlags = "",
  expectedHash,
  code,
  title,
}: Props) {
  const index = Number(cell)
  const flags = cellFlags.split(/\s+/).filter(Boolean)
  const gpu = flags.includes("gpu")
  const source = code.replace(/\n+$/, "")
  const html = await highlight(source, "python")
  const recorded = loadNotebookOutput(module, lesson)?.cells.find((c) => c.index === index)
  const output =
    recorded && (!expectedHash || recorded.hash === expectedHash) ? recorded : undefined
  const label = `In [${index}]`

  return (
    <figure
      data-testid="notebook-cell"
      data-cell={index}
      className="not-prose border-rule bg-code-bg my-6 overflow-hidden rounded-[var(--radius-card)] border"
    >
      <figcaption className="border-rule flex items-center justify-between gap-2 border-b px-3 py-1.5">
        <span className="flex min-w-0 items-center gap-2">
          <span className="text-accent shrink-0 font-mono text-xs font-semibold">{label}:</span>
          {title && <span className="text-muted truncate font-mono text-xs">{title}</span>}
          {gpu && (
            <span
              data-testid="cell-gpu"
              className="bg-medium-soft text-medium inline-flex shrink-0 items-center gap-1 rounded-full px-2 py-0.5 text-[0.7rem] font-semibold"
            >
              <Zap className="size-3" aria-hidden /> GPU
            </span>
          )}
        </span>
        <CopyButton text={source} label={`Copy cell ${index} code`} />
      </figcaption>
      <div
        tabIndex={0}
        role="region"
        aria-label={`Cell ${index} code`}
        className="overflow-x-auto py-3 font-mono text-[0.875rem] leading-relaxed [&_.line]:px-4 [&_pre]:min-w-max"
        dangerouslySetInnerHTML={{ __html: html }}
      />
      {output ? (
        <CellOutputView module={module} lesson={lesson} output={output} />
      ) : (
        <p
          data-testid="cell-output-missing"
          className="border-rule text-muted border-t px-4 py-2 text-sm"
        >
          Output not recorded yet: run{" "}
          <code className="font-mono">pnpm notebooks --only {lesson}</code>.
        </p>
      )}
    </figure>
  )
}

function CellOutputView({
  module,
  lesson,
  output,
}: {
  module: string
  lesson: string
  output: CellOutput
}) {
  const hasOutput =
    output.stdout ||
    output.result ||
    output.images.length ||
    output.error ||
    output.warnings?.length
  return (
    <div data-testid="cell-output" className="border-rule bg-surface border-t">
      {hasOutput ? (
        <div className="space-y-3 px-4 py-3">
          {output.stdout && (
            <pre
              tabIndex={0}
              aria-label={`Cell ${output.index} printed output`}
              className="overflow-x-auto font-mono text-[0.85rem] leading-relaxed whitespace-pre"
            >
              {output.stdout.replace(/\n$/, "")}
            </pre>
          )}
          {output.warnings?.length ? (
            <pre
              tabIndex={0}
              data-testid="cell-warning"
              aria-label={`Cell ${output.index} warnings`}
              className="border-medium bg-medium-soft text-ink overflow-x-auto rounded-md border-l-4 px-3 py-2 font-mono text-[0.8rem] leading-relaxed [overflow-wrap:anywhere] whitespace-pre-wrap"
            >
              {output.warnings.join("\n")}
            </pre>
          ) : null}
          {output.images.map((name) => (
            <div
              key={name}
              data-testid="cell-figure"
              className="text-ink [&_svg]:mx-auto"
              dangerouslySetInnerHTML={{ __html: loadFigure(module, lesson, name) }}
            />
          ))}
          {output.result?.kind === "text" && (
            <div className="flex gap-2">
              <span className="text-muted shrink-0 font-mono text-xs leading-6">
                Out [{output.index}]:
              </span>
              <pre
                tabIndex={0}
                aria-label={`Cell ${output.index} result`}
                className="min-w-0 overflow-x-auto font-mono text-[0.85rem] leading-relaxed whitespace-pre"
              >
                {output.result.text}
              </pre>
            </div>
          )}
          {output.result?.kind === "table" && (
            <div>
              <div
                tabIndex={0}
                role="region"
                aria-label={`Cell ${output.index} table`}
                className="overflow-x-auto"
              >
                <table
                  data-testid="cell-table"
                  className="w-max min-w-full border-collapse font-mono text-[0.8rem]"
                >
                  <thead>
                    <tr className="border-rule border-b">
                      <th className="px-2 py-1" />
                      {output.result.columns.map((c, i) => (
                        <th key={i} scope="col" className="px-2 py-1 text-right font-semibold">
                          {c}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {output.result.rows.map((row, r) => (
                      <tr key={r} className="border-rule border-b last:border-0">
                        <th scope="row" className="text-muted px-2 py-1 text-left font-normal">
                          {output.result?.kind === "table" ? output.result.index[r] : ""}
                        </th>
                        {row.map((v, c) => (
                          <td
                            key={c}
                            className={cn("px-2 py-1 text-right", v === "NaN" && "text-hard")}
                          >
                            {v}
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              {output.result.note && (
                <p className="text-muted mt-1 text-xs">{output.result.note}</p>
              )}
            </div>
          )}
          {output.error && (
            <p
              data-testid="cell-error"
              className="bg-hard-soft text-hard flex items-start gap-2 rounded-md px-3 py-2 font-mono text-[0.85rem] [overflow-wrap:anywhere]"
            >
              <TriangleAlert className="mt-0.5 size-4 shrink-0" aria-hidden />
              {output.error}
            </p>
          )}
        </div>
      ) : (
        <p className="text-muted px-4 py-2 text-sm">(no output)</p>
      )}
      <p className="border-rule text-muted flex items-center gap-1.5 border-t px-4 py-1.5 text-xs">
        <Cpu className="size-3.5" aria-hidden />
        Ran in {seconds(output.seconds)} on {output.device === "cpu" ? "CPU" : output.device}
      </p>
    </div>
  )
}
