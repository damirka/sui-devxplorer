import type { ReactNode } from 'react'
import { ShieldCheck } from 'lucide-react'
import { CoinIcon } from '@/components/ui/CoinIcon'
import { NoteStrip } from '@/components/ui/NoteStrip'
import { TypeLink } from '@/components/ui/links'
import { useNetwork } from '@/context/useNetwork'
import { useCoinMetas } from '@/lib/coin'
import { PAS_DOCS_URL } from '../registry'

export { NoteLabel as Label, NoteRow as Row } from '@/components/ui/NoteStrip'

/** The PAS strip under an object header: a `PAS` lead line (with the docs
 *  link), then the rows. */
export function PasStrip({ children }: { children: ReactNode }) {
  return (
    <NoteStrip
      icon={ShieldCheck}
      name="pas"
      title="Permissioned Asset Standard"
      docsUrl={PAS_DOCS_URL}
      docsTitle="PAS docs on docs.sui.io"
    >
      {children}
    </NoteStrip>
  )
}

/** A PAS currency: the coin's icon (from its metadata, session-cached) and
 *  its type, linked. */
export function PasCurrency({ coinType }: { coinType: string }) {
  const { network } = useNetwork()
  const meta = useCoinMetas(network, [coinType]).get(coinType)
  return <CurrencyView coinType={coinType} iconUrl={meta?.iconUrl} symbol={meta?.symbol} />
}

/** {@link PasCurrency} with the metadata supplied — for lists that batch it. */
export function CurrencyView({
  coinType,
  iconUrl,
  symbol,
}: {
  coinType: string
  iconUrl?: string
  symbol?: string
}) {
  return (
    <span className="inline-flex min-w-0 items-center gap-1.5">
      <CoinIcon url={iconUrl} symbol={symbol} className="h-4 w-4" />
      <TypeLink type={coinType} />
    </span>
  )
}
