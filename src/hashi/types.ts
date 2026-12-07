/**
 * Hashi object types and their Move-JSON decoders. Every Hashi type is tagged
 * with the package's original id, so matching is strict. Matched against
 * every deployment's package id (distinct per network), so a caller that
 * doesn't hold a network can use the predicates too.
 *
 * The decoders are tolerant: a missing or mistyped field reads as null (or
 * empty) instead of rejecting the object, and only the fields that identify
 * the struct are required. Amounts are satoshis as `bigint` (Move `u64`).
 */
import { HASHI_DEPLOYMENTS, hashiDeploymentByPackage, type HashiDeployment } from './registry'
import { base64Bytes } from './bitcoin'

/** The struct kinds this module recognises. */
export type HashiTypeKind = 'hashi' | 'deposit' | 'withdrawal' | 'withdrawalTx'

const TYPE_SUFFIX: Record<HashiTypeKind, string> = {
  hashi: '::hashi::Hashi',
  deposit: '::deposit_queue::DepositRequest',
  withdrawal: '::withdrawal_queue::WithdrawalRequest',
  withdrawalTx: '::withdrawal_queue::WithdrawalTransaction',
}

export const HASHI_TYPE_TAG: Record<HashiTypeKind, { tag: string; title: string }> = {
  hashi: {
    tag: 'hashi',
    title: 'the Hashi object — the bridge holding native BTC for hBTC',
  },
  deposit: {
    tag: 'hashi deposit',
    title:
      'a Hashi deposit request — a Bitcoin UTXO sent to the bridge, minted as hBTC once approved and confirmed',
  },
  withdrawal: {
    tag: 'hashi withdrawal',
    title: 'a Hashi withdrawal request — hBTC handed in to be paid out to a Bitcoin address',
  },
  withdrawalTx: {
    tag: 'hashi withdrawal tx',
    title:
      'a Hashi withdrawal transaction — the Bitcoin transaction that pays out a batch of withdrawal requests',
  },
}

const PACKAGE_IDS: readonly string[] = Object.values(HASHI_DEPLOYMENTS).map((d) => d.packageId)

/** What a type repr is in Hashi terms: the struct kind and the deployment it
 *  belongs to — or null. */
export function hashiTypeOf(
  repr: string | null | undefined,
): { kind: HashiTypeKind; deployment: HashiDeployment } | null {
  if (!repr) return null
  const pkg = PACKAGE_IDS.find((id) => repr.startsWith(id + '::'))
  if (!pkg) return null
  const rest = repr.slice(pkg.length)
  const kind = (Object.keys(TYPE_SUFFIX) as HashiTypeKind[]).find((k) => TYPE_SUFFIX[k] === rest)
  return kind ? { kind, deployment: hashiDeploymentByPackage(pkg)! } : null
}

/** A struct's full type in a deployment — the objects-of-type filter. */
export function hashiType(d: HashiDeployment, kind: Exclude<HashiTypeKind, 'hashi'>): string {
  return d.packageId + TYPE_SUFFIX[kind]
}

/* ── decoders ─────────────────────────────────────────────────────────────── */

type Json = Record<string, unknown>

function obj(v: unknown): Json | null {
  return v != null && typeof v === 'object' && !Array.isArray(v) ? (v as Json) : null
}

function str(v: unknown): string | null {
  return typeof v === 'string' ? v : null
}

/** A `u64` (a decimal string in Move JSON) → bigint, else null. */
function u64(v: unknown): bigint | null {
  if (typeof v !== 'string' && typeof v !== 'number') return null
  try {
    return BigInt(v)
  } catch {
    return null
  }
}

/** A `u64` that fits a JS number (timestamps, epochs, counts), else null. */
function num(v: unknown): number | null {
  const n = typeof v === 'string' || typeof v === 'number' ? Number(v) : NaN
  return Number.isFinite(n) ? n : null
}

function arr(v: unknown): unknown[] {
  return Array.isArray(v) ? v : []
}

/** A `Bag` / `Table` / `ObjectBag` → its `size`, else null. */
function bagSize(v: unknown): number | null {
  return num(obj(v)?.size)
}

/** The committee epoch of an `Option<CommitteeSignature>` — null when none. */
function certEpoch(v: unknown): number | null {
  return num(obj(v)?.epoch)
}

export interface HashiUtxo {
  /** As stored (internal byte order) — `bitcoinTxid` gives the display form. */
  txid: string
  vout: number
  sats: bigint | null
  /** The Sui address the deposit mints hBTC to; null for the bridge's own
   *  UTXOs (withdrawal change). */
  recipient: string | null
}

