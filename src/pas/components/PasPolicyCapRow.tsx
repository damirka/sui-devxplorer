import { MenuRow } from '@/components/ui/MenuRow'
import { LinkedHash } from '@/components/ui/links'
import type { CoinMeta } from '@/lib/coin'
import { pasPolicyCapId, pasPolicyId } from '../derive'
import { pasCoinType, pasTypeOf } from '../types'
import { CurrencyView } from './Strip'

/**
 * One owned PolicyCap: the cap, the currency it issues, and → its Policy (id
 * derived from the coin type, shown only when the cap derives back from it).
 */
export function PasPolicyCapRow({
  n,
  id,
  type,
  meta,
}: {
  n: number
  id: string
  type: string | null
  /** The currency's coin metadata, batched by the list. */
  meta?: CoinMeta
}) {
  const d = pasTypeOf(type)?.deployment
  const coin = pasCoinType(type)
  const policyId = d && coin ? pasPolicyId(d, coin) : null
  const linked = d && policyId && pasPolicyCapId(d, policyId) === id ? policyId : null
  return (
    <MenuRow n={n} wrap>
      <LinkedHash value={id} />
      {coin && <CurrencyView coinType={coin} iconUrl={meta?.iconUrl} symbol={meta?.symbol} />}
      {linked && (
        <span className="text-muted ml-auto inline-flex shrink-0 items-center gap-1.5" title="the policy this cap edits">
          policy <LinkedHash value={linked} />
        </span>
      )}
    </MenuRow>
  )
}
