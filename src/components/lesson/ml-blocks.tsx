import { BookMarked, Calculator, Cpu, Settings2, Sigma, Zap } from "lucide-react"
import type { LessonFrontmatter } from "@/lib/content/schema"

/**
 * Teaching blocks for the ML and LLM lesson template (plan/part-6-ml §5). All server-rendered,
 * zero client JavaScript. Content checks (tests/unit/ml-content.test.ts) require every <Formula>
 * to contain an <InPlainWords> and every lesson to end with <References>.
 */

/** An equation card: the display math, then "In plain words" and (optionally) a symbol table. */
export function Formula({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section
      data-testid="formula"
      aria-label={`Formula: ${title}`}
      className="border-rule bg-surface border-l-math my-6 rounded-r-[var(--radius-card)] border border-l-4 px-5 py-4"
    >
      <p className="text-math flex items-center gap-2 font-semibold">
        <Sigma className="size-4" aria-hidden /> {title}
      </p>
      <div className="mt-2 [&_.katex-display]:my-3 [&>p]:my-2">{children}</div>
    </section>
  )
}

/** Inside <Formula>: the formula re-read as sentences, one per symbol or term. */
export function InPlainWords({ children }: { children: React.ReactNode }) {
  return (
    <div data-testid="in-plain-words" className="bg-highlight/40 mt-3 rounded-md px-4 py-3">
      <p className="m-0 text-sm font-semibold">In plain words</p>
      <div className="mt-1 [&_p]:my-1 [&_ul]:my-1">{children}</div>
    </div>
  )
}

/** A small calculation with real numbers that the code cells then reproduce. */
export function WorkedExample({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section
      data-testid="worked-example"
      aria-label={`Worked example: ${title}`}
      className="border-rule bg-surface my-6 rounded-[var(--radius-card)] border px-5 py-4"
    >
      <p className="text-accent flex items-center gap-2 font-semibold">
        <Calculator className="size-4" aria-hidden /> Worked example: {title}
      </p>
      <div className="mt-2 [&>p]:my-2">{children}</div>
    </section>
  )
}

/** End-of-lesson reading list: the original papers, good explanations and docs. */
export function References({ children }: { children: React.ReactNode }) {
  return (
    <section
      aria-labelledby="references"
      data-testid="references"
      className="border-rule bg-surface my-8 rounded-[var(--radius-card)] border px-5 py-4"
    >
      <h2
        id="references"
        className="font-display !mt-0 flex items-center gap-2 !border-0 !p-0 !text-lg font-semibold"
      >
        <BookMarked className="text-accent size-5" aria-hidden /> References & further reading
      </h2>
      <div className="mt-2 [&_a]:[overflow-wrap:anywhere] [&_ul]:mt-0">{children}</div>
    </section>
  )
}

/** The settings a lab needs in a Kaggle notebook (and what that means elsewhere). */
export function KaggleSettings({
  accelerator = "None",
  internet = "Off",
  runtime,
}: {
  accelerator?: string
  internet?: "On" | "Off"
  runtime?: string
}) {
  return (
    <aside
      data-testid="kaggle-settings"
      className="border-rule bg-surface my-6 rounded-[var(--radius-card)] border px-5 py-4"
    >
      <p className="flex items-center gap-2 font-semibold">
        <Settings2 className="text-accent size-4" aria-hidden /> Notebook settings
      </p>
      <dl className="mt-2 grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 text-[0.95rem]">
        <dt className="text-muted">Kaggle accelerator</dt>
        <dd className="m-0 font-medium">{accelerator}</dd>
        <dt className="text-muted">Internet</dt>
        <dd className="m-0 font-medium">
          {internet}
          {internet === "On"
            ? " (downloads a dataset or model)"
            : " (everything is created in the notebook)"}
        </dd>
        {runtime && (
          <>
            <dt className="text-muted">Run time</dt>
            <dd className="m-0 font-medium">{runtime}</dd>
          </>
        )}
      </dl>
      <p className="text-muted mt-2 text-sm">
        Elsewhere: any Python 3.11+ with the packages imported in the first cell. Colab and a laptop
        work too.
      </p>
    </aside>
  )
}

const HARDWARE = {
  cpu: { label: "CPU", title: "Runs on any laptop or a Kaggle notebook with no accelerator" },
  "cpu-gpu": { label: "CPU · GPU faster", title: "Runs on CPU; a GPU makes it faster" },
  gpu: { label: "GPU recommended", title: "Best on a GPU; a smaller CPU setting is included" },
} as const

export function HardwareBadge({
  hardware,
}: {
  hardware: NonNullable<LessonFrontmatter["hardware"]>
}) {
  const h = HARDWARE[hardware]
  const Icon = hardware === "gpu" ? Zap : Cpu
  return (
    <span
      data-testid="hardware-badge"
      data-hardware={hardware}
      title={h.title}
      className="border-rule text-muted inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-xs font-semibold"
    >
      <Icon className="size-3.5" aria-hidden />
      {h.label}
    </span>
  )
}
