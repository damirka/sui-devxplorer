/**
 * A transaction read in PAS terms, from what the transaction fetch already
 * holds — commands with their resolved signatures, decoded pure inputs, the
 * resolved types of object inputs, events — so it costs no request:
 *
 *   roles     which commands call the PAS package (`pas`), which non-PAS calls
 *             take a PAS `Request` between the call that opens it and its
 *             `resolve*` (`approval` — the issuer's approval), and which take
 *             the sender's `Auth` (`auth`)
 *   actions   sends, unlocks, clawbacks, account creation, policy setup
 *
 * Fund movements are read from the PAS events (mainnet emits
 * `events::FundsSent` / `FundsUnlocked` / `FundsClawback`; the testnet package
 * has no events module) when all of them are loaded or the commands show none,
 * else from the commands: the `u64` amount and `address` arguments, the coin
 * type argument. An Account passed as
 * an object input carries only its type, so its owner is found by deriving the
 * Account id of every address the transaction names (the sender, pure address
 * inputs, owners of accounts it creates) and matching; when none matches, the
 * Account itself is the party.
 *
 * Only the active network's deployment counts; elsewhere (devnet, a custom
 * endpoint) every transaction reads as non-PAS.
 */
import { normalizeSuiAddress } from '@mysten/sui/utils'
import type { Network } from '@/context/network-context'
import type { EventNode, SuiTransaction, TxArgument, TxCommand, TxInput } from '@/lib/transaction'
import { pasAccountId } from './derive'
import { pasDeployment, type PasDeployment } from './registry'
import { balanceCoinType } from './types'

/** One side of a PAS movement. */
export interface PasParty {
  /** The owner's address, when the transaction shows it. */
  address: string | null
  /** The owner's Account id — derived from the address, or the Account the
   *  command was passed. */
  account: string | null
}

export type PasAction =
  | { kind: 'send'; coinType: string | null; amount: string | null; from: PasParty; to: PasParty }
  | { kind: 'unlock' | 'clawback'; coinType: string | null; amount: string | null; owner: PasParty }
  /** `account::create` / `create_and_share`. */
  | { kind: 'account'; owner: string | null }
  /** `policy::new_for_currency`. */
  | { kind: 'policy'; coinType: string | null; clawbackAllowed: boolean | null }
  /** `policy::set_required_approval` (`removed: false`) / `remove_action_approval`. */
  | { kind: 'approval'; coinType: string | null; action: string | null; witness: string | null; removed: boolean }
  /** The sender's `Auth` (from `account::new_auth`) passed to a non-PAS call. */
  | { kind: 'auth'; target: string }

export type PasCommandRole = 'pas' | 'approval' | 'auth'

export interface PasTx {
  deployment: PasDeployment
  actions: PasAction[]
  /** Command index → its PAS role; commands with none are absent. */
  roles: Map<number, PasCommandRole>
  /** The PAS functions called (`module::function`), unique, in order. */
  calls: string[]
  /** Every coin type the actions name — for one metadata lookup. */
  coinTypes: string[]
}

/** The PAS package's public functions. A call to one of these on a package
 *  other than the original id is a later version of PAS when its signature
 *  still names the original's types (`pasCall`). */
const PAS_FUNCTIONS: ReadonlySet<string> = new Set([
  'account::create',
  'account::create_and_share',
  'account::share',
  'account::new_auth',
  'account::new_auth_as_object',
  'account::deposit_balance',
  'account::send_balance',
  'account::unsafe_send_balance',
  'account::unlock_balance',
  'account::clawback_balance',
  'account::owner',
  'account::sync_versioning',
  'send_funds::resolve_balance',
  'unlock_funds::resolve',
  'unlock_funds::resolve_unrestricted_balance',
  'clawback_funds::resolve',
  'policy::new_for_currency',
  'policy::set_required_approval',
  'policy::remove_action_approval',
  'policy::share',
  'policy::sync_versioning',
])

/** The calls that open a hot-potato `Request` the issuer must approve. */
const REQUEST_OPENERS: ReadonlySet<string> = new Set([
  'account::send_balance',
  'account::unsafe_send_balance',
  'account::unlock_balance',
  'account::clawback_balance',
])

const sameId = (a: string, b: string) => {
  try {
    return normalizeSuiAddress(a) === normalizeSuiAddress(b)
  } catch {
    return false
  }
}

