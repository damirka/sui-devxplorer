import { AddressLink } from '@/components/ui/AddressLink'
import { LinkedHash, TypeLink } from '@/components/ui/links'
import { pasPolicyCapId, pasPolicyId } from '../derive'
import type { PasDeployment } from '../registry'
import { PAS_ACTIONS, type PasAccount, type PasPolicy } from '../types'
import { Label, PasCurrency, PasStrip, Row } from './Strip'

/** The strip on a PAS Account: its owner, its namespace, and where its funds are. */
export function PasAccountNote({ account }: { account: PasAccount }) {
  return (
    <PasStrip>
      <Row>
        <Label>owner</Label>
        <AddressLink value={account.owner} />
        <span className="text-muted">— an address, or an object that authorizes as one</span>
      </Row>
      {account.namespaceId && (
        <Row>
          <Label>namespace</Label>
          <LinkedHash value={account.namespaceId} />
        </Row>
      )}
      <BlockedVersions versions={account.blockedVersions} />
      <p className="text-muted col-span-2 leading-relaxed">
        Funds sit on this object's own address as address balances (the Balances panel below). Moving them
        out takes the approvals the currency's policy sets.
      </p>
    </PasStrip>
  )
}

/**
 * The strip on a PAS Policy: the currency, whether clawback exists, the
 * PolicyCap (its id derived from the policy's), and the approvals table —
 * the three known actions in a fixed order, then any others the policy holds.
 */
export function PasPolicyNote({
  id,
  coinType,
  policy,
  deployment,
}: {
  id: string
  coinType: string | null
  policy: PasPolicy
  deployment: PasDeployment
}) {
  const capId = pasPolicyCapId(deployment, id)
  const byAction = new Map(policy.approvals.map((a) => [a.action, a.witnesses]))
  const actions = [
    ...PAS_ACTIONS,
    ...policy.approvals.map((a) => a.action).filter((a) => !(PAS_ACTIONS as readonly string[]).includes(a)),
  ]
  return (
    <PasStrip>
      {coinType && (
        <Row>
          <Label>currency</Label>
          <PasCurrency coinType={coinType} />
        </Row>
      )}
      <Row>
        <Label>clawback</Label>
        <span className="text-text">{policy.clawbackAllowed ? 'allowed' : 'not allowed'}</span>
        <span className="text-muted">(fixed at creation)</span>
      </Row>
      {capId && (
        <Row>
          <Label>policy cap</Label>
          <LinkedHash value={capId} />
        </Row>
      )}
      <BlockedVersions versions={policy.blockedVersions} />
      {/* The table spans the strip's full width, out of the rows' icon indent. */}
      <ul className="divide-line border-line col-span-2 mt-2 -ml-[21px] divide-y border">
        {actions.map((action) => {
          const witnesses = byAction.get(action) ?? []
          const disabled = action === 'clawback_funds' && !policy.clawbackAllowed
          return (
            <li key={action} className="flex flex-col gap-1 px-3 py-2.5 sm:flex-row sm:gap-4">
              <span className="text-primary sm:w-32 sm:shrink-0">{action}</span>
              <span className="flex min-w-0 flex-col gap-1">
                {witnesses.length > 0 ? (
                  witnesses.map((w) => <TypeLink key={w} type={w} />)
                ) : (
                  <span className="text-muted">{disabled ? 'disabled — this policy has no clawback' : 'no approval set'}</span>
                )}
              </span>
            </li>
          )
        })}
      </ul>
    </PasStrip>
  )
}

/** The strip on a PAS PolicyCap: the currency and its Policy. The policy id
 *  is derived from the coin type, and shown only when deriving the cap back
 *  from it lands on this cap. */
export function PasPolicyCapNote({
  id,
  coinType,
  deployment,
}: {
  id: string
  coinType: string | null
  deployment: PasDeployment
}) {
  const policyId = coinType ? pasPolicyId(deployment, coinType) : null
  const linked = policyId && pasPolicyCapId(deployment, policyId) === id ? policyId : null
  return (
    <PasStrip>
      {coinType && (
        <Row>
          <Label>currency</Label>
          <PasCurrency coinType={coinType} />
        </Row>
      )}
      <Row>
        <Label>policy</Label>
        {linked ? <LinkedHash value={linked} /> : <span className="text-muted">—</span>}
      </Row>
      <p className="text-muted col-span-2 leading-relaxed">
        The issuer's handle on that policy: whoever holds it sets which approvals each action needs.
      </p>
    </PasStrip>
  )
}

function BlockedVersions({ versions }: { versions: number[] }) {
  if (versions.length === 0) return null
  return (
    <Row>
      <Label>blocked versions</Label>
      <span className="text-text">{versions.map((v) => `v${v}`).join(', ')}</span>
      <span className="text-muted">— calls through these PAS package versions are refused</span>
    </Row>
  )
}
