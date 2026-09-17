import type { ReactNode } from 'react'
import { Badge, BadgeRow } from '@/components/ui/Badge'
import { Hash } from '@/components/ui/Hash'
import type { SearchKind } from '@/lib/search'
import { useResultTitle } from '@/lib/useDocumentTitle'

/**
 * Shared masthead for every result view: type tag, the id in a terminal strip
 * (`❯ 0x… [copy]`), plus any extra meta (status, resolved name, package id).
 * It also names the tab: `kind` here is what the view *resolved* the search to
 * (an id that turned out to be an address, a package), which the static guess
 * the route made from the search string can't know.
 */
export function ResultHeader({
  kind,
  label,
  value,
  name,
  meta,
}: {
  kind: SearchKind
  label: string
  value: string
  /** A name the id was reached by or resolves to (a SuiNS `@handle`, an MVR
   *  `@ns/app`) — names the tab in place of the id. */
  name?: string | null
  meta?: ReactNode
}) {
  useResultTitle(kind, name ?? value)
  return (
    <div className="mb-6 flex flex-col gap-3">
      <BadgeRow>
        <Badge kind={kind}>{label}</Badge>
        {meta}
      </BadgeRow>
      <div className="border-line bg-surface flex items-center gap-2.5 border px-3 py-2.5">
        <span aria-hidden className="text-primary shrink-0 select-none">
          ❯
        </span>
        <Hash value={value} full className="min-w-0 flex-1 text-sm break-all sm:text-base" />
      </div>
    </div>
  )
}
