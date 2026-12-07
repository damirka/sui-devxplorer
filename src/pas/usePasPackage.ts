/**
 * Is this package page a version of the PAS package? The registry holds the
 * original id; any later version is recognised from the on-chain upgrade
 * chain (`usePackageVersionOf`, no extra request). False for anything else.
 */
import type { Network } from '@/context/network-context'
import { usePackageVersionOf } from '@/lib/usePackageVersionOf'
import { pasDeployment } from './registry'

export function usePasPackage(network: Network, id: string, enabled: boolean): boolean {
  return usePackageVersionOf(network, id, pasDeployment(network)?.packageId ?? null, enabled)
}
