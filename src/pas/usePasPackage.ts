/**
 * Is this package page a version of the PAS package? The registry holds the
 * original id; any later version is recognised from the on-chain upgrade
 * chain — `fetchPackageVersions`, memoised and shared with the page's
 * Versions panel, so the check adds no request. False for anything else.
 */
import type { Network } from '@/context/network-context'
import { fetchPackageVersions } from '@/lib/object'
import { useAsync } from '@/lib/useAsync'
import { pasDeployment } from './registry'

export function usePasPackage(network: Network, id: string, enabled: boolean): boolean {
  const original = pasDeployment(network)?.packageId ?? null
  const known = original === id
  const { data } = useAsync(
    () => (enabled && original && !known ? fetchPackageVersions(network, id) : Promise.resolve([])),
    [network, id, enabled, original, known],
  )
  return enabled && (known || (!!data && data.some((v) => v.address === original)))
}
