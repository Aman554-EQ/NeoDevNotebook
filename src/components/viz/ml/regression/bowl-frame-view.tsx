/** Two-panel layout used by the cost-bowl visuals: a 2D side panel next to the bowl (or its map). */
export function BowlFrameView({
  side,
  readout,
  children,
}: {
  side: React.ReactNode
  readout?: string
  children: React.ReactNode
}) {
  return (
    <div className="space-y-2">
      {readout !== undefined && (
        <p className="px-4 pt-5 text-center">
          <code className="bg-surface-2 inline-block max-w-full rounded-md px-3 py-1 font-mono text-sm break-words">
            {readout}
          </code>
        </p>
      )}
      <div className="grid items-center gap-2 px-2 pb-3 sm:grid-cols-[minmax(0,15rem)_minmax(0,1fr)]">
        <div className="mx-auto w-full max-w-xs px-2">{side}</div>
        <div className="min-w-0">{children}</div>
      </div>
    </div>
  )
}
