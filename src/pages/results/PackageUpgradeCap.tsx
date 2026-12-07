import { Panel, PanelSection } from '@/components/ui/Panel'
import { Field, Muted } from '@/components/ui/Field'
import { LinkedHash } from '@/components/ui/links'
import { Skeleton } from '@/components/ui/Skeleton'
import { useNetwork } from '@/context/useNetwork'
import { useAsync } from '@/lib/useAsync'
import { fetchPackageUpgradeCap, describeOwner } from '@/lib/object'
import { fetchObjectRemovalTx, fetchTxObjectStates } from '@/lib/transaction'
import { findUpgradeCapWrapper, policyLabel, type UpgradeCapWrapper } from '@/lib/upgradeCap'

/**
 * Who can upgrade this package — its `0x2::package::UpgradeCap` and the account
 * that currently holds it. The cap is found via the package's publish tx (see
 * `fetchPackageUpgradeCap`); its owner is read live, since it's usually
 * transferred away from the original publisher. Renders nothing for packages
 * with no discoverable cap (e.g. system packages). A cap that's no longer a
 * live object was either burned (the package is immutable for good) or
 * wrapped inside a governing object (upgrades go through it — a DAO, a quorum
 * vote). Two ways to tell: the removal probe, while the removing tx is still
 * in the index; and, past that, the upgrade evidence — a package upgraded
 * since the cap's last stored state can only have been upgraded from inside a
 * wrapper (`wrappedProof`). Only a gone cap with no upgrade since is left open.
 * A wrapped cap is named by the object holding it: the changed object whose
 * contents, after the removing transaction (or the latest upgrade, for
 * `wrappedProof`), hold the cap struct.
 */
export function PackageUpgradeCap({ packageId }: { packageId: string }) {
  const { network } = useNetwork()
  const { data, loading } = useAsync(
    (signal) => fetchPackageUpgradeCap(network, packageId, signal),
    [network, packageId],
  )
  // For a gone cap without upgrade evidence: ask the removing tx (if indexed),
  // with its changed objects' contents, to find the wrapper in the same request.
  const goneCapId = data && !data.exists && !data.wrappedProof ? data.capId : null
  const removal = useAsync(
    async (signal) => {
      if (!goneCapId) return null
      const r = await fetchObjectRemovalTx(network, goneCapId, signal, { contents: true })
      if (!r) return null
      const wrapper = r.deleted ? null : findUpgradeCapWrapper(r.objects ?? [], goneCapId)
      return { digest: r.digest, deleted: r.deleted, wrapper }
    },
    [network, goneCapId],
  )
  // With upgrade evidence: the latest upgrade went through the wrapper, so it's
  // among that transaction's changed objects.
  const proofCapId = data && !data.exists ? data.capId : null
  const proofDigest = data?.wrappedProof?.digest ?? null
  const proofWrapper = useAsync(
    async (signal) =>
      proofCapId && proofDigest
        ? findUpgradeCapWrapper(await fetchTxObjectStates(network, proofDigest, signal), proofCapId)
        : null,
    [network, proofCapId, proofDigest],
  )

  if (loading) {
    return (
      <Panel>
        <PanelSection label="Upgrade authority">
          <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center sm:gap-x-10 sm:gap-y-3">
            <Field inline label="UpgradeCap">
              <Skeleton className="h-5 w-28" />
            </Field>
            <Field inline label="Owner">
              <Skeleton className="h-5 w-64 max-w-full" />
            </Field>
          </div>
        </PanelSection>
      </Panel>
    )
  }

  // No cap to show (system/genesis package, or unmatched) — stay out of the way.
  if (!data) return null

  const owner = data.exists ? describeOwner(data.owner) : null

  return (
    <Panel>
      <PanelSection label="Upgrade authority">
        <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center sm:gap-x-10 sm:gap-y-3">
          <Field inline label="UpgradeCap">
            <LinkedHash value={data.capId} />
          </Field>

          <Field inline label="Owner">
            {!data.exists ? (
              <span className="font-mono text-sm">
                {data.wrappedProof ? (
                  proofWrapper.loading ? (
                    <Skeleton className="h-5 w-64 max-w-full" />
                  ) : proofWrapper.data ? (
                    <span className="inline-flex flex-wrap items-center gap-x-1.5">
                      <WrappedIn
                        wrapper={proofWrapper.data}
                        title={`the package was upgraded from v${data.wrappedProof.from} to v${data.wrappedProof.to} after the cap was last seen as a standalone object — this object held the cap in the v${data.wrappedProof.to} upgrade`}
                      />
                    </span>
                  ) : (
                    <span
                      title={`the package was upgraded from v${data.wrappedProof.from} to v${data.wrappedProof.to} after the cap was last seen as a standalone object — upgrades need the cap, so they went through the object it's wrapped in`}
                    >
                      wrapped — another object holds the upgrade right
                    </span>
                  )
                ) : removal.loading ? (
                  <Skeleton className="h-5 w-64 max-w-full" />
                ) : removal.data?.deleted ? (
                  'burned — package is immutable'
                ) : removal.data ? (
                  <span className="inline-flex flex-wrap items-center gap-x-1.5">
                    {removal.data.wrapper ? (
                      <WrappedIn
                        wrapper={removal.data.wrapper}
                        title="the cap was wrapped into this object — upgrades go through it"
                      />
                    ) : (
                      'wrapped — another object holds the upgrade right'
                    )}
                    <span
                      className="inline-flex items-center gap-x-1.5 whitespace-nowrap"
                      title="the transaction that wrapped the cap"
                    >
                      <span className="text-muted">·</span>
                      <LinkedHash value={removal.data.digest} />
                    </span>
                  </span>
                ) : (
                  <span
                    title="the cap is no longer a live object: either deleted (burned — the package is immutable) or wrapped inside a governing object. the removing transaction has aged out of the index and the package hasn't been upgraded since, so chain data can't tell which"
                  >
                    deleted or wrapped
                  </span>
                )}
              </span>
            ) : owner?.address ? (
              <span className="flex items-center gap-2">
                <span className="text-muted text-xs">{owner.kind}</span>
                <LinkedHash value={owner.address} />
              </span>
            ) : (
              <span className="font-mono text-sm">{owner?.kind ?? '—'}</span>
            )}
          </Field>

          {data.exists && (
            <Field inline label="Policy">
              {data.policy != null ? (
                <span className="font-mono text-sm">
                  {policyLabel(data.policy)}{' '}
                  <span className="text-muted">({data.policy})</span>
                </span>
              ) : (
                <Muted>—</Muted>
              )}
            </Field>
          )}
        </div>
      </PanelSection>
    </Panel>
  )
}

/** `wrapped in <object>` — the object holding the cap. A cap held in a
 *  dynamic field names the field's parent; the field id is in the title.
 *  Rendered as siblings, for the caller's inline flex row. */
function WrappedIn({ wrapper, title }: { wrapper: UpgradeCapWrapper; title: string }) {
  return (
    <>
      <span
        title={wrapper.field ? `${title}; it sits in dynamic field ${wrapper.field}` : title}
      >
        wrapped in
      </span>
      <LinkedHash value={wrapper.address} />
    </>
  )
}
