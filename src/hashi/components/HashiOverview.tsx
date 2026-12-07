import { useState, type ReactNode } from 'react'
import { Link } from 'react-router-dom'
import type { PagedList } from '@/components/ui/Pager'
import { DataList } from '@/components/ui/DataList'
import { MenuRow } from '@/components/ui/MenuRow'
import { TypeObjectsPanel } from '@/components/ui/TypeObjectsPanel'
import { AddressLink } from '@/components/ui/AddressLink'
import { LinkedHash, useSearchHref } from '@/components/ui/links'
import { formatNumber } from '@/lib/format'
import { useNow } from '@/lib/useNow'
import type { TypeObject } from '@/lib/object'
import { hashiBtcType, type HashiDeployment } from '../registry'
import { bitcoinTxid } from '../bitcoin'
import { formatDuration } from '../format'
import {
  depositStatus,
  hashiType,
  parseDeposit,
  parseWithdrawal,
  parseWithdrawalTx,
  sumSats,
  withdrawalStatus,
  withdrawalTxStatus,
  type HashiState,
} from '../types'
import { BitcoinAddressLink, BitcoinTxLink } from './BitcoinLinks'
import { HashiStatusBadge } from './HashiStatusBadge'
import { AGE_TICK_MS, Age, BtcAmount, HashiStrip, Label, Row } from './Strip'

/**
 * The callout on the Hashi singleton: what Hashi is, its status, committee and
 * minimums from the object's own contents (the rest of the config behind a
 * toggle), then three collapsed lists —
 * every deposit request, withdrawal request and withdrawal transaction on the
 * network. Nothing is fetched until a list is opened.
 */
export function HashiOverview({
  state: s,
  deployment: d,
}: {
  state: HashiState
  deployment: HashiDeployment
}) {
  const c = s.config
  const genesis = c.bitcoinChainId ? bitcoinTxid(c.bitcoinChainId) : null
  return (
    <div className="space-y-3">
      <HashiStrip>
        <About deployment={d} links={['package', 'hbtc']} />
        <Row>
          <Label>status</Label>
          {c.paused == null ? (
            <span className="text-muted">—</span>
          ) : (
            <span className={c.paused ? 'text-danger' : 'text-primary'}>
              {c.paused ? 'paused' : 'active'}
            </span>
          )}
          {c.reconfigHold && <span className="text-muted">· reconfiguration on hold</span>}
        </Row>
        {d.bitcoin.name !== 'mainnet' && (
          <Row>
            <Label>bitcoin</Label>
            <span className="text-text" title={genesis ? `genesis block ${genesis}` : undefined}>
              {d.bitcoin.name}
            </span>
          </Row>
        )}
        <Row>
          <Label>epoch</Label>
          <span className="text-text">{s.epoch != null ? formatNumber(s.epoch) : '—'}</span>
          {s.pendingEpoch != null && (
            <span className="text-muted">
              · reconfiguring to epoch {formatNumber(s.pendingEpoch)}
            </span>
          )}
        </Row>
        <Row>
          <Label>minimums</Label>
          <span className="text-muted">deposit</span>
          <BtcAmount sats={c.depositMinimum} />
          <span className="text-muted">· withdrawal</span>
          <BtcAmount sats={c.withdrawalMinimum} />
        </Row>
        <ConfigRows state={s} />
      </HashiStrip>
      <HashiLists deployment={d} />
    </div>
  )
}

/** The rest of the config behind one closed toggle: registered validators,
 *  delays, enabled versions, proposals. All of it is already in the
 *  loaded object, so opening it fetches nothing. */
function ConfigRows({ state: s }: { state: HashiState }) {
  const [open, setOpen] = useState(false)
  const c = s.config
  return (
    <>
      <Row>
        <Label>config</Label>
        <button
          type="button"
          onClick={() => setOpen((o) => !o)}
          aria-expanded={open}
          className="text-muted hover:text-primary transition-colors"
        >
          {open ? 'hide config' : 'show config'}
        </button>
      </Row>
      {open && (
        <>
          {s.members != null && (
            <Row>
              <Label>validators</Label>
              <span className="text-text">{formatNumber(s.members)}</span>
              <span className="text-muted">registered in the committee</span>
            </Row>
          )}
          {c.confirmations != null && (
            <Row>
              <Label>confirmations</Label>
              <span className="text-text">{formatNumber(c.confirmations)}</span>
              <span className="text-muted">
                Bitcoin confirmations the committee waits for on a deposit
              </span>
            </Row>
          )}
          {c.depositDelayMs != null && (
            <Row>
              <Label>deposit delay</Label>
              <span className="text-text">{formatDuration(c.depositDelayMs)}</span>
              <span className="text-muted">from approval to minting</span>
            </Row>
          )}
          {c.cancellationCooldownMs != null && (
            <Row>
              <Label>cancel cooldown</Label>
              <span className="text-text">{formatDuration(c.cancellationCooldownMs)}</span>
              <span className="text-muted">
                before an unbatched withdrawal request can be cancelled
              </span>
            </Row>
          )}
          {s.enabledVersions.length > 0 && (
            <Row>
              <Label>versions</Label>
              <span className="text-text">{s.enabledVersions.map((v) => `v${v}`).join(', ')}</span>
              <span className="text-muted">package versions the object accepts calls from</span>
            </Row>
          )}
          {s.activeProposals != null && (
            <Row>
              <Label>proposals</Label>
              <span className="text-text">{formatNumber(s.activeProposals)} active</span>
              {s.executedProposals != null && (
                <span className="text-muted">· {formatNumber(s.executedProposals)} executed</span>
              )}
            </Row>
          )}
        </>
      )}
    </>
  )
}

