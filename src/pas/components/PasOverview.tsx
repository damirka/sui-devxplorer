import { Link } from 'react-router-dom'
import type { PagedList } from '@/components/ui/Pager'
import { DataList } from '@/components/ui/DataList'
import { Badge } from '@/components/ui/Badge'
import { MenuRow } from '@/components/ui/MenuRow'
import { TypeObjectsPanel } from '@/components/ui/TypeObjectsPanel'
import { AddressLink } from '@/components/ui/AddressLink'
import { LinkedHash, useSearchHref } from '@/components/ui/links'
import { useNetwork } from '@/context/useNetwork'
import { useCoinMetas, type CoinMeta } from '@/lib/coin'
import type { TypeObject } from '@/lib/object'
import type { PasDeployment } from '../registry'
import { parsePasAccount, parsePasPolicy, pasBaseType, pasCoinType } from '../types'
import { CurrencyView, PasStrip } from './Strip'

/**
 * The callout on the PAS Namespace and on the PAS package: what PAS is, links
 * to its singletons, and two collapsed lists — every Policy and every Account
 * on the network. Nothing is fetched until a list is opened. The Templates
 * object gets the description and links alone (`lists={false}`).
 */
export function PasOverview({
  value,
  deployment: d,
  lists = true,
}: {
  value: string
  deployment: PasDeployment
  lists?: boolean
}) {
  const searchHref = useSearchHref()
  const links = [
    { id: d.packageId, label: 'package' },
    { id: d.namespaceId, label: 'namespace' },
    { id: d.templatesId, label: 'templates' },
  ].filter((l) => l.id !== value)
  return (
    <div className="space-y-3">
      <PasStrip>
        <p className="text-muted col-span-2 leading-relaxed">
          {value === d.templatesId
            ? 'The Templates object — issuers register the PTB command that calls their approval for each witness type, so wallets can build a transfer without issuer-specific code. '
            : 'Closed-loop currencies — the issuer approves every movement of funds between accounts. Each owner has one Account and each currency one Policy, both at ids derived from the Namespace; a Policy maps each action (send, unlock, clawback) to the witness types that must approve it. '}
          {links.map((l, i) => (
            <span key={l.id}>
              {i > 0 && ' · '}
              <Link to={searchHref(l.id)} className="text-primary hover:underline" title={l.id}>
                {l.label}
              </Link>
            </span>
          ))}
        </p>
      </PasStrip>
      {lists && (
        <>
          <TypeObjectsPanel label="PAS policies" type={pasBaseType(d, 'policy')}>
            {(list) => <PolicyList list={list} />}
          </TypeObjectsPanel>
          <TypeObjectsPanel label="PAS accounts" type={pasBaseType(d, 'account')}>
            {(list) => (
              <DataList
                loading={list.loading}
                error={list.error}
                items={list.items}
                empty="no pas accounts on this network."
                scroll
              >
                {(r, i) => <AccountRow key={r.address} n={i + 1} row={r} />}
              </DataList>
            )}
          </TypeObjectsPanel>
        </>
      )}
    </div>
  )
}

/** A page of policies: id, currency (metadata in one request for the page), a
 *  clawback tag, and the actions that have approvals set. */
function PolicyList({ list }: { list: PagedList<TypeObject> }) {
  const { network } = useNetwork()
  const metas = useCoinMetas(
    network,
    list.items.map((r) => pasCoinType(r.type)),
  )
  return (
    <DataList
      loading={list.loading}
      error={list.error}
      items={list.items}
      empty="no pas policies on this network."
      scroll
    >
      {(r, i) => <PolicyRow key={r.address} n={i + 1} row={r} meta={metas.get(pasCoinType(r.type) ?? '')} />}
    </DataList>
  )
}

function PolicyRow({ n, row: r, meta }: { n: number; row: TypeObject; meta?: CoinMeta }) {
  const coin = pasCoinType(r.type)
  const policy = parsePasPolicy(r.json)
  const gated = policy?.approvals.filter((a) => a.witnesses.length > 0).map((a) => a.action) ?? []
  return (
    <MenuRow n={n} wrap>
      <LinkedHash value={r.address} />
      {coin && <CurrencyView coinType={coin} iconUrl={meta?.iconUrl} symbol={meta?.symbol} />}
      {policy?.clawbackAllowed && (
        <Badge className="shrink-0" title="the issuer can claw funds back">
          clawback
        </Badge>
      )}
      {gated.length > 0 && (
        <span className="text-muted ml-auto shrink-0" title="actions with approvals set">
          {gated.join(' · ')}
        </span>
      )}
    </MenuRow>
  )
}

function AccountRow({ n, row }: { n: number; row: TypeObject }) {
  const account = parsePasAccount(row.json)
  return (
    <MenuRow n={n} wrap>
      <LinkedHash value={row.address} />
      {account && (
        <span className="text-muted inline-flex items-center gap-1.5">
          owner <AddressLink value={account.owner} copy={false} />
        </span>
      )}
    </MenuRow>
  )
}
