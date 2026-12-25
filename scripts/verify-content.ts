/**
 * `pnpm verify:content` — validates every content file and compiles every lesson's MDX,
 * then writes all runnable code samples to .cache/code-samples.json for `pnpm verify:code`.
 */
import fs from "node:fs"
import path from "node:path"
import { compile } from "@mdx-js/mdx"
import remarkGfm from "remark-gfm"
import remarkMath from "remark-math"
import { findTargetGaps, loadAllContent } from "../src/lib/content/load"
import { extractNotebooks, extractSamples } from "../src/lib/content/samples"
import { notebookIssues } from "../src/lib/notebook/export"

async function main() {
  const bundles = loadAllContent() // throws with file + field on any invalid content

  for (const b of bundles) {
    for (const l of b.lessons) {
      try {
        await compile(l.body, { remarkPlugins: [remarkGfm, remarkMath] })
      } catch (err) {
        throw new Error(`MDX error in ${l.file}:\n${String(err)}`)
      }
    }
  }

  const gaps = findTargetGaps(bundles)
  if (gaps.length) {
    throw new Error(`Content targets not met:\n${gaps.map((g) => `  - ${g}`).join("\n")}`)
  }

  const samples = extractSamples(bundles)
  const out = path.join(process.cwd(), ".cache", "code-samples.json")
  fs.mkdirSync(path.dirname(out), { recursive: true })
  fs.writeFileSync(out, JSON.stringify(samples, null, 2))
  // Notebook cells (ML/LLM lessons) are run by `pnpm notebooks` on a machine with .venv-ml.
  const notebooks = extractNotebooks(bundles)
  fs.writeFileSync(
    path.join(process.cwd(), ".cache", "notebooks.json"),
    JSON.stringify(notebooks, null, 2),
  )
  if (process.argv.includes("--notebooks-only")) {
    console.log(`✓ ${notebooks.length} notebooks written to .cache/notebooks.json`)
    return
  }
  const stale = notebookIssues(bundles)
  if (stale.length) {
    throw new Error(`Notebooks out of date:\n${stale.map((g) => `  - ${g}`).join("\n")}`)
  }

  for (const b of bundles) {
    console.log(
      `✓ ${b.module.slug}: ${b.lessons.length} lessons, ${b.problems.length} problems, ${b.interview.length} interview questions`,
    )
  }
  console.log(`✓ ${samples.length} code samples written to .cache/code-samples.json`)
  const cells = notebooks.reduce((n, nb) => n + nb.cells.length, 0)
  console.log(`✓ ${notebooks.length} notebooks (${cells} cells) match their recorded outputs`)
}

main().catch((err) => {
  console.error(String(err instanceof Error ? err.message : err))
  process.exit(1)
})
