import fs from "node:fs"
import path from "node:path"
import matter from "gray-matter"
import YAML from "yaml"
import type { z } from "zod"
import { splitSections } from "./sections"
import {
  DIFFICULTIES,
  interviewSchema,
  lessonFrontmatterSchema,
  moduleSchema,
  problemSchema,
  projectFrontmatterSchema,
  type InterviewQuestion,
  type LessonFrontmatter,
  type ModuleMeta,
  type Problem,
  type ProjectFrontmatter,
} from "./schema"

/**
 * Plain synchronous loaders for everything under `content/`.
 * Used by the app (through the cached wrappers in ./index.ts), by scripts and by tests.
 * Any invalid file throws a ContentError naming the file, so a bad YAML fails the build.
 */

export const DEFAULT_CONTENT_DIR = path.join(process.cwd(), "content")

export class ContentError extends Error {
  constructor(file: string, detail: string) {
    super(`Invalid content in ${file}:\n${detail}`)
    this.name = "ContentError"
  }
}

export type LessonSummary = LessonFrontmatter & {
  module: string
  slug: string
  order: number
  /** Display number: "07" for lessons (labs don't count), "Lab A" for labs. */
  number: string
  file: string
}
export type Lesson = LessonSummary & { body: string }
export type Project = ProjectFrontmatter & {
  module: string
  slug: string
  order: number
  file: string
  body: string
}
export type ContentModule = ModuleMeta & { slug: string }

const LESSON_FILE = /^(\d{2})-([a-z0-9]+(?:-[a-z0-9]+)*)\.mdx$/

function parseWith<T>(schema: z.ZodType<T>, data: unknown, file: string): T {
  const result = schema.safeParse(data)
  if (!result.success) {
    const detail = result.error.issues
      .map((i) => `  - ${i.path.join(".") || "(root)"}: ${i.message}`)
      .join("\n")
    throw new ContentError(file, detail)
  }
  return result.data
}

function readYaml(file: string): unknown {
  try {
    return YAML.parse(fs.readFileSync(/*turbopackIgnore: true*/ file, "utf8"))
  } catch (err) {
    throw new ContentError(file, String(err))
  }
}

function listFiles(dir: string, ext: string): string[] {
  if (!fs.existsSync(/*turbopackIgnore: true*/ dir)) return []
  return fs
    .readdirSync(/*turbopackIgnore: true*/ dir)
    .filter((f) => f.endsWith(ext))
    .sort()
}

/** Every folder in content/ that has a module.yaml is a module (auto-discovery). */
export function loadModules(root = DEFAULT_CONTENT_DIR): ContentModule[] {
  if (!fs.existsSync(/*turbopackIgnore: true*/ root)) return []
  const modules = fs
    .readdirSync(/*turbopackIgnore: true*/ root, { withFileTypes: true })
    .filter(
      (d) =>
        d.isDirectory() &&
        fs.existsSync(/*turbopackIgnore: true*/ path.join(root, d.name, "module.yaml")),
    )
    .map((d) => {
      const file = path.join(root, d.name, "module.yaml")
      return { ...parseWith(moduleSchema, readYaml(file), file), slug: d.name }
    })
  return modules.sort((a, b) => a.part - b.part || a.order - b.order)
}

export function loadLessons(
  moduleSlug: string,
  root = DEFAULT_CONTENT_DIR,
  reserved: ModuleMeta["reserved"] = [],
): Lesson[] {
  const dir = path.join(root, moduleSlug, "lessons")
  let lessonCount = 0
  let labCount = 0
  const pending = [...reserved].sort((a, b) => a.from - b.from)
  return listFiles(dir, ".mdx").map((name) => {
    const file = path.join(dir, name)
    const match = LESSON_FILE.exec(name)
    if (!match) throw new ContentError(file, "  - file name must look like 01-my-lesson.mdx")
    while (pending.length && Number(match[1]) >= pending[0]!.from) {
      const gap = pending.shift()!
      lessonCount += gap.lessons
      labCount += gap.labs
    }
    const { data, content } = matter(fs.readFileSync(/*turbopackIgnore: true*/ file, "utf8"))
    const meta = parseWith(lessonFrontmatterSchema, data, file)
    const number =
      meta.kind === "lab"
        ? `Lab ${String.fromCharCode(65 + labCount++)}`
        : String(++lessonCount).padStart(2, "0")
    return {
      ...meta,
      module: moduleSlug,
      slug: match[2]!,
      order: Number(match[1]),
      number,
      file,
      body: content,
    }
  })
}

