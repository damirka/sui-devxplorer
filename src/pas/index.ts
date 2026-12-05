/**
 * PAS — the Permissioned Asset Standard (MVR `@pas/pas`): closed-loop
 * currencies whose issuer approves every movement between accounts — as a
 * self-contained module. Everything PAS-specific lives in this directory; the
 * rest of the app touches it at these seams, each marked `// pas:` at the host:
 *
 *   lib/aliases.ts                       `pasAliases`  → the search keywords (`pas`, `pas-namespace`, …)
 *   pages/results/ObjectView             `PasTags` + `PasNote` in the header
 *   pages/results/OwnedObjects           the "pas policy caps" view (predicate, filter, row)
 *   pages/results/TransactionView        `usePasTransaction` → header badges, the PAS field,
 *                                        script role badges, input tags, decoded funds events
 *   pages/results/TransactionQuickLook   the one-line PAS field and command role badges
 *
 * This barrel is what the owned-objects view imports. The other seams import
 * their file directly, as with Walrus.
 *
 * `registry.ts` holds the per-network ids; `types.ts` the type predicates and
 * decoders; `derive.ts` the Account / Policy / PolicyCap id derivation;
 * `accounts.ts` the on-click Account existence check; `transaction.ts` a transaction read in
 * PAS terms (command roles, actions), `usePasTransaction.ts` its hook and the
 * context the transaction view passes it down in.
 */
import type { Network } from '@/context/network-context'
import { pasDeployment } from './registry'
import { pasBaseType, pasTypeOf } from './types'

export { PasPolicyCapRow } from './components/PasPolicyCapRow'
export { isPasPolicyCapType, pasCoinType } from './types'

/** The owned-objects filter for PolicyCaps of any currency: the network's base
 *  type, else the one the owner scan saw (a custom endpoint); null when
 *  neither is known. */
export function pasPolicyCapFilter(network: Network, scanned: string | null): string | null {
  const d = pasDeployment(network) ?? pasTypeOf(scanned)?.deployment
  return d ? pasBaseType(d, 'policyCap') : null
}