/** `module::function` when the command calls the PAS package of `d`, else null. */
function pasCall(cmd: TxCommand, d: PasDeployment): string | null {
  if (cmd.__typename !== 'MoveCallCommand' || !cmd.function) return null
  const fn = cmd.function
  const name = `${fn.module.name}::${fn.name}`
  if (sameId(fn.module.package.address, d.packageId)) return name
  if (!PAS_FUNCTIONS.has(name)) return null
  const own = `${d.packageId}::${fn.module.name}::`
  return [...fn.parameters, ...fn.return].some((t) => t.repr.includes(own)) ? name : null
}

const EVENT = /^(0x[0-9a-f]{64})::events::(FundsSent|FundsUnlocked|FundsClawback)<0x0*2::balance::Balance<(.+)>>$/

/** A PAS funds event decoded to the action it records, or null. */
export function pasEventAction(d: PasDeployment, e: EventNode): Extract<PasAction, { kind: 'send' | 'unlock' | 'clawback' }> | null {
  const repr = e.contents?.type.repr
  if (!repr?.startsWith(d.packageId)) return null
  const m = EVENT.exec(repr)
  if (!m || m[1] !== d.packageId) return null
  const j = (e.contents?.json ?? {}) as Record<string, unknown>
  const coinType = m[3]
  const amount = u64(j.amount)
  if (m[2] === 'FundsSent') {
    return { kind: 'send', coinType, amount, from: addressParty(d, str(j.sender)), to: addressParty(d, str(j.recipient)) }
  }
  return { kind: m[2] === 'FundsUnlocked' ? 'unlock' : 'clawback', coinType, amount, owner: addressParty(d, str(j.owner)) }
}

const str = (v: unknown): string | null => (typeof v === 'string' && /^0x[0-9a-fA-F]+$/.test(v) ? v : null)
const u64 = (v: unknown): string | null =>
  typeof v === 'string' && /^\d+$/.test(v) ? v : typeof v === 'number' ? String(v) : null

function addressParty(d: PasDeployment, address: string | null): PasParty {
  return { address, account: address ? pasAccountId(d, address) : null }
}

const isFunds = (a: PasAction) => a.kind === 'send' || a.kind === 'unlock' || a.kind === 'clawback'

/**
 * The transaction in PAS terms, or null when it neither calls the network's
 * PAS package nor carries a PAS event — the cheap answer for everything else.
 */
