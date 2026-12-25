import fs from "node:fs"
import path from "node:path"
import type { ContentBundle } from "@/lib/content/load"
import { notebookCells } from "@/lib/content/samples"
import { buildIpynb, notebookPath, serializeIpynb } from "./ipynb"
import { loadFigure, loadNotebookOutput, staleCells } from "./outputs"

/** Every lesson with notebook cells → its .ipynb file under public/, as it should be on disk. */
export function expectedNotebooks(bundles: ContentBundle[], contentRoot?: string) {
  const files: { file: string; text: string }[] = []
  for (const { module, lessons } of bundles) {
    for (const l of lessons) {
      if (notebookCells(l.body).length === 0) continue
      const output = loadNotebookOutput(module.slug, l.slug, contentRoot)
      const figures: Record<string, string> = {}
      for (const c of output?.cells ?? []) {
        for (const name of c.images)
          figures[name] = loadFigure(module.slug, l.slug, name, contentRoot)
      }
      const nb = buildIpynb({
        module: module.slug,
        lesson: l.slug,
        title: l.title,
        summary: l.summary,
        hardware: l.hardware,
        body: l.body,
        output,
        figures,
      })
      files.push({
        file: path.join(process.cwd(), "public", notebookPath(module.slug, l.slug)),
        text: serializeIpynb(nb),
      })
    }
  }
  return files
}

/** Problems a CI machine (no ML packages) can detect: missing/stale recordings and .ipynb files. */
export function notebookIssues(bundles: ContentBundle[], contentRoot?: string): string[] {
  const issues: string[] = []
  for (const { module, lessons } of bundles) {
    for (const l of lessons) {
      const cells = notebookCells(l.body)
      if (cells.length === 0) continue
      const stale = staleCells(cells, loadNotebookOutput(module.slug, l.slug, contentRoot))
      if (stale.length) {
        issues.push(
          `${module.slug}/${l.slug}: recorded outputs are missing or stale for cell(s) ${stale.join(", ")} — run \`pnpm notebooks --only ${l.slug}\``,
        )
      }
    }
  }
  if (issues.length) return issues
  for (const { file, text } of expectedNotebooks(bundles, contentRoot)) {
    const current = fs.existsSync(/*turbopackIgnore: true*/ file)
      ? fs.readFileSync(/*turbopackIgnore: true*/ file, "utf8")
      : undefined
    if (current !== text) {
      issues.push(
        `${path.relative(process.cwd(), file)} is out of date — run \`pnpm gen:notebooks\``,
      )
    }
  }
  return issues
}