export function loadProjects(moduleSlug: string, root = DEFAULT_CONTENT_DIR): Project[] {
  const dir = path.join(root, moduleSlug, "projects")
  return listFiles(dir, ".mdx").map((name) => {
    const file = path.join(dir, name)
    const match = LESSON_FILE.exec(name)
    if (!match) throw new ContentError(file, "  - file name must look like 01-my-project.mdx")
    const { data, content } = matter(fs.readFileSync(/*turbopackIgnore: true*/ file, "utf8"))
    return {
      ...parseWith(projectFrontmatterSchema, data, file),
      module: moduleSlug,
      slug: match[2]!,
      order: Number(match[1]),
      file,
      body: content,
    }
  })
}

/** projects/<module>/<code>/: the real code of a guided project (next to content/). */
export function projectCodeDir(moduleSlug: string, code: string, root = DEFAULT_CONTENT_DIR) {
  return path.join(path.dirname(root), "projects", moduleSlug, code)
}

/** `<ProjectFile project="x" path="a/b.py" />` and `<ProjectFiles paths="a.py b.py" />` in MDX. */
export function projectFileRefs(body: string, defaultProject?: string) {
  const refs: { project: string | undefined; path: string }[] = []
  for (const m of body.matchAll(/<ProjectFiles?\b([^>]*)\/>/g)) {
    const attrs = m[1]!
    const project = /\bproject="([^"]+)"/.exec(attrs)?.[1] ?? defaultProject
    const paths = /\bpaths?="([^"]+)"/.exec(attrs)?.[1]?.split(/\s+/).filter(Boolean) ?? []
    for (const p of paths) refs.push({ project, path: p })
  }
  return refs
}

function loadIdFiles<T extends { id: string }>(
  moduleSlug: string,
  sub: "problems" | "interview",
  schema: z.ZodType<T>,
  root: string,
): T[] {
  const dir = path.join(root, moduleSlug, sub)
  return listFiles(dir, ".yaml").map((name) => {
    const file = path.join(dir, name)
    const item = parseWith(schema, readYaml(file), file)
    if (name !== `${item.id}.yaml`) {
      throw new ContentError(file, `  - file name must equal the id ("${item.id}.yaml")`)
    }
    return item
  })
}

export function loadProblems(moduleSlug: string, root = DEFAULT_CONTENT_DIR): Problem[] {
  return loadIdFiles(moduleSlug, "problems", problemSchema, root)
}

export function loadInterviewQuestions(
  moduleSlug: string,
  root = DEFAULT_CONTENT_DIR,
): InterviewQuestion[] {
  return loadIdFiles(moduleSlug, "interview", interviewSchema, root)
}

export type ContentBundle = {
  module: ContentModule
  lessons: Lesson[]
  problems: Problem[]
  interview: InterviewQuestion[]
  projects: Project[]
}

/** Everything, validated, plus cross-file integrity checks (unique ids/titles, id prefixes). */
export function loadAllContent(root = DEFAULT_CONTENT_DIR): ContentBundle[] {
  const bundles = loadModules(root).map((module) => ({
    module,
    lessons: loadLessons(module.slug, root, module.reserved),
    problems: loadProblems(module.slug, root),
    interview: loadInterviewQuestions(module.slug, root),
    projects: loadProjects(module.slug, root),
  }))
  const issues = [...findIntegrityIssues(bundles), ...findProjectIssues(bundles, root)]
  if (issues.length) throw new ContentError(root, issues.map((i) => `  - ${i}`).join("\n"))
  return bundles
}

const normalise = (s: string) =>
  s
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim()

