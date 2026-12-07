/**
 * `0x2::package::UpgradeCap` helpers — the capability object that authorizes
 * upgrades of a package. Pure parsing/formatting, shared by the object view's
 * decoded panel, the owner's "UpgradeCaps held" list and the package's
 * "Upgrade authority" panel (which finds the object a wrapped cap sits in).
 */
import { normalizeSuiId } from './search'
import type { ObjectStateAfterTx } from './transaction'

/** The cap's Move type. The short form is what the GraphQL type filter wants
 * (it resolves to the defining id, `0x2`). */
export const UPGRADE_CAP_TYPE = '0x2::package::UpgradeCap'

/** The canonical `0x2` framework id, padded — system reprs use the full form. */
const FRAMEWORK_ID = normalizeSuiId('2')

export interface UpgradeCapData {
  /** The package id this cap authorizes upgrades of (its original/defining id). */
  package: string | null
  /** The on-chain version the package is currently at. */
  version: string | null
  /** The upgrade-policy byte (0 / 128 / 192). */
  policy: number | null
}

/**
 * Whether a Move type repr is `0x2::package::UpgradeCap`. The address is
 * normalized first, so it matches whether the repr writes it short (`0x2`) or
 * fully padded (`0x000…0002`, the form GraphQL returns for framework types).
 */
export function isUpgradeCapType(repr: string | null): boolean {
  if (!repr) return false
  const parts = repr.split('::')
  if (parts.length !== 3) return false
  const [addr, mod, name] = parts
  if (mod !== 'package' || name !== 'UpgradeCap') return false
  return normalizeSuiId(addr.replace(/^0x/i, '').toLowerCase()) === FRAMEWORK_ID
}

/**
 * If `(repr, json)` describe an `0x2::package::UpgradeCap`, pull its
 * package / version / policy fields out of the contents JSON; otherwise `null`.
 * (`version` is a u64 serialized as a string; `policy` is a u8 number.)
 */
export function upgradeCapData(
  repr: string | null,
  json: unknown,
): UpgradeCapData | null {
  if (!isUpgradeCapType(repr)) return null
  const f = (json ?? {}) as Record<string, unknown>
  const pkg = typeof f.package === 'string' ? f.package : null
  const version =
    typeof f.version === 'string'
      ? f.version
      : typeof f.version === 'number'
        ? String(f.version)
        : null
  const policy =
    typeof f.policy === 'number'
      ? f.policy
      : typeof f.policy === 'string' && f.policy.trim() !== ''
        ? Number(f.policy)
        : null
  return { package: pkg, version, policy }
}

/**
 * Whether `json` (Move contents JSON) holds the UpgradeCap `capId` as a nested
 * struct — `{ id, package, version, policy }` with that `id`, at any depth
 * (inside an `Option`, a vector, another struct). An `ID` / `address` field
 * that merely names the cap is a plain string and doesn't count.
 */
export function holdsUpgradeCap(json: unknown, capId: string): boolean {
  const target = capId.toLowerCase()
  const walk = (v: unknown): boolean => {
    if (Array.isArray(v)) return v.some(walk)
    if (!v || typeof v !== 'object') return false
    const o = v as Record<string, unknown>
    if (
      typeof o.id === 'string' &&
      o.id.toLowerCase() === target &&
      'package' in o &&
      'version' in o &&
      'policy' in o
    ) {
      return true
    }
    return Object.values(o).some(walk)
  }
  return walk(json)
}

/** The object found holding a wrapped UpgradeCap. */
export interface UpgradeCapWrapper {
  address: string
  /** The wrapper's type repr, when it's among the scanned objects. */
  type: string | null
  /** The `0x2::dynamic_field::Field` object the cap sits in, when it's held in
   *  a dynamic field of the wrapper rather than in its own struct. */
  field: string | null
}

const DYNAMIC_FIELD_TYPE = /^0x0*2::dynamic_field::Field</

// Dynamic-field hops followed up from the field holding the cap to the object
// that owns it (a field whose value holds a Table / Bag nests one level more).
const MAX_PARENT_HOPS = 4

/**
 * The object holding UpgradeCap `capId` after a transaction, from that
 * transaction's changed objects. A changed object whose contents hold the cap
 * struct (see {@link holdsUpgradeCap}) is the wrapper. When that object is a
 * dynamic field, its parent is reported instead: the parent id is either a
 * changed object itself or the UID of a `Table` / `Bag` held in one (adding a
 * field mutates the container's size, so its holder changes too); a parent
 * found in neither is reported as the bare id, with no type. `null` when no
 * changed object holds the cap.
 */
export function findUpgradeCapWrapper(
  objects: ObjectStateAfterTx[],
  capId: string,
): UpgradeCapWrapper | null {
  const holders = objects.filter((o) => o.address !== capId && holdsUpgradeCap(o.json, capId))
  const isField = (o: ObjectStateAfterTx) => !!o.type && DYNAMIC_FIELD_TYPE.test(o.type)
  const direct = holders.find((o) => !isField(o))
  if (direct) return { address: direct.address, type: direct.type, field: null }
  const field = holders[0]
  if (!field) return null

  let cur = field
  for (let hop = 0; hop < MAX_PARENT_HOPS && cur.parent; hop++) {
    const parentId = cur.parent
    const childId = cur.address
    const parent =
      objects.find((o) => o.address === parentId) ??
      objects.find((o) => o.address !== childId && holdsUid(o.json, parentId))
    if (!parent) return { address: parentId, type: null, field: field.address }
    if (!isField(parent)) return { address: parent.address, type: parent.type, field: field.address }
    cur = parent
  }
  return { address: cur.parent ?? cur.address, type: null, field: field.address }
}

/** Whether `json` holds `uid` as a struct's `id` field (a nested UID — the id
 *  of a `Table` / `Bag` / … embedded in the object). */
function holdsUid(json: unknown, uid: string): boolean {
  const target = uid.toLowerCase()
  const walk = (v: unknown): boolean => {
    if (Array.isArray(v)) return v.some(walk)
    if (!v || typeof v !== 'object') return false
    const o = v as Record<string, unknown>
    if (typeof o.id === 'string' && o.id.toLowerCase() === target) return true
    return Object.values(o).some(walk)
  }
  return walk(json)
}

/** Sui's upgrade-policy bytes (`0x2::package`): how permissive future upgrades
 * may be. Higher = more restrictive; `255` is set when made immutable. */
export function policyLabel(policy: number): string {
  switch (policy) {
    case 0:
      return 'compatible'
    case 128:
      return 'additive'
    case 192:
      return 'dependency-only'
    default:
      return 'restricted'
  }
}
