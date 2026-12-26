import AxeBuilder from "@axe-core/playwright"
import type { Locator, Page } from "@playwright/test"
import { notebookCells } from "../../../src/lib/content/samples"
import { loadNotebookOutput } from "../../../src/lib/notebook/outputs"
import { content, expect, test } from "../fixtures"

/** Pages are derived from content/ml, so this suite grows with the module. */
const ml = content.find((b) => b.module.slug === "ml")!
const lessons = ml.lessons.map((l) => ({
  ...l,
  href: `/learn/ml/${l.slug}`,
  cells: notebookCells(l.body),
  output: loadNotebookOutput("ml", l.slug)!,
}))

async function noPageScroll(page: Page) {
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - window.innerWidth,
  )
  expect(overflow, "horizontal page scroll").toBeLessThanOrEqual(0)
}

/** Text cut off inside a visual: an element hiding overflow whose content is wider. */
async function clippedText(frame: Locator) {
  return frame.evaluate((root) =>
    [...root.querySelectorAll<HTMLElement>("[data-testid=viz-stage] *")]
      .filter((el) => {
        const style = getComputedStyle(el)
        const hides =
          ["hidden", "clip"].includes(style.overflowX) && style.textOverflow !== "ellipsis"
        return hides && el.scrollWidth > el.clientWidth + 1 && el.textContent?.trim()
      })
      .map((el) => `${el.tagName.toLowerCase()}: ${el.textContent!.trim().slice(0, 40)}`),
  )
}

test.describe("ml module: structure", () => {
  test("module page lists every built section with its lab", async ({ page }) => {
    await page.goto("/learn/ml")
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("Machine Learning")
    const main = page.getByRole("main")
    for (const section of [...new Set(ml.lessons.map((l) => l.section!))]) {
      await expect(main.getByRole("heading", { name: section })).toBeVisible()
    }
    for (const lab of ml.lessons.filter((l) => l.kind === "lab")) {
      await expect(main.getByText(lab.number, { exact: true })).toBeVisible()
    }
    await noPageScroll(page)
  })
})

test.describe("ml module: every lesson", () => {
  for (const l of lessons) {
    test(`${l.slug}: cells show recorded outputs, visuals step, no page scroll`, async ({
      page,
    }) => {
      test.slow()
      const res = await page.goto(l.href)
      expect(res?.status()).toBe(200)
      await expect(page.getByRole("heading", { level: 1 })).toHaveText(l.title)
      await expect(
        page.getByText(l.kind === "lab" ? l.number : `Lesson ${l.number}`, { exact: true }),
      ).toBeVisible()
      await expect(page.getByTestId("hardware-badge")).toBeVisible()

      const cells = page.getByTestId("notebook-cell")
      await expect(cells).toHaveCount(l.cells.length)
      await expect(page.getByTestId("cell-output-missing")).toHaveCount(0)
      await expect(page.getByTestId("cell-output")).toHaveCount(l.cells.length)
      const figures = l.output.cells.reduce((n, c) => n + c.images.length, 0)
      await expect(page.getByTestId("cell-figure")).toHaveCount(figures)
      const errors = l.output.cells.filter((c) => c.error).length
      await expect(page.getByTestId("cell-error")).toHaveCount(errors)
      const warned = l.output.cells.filter((c) => c.warnings?.length).length
      await expect(page.getByTestId("cell-warning")).toHaveCount(warned)
      await expect(cells.first()).toContainText("In [1]:")

      for (const viz of await page.getByTestId("viz-frame").all()) {
        await viz.scrollIntoViewIfNeeded()
        await expect(viz.getByTestId("viz-skeleton")).toHaveCount(0)
        const step = viz.getByTestId("viz-step")
        let previous = await viz.getByTestId("viz-narration").textContent()
        while (await step.isEnabled()) {
          await step.click()
          await expect(viz.getByTestId("viz-narration")).not.toHaveText(previous!)
          previous = await viz.getByTestId("viz-narration").textContent()
          expect(await clippedText(viz), "clipped text in the visual").toEqual([])
        }
      }
      await expect(page.getByTestId("references")).toBeVisible()
      await expect(page.getByTestId("key-takeaways")).toBeVisible()
      await noPageScroll(page)
    })
  }
})

