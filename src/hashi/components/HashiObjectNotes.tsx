import type { ReactNode } from 'react'
import { AddressLink } from '@/components/ui/AddressLink'
import { LinkedHash } from '@/components/ui/links'
import { formatNumber, formatSpan } from '@/lib/format'
import { useNow } from '@/lib/useNow'
import type { HashiBitcoin } from '../registry'
import {
  depositStatus,
  sumSats,
  withdrawalStatus,
  withdrawalTxStatus,
  type HashiDeposit,
  type HashiOutput,
  type HashiWithdrawal,
  type HashiWithdrawalTx,
} from '../types'
import { BitcoinAddressLink, BitcoinTxLink } from './BitcoinLinks'
import { HashiStatusBadge } from './HashiStatusBadge'
import { AGE_TICK_MS, Age, BtcAmount, HashiStrip, Label, Row } from './Strip'

/**
 * One step of a request's timeline on the strip's label column: when it
 * happened (relative), how long after the previous step, and any detail —
 * or `pending` when it hasn't.
 */
function Step({
  label,
  ms,
  prevMs,
  now,
  detail,
}: {
  label: string
  ms: number | null
  prevMs?: number | null
  now: number
  detail?: string
}) {
  return (
    <Row>
      <Label>{label}</Label>
      {ms != null ? (
        <>
          <Age ms={ms} now={now} className="text-text" />
          {prevMs != null && ms >= prevMs && (
            <span className="text-muted">· after {formatSpan(ms - prevMs)}</span>
          )}
          {detail && <span className="text-muted">· {detail}</span>}
        </>
      ) : (
        <span className="text-muted">pending</span>
      )}
    </Row>
  )
}

/** The strip on a DepositRequest: amount, the Bitcoin UTXO, sender and
 *  recipient, status, and the requested → approved → confirmed timeline. */
export function HashiDepositNote({
  deposit: d,
  bitcoin,
}: {
  deposit: HashiDeposit
  bitcoin: HashiBitcoin
}) {
  const now = useNow(AGE_TICK_MS)
  const status = depositStatus(d, now)
  return (
    <HashiStrip>
      <Row>
        <Label>amount</Label>
        <BtcAmount sats={d.utxo?.sats ?? null} showSats />
      </Row>
      {d.utxo && (
        <Row>
          <Label>bitcoin utxo</Label>
          <BitcoinTxLink bitcoin={bitcoin} txid={d.utxo.txid} vout={d.utxo.vout} />
        </Row>
      )}
      {d.sender && (
        <Row>
          <Label>sender</Label>
          <AddressLink value={d.sender} />
        </Row>
      )}
      {d.utxo?.recipient && (
        <Row>
          <Label>recipient</Label>
          <AddressLink value={d.utxo.recipient} />
          <span className="text-muted">— receives the hBTC</span>
        </Row>
      )}
      <Row>
        <Label>status</Label>
        <HashiStatusBadge kind="deposit" status={status} />
      </Row>
      <Step label="requested" ms={d.createdMs} now={now} />
      <Step
        label="approved"
        ms={d.approvedMs}
        prevMs={d.createdMs}
        now={now}
        detail={
          d.approvalEpoch != null ? `committee epoch ${formatNumber(d.approvalEpoch)}` : undefined
        }
      />
      {status !== 'expired' && (
        <Step label="confirmed" ms={d.confirmedMs} prevMs={d.approvedMs} now={now} />
      )}
    </HashiStrip>
  )
}

/** The strip on a WithdrawalRequest: amount, destination, sender, status,
 *  the withdrawal transaction it was committed into, and its timeline. */
export function HashiWithdrawalNote({
  withdrawal: w,
  bitcoin,
}: {
  withdrawal: HashiWithdrawal
  bitcoin: HashiBitcoin
}) {
  const now = useNow(AGE_TICK_MS)
  return (
    <HashiStrip>
      <Row>
        <Label>amount</Label>
        <BtcAmount sats={w.sats} showSats />
        {w.heldSats != null && w.heldSats > 0n && (
          <span className="text-muted">· held as hBTC until committed</span>
        )}
      </Row>
      <Row>
        <Label>destination</Label>
        <BitcoinAddressLink bitcoin={bitcoin} program={w.bitcoinAddress} />
      </Row>
      {w.sender && (
        <Row>
          <Label>sender</Label>
          <AddressLink value={w.sender} />
        </Row>
      )}
      <Row>
        <Label>status</Label>
        <HashiStatusBadge kind="withdrawal" status={withdrawalStatus(w)} />
      </Row>
      <Row>
        <Label>withdrawal tx</Label>
        {w.txnId ? (
          <>
            <LinkedHash value={w.txnId} />
            <span className="text-muted">— the Bitcoin transaction paying it</span>
          </>
        ) : (
          <span className="text-muted">not batched yet</span>
        )}
      </Row>
      <Step label="requested" ms={w.createdMs} now={now} />
      <Step
        label="approved"
        ms={w.approvedMs}
        prevMs={w.createdMs}
        now={now}
        detail={
          w.approvalEpoch != null ? `committee epoch ${formatNumber(w.approvalEpoch)}` : undefined
        }
      />
    </HashiStrip>
  )
}

