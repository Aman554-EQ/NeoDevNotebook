import { BookOpen, ListChecks } from "lucide-react"
import type { LessonFrontmatter } from "@/lib/content/schema"
import { DifficultyBadge, MinutesBadge } from "./badges"
import { HardwareBadge } from "./ml-blocks"
import { NotebookActions, type NotebookLinks } from "./notebook-actions"

/** Title block + learning objectives + prerequisites (lesson template §1). */
export function LessonHeader({
  lesson,
  notebook,
}: {
  lesson: LessonFrontmatter & { number: string }
  /** Set when the lesson's code cells are exported as a Jupyter notebook. */
  notebook?: NotebookLinks
}) {
  return (
    <header className="mb-8">
      <p className="text-muted font-mono text-sm">
        {lesson.kind === "lab" ? lesson.number : `Lesson ${lesson.number}`}
      </p>
      <h1 className="font-display mt-1 text-3xl leading-tight font-semibold tracking-tight sm:text-4xl">
        {lesson.title}
      </h1>
      <p className="text-muted mt-3 max-w-[65ch] text-lg">{lesson.summary}</p>
      <div className="mt-4 flex flex-wrap items-center gap-3">
        <DifficultyBadge level={lesson.difficulty} />
        <MinutesBadge minutes={lesson.estimatedMinutes} />
        {lesson.hardware && <HardwareBadge hardware={lesson.hardware} />}
      </div>
      {notebook && <NotebookActions links={notebook} />}
      <div className="mt-6 grid gap-4 md:grid-cols-2">
        <section
          aria-labelledby="objectives"
          className="border-rule bg-surface rounded-[var(--radius-card)] border p-4"
        >
          <h2 id="objectives" className="flex items-center gap-2 text-sm font-semibold">
            <ListChecks className="text-accent size-4" aria-hidden /> You will be able to
          </h2>
          <ul className="mt-2 list-disc space-y-1 pl-5 text-[0.95rem]">
            {lesson.objectives.map((o) => (
              <li key={o}>{o}</li>
            ))}
          </ul>
        </section>
        <section
          aria-labelledby="prerequisites"
          className="border-rule bg-surface rounded-[var(--radius-card)] border p-4"
        >
          <h2 id="prerequisites" className="flex items-center gap-2 text-sm font-semibold">
            <BookOpen className="text-accent size-4" aria-hidden /> Before you start
          </h2>
          {lesson.prerequisites.length ? (
            <ul className="mt-2 list-disc space-y-1 pl-5 text-[0.95rem]">
              {lesson.prerequisites.map((p) => (
                <li key={p}>{p}</li>
              ))}
            </ul>
          ) : (
            <p className="text-muted mt-2 text-[0.95rem]">Nothing — this is a starting point.</p>
          )}
        </section>
      </div>
    </header>
  )
}
