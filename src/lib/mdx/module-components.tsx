import type { MDXComponents } from "mdx/types"
import { Callout } from "@/components/lesson/callout"
import { CodeBlock } from "@/components/lesson/code-block"
import {
  Formula,
  InPlainWords,
  KaggleSettings,
  References,
  WorkedExample,
} from "@/components/lesson/ml-blocks"
import { NotebookCell } from "@/components/lesson/notebook-cell"
import { KeyTakeaways } from "@/components/lesson/key-takeaways"
import { Reveal } from "@/components/lesson/reveal"
import { Checkpoint } from "@/components/project/checkpoint"
import { ProjectFile, ProjectFiles, ProjectTree } from "@/components/project/project-file"
import { CallStack } from "@/components/viz/_shared/call-stack/call-stack"
import { CodeStepper } from "@/components/viz/_shared/code-stepper"
import { HttpExchange, OrmToSql, SqlPlayground } from "@/components/viz/_shared/web/recorded"
import { vizComponents } from "@/components/viz/__generated__/registry"

type Bound<T extends (props: never) => unknown> = Omit<Parameters<T>[0], "module">

/**
 * Components available to lesson and project MDX. Data-driven visuals read files of the page's own
 * module (content/<module>/traces/ and content/<module>/recordings/), so `module` is bound here.
 * On a project page `project` is bound too: <ProjectFile path="…" /> then needs no project prop,
 * and <Checkpoint id="…" command="…" /> records progress for that project.
 * On a lesson page `notebook` is bound: ```python cell blocks then render as notebook cells with
 * the outputs recorded for that lesson (`hashes[i]` is cell i+1's expected hash).
 */
export function moduleComponents(
  module: string,
  project?: string,
  notebook?: { lesson: string; hashes: string[] },
): MDXComponents {
  return {
    Callout,
    Reveal,
    KeyTakeaways,
    Formula,
    InPlainWords,
    WorkedExample,
    References,
    KaggleSettings,
    CodeBlock: (props: React.ComponentProps<typeof CodeBlock>) =>
      props.cell && notebook ? (
        <NotebookCell
          module={module}
          lesson={notebook.lesson}
          cell={props.cell}
          cellFlags={props.cellFlags}
          expectedHash={notebook.hashes[Number(props.cell) - 1]}
          code={props.code}
          title={props.title}
        />
      ) : (
        <CodeBlock {...props} />
      ),
    CodeStepper: (props: Bound<typeof CodeStepper>) => <CodeStepper module={module} {...props} />,
    CallStack: (props: Bound<typeof CallStack>) => <CallStack module={module} {...props} />,
    HttpExchange: (props: Bound<typeof HttpExchange>) => (
      <HttpExchange module={module} {...props} />
    ),
    OrmToSql: (props: Bound<typeof OrmToSql>) => <OrmToSql module={module} {...props} />,
    SqlPlayground: (props: Bound<typeof SqlPlayground>) => (
      <SqlPlayground module={module} {...props} />
    ),
    ProjectFile: (props: Bound<typeof ProjectFile>) => (
      <ProjectFile module={module} project={project} {...props} />
    ),
    ProjectFiles: (props: Bound<typeof ProjectFiles>) => (
      <ProjectFiles module={module} project={project} {...props} />
    ),
    ProjectTree: (props: Bound<typeof ProjectTree>) => (
      <ProjectTree module={module} project={project} {...props} />
    ),
    Checkpoint: ({ id, ...props }: { id: string; command: string; children?: React.ReactNode }) => {
      if (!project) throw new Error("<Checkpoint> only works on project pages")
      return <Checkpoint itemKey={`project:${module}/${project}#${id}`} {...props} />
    },
    ...vizComponents,
  }
}
