/**
 * Does an owner's derived PAS Account exist? The id is computed client-side
 * (`pasAccountId`); this asks the chain only when the user follows it, with
 * one `fetchObjectTypes` request per id per session. A settled answer is kept;
 * a failure isn't, so a retry asks again. Not tied to a caller's AbortSignal:
 * the promise is shared.
 */
import type { Network } from '@/context/network-context'
import { fetchObjectTypes } from '@/lib/object'
import { pasTypeKind } from './types'

const memo = new Map<string, Promise<boolean>>()

/** Whether `accountId` holds a PAS Account on `network`. */
export function pasAccountExists(network: Network, accountId: string): Promise<boolean> {
  const key = `${network}|${accountId}`
  const hit = memo.get(key)
  if (hit) return hit
  const promise = fetchObjectTypes(network, [accountId])
    .then((types) => pasTypeKind(types.get(accountId)) === 'account')
    .catch((e) => {
      if (memo.get(key) === promise) memo.delete(key)
      throw e
    })
  memo.set(key, promise)
  return promise
}