/** The callout on the Hashi package (any version): the description and a
 *  link to the Hashi object. */
export function HashiPackageNote({ deployment: d }: { deployment: HashiDeployment }) {
  return (
    <HashiStrip>
      <About deployment={d} links={['hashi', 'hbtc']} />
    </HashiStrip>
  )
}

/** The one-paragraph description, ending in links to the other Hashi pages. */
function About({
  deployment: d,
  links,
}: {
  deployment: HashiDeployment
  links: ('package' | 'hashi' | 'hbtc')[]
}) {
  const searchHref = useSearchHref()
  const targets = {
    package: { to: d.packageId, label: 'package' },
    hashi: { to: d.hashiId, label: 'hashi object' },
    hbtc: { to: hashiBtcType(d), label: 'hBTC' },
  }
  return (
    <p className="text-muted col-span-2 leading-relaxed">
      Native BTC on Sui: a committee of Sui validators holds the bridge's bitcoin, and on Sui it is
      hBTC.{' '}
      {links.map((k, i) => (
        <span key={k}>
          {i > 0 && ' · '}
          <Link
            to={searchHref(targets[k].to)}
            className="text-primary hover:underline"
            title={targets[k].to}
          >
            {targets[k].label}
          </Link>
        </span>
      ))}
    </p>
  )
}

/** Every deposit request, withdrawal request and withdrawal transaction on
 *  the network, each a collapsed paged list (ordered by object id). */
function HashiLists({ deployment: d }: { deployment: HashiDeployment }) {
  return (
    <>
      <TypeObjectsPanel label="Hashi deposit requests" type={hashiType(d, 'deposit')}>
        {(list) => (
          <Rows list={list} empty="no deposit requests on this network." row={DepositRow} d={d} />
        )}
      </TypeObjectsPanel>
      <TypeObjectsPanel label="Hashi withdrawal requests" type={hashiType(d, 'withdrawal')}>
        {(list) => (
          <Rows
            list={list}
            empty="no withdrawal requests on this network."
            row={WithdrawalRow}
            d={d}
          />
        )}
      </TypeObjectsPanel>
      <TypeObjectsPanel label="Hashi withdrawal transactions" type={hashiType(d, 'withdrawalTx')}>
        {(list) => (
          <Rows
            list={list}
            empty="no withdrawal transactions on this network."
            row={WithdrawalTxRow}
            d={d}
          />
        )}
      </TypeObjectsPanel>
    </>
  )
}

interface RowProps {
  n: number
  row: TypeObject
  d: HashiDeployment
  now: number
}

function Rows({
  list,
  empty,
  row: RowView,
  d,
}: {
  list: PagedList<TypeObject>
  empty: string
  row: (p: RowProps) => ReactNode
  d: HashiDeployment
}) {
  const now = useNow(AGE_TICK_MS)
  return (
    <DataList loading={list.loading} error={list.error} items={list.items} empty={empty} scroll>
      {(r, i) => <RowView key={r.address} n={i + 1} row={r} d={d} now={now} />}
    </DataList>
  )
}

/** The trailing cells every row shares: who sent it and how long ago. */
function Tail({ sender, ms, now }: { sender: string | null; ms: number | null; now: number }) {
  return (
    <span className="text-muted ml-auto inline-flex shrink-0 items-center gap-3">
      {sender && <AddressLink value={sender} copy={false} />}
      {ms != null && <Age ms={ms} now={now} />}
    </span>
  )
}

function DepositRow({ n, row, d, now }: RowProps) {
  const dep = parseDeposit(row.json)
  return (
    <MenuRow n={n} wrap>
      <LinkedHash value={row.address} />
      {dep && (
        <>
          <BtcAmount sats={dep.utxo?.sats ?? null} />
          <HashiStatusBadge kind="deposit" status={depositStatus(dep, now)} className="shrink-0" />
          {dep.utxo && (
            <BitcoinTxLink bitcoin={d.bitcoin} txid={dep.utxo.txid} vout={dep.utxo.vout} />
          )}
          <Tail sender={dep.sender} ms={dep.createdMs} now={now} />
        </>
      )}
    </MenuRow>
  )
}

function WithdrawalRow({ n, row, d, now }: RowProps) {
  const w = parseWithdrawal(row.json)
  return (
    <MenuRow n={n} wrap>
      <LinkedHash value={row.address} />
      {w && (
        <>
          <BtcAmount sats={w.sats} />
          <HashiStatusBadge kind="withdrawal" status={withdrawalStatus(w)} className="shrink-0" />
          <span className="text-muted inline-flex items-center gap-1.5">
            to <BitcoinAddressLink bitcoin={d.bitcoin} program={w.bitcoinAddress} />
          </span>
          <Tail sender={w.sender} ms={w.createdMs} now={now} />
        </>
      )}
    </MenuRow>
  )
}

function WithdrawalTxRow({ n, row, d, now }: RowProps) {
  const tx = parseWithdrawalTx(row.json)
  return (
    <MenuRow n={n} wrap>
      <LinkedHash value={row.address} />
      {tx && (
        <>
          <BtcAmount sats={sumSats(tx.withdrawalOutputs)} />
          <HashiStatusBadge
            kind="withdrawalTx"
            status={withdrawalTxStatus(tx)}
            tx={tx}
            className="shrink-0"
          />
          {tx.txid && <BitcoinTxLink bitcoin={d.bitcoin} txid={tx.txid} />}
          <span className="text-muted">
            {tx.requestIds.length} request
            {tx.requestIds.length === 1 ? '' : 's'}
          </span>
          <Tail sender={null} ms={tx.createdMs} now={now} />
        </>
      )}
    </MenuRow>
  )
}
