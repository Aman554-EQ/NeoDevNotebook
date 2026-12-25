/**
 * `pnpm gen:notebooks` — writes public/notebooks/<module>/<lesson>.ipynb for every lesson with
 * notebook cells, from the lesson text and its recorded outputs (run `pnpm notebooks` first).
 * `pnpm verify:content` fails when a file here is out of date.
 */
import fs from "node:fs"
import path from "node:path"
import { loadAllContent } from "../src/lib/content/load"
import { expectedNotebooks } from "../src/lib/notebook/export"

const files = expectedNotebooks(loadAllContent())
for (const { file, text } of files) {
  fs.mkdirSync(path.dirname(file), { recursive: true })
  const current = fs.existsSync(file) ? fs.readFileSync(file, "utf8") : undefined
  if (current !== text) fs.writeFileSync(file, text)
  console.log(`✓ ${path.relative(process.cwd(), file)}`)
}
console.log(`✓ ${files.length} notebook(s) exported`)
