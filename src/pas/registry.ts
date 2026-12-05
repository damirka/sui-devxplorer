/**
 * The PAS (Permissioned Asset Standard, MVR `@pas/pas`) deployment on each Sui
 * network: the package id every PAS type is tagged with, the two shared
 * singletons (Namespace, Templates), the package's UpgradeCap, the header tags
 * they get and the search keywords that open them. Accounts and Policies are
 * not listed: their ids are derived from the Namespace (`derive.ts`).
 *
 * Both deployments are at version 1, so the package id is also the
 * original id. A later version is recognised from the upgrade chain
 * (`usePasPackage`), so an upgrade changes nothing here.
 *
 * Source: github.com/MystenLabs/pas (`packages/pas`), cross-checked on chain.
 *
 * Keep this file free of imports from `@/lib` — it feeds the search aliases,
 * so the dependency must point one way.
 */
import type { FixedNetwork, Network } from '@/context/network-context'

/** One well-known PAS id and how it's presented. */
export interface PasEntry {
  /** Full 64-hex, `0x`-prefixed id. */
  id: string
  /** The header tag, lowercase (the badge uppercases). */
  tag: string
  /** Tooltip for the tag. */
  title: string
  /** Search aliases that resolve to this id. Lowercase, no spaces. */
  keywords?: string[]
}

export interface PasDeployment {
  /** The PAS package's original id — what every PAS type is tagged with. */
  packageId: string
  /** The `namespace::Namespace` shared singleton: the parent every Account
   *  and Policy id is derived from. */
  namespaceId: string
  /** The `templates::Templates` shared singleton. */
  templatesId: string
  /** Every well-known id on this network, tagged. */
  entries: PasEntry[]
}

/** Public docs for the standard. */
export const PAS_DOCS_URL = 'https://docs.sui.io/onchain-finance/pas/'

function deployment(packageId: string, namespaceId: string, templatesId: string, upgradeCapId: string): PasDeployment {
  return {
    packageId,
    namespaceId,
    templatesId,
    entries: [
      {
        id: packageId,
        tag: 'pas package',
        title: 'the PAS (Permissioned Asset Standard) package — every PAS type is tagged with this id',
        keywords: ['pas', 'pas-package'],
      },
      {
        id: namespaceId,
        tag: 'pas namespace',
        title: 'the PAS Namespace — every Account and Policy id is derived from it',
        keywords: ['pas-namespace'],
      },
      {
        id: templatesId,
        tag: 'pas templates',
        title: 'the PAS Templates object — the PTB commands issuers register so clients can build their approval calls',
        keywords: ['pas-templates'],
      },
      {
        id: upgradeCapId,
        tag: 'pas upgrade cap',
        title: "the PAS package's UpgradeCap — the Namespace records its id",
      },
    ],
  }
}

export const PAS_DEPLOYMENTS: Partial<Record<FixedNetwork, PasDeployment>> = {
  mainnet: deployment(
    '0xe2f75f77648329be3eac31d8455c81df95003dcb5ed50964102b7e1d44f82ad5',
    '0xf4d3d9ecc611dcb361aae1548ff08792da4bf9d8a78b1398dbdc601e1e3b118e',
    '0x5afadef1b6bc6c01bc9c2a5869134743d5a61e95a3c8d3a338c7b212e4e9c673',
    '0x391298489d221215de3c9a6b97d9755dde09f91b4baa1c413df3379c2307c86f',
  ),
  testnet: deployment(
    '0x7e77592474ea9759b46ca5c6515ed4840952cd80d60ee54a1614382811d46730',
    '0xf7c77ac8bbbdf47f7b1cf8ac8aa489cfc4dff25847f3e2e1db53bde5c454be2b',
    '0x094eabbc951fd6284adc8ca20534f59df892f3a60c277fd8e9db62207a07c529',
    '0x902964d97a0597ea49e46d8c892ec2975be5c7df58f8a90658a2baa48b52e98c',
  ),
}

/** The PAS deployment on `network`, or `null` where there is none (devnet,
 *  a custom endpoint). Every other function here is null-safe on top of this. */
export function pasDeployment(network: Network): PasDeployment | null {
  return (PAS_DEPLOYMENTS as Partial<Record<Network, PasDeployment>>)[network] ?? null
}

/** The deployment whose package id is `packageId` (any network), or null. */
export function pasDeploymentByPackage(packageId: string): PasDeployment | null {
  return Object.values(PAS_DEPLOYMENTS).find((d) => d.packageId === packageId) ?? null
}

/** The tagged entry for a well-known id on `network`, or null. */
export function pasEntryFor(network: Network, id: string): PasEntry | null {
  return pasDeployment(network)?.entries.find((e) => e.id === id) ?? null
}

/** Structurally `lib/aliases`' `NetworkAlias` — not imported, to keep the
 *  dependency one-way. */
interface PasAlias {
  label: string
  targets: Partial<Record<FixedNetwork, string>>
}

/** The search aliases this registry defines — every entry's keywords, per
 *  network. Spread into `NETWORK_ALIASES`. */
export function pasAliases(): Record<string, PasAlias> {
  const out: Record<string, PasAlias> = {}
  for (const [network, d] of Object.entries(PAS_DEPLOYMENTS) as [FixedNetwork, PasDeployment][]) {
    for (const e of d.entries) {
      for (const k of e.keywords ?? []) {
        ;(out[k] ??= { label: e.tag, targets: {} }).targets[network] = e.id
      }
    }
  }
  return out
}
