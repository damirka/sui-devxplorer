import { AddressLink } from '@/components/ui/AddressLink'
import { LinkedHash } from '@/components/ui/links'
import type { AllowanceSpend } from '@/lib/transaction'

/** A transaction's spends under allowances granted to its sender, one pair of
 *  lines per allowance: whose address balance pays (the funder) and through
 *  which `Allowance` object. */
export function AllowanceSpends({
  spends,
}: {
  spends: Pick<AllowanceSpend, 'funder' | 'allowance'>[]
}) {
  return (
    <div className="space-y-2 font-mono text-xs">
      {spends.map((s) => (
        <div key={s.allowance} className="flex flex-col gap-1">
          <span className="flex flex-wrap items-center gap-1.5">
            <span className="text-muted">spends funds of</span>
            <AddressLink value={s.funder} />
          </span>
          <span className="flex flex-wrap items-center gap-1.5">
            <span className="text-muted">via allowance</span>
            <LinkedHash value={s.allowance} />
          </span>
        </div>
      ))}
    </div>
  )
}
