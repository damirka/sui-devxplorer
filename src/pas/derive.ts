/**
 * PAS ids are derived objects (`0x2::derived_object`), so they're computed
 * here instead of looked up:
 *
 *   Account     parent Namespace, key `keys::AccountKey(owner)`
 *   Policy      parent Namespace, key `keys::PolicyKey<Balance<C>>`
 *   PolicyCap   parent the Policy, key `policy::PolicyCapKey`
 *
 * Checked against live pairs on mainnet and testnet. A derived id says where
 * the object would be, not that it exists — an owner without an Account still
 * derives one.
 */
import { deriveObjectID, fromHex, normalizeSuiAddress } from '@mysten/sui/utils'
import type { PasDeployment } from './registry'

/** BCS of a `{ dummy_field: bool }` key struct (always `false`). */
const UNIT_KEY = new Uint8Array([0])

function derive(parent: string, typeTag: string, key: Uint8Array): string | null {
  try {
    return deriveObjectID(parent, typeTag, key)
  } catch {
    return null
  }
}

/** The Account id of `owner` (an address or an object id). */
export function pasAccountId(d: PasDeployment, owner: string): string | null {
  let key: Uint8Array
  try {
    key = fromHex(normalizeSuiAddress(owner))
  } catch {
    return null
  }
  return derive(d.namespaceId, `${d.packageId}::keys::AccountKey`, key)
}

/** The Policy id for coin type `coinType`. */
export function pasPolicyId(d: PasDeployment, coinType: string): string | null {
  return derive(d.namespaceId, `${d.packageId}::keys::PolicyKey<0x2::balance::Balance<${coinType}>>`, UNIT_KEY)
}

/** The PolicyCap id of the Policy `policyId`. */
export function pasPolicyCapId(d: PasDeployment, policyId: string): string | null {
  return derive(policyId, `${d.packageId}::policy::PolicyCapKey`, UNIT_KEY)
}
