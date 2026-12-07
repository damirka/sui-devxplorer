/**
 * Is the package `id` a version of the package whose original id is
 * `original`? True at once for the original itself; any later version is
 * recognised from the on-chain upgrade chain — `fetchPackageVersions`,
 * memoised and shared with the page's Versions panel, so the check adds no
 * request. False when `enabled` is off or `original` is null.
 */
import type { Network } from '@/context/network-context'
import { fetchPackageVersions } from '@/lib/object'
import { useAsync } from '@/lib/useAsync'

export function usePackageVersionOf(
  network: Network,
  id: string,
  original: string | null,
  enabled: boolean,
): boolean {
  const known = original === id
  const { data } = useAsync(
    () => (enabled && original && !known ? fetchPackageVersions(network, id) : Promise.resolve([])),
    [network, id, enabled, original, known],
  )
  return enabled && (known || (!!data && data.some((v) => v.address === original)))
}