test.describe("ml module: notebooks", () => {
  test("every lesson offers its .ipynb, and the file matches the page's cells", async ({
    page,
    request,
  }) => {
    test.setTimeout(lessons.length * 6_000) // one page load and one download per lesson (52 and growing)
    for (const l of lessons) {
      await page.goto(l.href)
      const href = await page.getByTestId("notebook-download").getAttribute("href")
      expect(href).toBe(`/notebooks/ml/${l.slug}.ipynb`)
      const res = await request.get(href!)
      expect(res.status()).toBe(200)
      const nb = await res.json()
      expect(nb.nbformat).toBe(4)
      const code = nb.cells.filter((c: { cell_type: string }) => c.cell_type === "code")
      expect(code).toHaveLength(l.cells.length)
      expect(code[0].source.join("")).toBe(l.cells[0]!.code.replace(/\n+$/, ""))
    }
  })

  test("copy button copies a cell's code exactly", async ({ page, browserName }) => {
    test.skip(browserName !== "chromium", "clipboard permissions are set for chromium")
    const l = lessons[0]!
    await page.goto(l.href)
    const cell = page.getByTestId("notebook-cell").first()
    await cell.getByRole("button", { name: /Copy cell 1 code/ }).click()
    const copied = (await page.evaluate(() => navigator.clipboard.readText())).replace(
      /\r\n/g,
      "\n",
    )
    expect(copied).toBe(l.cells[0]!.code.replace(/\n+$/, ""))
  })

  test("GPU cells are labelled and record the device they ran on", async ({ page }) => {
    const l = lessons.find((x) => x.cells.some((c) => c.flags.includes("gpu")))!
    await page.goto(l.href)
    const cell = page
      .getByTestId("notebook-cell")
      .filter({ has: page.getByTestId("cell-gpu") })
      .first()
    await cell.scrollIntoViewIfNeeded()
    const recorded = l.output.cells.find((c) => l.cells[c.index - 1]!.flags.includes("gpu"))!
    await expect(cell).toContainText(`on ${recorded.device === "cpu" ? "CPU" : recorded.device}`)
  })
})

test.describe("ml module: 3D visuals", () => {
  test("3D visuals load lazily and fall back to SVG with reduced motion", async ({ page }) => {
    await page.goto("/learn/ml/calculus-for-ml")
    const viz = page.locator('[data-viz-kind="3d"]').first()
    await viz.scrollIntoViewIfNeeded()
    await expect(viz.locator("canvas")).toBeVisible({ timeout: 15_000 })
    await page.emulateMedia({ reducedMotion: "reduce" })
    await page.reload()
    const still = page.locator('[data-viz-kind="3d"]').first()
    await still.scrollIntoViewIfNeeded()
    await expect(still.getByTestId("viz-fallback").getByRole("img")).toBeVisible()
    await still.getByTestId("viz-step").click()
    await expect(still.getByTestId("viz-narration")).toContainText("∂f/∂x")
  })
})

test.describe("ml module: accessibility", () => {
  for (const theme of ["light", "dark"] as const) {
    for (const slug of [
      "the-training-vocabulary",
      "lab-from-raw-csv-to-model-ready-data",
      "gradient-descent",
      "classification-metrics",
      "lab-credit-default-evaluate-it-properly",
      "xgboost-lightgbm-catboost-and-stacking",
      "lab-customer-segmentation-and-fraud",
      "the-transformer",
      "lab-sentiment-lstm-vs-distilbert",
      "deep-learning-metrics-vision",
    ]) {
      test(`axe: no serious/critical issues on ${slug} (${theme})`, async ({ page }) => {
        test.slow()
        await page.addInitScript((t) => localStorage.setItem("ndn-theme", t), theme)
        await page.goto(`/learn/ml/${slug}`)
        for (const viz of await page.getByTestId("viz-frame").all())
          await viz.scrollIntoViewIfNeeded()
        const { violations } = await new AxeBuilder({ page })
          .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"])
          .exclude("canvas")
          .analyze()
        const serious = violations
          .filter((v) => v.impact === "serious" || v.impact === "critical")
          .map((v) => `${v.id}: ${v.help} → ${v.nodes.map((n) => n.target.join(" ")).join(", ")}`)
        expect(serious).toEqual([])
      })
    }
  }
})
