import { useState } from 'react'
import { Panel, PanelSection } from '@/components/ui/Panel'
import { Pager, usePagedList } from '@/components/ui/Pager'
import { DataList } from '@/components/ui/DataList'
import { CollapseToggle } from '@/components/ui/CollapseToggle'
import { TypeLink } from '@/components/ui/links'
import { Muted } from '@/components/ui/Field'
import { CoinIcon } from '@/components/ui/CoinIcon'
import { useNetwork } from '@/context/useNetwork'
import { useAsync } from '@/lib/useAsync'
import {
  fetchBalances,
  fetchBalancesForTypes,
  fetchCoinMetadata,
  type CoinBalance,
  type CoinMeta,
} from '@/lib/coin'
import { formatNumber, formatTokenAmount } from '@/lib/format'
import { normalizeSuiId } from '@/lib/search'
import type { Network } from '@/context/network-context'
import { MenuRow } from '@/components/ui/MenuRow'

/** The native gas coin's full type repr (the form the service returns). */
const SUI_TYPE = normalizeSuiId('2') + '::sui::SUI'

/**
 * The standard coins to pin at the top, in display order. They're fetched
 * directly by their canonical type — so they always show first regardless of
 * where they'd fall in the (server-ordered, paginated) full balance list — and a
 * same-symbol look-alike can never take their spot.
 *
 * Keyed by network: only SUI shares a type across networks; WAL / USDC / hBTC /
 * NS each have a network-specific package id, so a flat list pinned the wrong
 * (or a non-existent) coin off-mainnet. We only list ids we can pin with
 * confidence — mainnet's canonical tokens, and hBTC on testnet — and fall back
 * to SUI-only elsewhere, since a wrong id simply never matches (harmless) but
 * shouldn't masquerade as the standard.
 */
const STANDARD_TYPES_BY_NETWORK: Record<Network, string[]> = {
  mainnet: [
    SUI_TYPE,
    '0x356a26eb9e012a68958082340d4c4116e7f55615cf27affcff209cf0ae544f59::wal::WAL',
    // Native (Circle) USDC on mainnet — NOT the older bridged coin.
    '0xdba34672e30cb065b1f93e3ab55318768fd6fef66c15942c9f7cb846e2f900e7::usdc::USDC',
    // hBTC: native BTC held by the Hashi bridge.
    '0xd30fb3f8914efdbeb7b8e85fae1d65dc584b44a1281f66737b92bb9f03a59d06::btc::BTC',
    '0x5145494a5f5100e645e4b0aa950fa6b68f614e8c59e17bc5ded3495123a79178::ns::NS',
  ],
  testnet: [
    SUI_TYPE,
    // hBTC on testnet (Hashi over Bitcoin Signet).
    '0x5e0b99c31f691742acea5de4ca1bf53c398d5639fed6503a51ffe8035dc68485::btc::BTC',
  ],
  devnet: [SUI_TYPE],
  custom: [SUI_TYPE],
}

/** Grouped raw integer — fallback when a coin's decimals aren't known. */
function rawBalance(raw: string): string {
  try {
    return formatNumber(BigInt(raw))
  } catch {
    return raw
  }
}

/**
 * An owner's coin balances, aggregated per coin type (`fetchBalances` sums them
 * server-side). The standard coins (SUI, WAL, USDC, hBTC, NS) are fetched separately by
 * exact type and pinned to the top — then filtered out of the paginated list
 * below so they're never shown twice. The aggregate `total` is the headline;
 * a tag says where the balance lives (coin objects, the address accumulator, or
 * both), with the split spelled out when it's mixed. Amounts are scaled by each
 * coin's decimals + symbol (one bulk metadata request).
 */
