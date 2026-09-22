import { Fuel } from 'lucide-react'
import { AddressLink } from '@/components/ui/AddressLink'
import { RowToggle, stopRowToggle } from '@/components/ui/RowToggle'
import { tipLagMs } from '@/lib/checkpoint'
import { truncateMiddle } from '@/lib/search'
import { formatAgeAgo, formatNumber, formatSui } from '@/lib/format'
import type { TxListItem } from '@/lib/transaction'
import { TxStatus } from './TransactionRow'
import { TransactionQuickLook } from './TransactionQuickLook'
import { menuRowClass } from '@/components/ui/MenuRow'

/**
 * One transaction in the live feed — a summary line (digest, age, sender, the
 * checkpoint that sealed it, gas, status) that expands to the transaction's
 * quick look (`TransactionQuickLook`: its header fields and a line per command
 * of its programmable block). The counterpart of `CheckpointRow`: the parent
 * owns `open` so it can enforce one-open-at-a-time and freeze the feed while a
 * row is open, and `now` is the shared wall-clock tick that keeps every row's
 * age advancing together.
 *
 * The whole line toggles on click (as on a checkpoint row), but the sender is a
 * real link — so the line follows the `RowToggle` pattern: a plain container
 * with the click handler, the index + chevron as the focusable button, and the
 * sender cell keeping its clicks from reaching the toggle. The expanded detail
 * carries the remaining links and copy buttons, plus a jump to the full
 * transaction view.
 */
export function TransactionFeedRow({
  index,
  tx,
  now,
  open,
  onToggle,
}: {
  index: number
  tx: TxListItem
  now: number
  open: boolean
  onToggle: () => void
}) {
  const lag = tipLagMs(tx.timestamp, now)
  return (
    <li>
      <div
        onClick={onToggle}
        className={menuRowClass({ wrap: true, hover: true, className: 'w-full cursor-pointer' })}
      >
        <RowToggle n={index} open={open} label="transaction" />
        <span className="text-primary hash w-[7rem] shrink-0" title={tx.digest}>
          {truncateMiddle(tx.digest)}
        </span>
        <span className="text-muted shrink-0 tabular-nums">
          {formatAgeAgo(lag)}
        </span>
        {tx.sender && (
          <span
            className="text-muted hidden min-w-0 items-center gap-1.5 sm:inline-flex"
            // Clicks on the link / copy button open the address, not the row.
            onClick={stopRowToggle}
          >
            by <AddressLink value={tx.sender} name={tx.senderName} />
          </span>
        )}
        <span className="text-muted ml-auto inline-flex shrink-0 items-center gap-x-4 tabular-nums">
          <span className="hidden sm:inline" title="sealed in checkpoint">
            {tx.checkpoint == null ? '—' : `#${formatNumber(tx.checkpoint)}`}
          </span>
          <span
            className="inline-flex w-[8.5rem] items-center justify-end gap-1 whitespace-nowrap"
            title="gas used"
          >
            <Fuel size={12} />
            {tx.gas == null ? '—' : formatSui(tx.gas)}
          </span>
          <TxStatus status={tx.status} className="w-[4.5rem] text-right" />
        </span>
      </div>
      {open && <TransactionQuickLook digest={tx.digest} />}
    </li>
  )
}
