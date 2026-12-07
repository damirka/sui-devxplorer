import type { ReactNode } from 'react'
import { ExternalLink } from 'lucide-react'
import { CopyButton } from '@/components/ui/CopyButton'
import { truncateMiddle } from '@/lib/search'
import { cn } from '@/lib/cn'
import type { HashiBitcoin } from '../registry'
import { bitcoinAddress, bitcoinAddressUrl, bitcoinTxid, bitcoinTxUrl, bytesHex } from '../bitcoin'

/** A short identifier linked to the Bitcoin explorer in a new tab, with the
 *  external-link mark and a copy button — `LinkedHash`'s look for an
 *  off-site target. */
function ExternalHash({
  text,
  href,
  title,
  copy,
  copyLabel,
  className,
}: {
  text: ReactNode
  href: string
  title: string
  copy: string
  copyLabel: string
  className?: string
}) {
  return (
    <span className={cn('inline-flex min-w-0 items-center gap-1.5', className)}>
      <a
        href={href}
        target="_blank"
        rel="noopener noreferrer"
        className="hash text-primary inline-flex items-center gap-1 hover:underline"
        title={title}
      >
        {text}
        <ExternalLink size={11} className="shrink-0" />
      </a>
      <CopyButton value={copy} label={copyLabel} />
    </span>
  )
}

/**
 * A Bitcoin transaction, from the txid as Hashi stores it (shown and linked in
 * display order). With `vout` it is that output — a UTXO, `txid:vout` — and
 * the link highlights it.
 */
export function BitcoinTxLink({
  bitcoin,
  txid: stored,
  vout,
}: {
  bitcoin: HashiBitcoin
  txid: string
  vout?: number
}) {
  const txid = bitcoinTxid(stored)
  if (!txid) return <span className="hash text-muted">{stored}</span>
  const outpoint = vout != null ? `${txid}:${vout}` : txid
  return (
    <ExternalHash
      text={
        <>
          {truncateMiddle(txid, 6, 4)}
          {vout != null && <span className="text-muted">:{vout}</span>}
        </>
      }
      href={bitcoinTxUrl(bitcoin, txid, vout)}
      title={`${outpoint} — open in the Bitcoin explorer (${bitcoin.name})`}
      copy={outpoint}
      copyLabel={vout != null ? 'Copy outpoint' : 'Copy txid'}
    />
  )
}

/** A withdrawal destination: the segwit address its witness program encodes,
 *  linked; the raw program (hex, unlinked) when it isn't one Hashi accepts. */
export function BitcoinAddressLink({
  bitcoin,
  program,
}: {
  bitcoin: HashiBitcoin
  program: Uint8Array | null
}) {
  if (!program || program.length === 0) return <span className="text-muted">—</span>
  const address = bitcoinAddress(program, bitcoin.hrp)
  if (!address) {
    const hex = bytesHex(program)
    return (
      <span
        className="hash text-muted break-all"
        title={`witness program ${hex} — not a P2WPKH or P2TR program`}
      >
        {hex}
      </span>
    )
  }
  return (
    <ExternalHash
      text={truncateMiddle(address, 8, 6)}
      href={bitcoinAddressUrl(bitcoin, address)}
      title={`${address} — open in the Bitcoin explorer (${bitcoin.name})`}
      copy={address}
      copyLabel="Copy address"
    />
  )
}
