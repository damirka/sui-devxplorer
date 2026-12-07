import { Badge } from '@/components/ui/Badge'
import { useNetwork } from '@/context/useNetwork'
import { useNow } from '@/lib/useNow'
import { hashiEntryFor } from '../registry'
import {
  depositStatus,
  hashiTypeOf,
  HASHI_TYPE_TAG,
  parseDeposit,
  parseHashi,
  parseWithdrawal,
  parseWithdrawalTx,
  withdrawalStatus,
  withdrawalTxStatus,
  type HashiDeposit,
  type HashiTypeKind,
} from '../types'
import { useHashiPackage } from '../useHashiPackage'
import { HashiStatusBadge } from './HashiStatusBadge'
import { AGE_TICK_MS } from './Strip'

/**
 * The Hashi header tags for an object page: `hashi` on the singleton and the
 * package (any version of it), `paused` on the singleton while the bridge is
 * paused, and on a deposit / withdrawal request or withdrawal transaction its
 * kind and status. Renders nothing for anything else, so the host drops it
 * into its badge row unconditionally.
 */
export function HashiTags({
  value,
  type,
  json,
  isPackage = false,
}: {
  value: string
  type: string | null
  json: unknown
  isPackage?: boolean
}) {
  const { network } = useNetwork()
  const entry = hashiEntryFor(network, value)
  const laterVersion = useHashiPackage(network, value, isPackage && !entry)
  const t = hashiTypeOf(type)
  return (
    <>
      {entry && <Badge title={entry.title}>{entry.tag}</Badge>}
      {laterVersion && <Badge title="a later version of the Hashi package">hashi</Badge>}
      {t && !entry && (
        <Badge title={HASHI_TYPE_TAG[t.kind].title}>{HASHI_TYPE_TAG[t.kind].tag}</Badge>
      )}
      {t && <StatusTag kind={t.kind} json={json} />}
    </>
  )
}

function StatusTag({ kind, json }: { kind: HashiTypeKind; json: unknown }) {
  switch (kind) {
    case 'hashi': {
      const paused = parseHashi(json)?.config.paused === true
      return paused ? (
        <Badge tone="danger" title="the bridge is paused — deposits and withdrawals are halted">
          paused
        </Badge>
      ) : null
    }
    case 'deposit': {
      const d = parseDeposit(json)
      return d && <DepositStatusTag deposit={d} />
    }
    case 'withdrawal': {
      const w = parseWithdrawal(json)
      return w && <HashiStatusBadge kind="withdrawal" status={withdrawalStatus(w)} />
    }
    case 'withdrawalTx': {
      const tx = parseWithdrawalTx(json)
      return tx && <HashiStatusBadge kind="withdrawalTx" status={withdrawalTxStatus(tx)} tx={tx} />
    }
  }
}

/** On the same clock as the deposit callout, so the header and the callout
 *  turn `expired` together. */
function DepositStatusTag({ deposit }: { deposit: HashiDeposit }) {
  const now = useNow(AGE_TICK_MS)
  return <HashiStatusBadge kind="deposit" status={depositStatus(deposit, now)} />
}
