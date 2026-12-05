import { Fragment, useContext, type ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { AddressLink } from '@/components/ui/AddressLink'
import { Badge } from '@/components/ui/Badge'
import { CoinIcon } from '@/components/ui/CoinIcon'
import { LinkedHash, useSearchHref } from '@/components/ui/links'
import { formatCoinAmount, type CoinMeta } from '@/lib/coin'
import { formatType } from '@/lib/format'
import type { EventNode } from '@/lib/transaction'
import { pasEventAction, type PasAction, type PasCommandRole, type PasParty } from '../transaction'
import { PasTxContext, type PasTxView } from '../usePasTransaction'

/*
 * The PAS pieces of the transaction view and its quick look: header badges,
 * the summary of actions, the per-command role badge, the decoded funds
 * events. Each renders nothing for a transaction that doesn't touch PAS.
 */

const CLAWBACK_TITLE = "a clawback — the issuer takes funds out of an account without its owner's Auth"

/** Header badges: `pas`, and `clawback` in alarm red when the transaction
 *  claws funds back. */
export function PasTxBadges({ pas }: { pas: PasTxView | null }) {
  if (!pas) return null
  return (
    <>
      <Badge title="calls the PAS (Permissioned Asset Standard) package">pas</Badge>
      {pas.actions.some((a) => a.kind === 'clawback') && (
        <Badge tone="danger" title={CLAWBACK_TITLE}>
          clawback
        </Badge>
      )}
    </>
  )
}

/** The summary field: one line per PAS action, or the PAS functions called
 *  when none of them is an action worth a line. */
export function PasActions({ pas }: { pas: PasTxView }) {
  if (pas.actions.length === 0) return <PasCalls calls={pas.calls} />
  return (
    <div className="space-y-1.5 font-mono text-xs">
      {pas.actions.map((a, i) => (
        <PasActionLine key={i} action={a} metas={pas.metas} />
      ))}
    </div>
  )
}

/** The quick look's one line: the action itself when there's one, else a count
 *  per kind (sends summed when they're all in one currency). */
export function PasQuickSummary({ pas }: { pas: PasTxView }) {
  const { actions, metas } = pas
  if (actions.length === 0) return <PasCalls calls={pas.calls} />
  if (actions.length === 1) {
    return (
      <div className="font-mono text-xs">
        <PasActionLine action={actions[0]} metas={metas} />
      </div>
    )
  }
  const counts = new Map<PasAction['kind'], number>()
  for (const a of actions) counts.set(a.kind, (counts.get(a.kind) ?? 0) + 1)
  const sends = actions.filter((a): a is Extract<PasAction, { kind: 'send' }> => a.kind === 'send')
  const coins = new Set(sends.map((s) => s.coinType))
  const total =
    sends.length > 0 && coins.size === 1 && sends.every((s) => s.amount != null)
      ? sends.reduce((sum, s) => sum + BigInt(s.amount!), 0n)
      : null
  return (
    <span className="flex flex-wrap items-center gap-x-2 gap-y-1 font-mono text-xs">
      {[...counts].map(([kind, n], i) => (
        <Fragment key={kind}>
          {i > 0 && <span className="text-muted">·</span>}
          {kind === 'clawback' ? (
            <Badge tone="danger" title={CLAWBACK_TITLE}>
              {n === 1 ? 'clawback' : `${n} clawbacks`}
            </Badge>
          ) : (
            <span className="text-text">{countLabel(kind, n)}</span>
          )}
          {kind === 'send' && total != null && sends[0].coinType && (
            <>
              <span className="text-muted">·</span>
              <Amount raw={total} coinType={sends[0].coinType} metas={metas} />
            </>
          )}
        </Fragment>
      ))}
    </span>
  )
}

function countLabel(kind: PasAction['kind'], n: number): string {
  const [one, many] = {
    send: ['send', 'sends'],
    unlock: ['unlock', 'unlocks'],
    clawback: ['clawback', 'clawbacks'],
    account: ['new account', 'new accounts'],
    policy: ['new policy', 'new policies'],
    approval: ['approval change', 'approval changes'],
    auth: ['auth handed out', 'auths handed out'],
  }[kind]
  return `${n} ${n === 1 ? one : many}`
}

function PasCalls({ calls }: { calls: string[] }) {
  return <span className="text-muted font-mono text-xs">calls {calls.join(', ')}</span>
}

/** One PAS action on one line. */
function PasActionLine({ action: a, metas }: { action: PasAction; metas: Map<string, CoinMeta> }) {
  switch (a.kind) {
    case 'send':
      return (
        <Line>
          <Verb>send</Verb>
          <Amount raw={a.amount} coinType={a.coinType} metas={metas} />
          <Party party={a.from} />
          <span className="text-muted">→</span>
          <Party party={a.to} />
        </Line>
      )
    case 'unlock':
    case 'clawback':
      return (
        <Line>
          {a.kind === 'clawback' ? (
            <Badge tone="danger" title={CLAWBACK_TITLE}>
              clawback
            </Badge>
          ) : (
            <Verb>unlock</Verb>
          )}
          <Amount raw={a.amount} coinType={a.coinType} metas={metas} />
          <span className="text-muted">from</span>
          <Party party={a.owner} />
        </Line>
      )
    case 'account':
      return (
        <Line>
          <Verb>new account</Verb>
          <span className="text-muted">for</span>
          {a.owner ? <AddressLink value={a.owner} copy={false} /> : <span className="text-muted">—</span>}
        </Line>
      )
    case 'policy':
      return (
        <Line>
          <Verb>new policy</Verb>
          <span className="text-muted">for</span>
          {a.coinType ? <Coin coinType={a.coinType} meta={metas.get(a.coinType)} /> : <span className="text-muted">—</span>}
          {a.clawbackAllowed != null && (
            <span className="text-muted">· clawback {a.clawbackAllowed ? 'allowed' : 'not allowed'}</span>
          )}
        </Line>
      )
    case 'approval':
      return (
        <Line>
          <Verb>policy</Verb>
          {a.coinType && <Coin coinType={a.coinType} meta={metas.get(a.coinType)} />}
          <span className="text-text">{a.action ?? '?'}</span>
          {a.removed ? (
            <span className="text-muted">approval removed</span>
          ) : (
            <>
              <span className="text-muted">requires</span>
              {a.witness ? <MovePath path={a.witness} /> : <span className="text-muted">—</span>}
            </>
          )}
        </Line>
      )
    case 'auth':
      return (
        <Line>
          <Verb>sender auth</Verb>
          <span className="text-muted">passed to</span>
          <MovePath path={a.target} />
        </Line>
      )
  }
}

function Line({ children }: { children: ReactNode }) {
  return <div className="flex flex-wrap items-center gap-x-1.5 gap-y-1">{children}</div>
}

function Verb({ children }: { children: ReactNode }) {
  return <span className="text-primary">{children}</span>
}

/** A Move path or type, addresses trimmed, linked to its page. */
function MovePath({ path }: { path: string }) {
  const searchHref = useSearchHref()
  const base = path.split('<', 1)[0]
  return (
    <Link to={searchHref(base)} title={path} className="text-primary break-all hover:underline">
      {formatType(path)}
    </Link>
  )
}

/** A raw amount scaled by its coin's metadata, with the coin's icon; the raw
 *  integer and the struct name when there's no metadata. */
function Amount({
  raw,
  coinType,
  metas,
}: {
  raw: string | bigint | null
  coinType: string | null
  metas: Map<string, CoinMeta>
}) {
  const meta = coinType ? metas.get(coinType) : undefined
  const text =
    raw == null ? '?' : meta ? formatCoinAmount(raw, meta) : `${formatCoinAmount(raw, undefined)} ${coinName(coinType)}`
  return (
    <span className="text-text inline-flex items-center gap-1" title={coinType ?? undefined}>
      <CoinIcon url={meta?.iconUrl} symbol={meta?.symbol} className="h-3.5 w-3.5" />
      {text}
    </span>
  )
}

/** A currency by symbol (or struct name), linked to its type. */
function Coin({ coinType, meta }: { coinType: string; meta: CoinMeta | undefined }) {
  const searchHref = useSearchHref()
  return (
    <span className="inline-flex items-center gap-1">
      <CoinIcon url={meta?.iconUrl} symbol={meta?.symbol} className="h-3.5 w-3.5" />
      <Link to={searchHref(coinType)} title={coinType} className="text-primary hover:underline">
        {meta?.symbol || coinName(coinType)}
      </Link>
    </span>
  )
}

function coinName(coinType: string | null): string {
  return coinType?.split('<', 1)[0].split('::').pop() ?? ''
}

/** A party: its address with a light link to its Account, or the Account
 *  alone when the owner isn't known here. */
function Party({ party }: { party: PasParty }) {
  const searchHref = useSearchHref()
  if (party.address) {
    return (
      <span className="inline-flex items-center gap-1">
        <AddressLink value={party.address} copy={false} />
        {party.account && (
          <Link
            to={searchHref(party.account)}
            title={`its PAS Account, ${party.account} (derived id)`}
            className="text-muted hover:text-primary text-[0.6875rem] transition-colors"
          >
            acct
          </Link>
        )}
      </span>
    )
  }
  if (party.account) {
    return (
      <span className="inline-flex items-center gap-1">
        <span className="text-muted">account</span>
        <LinkedHash value={party.account} />
      </span>
    )
  }
  return <span className="text-muted">?</span>
}

const ROLE_BADGE: Record<PasCommandRole, { label: string; title: string }> = {
  pas: { label: 'pas', title: 'calls the PAS (Permissioned Asset Standard) package' },
  approval: {
    label: 'pas approval',
    title: "the issuer's approval — takes the PAS request opened by an earlier command, before it's resolved",
  },
  auth: {
    label: 'pas auth',
    title: "takes the sender's PAS Auth — it can act on the sender's Account",
  },
}

/** A command's PAS role as a badge, or nothing. */
export function PasCommandBadge({ role, className }: { role: PasCommandRole | undefined; className?: string }) {
  if (!role) return null
  const b = ROLE_BADGE[role]
  return (
    <Badge title={b.title} className={className}>
      {b.label}
    </Badge>
  )
}

/** The script view's role badge for command `index`, read from `PasTxContext`. */
export function PasScriptMark({ index }: { index: number }) {
  const pas = useContext(PasTxContext)
  return <PasCommandBadge role={pas?.roles.get(index)} className="ml-2 align-middle" />
}

/** A PAS funds event decoded to its line (amount, parties linked); any other
 *  event renders `fallback` (the events panel's JSON). */
export function PasEventLine({ event, fallback }: { event: EventNode; fallback: ReactNode }) {
  const pas = useContext(PasTxContext)
  const action = pas ? pasEventAction(pas.deployment, event) : null
  if (!pas || !action) return <>{fallback}</>
  return (
    <div className="font-mono text-xs">
      <PasActionLine action={action} metas={pas.metas} />
    </div>
  )
}