function parseUtxo(v: unknown): HashiUtxo | null {
  const u = obj(v)
  const id = obj(u?.id)
  const txid = str(id?.txid)
  const vout = num(id?.vout)
  if (!u || txid == null || vout == null) return null
  return { txid, vout, sats: u64(u.amount), recipient: str(u.derivation_path) }
}

/* Hashi singleton */

export interface HashiConfig {
  paused: boolean | null
  reconfigHold: boolean | null
  depositMinimum: bigint | null
  withdrawalMinimum: bigint | null
  confirmations: number | null
  depositDelayMs: number | null
  cancellationCooldownMs: number | null
  /** The Bitcoin genesis block hash, stored like a txid (internal order). */
  bitcoinChainId: string | null
}

export interface HashiState {
  config: HashiConfig
  /** Committee epoch. */
  epoch: number | null
  /** Validators registered with Hashi (the committee is drawn from them). */
  members: number | null
  /** The epoch a reconfiguration is moving to, while one is in progress. */
  pendingEpoch: number | null
  enabledVersions: number[]
  activeProposals: number | null
  executedProposals: number | null
}

/**
 * A `config::Config` — a `VecMap<String, config_value::Value>`, where each
 * value is an enum (`{ "@variant": "U64", pos0: "6" }`) — as a key → payload
 * map. Keys are whatever the deployment set; absent ones read as null.
 */
function configMap(v: unknown): Map<string, unknown> {
  const out = new Map<string, unknown>()
  for (const e of arr(obj(obj(v)?.config)?.contents)) {
    const key = str(obj(e)?.key)
    if (key != null) out.set(key, obj(obj(e)?.value)?.pos0)
  }
  return out
}

/** Decode the `hashi::Hashi` singleton, or null when the shape doesn't fit. */
export function parseHashi(json: unknown): HashiState | null {
  const j = obj(json)
  const cs = obj(j?.committee_set)
  if (!j || !cs || !obj(j.config)) return null
  const c = configMap(j.config)
  const bool = (k: string) => (typeof c.get(k) === 'boolean' ? (c.get(k) as boolean) : null)
  const proposals = obj(j.proposals)
  return {
    config: {
      paused: bool('paused'),
      reconfigHold: bool('reconfig_hold'),
      depositMinimum: u64(c.get('bitcoin_deposit_minimum')),
      withdrawalMinimum: u64(c.get('bitcoin_withdrawal_minimum')),
      confirmations: num(c.get('bitcoin_confirmation_threshold')),
      depositDelayMs: num(c.get('bitcoin_deposit_time_delay_ms')),
      cancellationCooldownMs: num(c.get('withdrawal_cancellation_cooldown_ms')),
      bitcoinChainId: str(c.get('bitcoin_chain_id')),
    },
    epoch: num(cs.epoch),
    members: bagSize(cs.members),
    pendingEpoch: num(obj(cs.pending_epoch_change)?.epoch),
    enabledVersions: arr(obj(obj(j.versioning)?.enabled_versions)?.contents)
      .map(num)
      .filter((n): n is number => n != null),
    activeProposals: bagSize(proposals?.active),
    executedProposals: bagSize(proposals?.executed),
  }
}

/* DepositRequest */

/** How long a deposit request may stay unconfirmed before anyone can delete
 *  it — `deposit_queue::MAX_DEPOSIT_REQUEST_AGE_MS`, 1 day in both deployed
 *  packages' bytecode. */
export const DEPOSIT_MAX_AGE_MS = 86_400_000

export type DepositStatus = 'requested' | 'approved' | 'confirmed' | 'expired'

export interface HashiDeposit {
  sender: string | null
  utxo: HashiUtxo | null
  createdMs: number | null
  /** Committee epoch of the approval certificate. */
  approvalEpoch: number | null
  approvedMs: number | null
  confirmedMs: number | null
}

export function parseDeposit(json: unknown): HashiDeposit | null {
  const j = obj(json)
  if (!j || !('utxo' in j)) return null
  return {
    sender: str(j.sender),
    utxo: parseUtxo(j.utxo),
    createdMs: num(j.created_timestamp_ms),
    approvalEpoch: certEpoch(j.approval_cert),
    approvedMs: num(j.approved_timestamp_ms),
    confirmedMs: num(j.confirmed_timestamp_ms),
  }
}

/** `confirmed` once `confirmed_timestamp_ms` is set (hBTC minted); else
 *  `expired` past the maximum age (deletable, never minted); else `approved`
 *  once the committee's certificate is recorded; else `requested`. */
export function depositStatus(d: HashiDeposit, now: number): DepositStatus {
  if (d.confirmedMs != null) return 'confirmed'
  if (d.createdMs != null && now > d.createdMs + DEPOSIT_MAX_AGE_MS) return 'expired'
  if (d.approvalEpoch != null || d.approvedMs != null) return 'approved'
  return 'requested'
}

