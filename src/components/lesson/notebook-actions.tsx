import { Download, ExternalLink, NotebookPen } from "lucide-react"

export type NotebookLinks = { download: string; colab: string; fileName: string }

/** "Run it yourself": download the lesson as a .ipynb, or open it in Colab (Kaggle: File → Import). */
export function NotebookActions({ links }: { links: NotebookLinks }) {
  const button =
    "border-rule bg-surface hover:border-accent inline-flex h-9 items-center gap-1.5 rounded-[var(--radius-control)] border px-3 text-sm font-medium"
  return (
    <div
      data-testid="notebook-actions"
      className="border-rule bg-surface mt-5 flex flex-wrap items-center gap-2 rounded-[var(--radius-card)] border px-4 py-3"
    >
      <p className="flex basis-full items-center gap-2 text-sm font-semibold sm:basis-auto">
        <NotebookPen className="text-accent size-4" aria-hidden /> Run this lesson as a notebook
      </p>
      <a
        href={links.download}
        download={links.fileName}
        className={button}
        data-testid="notebook-download"
      >
        <Download className="size-4" aria-hidden /> Download .ipynb
      </a>
      <a href={links.colab} target="_blank" rel="noopener noreferrer" className={button}>
        <ExternalLink className="size-4" aria-hidden /> Open in Colab
        <span className="sr-only">(opens in a new tab)</span>
      </a>
      <p className="text-muted basis-full text-xs">
        Kaggle: create a notebook, then File → Import notebook and pick the downloaded file.
      </p>
    </div>
  )
}