export function Balances({
  id,
  hideWhenEmpty = false,
  defaultOpen = true,
}: {
  id: string
  hideWhenEmpty?: boolean
  /** Start collapsed (and don't fetch until first opened) — used for packages,
   *  which rarely hold balances and shouldn't pay for the request by default. */
  defaultOpen?: boolean
}) {
  const { network } = useNetwork()
  // The standard coins to pin for this network (only SUI is shared across all).
  const standardTypes = STANDARD_TYPES_BY_NETWORK[network] ?? [SUI_TYPE]
  const standardSet = new Set(standardTypes)
  const [open, setOpen] = useState(defaultOpen)
  // Latch the fetch on first open: nothing loads while it's never been expanded
  // (the point of `defaultOpen={false}`), and reopening stays instant afterwards.
  const [everOpened, setEverOpened] = useState(defaultOpen)
  const expand = () => {
    setOpen((v) => !v)
    setEverOpened(true)
  }

  // Fetch the standard coins by exact type so they pin to the top no matter how
  // deep they'd be in the paginated full list. Independent of the pager, so it's
  // fetched once per owner — and only once the panel has been opened.
  const { data: standardData, loading: standardLoading } = useAsync(
    (signal) =>
      everOpened
        ? fetchBalancesForTypes(network, id, standardTypes, signal)
        : Promise.resolve<CoinBalance[]>([]),
    [network, id, everOpened],
  )
  const standard = standardData ?? []

  // Everything else, server-ordered + paginated, with the standard coins
  // filtered out so they're not listed twice.
  const {
    items: pageBalances,
    loading: pageLoading,
    error,
    paged,
    pagerProps,
  } = usePagedList(
    `${network}|${id}`,
    (args, signal) => fetchBalances(network, id, args, signal),
    { enabled: everOpened },
  )
  // Pin the standard coins, in STANDARD_TYPES order. Source them from the
  // dedicated by-type fetch (which reaches coins sitting deep in the paginated
  // list) AND, as a fallback, from the current page — so a slow or failed
  // standard fetch (e.g. under heavy page load) can't make SUI silently vanish
  // or drop out of the top. Zero balances are skipped everywhere.
  const pinnedByType = new Map<string, CoinBalance>()
  for (const r of standard) {
    if (r.total !== '0') pinnedByType.set(r.coinType, r)
  }
  for (const r of pageBalances) {
    if (standardSet.has(r.coinType) && r.total !== '0' && !pinnedByType.has(r.coinType)) {
      pinnedByType.set(r.coinType, r)
    }
  }
  const pinned = standardTypes
    .map((t) => pinnedByType.get(t))
    .filter((r): r is CoinBalance => !!r)

  // Everything else (non-standard, non-zero), in the service's order.
  const rest = pageBalances.filter(
    (r) => !standardSet.has(r.coinType) && r.total !== '0',
  )
  // Pin only on the first page; deeper pages are just the paginated remainder.
  const rows: CoinBalance[] =
    pagerProps.pageIndex === 0 ? [...pinned, ...rest] : rest

  const types = rows.map((r) => r.coinType)
  const { data: meta } = useAsync(
    (signal) =>
      types.length
        ? fetchCoinMetadata(network, types, signal)
        : Promise.resolve(new Map<string, CoinMeta>()),
    [network, types.join(',')],
  )

  const loading = standardLoading || pageLoading

  if (
    hideWhenEmpty &&
    everOpened &&
    !loading &&
    !error &&
    rows.length === 0 &&
    !pagerProps.hasNext
  ) {
    return null
  }

  return (
    <Panel>
      <PanelSection
        label={
          <CollapseToggle open={open} onToggle={expand} label="Balances" />
        }
        action={
          // Pager only when expanded; the count stays visible either way so a
          // collapsed panel still tells you how many coins are shown.
          open && paged ? (
            <Pager {...pagerProps} label="coin types" />
          ) : rows.length > 0 ? (
            <span className="text-muted font-mono text-xs">{rows.length}</span>
          ) : undefined
        }
      >
        {/* No inner scroll cap on the list below: it's paginated, so the page
            size governs how many rows show. Capping the height too would hide the
            extra rows a larger page size fetches — making "N / page" look broken —
            and pit a nested scrollbar against the page scroll. */}
        {open && (
          <DataList
            loading={loading}
            error={error}
            items={rows}
            empty={<Muted>no coin balances.</Muted>}
            skeleton={3}
          >
            {(r) => {
              const m = meta?.get(r.coinType)
              const full = (raw: string) =>
                m ? formatTokenAmount(raw, m.decimals, m.symbol) : rawBalance(raw)
              const bare = (raw: string) =>
                m ? formatTokenAmount(raw, m.decimals) : rawBalance(raw)
              const hasCoins = r.inCoins !== '0'
              const hasAddr = r.inAccumulator !== '0'
              // Where this balance lives: classic `Coin<T>` objects, the
              // address accumulator (the newer model), or a mix of both.
              const source =
                hasCoins && hasAddr
                  ? 'coins + accumulator'
                  : hasAddr
                    ? 'accumulator'
                    : 'coins'
              // Spell out the amounts only when it's genuinely split — the tag
              // alone already says it all for a pure coin/address balance.
              const mixed = hasCoins && hasAddr
              return (
                <MenuRow key={r.coinType} top className="justify-between">
                  <span className="flex min-w-0 items-center gap-2">
                    <CoinIcon url={m?.iconUrl} symbol={m?.symbol} />
                    <span className="min-w-0 break-all">
                      <TypeLink type={r.coinType} />
                    </span>
                  </span>
                  <span className="flex shrink-0 flex-col items-end gap-0.5">
                    <span className="flex items-center gap-2">
                      <span
                        className="border-line text-muted shrink-0 border px-1.5 py-px text-[0.625rem] tracking-wider uppercase"
                        title="where this balance is held"
                      >
                        {source}
                      </span>
                      <span className="text-text">{full(r.total)}</span>
                    </span>
                    {mixed && (
                      <span className="text-muted text-[0.6875rem] tracking-wide">
                        coins {bare(r.inCoins)} · accumulator {bare(r.inAccumulator)}
                      </span>
                    )}
                  </span>
                </MenuRow>
              )
            }}
          </DataList>
        )}
      </PanelSection>
    </Panel>
  )
}
