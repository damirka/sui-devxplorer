import { Badge } from '@/components/ui/Badge'
import { useNetwork } from '@/context/useNetwork'
import { HASHI_BTC_SUFFIX, hashiDeployment } from '../registry'

/**
 * The Hashi header tags for a `package::module::Type` page: `hashi` on any
 * path into the Hashi package, plus `hbtc` on the hBTC coin type. Renders
 * nothing for other packages.
 */
export function HashiPathTags({
  packageId,
  module,
  name,
}: {
  packageId: string
  module?: string
  name?: string
}) {
  const { network } = useNetwork()
  if (hashiDeployment(network)?.packageId !== packageId) return null
  const isBtc = module != null && name != null && `::${module}::${name}` === HASHI_BTC_SUFFIX
  return (
    <>
      <Badge title="part of the Hashi package — native BTC on Sui">hashi</Badge>
      {isBtc && <Badge title="hBTC — the coin Hashi mints for the BTC it holds">hbtc</Badge>}
    </>
  )
}
