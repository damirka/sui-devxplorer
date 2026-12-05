/**
 * PAS object types and their Move-JSON decoders. Every PAS type is tagged with
 * the package's original id, so matching is strict: an `account::Account` from
 * some other package is not a PAS account. Matched against every deployment's
 * package id (they're distinct per network), so callers that don't hold a
 * network — the owned-objects type registry — can use the predicates too.
 */
import { PAS_DEPLOYMENTS, pasDeploymentByPackage, type PasDeployment } from './registry'

/** The struct kinds this module recognises. */
export type PasTypeKind = 'account' | 'policy' | 'policyCap' | 'namespace' | 'templates'

/** `::module::Struct` per kind; `policy` / `policyCap` are generic, so their
 *  suffix is followed by `<…>`. */
const TYPE_SUFFIX: Record<PasTypeKind, string> = {
  account: '::account::Account',
  policy: '::policy::Policy',
  policyCap: '::policy::PolicyCap',
  namespace: '::namespace::Namespace',
  templates: '::templates::Templates',
}

const GENERIC: ReadonlySet<PasTypeKind> = new Set(['policy', 'policyCap'])

export const PAS_TYPE_TAG: Record<PasTypeKind, { tag: string; title: string }> = {
  account: {
    tag: 'pas account',
    title: "a PAS Account — one per owner, derived from the Namespace; its balances sit on this object's address",
  },
  policy: {
    tag: 'pas policy',
    title: "a PAS Policy — the issuer's rules: which approvals each action on this currency needs",
  },
  policyCap: { tag: 'pas policy cap', title: "the issuer's capability to edit a PAS Policy's approvals" },
  namespace: { tag: 'pas namespace', title: 'the PAS Namespace — every Account and Policy id is derived from it' },
  templates: { tag: 'pas templates', title: 'the PAS Templates object' },
}

const PACKAGE_IDS: readonly string[] = Object.values(PAS_DEPLOYMENTS).map((d) => d.packageId)

/** What a type repr is in PAS terms: the struct kind and the deployment it
 *  belongs to — or null. */
export function pasTypeOf(repr: string | null | undefined): { kind: PasTypeKind; deployment: PasDeployment } | null {
  if (!repr) return null
  const pkg = PACKAGE_IDS.find((id) => repr.startsWith(id + '::'))
  if (!pkg) return null
  const rest = repr.slice(pkg.length)
  const base = rest.split('<', 1)[0]
  const kind = (Object.keys(TYPE_SUFFIX) as PasTypeKind[]).find((k) => TYPE_SUFFIX[k] === base)
  if (!kind || GENERIC.has(kind) !== rest.includes('<')) return null
  return { kind, deployment: pasDeploymentByPackage(pkg)! }
}

/** Which PAS struct a type repr is — or null. */
export function pasTypeKind(repr: string | null | undefined): PasTypeKind | null {
  return pasTypeOf(repr)?.kind ?? null
}

/** Is the repr a PAS `PolicyCap<…>`? (The owned-objects filter hook.) */
export function isPasPolicyCapType(repr: string | null | undefined): boolean {
  return pasTypeKind(repr) === 'policyCap'
}

/** A struct's base (generic-free) type in a deployment — as an objects filter
 *  it matches every instantiation (a Policy or PolicyCap of any currency). */
export function pasBaseType(d: PasDeployment, kind: PasTypeKind): string {
  return d.packageId + TYPE_SUFFIX[kind]
}

/** The coin type `C` of a `0x2::balance::Balance<C>` repr, or null. */
export function balanceCoinType(repr: string | null | undefined): string | null {
  return /^0x0*2::balance::Balance<(.+)>$/.exec(repr ?? '')?.[1] ?? null
}

/** The coin type `C` of a `Policy<Balance<C>>` / `PolicyCap<Balance<C>>` repr,
 *  or null. The repr's own form is kept (`0x…`-prefixed, as GraphQL gives it). */
export function pasCoinType(repr: string | null | undefined): string | null {
  const t = pasTypeOf(repr)
  if (!t || !GENERIC.has(t.kind) || !repr) return null
  return balanceCoinType(repr.slice(repr.indexOf('<') + 1, repr.lastIndexOf('>')))
}

/* ── decoders ─────────────────────────────────────────────────────────────── */

/** The three actions a Policy can gate, in display order. */
export const PAS_ACTIONS = ['send_funds', 'unlock_funds', 'clawback_funds'] as const

export interface PasAccount {
  /** An address or an object id — PAS can't tell, and neither can the id. */
  owner: string
  namespaceId: string | null
  /** Package versions this account refuses to be used with. */
  blockedVersions: number[]
}

export interface PasPolicy {
  /** Action → the witness types that must all approve it, in the order the
   *  policy holds them. Types carry the `0x` prefix. */
  approvals: { action: string; witnesses: string[] }[]
  /** Fixed at creation: whether `clawback_funds` can ever be approved. */
  clawbackAllowed: boolean
  blockedVersions: number[]
}

type Json = Record<string, unknown>

/** A `VecSet<T>` as Move JSON (`{ contents: [...] }`) → its elements. */
function vecSet(v: unknown): unknown[] {
  const c = (v as Json | null | undefined)?.contents
  return Array.isArray(c) ? c : []
}

function blockedVersions(json: Json): number[] {
  return vecSet((json.versioning as Json | undefined)?.blocked_versions)
    .map((n) => Number(n))
    .filter(Number.isFinite)
}

/**
 * A `TypeName` string as Move stores it — addresses as 64 hex digits with no
 * `0x` (`3ec7…::tokens::Transfer<3ec7…::credit::CREDIT>`) — with the prefix
 * restored on every address, generics included, so it reads (and links) like
 * any other type repr.
 */
function typeNameToRepr(name: string): string {
  return name.replace(/(^|[<,\s])([0-9a-fA-F]{64})::/g, '$10x$2::')
}

/** Decode an `account::Account` from its Move JSON, or null when the shape
 *  doesn't fit. */
export function parsePasAccount(json: unknown): PasAccount | null {
  const j = (json ?? {}) as Json
  if (typeof j.owner !== 'string') return null
  return {
    owner: j.owner,
    namespaceId: typeof j.namespace_id === 'string' ? j.namespace_id : null,
    blockedVersions: blockedVersions(j),
  }
}

/** Decode a `policy::Policy` from its Move JSON (`required_approvals` is a
 *  `VecMap<String, VecSet<TypeName>>`), or null when the shape doesn't fit. */
export function parsePasPolicy(json: unknown): PasPolicy | null {
  const j = (json ?? {}) as Json
  if (typeof j.clawback_allowed !== 'boolean') return null
  const approvals = vecSet(j.required_approvals).flatMap((e) => {
    const { key, value } = (e ?? {}) as Json
    if (typeof key !== 'string') return []
    const witnesses = vecSet(value).filter((w): w is string => typeof w === 'string').map(typeNameToRepr)
    return [{ action: key, witnesses }]
  })
  return { approvals, clawbackAllowed: j.clawback_allowed, blockedVersions: blockedVersions(j) }
}