export function pasTransaction(network: Network, tx: SuiTransaction | null): PasTx | null {
  const d = tx && pasDeployment(network)
  if (!d || !tx) return null
  const ptb = tx.kind?.__typename === 'ProgrammableTransaction' ? tx.kind : null
  const commands = ptb?.commands.nodes ?? []
  const inputs = ptb?.inputs.nodes ?? []
  const events = tx.effects?.events.nodes ?? []

  const callNames = commands.map((c) => pasCall(c, d))
  const eventActions = events.flatMap((e) => pasEventAction(d, e) ?? [])
  if (!callNames.some(Boolean) && eventActions.length === 0) return null

  const roles = new Map<number, PasCommandRole>()
  callNames.forEach((name, i) => name && roles.set(i, 'pas'))

  const pureAt = (arg: TxArgument | undefined): unknown => {
    if (arg?.__typename !== 'Input') return undefined
    const inp = inputs[arg.ix]
    return inp?.__typename === 'MoveValue' ? inp.json : undefined
  }

  // Owners of the accounts created here, by the creating command.
  const created = new Map<number, string | null>()
  callNames.forEach((name, i) => {
    const cmd = commands[i]
    if ((name === 'account::create' || name === 'account::create_and_share') && cmd.__typename === 'MoveCallCommand') {
      created.set(i, str(pureAt(cmd.arguments[1])))
    }
  })

  // Every address the transaction names, by the Account id it derives.
  const byAccount = new Map<string, string>()
  const candidate = (a: string | null | undefined) => {
    if (!a) return
    const id = pasAccountId(d, a)
    if (id && !byAccount.has(id)) byAccount.set(id, a)
  }
  candidate(tx.sender?.address)
  for (const inp of inputs) if (inp.__typename === 'MoveValue' && inp.type.repr === 'address') candidate(str(inp.json))
  for (const owner of created.values()) candidate(owner)

  const accountParty = (arg: TxArgument | undefined): PasParty => {
    if (arg?.__typename === 'Input') {
      const id = objectInputId(inputs[arg.ix])
      if (!id) return { address: null, account: null }
      const account = normalizeSuiAddress(id)
      return { address: byAccount.get(account) ?? null, account }
    }
    if (arg?.__typename === 'TxResult' && created.has(arg.cmd)) return addressParty(d, created.get(arg.cmd) ?? null)
    return { address: null, account: null }
  }

  const actions: PasAction[] = []
  commands.forEach((cmd, i) => {
    const name = callNames[i]
    if (!name || cmd.__typename !== 'MoveCallCommand') return
    const args = cmd.arguments
    const t0 = cmd.typeArguments[0] ?? null

    // The non-PAS calls fed by this one's result: the issuer's approval of a
    // request, or whatever is handed the sender's Auth.
    if (REQUEST_OPENERS.has(name) || name === 'account::new_auth') {
      const role: PasCommandRole = name === 'account::new_auth' ? 'auth' : 'approval'
      for (let k = i + 1; k < commands.length; k++) {
        const next = commands[k]
        if (next.__typename !== 'MoveCallCommand' || callNames[k] || !next.function) continue
        if (!next.arguments.some((a) => a.__typename === 'TxResult' && a.cmd === i)) continue
        roles.set(k, role)
        if (role === 'auth') {
          const f = next.function
          actions.push({ kind: 'auth', target: `${f.module.package.address}::${f.module.name}::${f.name}` })
        }
      }
    }

    switch (name) {
      case 'account::send_balance':
        actions.push({ kind: 'send', coinType: t0, amount: u64(pureAt(args[3])), from: accountParty(args[0]), to: accountParty(args[2]) })
        break
      case 'account::unsafe_send_balance':
        actions.push({ kind: 'send', coinType: t0, amount: u64(pureAt(args[3])), from: accountParty(args[0]), to: addressParty(d, str(pureAt(args[2]))) })
        break
      case 'account::unlock_balance':
        actions.push({ kind: 'unlock', coinType: t0, amount: u64(pureAt(args[2])), owner: accountParty(args[0]) })
        break
      case 'account::clawback_balance':
        actions.push({ kind: 'clawback', coinType: t0, amount: u64(pureAt(args[1])), owner: accountParty(args[0]) })
        break
      case 'account::create':
      case 'account::create_and_share':
        actions.push({ kind: 'account', owner: created.get(i) ?? null })
        break
      case 'policy::new_for_currency': {
        const flag = pureAt(args[2])
        actions.push({ kind: 'policy', coinType: t0, clawbackAllowed: typeof flag === 'boolean' ? flag : null })
        break
      }
      case 'policy::set_required_approval':
      case 'policy::remove_action_approval': {
        const action = pureAt(args[2])
        actions.push({
          kind: 'approval',
          coinType: balanceCoinType(t0),
          action: typeof action === 'string' ? action : null,
          witness: name === 'policy::set_required_approval' ? (cmd.typeArguments[1] ?? null) : null,
          removed: name === 'policy::remove_action_approval',
        })
        break
      }
    }
  })

  // Events replace the fund movements read from the commands — they carry the
  // owners' addresses — at the place the first one stood. A list cut off at a
  // page (the quick look's) would drop some, so it's used only when the
  // commands show no movement (a PAS call made from another package).
  let merged = actions
  const first = actions.findIndex(isFunds)
  if (eventActions.length > 0 && (first === -1 || !tx.effects?.events.pageInfo.hasNextPage)) {
    const rest = actions.filter((a) => !isFunds(a))
    const at = first === -1 ? rest.length : first
    merged = [...rest.slice(0, at), ...eventActions, ...rest.slice(at)]
  }

  const coinTypes = [
    ...new Set(merged.flatMap((a) => ('coinType' in a && a.coinType ? [a.coinType] : []))),
  ]
  const calls = [...new Set(callNames.filter((n): n is string => !!n))]
  return { deployment: d, actions: merged, roles, calls, coinTypes }
}

function objectInputId(inp: TxInput | undefined): string | null {
  switch (inp?.__typename) {
    case 'OwnedOrImmutable':
    case 'Receiving':
      return inp.object.address
    case 'SharedInput':
      return inp.address
    default:
      return null
  }
}
