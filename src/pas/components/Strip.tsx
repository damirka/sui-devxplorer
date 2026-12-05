import { Children, type ReactNode } from 'react'
import { ExternalLink, ShieldCheck } from 'lucide-react'
import { CoinIcon } from '@/components/ui/CoinIcon'
import { TypeLink } from '@/components/ui/links'
import { useNetwork } from '@/context/useNetwork'
import { useCoinMetas } from '@/lib/coin'
import { cn } from '@/lib/cn'
import { PAS_DOCS_URL } from '../registry'

/** The PAS strip under an object header: a `PAS` lead line (with the docs
 *  link), then the rows. */
export function PasStrip({ children }: { children: ReactNode }) {
  return (
    <div className="border-line bg-surface-2 flex flex-col gap-4 border px-4 py-3.5 font-mono text-xs">
      <div className="text-muted flex flex-wrap items-center gap-2">
        <ShieldCheck size={13} className="text-primary shrink-0" />
        <span className="tracking-wider uppercase">pas</span>
        <span>Permissioned Asset Standard</span>
        <span aria-hidden>·</span>
        <a
          href={PAS_DOCS_URL}
          target="_blank"
          rel="noreferrer"
          className="hover:text-primary inline-flex items-center gap-1 transition-colors"
          title="PAS docs on docs.sui.io"
        >
          docs
          <ExternalLink size={11} />
        </a>
      </div>
      <div className="grid grid-cols-[auto_minmax(0,1fr)] gap-x-4 gap-y-2.5 pl-[21px]">{children}</div>
    </div>
  )
}

/** One key/value line on the strip's shared label column: the first child is
 *  the {@link Label}, the rest are its value. */
export function Row({ children, className }: { children: ReactNode; className?: string }) {
  const [label, ...value] = Children.toArray(children)
  return (
    <div className={cn('col-span-2 grid min-w-0 grid-cols-subgrid items-center', className)}>
      {label}
      <div className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1">{value}</div>
    </div>
  )
}

export function Label({ children, className }: { children: ReactNode; className?: string }) {
  return <span className={cn('panel-label shrink-0', className)}>{children}</span>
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