/**
 * The strip on a WithdrawalTransaction: the Bitcoin txid, status and signing
 * progress, the timeline, then its inputs and outputs — withdrawal output `i`
 * pays request `i` (linked) at vout `i`; change outputs follow.
 */
export function HashiWithdrawalTxNote({
  tx,
  bitcoin,
}: {
  tx: HashiWithdrawalTx
  bitcoin: HashiBitcoin
}) {
  const now = useNow(AGE_TICK_MS)
  const nWithdrawals = tx.withdrawalOutputs.length
  const outputs: { out: HashiOutput; change: boolean; vout: number }[] = [
    ...tx.withdrawalOutputs.map((out, i) => ({ out, change: false, vout: i })),
    ...tx.changeOutputs.map((out, j) => ({
      out,
      change: true,
      vout: nWithdrawals + j,
    })),
  ]
  const amountsKnown = [...tx.inputs, ...outputs.map((o) => o.out)].every((x) => x.sats != null)
  const fee = amountsKnown ? sumSats(tx.inputs) - sumSats(outputs.map((o) => o.out)) : null
  return (
    <HashiStrip>
      {tx.txid && (
        <Row>
          <Label>bitcoin tx</Label>
          <BitcoinTxLink bitcoin={bitcoin} txid={tx.txid} />
        </Row>
      )}
      <Row>
        <Label>paid out</Label>
        <BtcAmount sats={sumSats(tx.withdrawalOutputs)} />
        <span className="text-muted">
          · {nWithdrawals} withdrawal{nWithdrawals === 1 ? '' : 's'}
          {fee != null && fee >= 0n && <> · miner fee {formatNumber(fee)} sats</>}
        </span>
      </Row>
      <Row>
        <Label>status</Label>
        <HashiStatusBadge kind="withdrawalTx" status={withdrawalTxStatus(tx)} tx={tx} />
      </Row>
      <Row>
        <Label>signatures</Label>
        <span className="text-text">
          mpc {tx.mpcSigned}/{tx.mpcTotal}
        </span>
        <span className="text-muted">
          · guardian{' '}
          {tx.guardianSignatures != null
            ? `${tx.guardianSignatures}/${tx.inputs.length}`
            : 'none yet'}
          {tx.signingEpoch != null && ` · committee epoch ${formatNumber(tx.signingEpoch)}`}
        </span>
      </Row>
      <Step label="created" ms={tx.createdMs} now={now} />
      <Step label="signed" ms={tx.signedMs} prevMs={tx.createdMs} now={now} />
      <Step label="confirmed" ms={tx.confirmedMs} prevMs={tx.signedMs} now={now} />
      <IoTable title={`inputs · ${tx.inputs.length}`}>
        {tx.inputs.map((u, i) => (
          <li
            key={`${u.txid}:${u.vout}`}
            className="flex flex-wrap items-center gap-x-3 gap-y-1 px-3 py-2"
          >
            <span className="text-muted w-6 shrink-0 tabular-nums">{i}</span>
            <BitcoinTxLink bitcoin={bitcoin} txid={u.txid} vout={u.vout} />
            <span
              className="text-muted"
              title={u.recipient ? `deposit minted to ${u.recipient}` : undefined}
            >
              {u.recipient ? 'deposit' : 'pool'}
            </span>
            <span className="ml-auto">
              <BtcAmount sats={u.sats} />
            </span>
          </li>
        ))}
      </IoTable>
      <IoTable title={`outputs · ${outputs.length}`}>
        {outputs.map(({ out, change, vout }) => (
          <li key={vout} className="flex flex-wrap items-center gap-x-3 gap-y-1 px-3 py-2">
            <span className="text-muted w-6 shrink-0 tabular-nums">{vout}</span>
            <BitcoinAddressLink bitcoin={bitcoin} program={out.address} />
            <span className={change ? 'text-muted' : 'text-text'}>
              {change ? 'change' : 'withdrawal'}
            </span>
            {!change && tx.requestIds[vout] && (
              <span className="text-muted inline-flex items-center gap-1.5">
                for <LinkedHash value={tx.requestIds[vout]} />
              </span>
            )}
            <span className="ml-auto">
              <BtcAmount sats={out.sats} />
            </span>
          </li>
        ))}
      </IoTable>
    </HashiStrip>
  )
}

/** A titled input / output list: the title on the rows' label edge, the list
 *  out of the rows' icon indent to span the strip's full width. */
function IoTable({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="col-span-2 mt-2 flex flex-col gap-1.5">
      <span className="panel-label">{title}</span>
      <ul className="divide-line border-line -ml-[21px] divide-y border">{children}</ul>
    </div>
  )
}