export function findIntegrityIssues(bundles: ContentBundle[]): string[] {
  const issues: string[] = []
  const seenIds = new Set<string>()
  const prefixes = new Map<string, string>()
  for (const { module, lessons, problems, interview } of bundles) {
    const owner = prefixes.get(module.idPrefix)
    if (owner) issues.push(`idPrefix "${module.idPrefix}" used by both ${owner} and ${module.slug}`)
    prefixes.set(module.idPrefix, module.slug)

    for (const s of splitSections(lessons)) {
      issues.push(`${module.slug}: section "${s}" is split; its lessons must be consecutive`)
    }
    const ids = new Set([...problems, ...interview].map((x) => x.id))
    for (const l of lessons) {
      for (const ref of [...l.practice, ...l.interview]) {
        if (!ids.has(ref)) issues.push(`${module.slug}/${l.slug}: links to missing item "${ref}"`)
      }
    }
    const lessonSlugs = new Set<string>()
    for (const l of lessons) {
      if (lessonSlugs.has(l.slug)) issues.push(`${module.slug}: duplicate lesson slug "${l.slug}"`)
      lessonSlugs.add(l.slug)
    }
    const titles = new Set<string>()
    for (const item of [...problems, ...interview]) {
      if (!item.id.startsWith(`${module.idPrefix}-`)) {
        issues.push(`${item.id}: id must start with "${module.idPrefix}-" in module ${module.slug}`)
      }
      if (seenIds.has(item.id)) issues.push(`duplicate id "${item.id}"`)
      seenIds.add(item.id)
      const title = normalise("title" in item ? item.title : item.question)
      if (titles.has(title)) issues.push(`${module.slug}: duplicate title/question "${title}"`)
      titles.add(title)
    }
  }
  return issues
}

/** Project code folders and every file shown with <ProjectFile> must exist. */
export function findProjectIssues(bundles: ContentBundle[], root = DEFAULT_CONTENT_DIR): string[] {
  const issues: string[] = []
  const exists = (p: string) => fs.existsSync(/*turbopackIgnore: true*/ p)
  for (const { module, lessons, projects } of bundles) {
    for (const p of projects) {
      if (!exists(projectCodeDir(module.slug, p.code, root))) {
        issues.push(
          `${module.slug}/${p.slug}: code folder projects/${module.slug}/${p.code} is missing`,
        )
      }
    }
    const sources = [
      ...projects.map((p) => ({ where: `${module.slug}/${p.slug}`, body: p.body, code: p.code })),
      ...lessons.map((l) => ({ where: `${module.slug}/${l.slug}`, body: l.body, code: undefined })),
    ]
    for (const { where, body, code } of sources) {
      for (const ref of projectFileRefs(body, code)) {
        if (!ref.project) {
          issues.push(
            `${where}: <ProjectFile path="${ref.path}"> needs project="..." outside a project page`,
          )
        } else if (!exists(path.join(projectCodeDir(module.slug, ref.project, root), ref.path))) {
          issues.push(`${where}: projects/${module.slug}/${ref.project}/${ref.path} does not exist`)
        }
      }
    }
  }
  return issues
}

/** Modules below the counts they promise in module.yaml `targets` (empty when all are met). */
export function findTargetGaps(bundles: ContentBundle[]): string[] {
  const gaps: string[] = []
  for (const { module, lessons, problems, interview } of bundles) {
    const t = module.targets
    if (!t) continue
    const need = (what: string, have: number, min: number | undefined) => {
      if (min !== undefined && have < min)
        gaps.push(`${module.slug}: ${what} ${have} < target ${min}`)
    }
    need("lessons", lessons.length, t.lessons)
    need("problems", problems.length, t.problems)
    need("interview questions", interview.length, t.interview)
    for (const d of DIFFICULTIES) {
      need(
        `${d} problems`,
        problems.filter((p) => p.difficulty === d).length,
        t.problemsPerDifficulty,
      )
      need(
        `${d} interview questions`,
        interview.filter((q) => q.difficulty === d).length,
        t.interviewPerDifficulty,
      )
    }
  }
  return gaps
}
