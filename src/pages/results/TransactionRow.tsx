import type { MouseEvent, ReactNode } from 'react'
import { ChevronRight, Fuel } from 'lucide-react'
import { AddressLink } from '@/components/ui/AddressLink'
import { LinkedHash } from '@/components/ui/links'
import { RowIndex } from '@/components/ui/RowIndex'
import { menuRowClass } from '@/components/ui/MenuRow'
import { formatSui, formatTimestamp } from '@/lib/format'
import { cn } from '@/lib/cn'
import { TransactionQuickLook } from './TransactionQuickLook'

/** A transaction's execution status as a terminal word — green for success,
 *  alarm-red for failure, `—` when unknown. Pushed to the right of its row. */
export function TxStatus({
  status,
  className,
}: {
  status: string | null
  className?: string
}) {
  return (
    <span
      className={cn(
        'ml-auto shrink-0',
        status === 'FAILURE' ? 'text-danger' : 'text-secondary',
        className,
      )}
    >
      {status?.toLowerCase() ?? '—'}
    </span>
  )
}

/** Keep a click on a link or copy button inside the row from toggling it. */
const keepFromToggling = (e: MouseEvent) => e.stopPropagation()

/**
 * One transaction in a list — index, digest, time, an optional middle slot, the
 * sender, and the status. Shared by the address/object/function tx feed (`Txs`),
 * a checkpoint's transactions and an object's version-derived history
 * (`ObjectTransactions`); the latter slots its `v{n}` snapshot link into
 * `children`.
 *
 * With `onToggle`, the row is a quick look, as in the live feed: the whole line
 * toggles on click and `open` expands `TransactionQuickLook` beneath it. The
 * digest and sender are real links, and a link can't nest inside a button — so
 * the line is a plain container with the click handler, the index + chevron is
 * the focusable button (its keyboard activation bubbles as a click), and every
 * cell holding a link (digest, `children`, sender) keeps its clicks from
 * reaching the toggle.
 */
export function TransactionRow({
  index,
  digest,
  timestamp,
  sender,
  senderName,
  status,
  gas,
  open = false,
  onToggle,
  children,
}: {
  index: number
  /** Tx digest; rendered as `—` when unknown. */
  digest: string | null
  timestamp: string | null
  /** Sender address, shown as `by <name or hash>`; omit/null to hide. */
  sender?: string | null
  /** The sender's default SuiNS name when the list fetched it inline (`null` =
   *  known to have none); omit to resolve it lazily through the shared cache. */
  senderName?: string | null
  status: string | null
  /** Net gas used in MIST. Omit to hide the cell; `null` shows `—` (unknown). */
  gas?: bigint | null
  /** Whether the quick look is expanded (with `onToggle`). */
  open?: boolean
  /** Expand / collapse the quick look. Omit for a plain, non-expandable row. */
  onToggle?: () => void
  /** Extra cell(s) rendered after the timestamp (e.g. a version link). */
  children?: ReactNode
}) {
  const expandable = onToggle != null && digest != null
  // Always wrap — it only breaks to a second line when the row can't fit (mobile),
  // so the columns never force a page-wide horizontal scroll.
  return (
    <li>
      <div
        onClick={expandable ? onToggle : undefined}
        className={menuRowClass({
          wrap: true,
          hover: expandable,
          className: expandable ? 'cursor-pointer' : undefined,
        })}
      >
        {expandable ? (
          <button
            type="button"
            aria-expanded={open}
            aria-label={open ? 'collapse quick look' : 'quick look'}
            className="inline-flex shrink-0 items-center gap-x-3"
          >
            <RowIndex n={index} />
            <ChevronRight
              size={13}
              className={cn('text-muted shrink-0 transition-transform', open && 'rotate-90')}
            />
          </button>
        ) : (
          <RowIndex n={index} />
        )}
        <span className="inline-flex w-[7rem] shrink-0" onClick={keepFromToggling}>
          {digest ? <LinkedHash value={digest} /> : <span className="text-muted">—</span>}
        </span>
        <span className="text-muted shrink-0 tabular-nums">
          {formatTimestamp(timestamp)}
        </span>
        {children != null && (
          // `contents`: the cells stay direct flex items of the line; the wrapper
          // only exists to keep their links' clicks from toggling the row.
          <span className="contents" onClick={keepFromToggling}>
            {children}
          </span>
        )}
        {sender && (
          <span
            className="text-muted inline-flex shrink-0 items-center gap-1.5"
            onClick={keepFromToggling}
          >
            by <AddressLink value={sender} name={senderName} />
          </span>
        )}
        {gas !== undefined && (
          <span
            className="text-muted ml-auto inline-flex w-[8.5rem] shrink-0 items-center justify-end gap-1 tabular-nums"
            title="gas used"
          >
            <Fuel size={12} />
            {gas == null ? '—' : formatSui(gas)}
          </span>
        )}
        <TxStatus status={status} />
      </div>
      {expandable && open && <TransactionQuickLook digest={digest} />}
    </li>
  )
}
