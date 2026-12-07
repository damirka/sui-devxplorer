import type { ReactNode } from 'react'
import { Bitcoin } from 'lucide-react'
import { useNetwork } from '@/context/useNetwork'
import { NoteStrip } from '@/components/ui/NoteStrip'
import { describeInstant, formatAgo } from '@/lib/format'
import { cn } from '@/lib/cn'
import { HASHI_DOCS_URL, hashiDeployment } from '../registry'
import { formatBtc, formatSats } from '../format'

export { NoteLabel as Label, NoteRow as Row } from '@/components/ui/NoteStrip'

/** The Hashi strip under an object header: a `HASHI` lead line (with a link
 *  to the Hashi app where the network has one, and the docs link), then the
 *  rows. */
export function HashiStrip({ children }: { children: ReactNode }) {
  const { network } = useNetwork()
  const appUrl = hashiDeployment(network)?.appUrl
  return (
    <NoteStrip
      icon={Bitcoin}
      name="hashi"
      title="native BTC on Sui"
      docsUrl={HASHI_DOCS_URL}
      docsTitle="Hashi design docs"
      appUrl={appUrl}
      appTitle="the Hashi app: deposit and withdraw BTC"
    >
      {children}
    </NoteStrip>
  )
}

/** A Bitcoin amount in BTC; the satoshis in the tooltip, or after it in muted
 *  text with `sats`. */
export function BtcAmount({ sats, showSats = false }: { sats: bigint | null; showSats?: boolean }) {
  if (sats == null) return <span className="text-muted">—</span>
  return (
    <span className="inline-flex items-center gap-1.5 whitespace-nowrap">
      <span className="text-text tabular-nums" title={formatSats(sats)}>
        {formatBtc(sats)}
      </span>
      {showSats && <span className="text-muted tabular-nums">({formatSats(sats)})</span>}
    </span>
  )
}

/** How often the Hashi ages and the deposit `expired` status re-evaluate
 *  (`useNow`) while a page is open. */
export const AGE_TICK_MS = 30_000

/** How long ago an epoch-ms moment was (`12m ago`); the UTC time in the
 *  tooltip. */
export function Age({ ms, now, className }: { ms: number; now: number; className?: string }) {
  return (
    <span className={cn('tabular-nums', className)} title={describeInstant(ms, now)}>
      {formatAgo(now - ms)}
    </span>
  )
}
