import type { ReactNode } from 'react'
import { useNetwork } from '@/context/useNetwork'
import { pasDeployment } from '../registry'
import { parsePasAccount, parsePasPolicy, pasCoinType, pasTypeOf } from '../types'
import { usePasPackage } from '../usePasPackage'
import { PasAccountNote, PasPolicyCapNote, PasPolicyNote } from './PasObjectNotes'
import { PasOverview } from './PasOverview'

/**
 * The one PAS slot under an object header. Picks the callout for the page —
 * the overview (with the network-wide Policy / Account lists) on the Namespace
 * and on any version of the package, a line on Templates, or a decoded
 * Account / Policy / PolicyCap — from the type and contents the page already
 * loaded. Renders nothing for anything else, so the host mounts it
 * unconditionally.
 */
export function PasNote({
  value,
  type,
  json,
  isPackage = false,
}: {
  value: string
  /** The object's Move type repr, when loaded. */
  type: string | null
  /** Its Move contents, when loaded. */
  json: unknown
  isPackage?: boolean
}) {
  const { network } = useNetwork()
  const d = pasDeployment(network)
  const isPas = usePasPackage(network, value, isPackage)
  const t = pasTypeOf(type)
  let note: ReactNode = null
  if (d && (value === d.namespaceId || isPas)) note = <PasOverview value={value} deployment={d} />
  else if (d && value === d.templatesId) note = <PasOverview value={value} deployment={d} lists={false} />
  else if (t?.kind === 'account') {
    const account = parsePasAccount(json)
    note = account && <PasAccountNote account={account} />
  } else if (t?.kind === 'policy') {
    const policy = parsePasPolicy(json)
    note = policy && <PasPolicyNote id={value} coinType={pasCoinType(type)} policy={policy} deployment={t.deployment} />
  } else if (t?.kind === 'policyCap') {
    note = <PasPolicyCapNote id={value} coinType={pasCoinType(type)} deployment={t.deployment} />
  }
  return note ? <div className="mb-6">{note}</div> : null
}
