import fs from "node:fs"
import path from "node:path"
import { describe, expect, it } from "vitest"
import { loadAllContent } from "@/lib/content/load"
import { notebookCells, parseFences } from "@/lib/content/samples"
import { loadNotebookOutput } from "@/lib/notebook/outputs"

/** Content rules from plan/part-6-ml/plan.md §5 (lesson template) and §5.1 (effectiveness bar). */
const ml = loadAllContent().find((b) => b.module.slug === "ml")!
const lessons = ml.lessons.filter((l) => l.kind === "lesson")
const labs = ml.lessons.filter((l) => l.kind === "lab")

const LESSON_HEADINGS = [
  "Analogy",
  "Fundamentals & key terms",
  "See it",
  "The formulas",
  "Algorithm",
  "Code",
  "Applications & trade-offs",
  "Common mistakes",
  "Practice",
  "Say it in an interview",
]
const count = (body: string, re: RegExp) => (body.match(re) ?? []).length

describe("ml module content", () => {
  it("Section A (Foundations) is 7 lessons followed by Lab A, numbered 01–07 and Lab A", () => {
    const foundations = ml.lessons.filter((l) => l.section === "Foundations")
    expect(foundations.map((l) => l.number)).toEqual([
      "01",
      "02",
      "03",
      "04",
      "05",
      "06",
      "07",
      "Lab A",
    ])
    expect(foundations.at(-1)!.kind).toBe("lab")
  })

  it("Sections B and C follow, numbered on from 08, each ending with its lab", () => {
    const section = (name: string) =>
      ml.lessons.filter((l) => l.section === name).map((l) => l.number)
    expect(section("Regression & regularisation")).toEqual([
      "08",
      "09",
      "10",
      "11",
      "12",
      "13",
      "Lab B",
    ])
    expect(section("Evaluation & model selection")).toEqual(["14", "15", "16", "17", "Lab C"])
  })

  it("Sections D and E follow, numbered 18–25 + Lab D and 26–31 + Lab E", () => {
    const section = (name: string) =>
      ml.lessons.filter((l) => l.section === name).map((l) => l.number)
    expect(section("Classical supervised algorithms")).toEqual([
      ...["18", "19", "20", "21", "22", "23", "24", "25"],
      "Lab D",
    ])
    expect(section("Unsupervised & semi-supervised")).toEqual([
      ...["26", "27", "28", "29", "30", "31"],
      "Lab E",
    ])
  })

  it("Sections F and G follow, numbered 32–40 + Lab F and 41–45 + Lab G", () => {
    const section = (name: string) =>
      ml.lessons.filter((l) => l.section === name).map((l) => l.number)
    expect(section("Neural networks & deep learning")).toEqual([
      ...["32", "33", "34", "35", "36", "37", "38", "39", "40"],
      "Lab F",
    ])
    expect(section("Convolutional networks & vision")).toEqual([
      ...["41", "42", "43", "44", "45"],
      "Lab G",
    ])
  })

  it("Sections H, I, J and K follow: 46–51 + Lab H, 52–55 + Lab I, 56–57 + Lab J, 58–61 + Lab K", () => {
    const section = (name: string) =>
      ml.lessons.filter((l) => l.section === name).map((l) => l.number)
    expect(section("Sequence models & attention")).toEqual([
      ...["46", "47", "48", "49", "50", "51"],
      "Lab H",
    ])
    expect(section("Modern architectures & generative models")).toEqual([
      ...["52", "53", "54", "55"],
      "Lab I",
    ])
    expect(section("Reinforcement learning")).toEqual(["56", "57", "Lab J"])
    expect(section("Efficient models & metrics")).toEqual([...["58", "59", "60", "61"], "Lab K"])
    // All 61 lessons and 11 labs exist, so no numbers are held for unbuilt sections any more.
    expect(ml.module.reserved ?? []).toEqual([])
    expect(lessons).toHaveLength(61)
    expect(labs).toHaveLength(11)
  })

  it("prose has no braces outside code and maths (MDX would evaluate them, or drop an empty {})", () => {
    for (const l of ml.lessons) {
      let inCode = false
      let inMath = false
      l.body.split("\n").forEach((line, n) => {
        if (line.startsWith("```")) inCode = !inCode
        else if (line.trim() === "$$") inMath = !inMath
        else if (!inCode && !inMath) {
          const prose = line
            .replace(/\\\$/g, "")
            .replace(/`[^`]*`/g, "")
            .replace(/\$[^$]*\$/g, "")
            .replace(/label="[^"]*"/g, "")
          expect(prose, `${l.slug} line ${n + 1}`).not.toMatch(/[{}]/)
        }
      })
    }
  })

  it("cells print no wall-clock times (verify:ml compares stdout exactly; compare timings as booleans)", () => {
    for (const l of ml.lessons)
      for (const c of notebookCells(l.body))
        expect(c.code, `${l.slug} cell ${c.index}`).not.toMatch(/time\.time\(\)/)
  })

  it("lessons with GPU cells declare cpu-gpu or gpu hardware", () => {
    for (const l of ml.lessons) {
      if (notebookCells(l.body).some((c) => c.flags.includes("gpu"))) {
        expect(["cpu-gpu", "gpu"], `${l.slug}: hardware`).toContain(l.hardware)
      }
    }
  })

  it("lessons link back by number only to lessons that exist", () => {
    // "lesson 24" in the text must be a lesson in the plan's 61, and if it's built, numbered so.
    for (const l of ml.lessons) {
      for (const m of l.body.matchAll(/\blessons? (\d{2})\b/g)) {
        const n = Number(m[1])
        expect(n, `${l.slug}: "${m[0]}"`).toBeGreaterThanOrEqual(1)
        expect(n, `${l.slug}: "${m[0]}"`).toBeLessThanOrEqual(61)
      }
    }
  })

  it("every lesson follows the ML template, in order", () => {
    for (const l of lessons) {
      let last = -1
      for (const h of LESSON_HEADINGS) {
        const at = l.body.search(new RegExp(`^## ${h.replace(/[&]/g, "\\$&")}$`, "m"))
        expect(at, `${l.slug}: ## ${h}`).toBeGreaterThan(last)
        last = at
      }
      expect(l.objectives.length, l.slug).toBeGreaterThanOrEqual(3)
      expect(l.hardware, `${l.slug}: hardware`).toBeTruthy()
    }
  })

  it("every formula is explained in plain words, and every lesson has a worked example", () => {
    for (const l of lessons) {
      const formulas = l.body.split("<Formula").slice(1)
      expect(formulas.length, `${l.slug}: formulas`).toBeGreaterThanOrEqual(1)
      for (const f of formulas) {
        const block = f.slice(0, f.indexOf("</Formula>"))
        expect(block, `${l.slug}: <InPlainWords> inside <Formula>`).toContain("<InPlainWords>")
        expect(block, `${l.slug}: display math`).toContain("$$")
      }
      expect(
        count(l.body, /<WorkedExample\b/g),
        `${l.slug}: worked example`,
      ).toBeGreaterThanOrEqual(1)
    }
  })

  it("every lesson has a visual, real code, real mistakes and self-checks", () => {
    for (const l of lessons) {
      expect(l.body, `${l.slug}: visual`).toMatch(/<[A-Z]\w*Viz\b/)
      expect(notebookCells(l.body).length, `${l.slug}: cells`).toBeGreaterThanOrEqual(5)
      const mistakes = l.body.slice(
        l.body.indexOf("## Common mistakes"),
        l.body.indexOf("## Practice"),
      )
      expect(
        count(mistakes, /<Callout type="warning"/g),
        `${l.slug}: mistakes`,
      ).toBeGreaterThanOrEqual(3)
      // At least one mistake is shown with real output: a cell (often one that raises) in that section.
      expect(mistakes, `${l.slug}: a mistake shown in code`).toMatch(/```python cell/)
      expect(count(l.body, /<Reveal\b/g), `${l.slug}: self-checks`).toBeGreaterThanOrEqual(3)
    }
  })

  it("every lesson and lab ends with takeaways and at least three references with links", () => {
    for (const l of ml.lessons) {
      expect(l.body, l.slug).toContain("<KeyTakeaways>")
      const refs = l.body.slice(l.body.indexOf("<References>"), l.body.indexOf("</References>"))
      expect(count(refs, /\]\(https?:\/\//g), `${l.slug}: reference links`).toBeGreaterThanOrEqual(
        3,
      )
      expect(l.body.indexOf("<References>"), l.slug).toBeGreaterThan(
        l.body.indexOf("<KeyTakeaways>"),
      )
    }
  })

  it("all Python in ML lessons is notebook cells (run in one kernel, outputs recorded)", () => {
    for (const l of ml.lessons) {
      const loose = parseFences(l.body).filter(
        (b) => (b.lang === "python" || b.lang === "py") && !/\bcell\b/.test(b.meta),
      )
      expect(
        loose.map((b) => b.code.slice(0, 40)),
        l.slug,
      ).toEqual([])
      expect(l.body, `${l.slug}: hand-written outputs`).not.toContain('```text title="Output"')
    }
  })

  it("every cell has a recording; errors appear only in cells flagged raises", () => {
    for (const l of ml.lessons) {
      const cells = notebookCells(l.body)
      const out = loadNotebookOutput("ml", l.slug)
      expect(out, `${l.slug}: recording`).toBeDefined()
      for (const c of cells) {
        const o = out!.cells.find((x) => x.index === c.index)!
        expect(o.hash, `${l.slug} cell ${c.index}`).toBe(c.hash)
        expect(Boolean(o.error), `${l.slug} cell ${c.index}: error iff raises`).toBe(
          c.flags.includes("raises"),
        )
        for (const img of o.images) {
          const svg = fs.readFileSync(path.join("content", "ml", "outputs", l.slug, img), "utf8")
          expect(svg, `${img}: themed`).toContain("var(--ink)")
          expect(svg, `${img}: no page-wide <style>`).not.toContain("<style")
          expect(svg, `${img}: accessible name`).toMatch(/role="img" aria-label="Figure: /)
        }
      }
    }
  })

  it("labs are full notebooks with settings, steps, exercises and checkpoint questions", () => {
    expect(labs.length).toBeGreaterThanOrEqual(1)
    for (const l of labs) {
      expect(l.body, l.slug).toContain("<KaggleSettings")
      for (const h of ["Goal", "Steps", "Try it yourself", "Checkpoint questions"]) {
        expect(l.body, `${l.slug}: ## ${h}`).toMatch(new RegExp(`^## ${h}$`, "m"))
      }
      expect(notebookCells(l.body).length, `${l.slug}: cells`).toBeGreaterThanOrEqual(10)
      expect(count(l.body, /^### Step \d+/gm), `${l.slug}: numbered steps`).toBeGreaterThanOrEqual(
        8,
      )
      expect(count(l.body, /<Reveal\b/g), `${l.slug}: checkpoint questions`).toBeGreaterThanOrEqual(
        3,
      )
    }
  })

  it("each lesson's .ipynb is exported next to the site's public files", () => {
    for (const l of ml.lessons) {
      const file = path.join("public", "notebooks", "ml", `${l.slug}.ipynb`)
      const nb = JSON.parse(fs.readFileSync(file, "utf8"))
      expect(nb.nbformat, l.slug).toBe(4)
      const code = nb.cells.filter((c: { cell_type: string }) => c.cell_type === "code")
      expect(code.length, l.slug).toBe(notebookCells(l.body).length)
    }
  })
})
