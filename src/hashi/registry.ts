/**
 * The Hashi deployment on each Sui network: the package id every Hashi type is
 * tagged with, the `hashi::Hashi` shared singleton, the Bitcoin network the
 * bridge holds BTC on and the block explorer its txids link to, the header
 * tags and the search keywords. Deposit / withdrawal requests and withdrawal
 * transactions are not listed: they are children of object bags inside the
 * singleton, found by type.
 *
 * Both deployments are at version 1, so the package id is also the original
 * id. A later version is recognised from the upgrade chain
 * (`useHashiPackage`), so an upgrade changes nothing here.
 *
 * Source: github.com/MystenLabs/hashi (`packages/hashi`), cross-checked on chain.
 *
 * Keep this file free of imports from `@/lib` — it feeds the search aliases,
 * so the dependency must point one way.
 */
import type { FixedNetwork, Network } from '@/context/network-context'

/** One well-known Hashi id and how it's presented. */
export interface HashiEntry {
  /** Full 64-hex, `0x`-prefixed id. */
  id: string
  /** The header tag, lowercase (the badge uppercases). */
  tag: string
  /** Tooltip for the tag. */
  title: string
  /** Search aliases that resolve to this id. Lowercase, no spaces. */
  keywords?: string[]
  /** What the keywords open, for the alias empty state; the tag otherwise. */
  label?: string
}

export interface HashiBitcoin {
  /** The Bitcoin network's name, lowercase. */
  name: string
  /** Bech32 human-readable part of its segwit addresses. */
  hrp: 'bc' | 'tb'
  /** Block explorer base URL — `<base>/tx/<txid>`, `<base>/address/<addr>`. */
  explorer: string
}

export interface HashiDeployment {
  /** The Hashi package's original id — what every Hashi type is tagged with. */
  packageId: string
  /** The `hashi::Hashi` shared singleton: config, committee, the queues. */
  hashiId: string
  bitcoin: HashiBitcoin
  /** The Hashi web app for this deployment, or null where none is documented. */
  appUrl: string | null
  /** Every well-known id on this network, tagged. */
  entries: HashiEntry[]
}

/** Public design docs. */
export const HASHI_DOCS_URL = 'https://mystenlabs.github.io/hashi/design/'

/** `::module::Struct` of the hBTC coin type. */
export const HASHI_BTC_SUFFIX = '::btc::BTC'

function deployment(
  packageId: string,
  hashiId: string,
  bitcoin: HashiBitcoin,
  appUrl: string | null,
): HashiDeployment {
  return {
    packageId,
    hashiId,
    bitcoin,
    appUrl,
    entries: [
      {
        id: hashiId,
        tag: 'hashi',
        title:
          'the Hashi object — the bridge holding native BTC for hBTC: config, committee, deposit and withdrawal queues',
        keywords: ['hashi'],
        label: 'hashi (native BTC on Sui)',
      },
      {
        id: packageId,
        tag: 'hashi',
        title: 'the Hashi package — every Hashi type, hBTC included, is tagged with this id',
        keywords: ['hashi-package'],
        label: 'the hashi package',
      },
    ],
  }
}

export const HASHI_DEPLOYMENTS: Partial<Record<FixedNetwork, HashiDeployment>> = {
  mainnet: deployment(
    '0xd30fb3f8914efdbeb7b8e85fae1d65dc584b44a1281f66737b92bb9f03a59d06',
    '0x8d110642d9b5133bd661cda4873edf135ab6b91ff6918601015880874b950e5d',
    { name: 'mainnet', hrp: 'bc', explorer: 'https://mempool.space' },
    'https://hashi.sui.io',
  ),
  testnet: deployment(
    '0x5e0b99c31f691742acea5de4ca1bf53c398d5639fed6503a51ffe8035dc68485',
    '0x342e908043db6090558ed7766df95bfc3609881b2eac7edb5343dd5bb3ddd1bb',
    { name: 'signet', hrp: 'tb', explorer: 'https://mempool.space/signet' },
    // No testnet app is documented (the Hashi README lists only a devnet one).
    null,
  ),
}

/** The Hashi deployment on `network`, or `null` where there is none (devnet,
 *  a custom endpoint). Every other function here is null-safe on top of this. */
export function hashiDeployment(network: Network): HashiDeployment | null {
  return (HASHI_DEPLOYMENTS as Partial<Record<Network, HashiDeployment>>)[network] ?? null
}

/** The deployment whose package id is `packageId` (any network), or null. */
export function hashiDeploymentByPackage(packageId: string): HashiDeployment | null {
  return Object.values(HASHI_DEPLOYMENTS).find((d) => d.packageId === packageId) ?? null
}

/** The tagged entry for a well-known id on `network`, or null. */
export function hashiEntryFor(network: Network, id: string): HashiEntry | null {
  return hashiDeployment(network)?.entries.find((e) => e.id === id) ?? null
}

/** The hBTC coin type (`Coin<BTC>`'s `BTC`) of a deployment. */
export function hashiBtcType(d: HashiDeployment): string {
  return d.packageId + HASHI_BTC_SUFFIX
}

/** Structurally `lib/aliases`' `NetworkAlias` — not imported, to keep the
 *  dependency one-way. */
interface HashiAlias {
  label: string
  targets: Partial<Record<FixedNetwork, string>>
}

/** The search aliases this registry defines — every entry's keywords, and
 *  `hbtc` → the hBTC coin type, per network. Spread into `NETWORK_ALIASES`. */
export function hashiAliases(): Record<string, HashiAlias> {
  const out: Record<string, HashiAlias> = {}
  for (const [network, d] of Object.entries(HASHI_DEPLOYMENTS) as [
    FixedNetwork,
    HashiDeployment,
  ][]) {
    for (const e of d.entries) {
      for (const k of e.keywords ?? []) {
        ;(out[k] ??= { label: e.label ?? e.tag, targets: {} }).targets[network] = e.id
      }
    }
    ;(out.hbtc ??= { label: 'hBTC (Hashi BTC on Sui)', targets: {} }).targets[network] =
      hashiBtcType(d)
  }
  return out
}