/* WithdrawalRequest */

export type WithdrawalStatus = 'requested' | 'approved' | 'committed'

export interface HashiWithdrawal {
  sender: string | null
  sats: bigint | null
  /** The destination's witness program (see `bitcoinAddress`). */
  bitcoinAddress: Uint8Array | null
  createdMs: number | null
  approvalEpoch: number | null
  approvedMs: number | null
  /** The `WithdrawalTransaction` it was committed into. */
  txnId: string | null
  /** hBTC still held by the request — drained to zero at commit. */
  heldSats: bigint | null
}

export function parseWithdrawal(json: unknown): HashiWithdrawal | null {
  const j = obj(json)
  if (!j || !('btc_amount' in j)) return null
  return {
    sender: str(j.sender),
    sats: u64(j.btc_amount),
    bitcoinAddress: base64Bytes(j.bitcoin_address),
    createdMs: num(j.created_timestamp_ms),
    approvalEpoch: certEpoch(j.approval_cert),
    approvedMs: num(j.approved_timestamp_ms),
    txnId: str(j.withdrawal_txn_id),
    heldSats: u64(j.btc),
  }
}

/** `committed` once `withdrawal_txn_id` is set (its hBTC burned; the rest of
 *  the lifecycle is on that transaction); else `approved` once the
 *  certificate is recorded; else `requested`. A cancelled request is deleted,
 *  so it has no status here. */
export function withdrawalStatus(w: HashiWithdrawal): WithdrawalStatus {
  if (w.txnId != null) return 'committed'
  if (w.approvalEpoch != null || w.approvedMs != null) return 'approved'
  return 'requested'
}

/* WithdrawalTransaction */

export type WithdrawalTxStatus = 'signing' | 'signed' | 'confirmed'

export interface HashiOutput {
  sats: bigint | null
  /** The witness program (see `bitcoinAddress`). */
  address: Uint8Array | null
}

export interface HashiWithdrawalTx {
  /** As stored (internal byte order). */
  txid: string | null
  /** The requests it pays — request `i` is paid by withdrawal output `i`. */
  requestIds: string[]
  inputs: HashiUtxo[]
  /** One per request, at vouts `0..n-1`. */
  withdrawalOutputs: HashiOutput[]
  /** Back to the bridge, at the vouts after the withdrawal outputs. */
  changeOutputs: HashiOutput[]
  createdMs: number | null
  signedMs: number | null
  confirmedMs: number | null
  /** Inputs with their MPC signature in, of `mpcTotal`. */
  mpcSigned: number
  mpcTotal: number
  /** Committee epoch the pending presignatures belong to. */
  signingEpoch: number | null
  /** Guardian signatures attached (one per input), null until then. */
  guardianSignatures: number | null
}

function parseOutput(v: unknown): HashiOutput {
  const o = obj(v)
  return { sats: u64(o?.amount), address: base64Bytes(o?.bitcoin_address) }
}

export function parseWithdrawalTx(json: unknown): HashiWithdrawalTx | null {
  const j = obj(json)
  if (!j || !('withdrawal_outputs' in j)) return null
  const signing = obj(j.signing)
  const sigs = arr(signing?.signatures)
  return {
    txid: str(j.txid),
    requestIds: arr(j.request_ids).filter((r): r is string => typeof r === 'string'),
    inputs: arr(j.inputs)
      .map(parseUtxo)
      .filter((u): u is HashiUtxo => u != null),
    withdrawalOutputs: arr(j.withdrawal_outputs).map(parseOutput),
    changeOutputs: arr(j.change_outputs).map(parseOutput),
    createdMs: num(j.created_timestamp_ms),
    signedMs: num(j.signed_timestamp_ms),
    confirmedMs: num(j.confirmed_timestamp_ms),
    mpcSigned: sigs.filter((s) => obj(s)?.['@variant'] === 'Signed').length,
    mpcTotal: sigs.length,
    signingEpoch: num(signing?.epoch),
    guardianSignatures: Array.isArray(j.guardian_signatures) ? j.guardian_signatures.length : null,
  }
}

/** `confirmed` once `confirmed_timestamp_ms` is set (seen on Bitcoin); else
 *  `signed` once `signed_timestamp_ms` is (MPC and Guardian signatures in,
 *  ready to broadcast); else `signing`. */
export function withdrawalTxStatus(t: HashiWithdrawalTx): WithdrawalTxStatus {
  if (t.confirmedMs != null) return 'confirmed'
  if (t.signedMs != null) return 'signed'
  return 'signing'
}

/** The sum of some outputs' amounts (null amounts count as zero). */
export function sumSats(outputs: { sats: bigint | null }[]): bigint {
  return outputs.reduce((s, o) => s + (o.sats ?? 0n), 0n)
}
