import { Badge } from '@/components/ui/Badge'
import { formatDuration } from '../format'
import {
  DEPOSIT_MAX_AGE_MS,
  type DepositStatus,
  type HashiWithdrawalTx,
  type WithdrawalStatus,
  type WithdrawalTxStatus,
} from '../types'

type Status =
  | { kind: 'deposit'; status: DepositStatus }
  | { kind: 'withdrawal'; status: WithdrawalStatus }
  | { kind: 'withdrawalTx'; status: WithdrawalTxStatus; tx: HashiWithdrawalTx }

/**
 * A Hashi request's status tag: green once it's done (deposit confirmed,
 * request committed, transaction confirmed on Bitcoin), muted while in
 * flight, alarm-red for a deposit that expired unconfirmed.
 */
export function HashiStatusBadge({ className, ...s }: Status & { className?: string }) {
  const done =
    (s.kind === 'deposit' && s.status === 'confirmed') ||
    (s.kind === 'withdrawal' && s.status === 'committed') ||
    (s.kind === 'withdrawalTx' && s.status === 'confirmed')
  const tone =
    s.kind === 'deposit' && s.status === 'expired' ? 'danger' : done ? undefined : 'muted'
  const text =
    s.kind === 'withdrawalTx' && s.status === 'signing' && s.tx.mpcTotal > 0
      ? `signing ${s.tx.mpcSigned}/${s.tx.mpcTotal}`
      : s.status
  return (
    <Badge tone={tone} className={className} title={statusTitle(s)}>
      {text}
    </Badge>
  )
}

function statusTitle(s: Status): string {
  switch (s.kind) {
    case 'deposit':
      return {
        requested: 'waiting for the committee to approve the UTXO',
        approved:
          'approved by the committee — hBTC is minted at confirmation, once the deposit delay has passed',
        confirmed: 'confirmed — hBTC minted to the recipient',
        expired: `not confirmed within ${formatDuration(DEPOSIT_MAX_AGE_MS)} of the request — no hBTC minted; anyone can delete it`,
      }[s.status]
    case 'withdrawal':
      return {
        requested: 'waiting for the committee to approve',
        approved: 'approved — waiting to be batched into a withdrawal transaction',
        committed:
          'committed to a withdrawal transaction — its hBTC burned; signing and Bitcoin confirmation are tracked on that transaction',
      }[s.status]
    case 'withdrawalTx':
      return {
        signing: `collecting MPC signatures — ${s.tx.mpcSigned} of ${s.tx.mpcTotal} inputs signed`,
        signed: 'MPC and Guardian signatures in — ready to broadcast on Bitcoin',
        confirmed: 'confirmed on Bitcoin',
      }[s.status]
  }
}
