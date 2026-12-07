import type { ReactNode } from 'react'
import { useNetwork } from '@/context/useNetwork'
import { hashiDeployment } from '../registry'
import { hashiTypeOf, parseDeposit, parseHashi, parseWithdrawal, parseWithdrawalTx } from '../types'
import { useHashiPackage } from '../useHashiPackage'
import { HashiDepositNote, HashiWithdrawalNote, HashiWithdrawalTxNote } from './HashiObjectNotes'
import { HashiOverview, HashiPackageNote } from './HashiOverview'

/**
 * The one Hashi slot under an object header. Picks the callout for the page —
 * the overview (config, committee, the network-wide request lists) on the
 * Hashi object, a description on any version of the package, or a decoded
 * deposit / withdrawal request or withdrawal transaction — from the type and
 * contents the page already loaded. Renders nothing for anything else, so
 * the host mounts it unconditionally.
 */
export function HashiNote({
  value,
  type,
  json,
  isPackage = false,
}: {
  value: string
  /** The object's Move type repr, when loaded. */
  type: string | null
  /** Its Move contents, when loaded. */
  json: unknown
  isPackage?: boolean
}) {
  const { network } = useNetwork()
  const d = hashiDeployment(network)
  const isHashiPackage = useHashiPackage(network, value, isPackage)
  const t = hashiTypeOf(type)
  let note: ReactNode = null
  if (d && isHashiPackage) note = <HashiPackageNote deployment={d} />
  else if (t?.kind === 'hashi') {
    const state = parseHashi(json)
    note = state && <HashiOverview state={state} deployment={t.deployment} />
  } else if (t?.kind === 'deposit') {
    const deposit = parseDeposit(json)
    note = deposit && <HashiDepositNote deposit={deposit} bitcoin={t.deployment.bitcoin} />
  } else if (t?.kind === 'withdrawal') {
    const withdrawal = parseWithdrawal(json)
    note = withdrawal && (
      <HashiWithdrawalNote withdrawal={withdrawal} bitcoin={t.deployment.bitcoin} />
    )
  } else if (t?.kind === 'withdrawalTx') {
    const tx = parseWithdrawalTx(json)
    note = tx && <HashiWithdrawalTxNote tx={tx} bitcoin={t.deployment.bitcoin} />
  }
  return note ? <div className="mb-6">{note}</div> : null
}
