/**
 * Bitcoin values as Hashi stores them, turned into what Bitcoin tools show:
 * txids in display order, segwit addresses from witness programs, and the
 * block-explorer URLs for both. Pure — no requests; the explorer is only
 * linked to.
 */
import type { HashiBitcoin } from './registry'

/**
 * A Bitcoin txid as explorers, wallets and `bitcoin-cli` show it, from the
 * `address`-typed value Hashi stores (`UtxoId.txid`, `WithdrawalTransaction
 * .txid`, `0x`-prefixed hex). Hashi keeps the raw double-SHA256 bytes —
 * Bitcoin's internal byte order — and the display form is those 32 bytes
 * reversed. The config's `bitcoin_chain_id` (the genesis block hash) is
 * stored the same way. Null when the value isn't 32 bytes of hex.
 */
export function bitcoinTxid(stored: string): string | null {
  const hex = stored.replace(/^0x/i, '').toLowerCase()
  if (!/^[0-9a-f]{64}$/.test(hex)) return null
  return hex.match(/../g)!.reverse().join('')
}

/** A `<base>/tx/<txid>` link; `vout` adds mempool.space's `#vout=N` anchor,
 *  which highlights that output. `txid` is in display order. */
export function bitcoinTxUrl(b: HashiBitcoin, txid: string, vout?: number): string {
  return `${b.explorer}/tx/${txid}${vout != null ? `#vout=${vout}` : ''}`
}

export function bitcoinAddressUrl(b: HashiBitcoin, address: string): string {
  return `${b.explorer}/address/${address}`
}

/** A Move `vector<u8>` as Move JSON gives it (base64, standard or URL-safe,
 *  padding optional; or an array of byte values) → its bytes; null when it is
 *  neither. */
export function base64Bytes(value: unknown): Uint8Array | null {
  if (Array.isArray(value)) {
    return value.every((b) => Number.isInteger(b) && b >= 0 && b <= 255)
      ? Uint8Array.from(value)
      : null
  }
  if (typeof value !== 'string') return null
  try {
    return Uint8Array.from(atob(value.replace(/-/g, '+').replace(/_/g, '/')), (c) =>
      c.charCodeAt(0),
    )
  } catch {
    return null
  }
}

export function bytesHex(bytes: Uint8Array): string {
  return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('')
}

/* ── segwit addresses (BIP-173 bech32, BIP-350 bech32m) ───────────────────── */

const CHARSET = 'qpzry9x8gf2tvdw0s3jn54khce6mua7l'
const GENERATOR = [0x3b6a57b2, 0x26508e6d, 0x1ea119fa, 0x3d4233dd, 0x2a1462b3]
const BECH32_CONST = 1
const BECH32M_CONST = 0x2bc830a3

function polymod(values: number[]): number {
  let chk = 1
  for (const v of values) {
    const top = chk >>> 25
    chk = ((chk & 0x1ffffff) << 5) ^ v
    for (let i = 0; i < 5; i++) if ((top >>> i) & 1) chk ^= GENERATOR[i]
  }
  return chk >>> 0
}

function hrpExpand(hrp: string): number[] {
  const codes = Array.from(hrp, (c) => c.charCodeAt(0))
  return [...codes.map((c) => c >> 5), 0, ...codes.map((c) => c & 31)]
}

/** 8-bit bytes → 5-bit groups, zero-padded at the end. */
function toWords(bytes: Uint8Array): number[] {
  const out: number[] = []
  let acc = 0
  let bits = 0
  for (const b of bytes) {
    acc = (acc << 8) | b
    bits += 8
    while (bits >= 5) {
      bits -= 5
      out.push((acc >> bits) & 31)
    }
    acc &= (1 << bits) - 1
  }
  if (bits > 0) out.push((acc << (5 - bits)) & 31)
  return out
}

function encodeSegwit(hrp: string, version: number, program: Uint8Array): string {
  const data = [version, ...toWords(program)]
  const mod =
    polymod([...hrpExpand(hrp), ...data, 0, 0, 0, 0, 0, 0]) ^
    (version === 0 ? BECH32_CONST : BECH32M_CONST)
  const checksum = Array.from({ length: 6 }, (_, i) => (mod >>> (5 * (5 - i))) & 31)
  return hrp + '1' + [...data, ...checksum].map((w) => CHARSET[w]).join('')
}

/**
 * The address of a withdrawal destination as Hashi stores it — the bare
 * witness program, which `withdraw::request_withdrawal` accepts only as
 * P2WPKH (20 bytes, segwit v0, bech32) or P2TR (32 bytes, segwit v1,
 * bech32m). Null for any other length.
 */
export function bitcoinAddress(program: Uint8Array, hrp: string): string | null {
  if (program.length === 20) return encodeSegwit(hrp, 0, program)
  if (program.length === 32) return encodeSegwit(hrp, 1, program)
  return null
}
