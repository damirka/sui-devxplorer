import { Children, type ReactNode } from 'react'
import { ExternalLink, type LucideIcon } from 'lucide-react'
import { cn } from '@/lib/cn'

/**
 * The strip a protocol module puts under an object header: a lead line — the
 * protocol's icon, its short name (uppercase), its full name, a link to its app
 * where it has one, and a docs link —
 * then key/value rows on a shared label column. The rows are indented by the
 * icon and its gap (21px), so labels start on the lead text's left edge; a
 * table that should span the strip's full width takes `-ml-[21px]` back.
 */
export function NoteStrip({
  icon: Icon,
  name,
  title,
  docsUrl,
  docsTitle,
  appUrl,
  appTitle,
  children,
}: {
  icon: LucideIcon
  /** Short name, lowercase (rendered uppercase). */
  name: string
  /** Full name after it. */
  title: string
  docsUrl: string
  /** Tooltip for the docs link. */
  docsTitle: string
  /** The protocol's own app, linked by host name before the docs link. */
  appUrl?: string | null
  /** Tooltip for the app link. */
  appTitle?: string
  children: ReactNode
}) {
  return (
    <div className="border-line bg-surface-2 flex flex-col gap-4 border px-4 py-3.5 font-mono text-xs">
      <div className="text-muted flex flex-wrap items-center gap-2">
        <Icon size={13} className="text-primary shrink-0" />
        <span className="tracking-wider uppercase">{name}</span>
        <span>{title}</span>
        <span aria-hidden>·</span>
        {appUrl && (
          <>
            <a
              href={appUrl}
              target="_blank"
              rel="noreferrer"
              className="text-primary inline-flex items-center gap-1 hover:underline"
              title={appTitle}
            >
              {new URL(appUrl).host}
              <ExternalLink size={11} />
            </a>
            <span aria-hidden>·</span>
          </>
        )}
        <a
          href={docsUrl}
          target="_blank"
          rel="noreferrer"
          className="hover:text-primary inline-flex items-center gap-1 transition-colors"
          title={docsTitle}
        >
          docs
          <ExternalLink size={11} />
        </a>
      </div>
      <div className="grid grid-cols-[auto_minmax(0,1fr)] gap-x-4 gap-y-2.5 pl-[21px]">{children}</div>
    </div>
  )
}

/** One key/value line on the strip's shared label column: the first child is
 *  the {@link NoteLabel}, the rest are its value. */
export function NoteRow({ children, className }: { children: ReactNode; className?: string }) {
  const [label, ...value] = Children.toArray(children)
  return (
    <div className={cn('col-span-2 grid min-w-0 grid-cols-subgrid items-center', className)}>
      {label}
      <div className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1">{value}</div>
    </div>
  )
}

export function NoteLabel({ children, className }: { children: ReactNode; className?: string }) {
  return <span className={cn('panel-label shrink-0', className)}>{children}</span>
}
