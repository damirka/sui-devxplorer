import { useCallback, useEffect, useState, type MouseEvent } from 'react'
import { ChevronRight } from 'lucide-react'
import { cn } from '@/lib/cn'
import { RowIndex } from './RowIndex'

/**
 * The expand affordance of a list row that opens in place — the `›` that turns
 * `⌄`. Two forms, depending on what the row's line can be:
 *
 * - {@link RowChevron} alone, inside a line that is itself the button or link
 *   (`CheckpointRow`, `ValidatorRow`).
 * - {@link RowToggle} — index + chevron as the row's one focusable button — when
 *   the line holds real links (a digest, a sender), which can't nest inside a
 *   button. The line is then a plain container with the click handler; the
 *   button has none of its own, so a keyboard activation bubbles up as a click
 *   and one handler serves mouse and keyboard. Cells holding links keep their
 *   clicks from reaching the toggle with {@link stopRowToggle}
 *   (`TransactionRow`, `TransactionFeedRow`).
 */
export function RowChevron({ open }: { open: boolean }) {
  return (
    <ChevronRight
      size={13}
      className={cn('text-muted shrink-0 transition-transform', open && 'rotate-90')}
    />
  )
}

export function RowToggle({
  n,
  open,
  label,
}: {
  n: number
  open: boolean
  /** What expands, for the accessible name: `quick look` → "expand quick look"
   *  / "collapse quick look". */
  label: string
}) {
  return (
    <button
      type="button"
      aria-expanded={open}
      aria-label={`${open ? 'collapse' : 'expand'} ${label}`}
      className="inline-flex shrink-0 items-center gap-x-3"
    >
      <RowIndex n={n} />
      <RowChevron open={open} />
    </button>
  )
}

/** Keep a click on a link or copy button inside a toggling row from toggling it. */
export const stopRowToggle = (e: MouseEvent) => e.stopPropagation()

/** One-open-at-a-time state for a list of rows that expand in place. */
export interface OpenRow {
  /** The key (a digest, `cp:<seq>`, …) of the expanded row, or `null`. */
  openKey: string | null
  /** Expand this row (collapsing any other), or collapse it if it's the open one. */
  toggle: (key: string) => void
  close: () => void
}

export function useOpenRow(): OpenRow {
  const [openKey, setOpenKey] = useState<string | null>(null)
  const toggle = useCallback(
    (key: string) => setOpenKey((k) => (k === key ? null : key)),
    [],
  )
  const close = useCallback(() => setOpenKey(null), [])
  return { openKey, toggle, close }
}

/**
 * Pair with {@link useOpenRow}: close the open row once it's no longer shown
 * (`shown` false after a page turn, a tab switch, a reload) — so a list that
 * holds its polling while a row is open never stays held for a row it isn't
 * showing. Called after the list hook, since it needs the rows.
 */
export function useOpenRowSync(rows: OpenRow, shown: boolean): void {
  const { openKey, close } = rows
  useEffect(() => {
    if (openKey != null && !shown) close()
  }, [openKey, shown, close])
}
