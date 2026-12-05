import { Badge } from '@/components/ui/Badge'
import { useNetwork } from '@/context/useNetwork'
import { pasEntryFor } from '../registry'
import { parsePasPolicy, pasTypeKind, PAS_TYPE_TAG } from '../types'
import { usePasPackage } from '../usePasPackage'
import { PasAccountLink } from './PasAccountLink'

/**
 * The PAS header tags for an object page: what a well-known id is (`pas
 * namespace`, `pas package`, …), what a PAS-typed object is (`pas account`,
 * `pas policy`, `pas policy cap`), `clawback` on a policy that allows it, and
 * on an address page the way to its PAS Account. Renders nothing for anything
 * else, so the host drops it into its badge row unconditionally.
 */
export function PasTags({
  value,
  type,
  json,
  isPackage = false,
  isAddress = false,
}: {
  value: string
  type: string | null
  json: unknown
  isPackage?: boolean
  /** The page resolved to a plain account address. */
  isAddress?: boolean
}) {
  const { network } = useNetwork()
  const entry = pasEntryFor(network, value)
  const laterVersion = usePasPackage(network, value, isPackage && !entry)
  const kind = pasTypeKind(type)
  const clawback = kind === 'policy' && parsePasPolicy(json)?.clawbackAllowed === true
  return (
    <>
      {entry && <Badge title={entry.title}>{entry.tag}</Badge>}
      {laterVersion && <Badge title="a later version of the PAS package">pas package</Badge>}
      {kind && !entry && <Badge title={PAS_TYPE_TAG[kind].title}>{PAS_TYPE_TAG[kind].tag}</Badge>}
      {clawback && (
        <Badge title="the issuer can claw funds back from any account holding this currency — fixed when the policy was created">
          clawback
        </Badge>
      )}
      {isAddress && <PasAccountLink owner={value} />}
    </>
  )
}
