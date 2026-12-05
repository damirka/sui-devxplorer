/**
 * A transaction's PAS reading (`pasTransaction`) plus the metadata of the coins
 * it names — one `useCoinMetas` lookup, session-cached, and none at all for a
 * transaction that doesn't touch PAS. `PasTxContext` carries it to the
 * transaction view's script and events rows.
 */
import { createContext, useMemo } from 'react'
import { useNetwork } from '@/context/useNetwork'
import { useCoinMetas, type CoinMeta } from '@/lib/coin'
import type { SuiTransaction } from '@/lib/transaction'
import { pasTransaction, type PasTx } from './transaction'

export interface PasTxView extends PasTx {
  /** Coin type → metadata; a type without registered metadata is absent. */
  metas: Map<string, CoinMeta>
}

export const PasTxContext = createContext<PasTxView | null>(null)

export function usePasTransaction(tx: SuiTransaction | null): PasTxView | null {
  const { network } = useNetwork()
  const pas = useMemo(() => pasTransaction(network, tx), [network, tx])
  const metas = useCoinMetas(network, pas?.coinTypes ?? [])
  return useMemo(() => (pas ? { ...pas, metas } : null), [pas, metas])
}
