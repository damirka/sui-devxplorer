import { formatNumber, formatTokenAmount } from '@/lib/format'

/** Satoshis as BTC, up to 8 decimals with trailing zeros trimmed:
 *  `30000` → `0.0003 BTC`. The fields are Bitcoin amounts, so the unit is
 *  BTC (hBTC is the Sui coin minted 1:1 for them). */
export function formatBtc(sats: bigint | null | undefined): string {
  return sats == null ? '—' : formatTokenAmount(sats, 8, 'BTC')
}

/** `30,000 sats`. */
export function formatSats(sats: bigint): string {
  return `${formatNumber(sats)} sats`
}

/** A configured duration in its own units, zero parts dropped: `10m`, `1h`,
 *  `1h 30m`, `1d`. */
export function formatDuration(ms: number): string {
  const s = Math.round(ms / 1000)
  const parts = [
    [Math.floor(s / 86_400), 'd'],
    [Math.floor((s % 86_400) / 3_600), 'h'],
    [Math.floor((s % 3_600) / 60), 'm'],
    [s % 60, 's'],
  ] as const
  const out = parts.filter(([n]) => n > 0).map(([n, u]) => `${n}${u}`)
  return out.length > 0 ? out.join(' ') : '0s'
}
