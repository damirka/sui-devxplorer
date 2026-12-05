import { Fragment, type ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { AddressLink } from '@/components/ui/AddressLink'
import { Badge } from '@/components/ui/Badge'
import { ErrorText } from '@/components/ui/ErrorText'
import { Field, FieldGrid, Muted } from '@/components/ui/Field'
import { SkeletonLines } from '@/components/ui/Skeleton'
import { DANGER_PRE } from '@/components/ui/codeBlock'
import { LinkedHash, TypeLink, useSearchHref } from '@/components/ui/links'
import { MenuRow } from '@/components/ui/MenuRow'
import { RowIndex } from '@/components/ui/RowIndex'
import { useNetwork } from '@/context/useNetwork'
import { useAsync } from '@/lib/useAsync'
import { netGasUsed } from '@/lib/gas'
import { cn } from '@/lib/cn'
import { truncateMiddle } from '@/lib/search'
import { formatNumber, formatSui, formatTimestamp } from '@/lib/format'
import {
  allowanceSpends,
  commandArguments,
  failedCommandIndex,
  fetchTransaction,
  type MoveFn,
  type SuiTransaction,
  type TxCommand,
} from '@/lib/transaction'
import { AllowanceSpends } from './AllowanceSpends'
// pas: a one-line PAS summary and each command's PAS role.
import { usePasTransaction } from '@/pas/usePasTransaction'
import { PasCommandBadge, PasQuickSummary } from '@/pas/components/PasTransaction'

/**
 * A transaction's quick look — the panel that opens under a row of any
 * transaction list (the live feed, an address's / object's / function's
 * transactions, a checkpoint's): its header fields, the execution error if it
 * failed, and one line per command of its programmable block. Enough to tell
 * what a transaction did without leaving the list; the full view (inputs,
 * argument wiring, changes, events) is one link away. Loaded lazily, only once
 * the row is opened.
 */
export function TransactionQuickLook({ digest }: { digest: string }) {
  const { network } = useNetwork()
  const tx = useAsync((signal) => fetchTransaction(network, digest, signal), [network, digest])
  return (
    <div className="border-line bg-bg border-t px-3 py-4">
      {tx.data ? (
        <TransactionSummary tx={tx.data} />
      ) : tx.loading ? (
        <SkeletonLines count={4} />
      ) : tx.error ? (
        <ErrorText error={tx.error} />
      ) : (
        <Muted>transaction not found.</Muted>
      )}
    </div>
  )
}

/** The transaction's header fields, its execution error if it failed, and its
 *  commands one per line, the one it failed in flagged red as in the full view —
 *  enough to tell what it did without leaving the list; the full view (inputs,
 *  argument wiring, changes, events) is one link away. */
function TransactionSummary({ tx }: { tx: SuiTransaction }) {
  const searchHref = useSearchHref()
  const fx = tx.effects
  const gas = tx.gasInput
  const ptb = tx.kind?.__typename === 'ProgrammableTransaction' ? tx.kind : null
  const used = netGasUsed(fx?.gasEffects?.gasSummary)
  const err = fx?.executionError
  const errorLines = err
    ? [
        err.identifier || null,
        err.abortCode != null ? `abort code ${err.abortCode}` : null,
        err.message || null,
      ].filter((l): l is string => !!l)
    : []
  // The command the PTB aborted in, when the error names one (`Error in 20th
  // command, …`) — the same red flag the full view's script puts on it.
  const failedCommand = fx?.status === 'FAILURE' ? failedCommandIndex(err?.message) : null
  // Funds spent under allowances granted to the sender, and the withdraw inputs
  // carrying them — so the commands they're passed to can be flagged.
  const spends = ptb ? allowanceSpends(ptb.inputs.nodes) : []
  const spendInputs = new Set(spends.flatMap((s) => s.inputs))
  const pas = usePasTransaction(tx)

  return (
    <div className="space-y-5">
      <FieldGrid cols={3}>
        <Field label="digest">
          {tx.digest ? <LinkedHash value={tx.digest} /> : <Muted>—</Muted>}
        </Field>
        <Field label="sender">
          {tx.sender ? <AddressLink value={tx.sender.address} /> : <Muted>—</Muted>}
        </Field>
        <Field label="status">
          <span
            className={cn(
              'font-mono text-sm',
              fx?.status === 'FAILURE'
                ? 'text-danger'
                : fx?.status === 'SUCCESS'
                  ? 'text-secondary'
                  : 'text-muted',
            )}
          >
            {fx?.status?.toLowerCase() ?? '—'}
          </span>
        </Field>
        <Field label="executed">
          <Value>{formatTimestamp(fx?.timestamp)}</Value>
        </Field>
        <Field label="checkpoint">
          <Value>
            {fx?.checkpoint ? `#${formatNumber(fx.checkpoint.sequenceNumber)}` : '—'}
          </Value>
        </Field>
        <Field label="epoch">
          <Value>{fx?.epoch?.epochId ?? '—'}</Value>
        </Field>
        <Field label="gas used">
          <Value>{used == null ? '—' : formatSui(used)}</Value>
        </Field>
        <Field label="gas budget">
          <Value>{gas?.gasBudget ? formatSui(gas.gasBudget) : '—'}</Value>
        </Field>
        <Field label="gas owner">
          {gas?.gasSponsor ? <AddressLink value={gas.gasSponsor.address} /> : <Muted>—</Muted>}
        </Field>
        {spends.length > 0 && (
          <Field label="allowance">
            <AllowanceSpends spends={spends} />
          </Field>
        )}
        {pas && (
          <Field label="pas">
            <PasQuickSummary pas={pas} />
          </Field>
        )}
      </FieldGrid>

      {errorLines.length > 0 && (
        <div>
          <span className="text-danger font-mono text-[0.6875rem] tracking-wide lowercase">
            execution error
          </span>
          <pre className={DANGER_PRE}>
            <code>{errorLines.join('\n')}</code>
          </pre>
        </div>
      )}

      <div className="space-y-3">
        <header className="flex flex-wrap items-center gap-x-3 gap-y-2">
          <span className="panel-label">
            commands
            {ptb
              ? ` · ${ptb.commands.nodes.length}${ptb.commands.pageInfo.hasNextPage ? '+' : ''}`
              : ''}
          </span>
          <span className="rule" />
          {tx.digest && (
            <Link
              to={searchHref(tx.digest)}
              title="open the full transaction"
              className="text-muted hover:text-primary font-mono text-xs transition-colors"
            >
              full transaction ↗
            </Link>
          )}
        </header>
        {ptb ? (
          ptb.commands.nodes.length > 0 ? (
            <ol className="divide-line divide-y font-mono text-xs">
              {ptb.commands.nodes.map((cmd, i) => {
                const failed = i === failedCommand
                const usesAllowance = commandArguments(cmd).some(
                  (a) => a.__typename === 'Input' && spendInputs.has(a.ix),
                )
                return (
                  <MenuRow
                    key={i}
                    wrap
                    className={cn('py-2', failed && 'bg-danger/15')}
                    title={failed ? 'the command the transaction failed in' : undefined}
                  >
                    <RowIndex n={i} className={failed ? 'text-danger' : undefined} />
                    <CommandSummary cmd={cmd} />
                    {usesAllowance && (
                      <Badge title="passes funds withdrawn under an allowance granted to the sender">
                        allowance
                      </Badge>
                    )}
                    <PasCommandBadge role={pas?.roles.get(i)} />
                  </MenuRow>
                )
              })}
            </ol>
          ) : tx.decodeError ? (
            <ErrorText error={`couldn't decode the transaction bytes: ${tx.decodeError}`} />
          ) : (
            <Muted>no commands.</Muted>
          )
        ) : (
          <Muted>
            {tx.kind
              ? `${tx.kind.__typename} — a system transaction, no programmable block.`
              : '—'}
          </Muted>
        )}
      </div>
    </div>
  )
}

function Value({ children }: { children: ReactNode }) {
  return <span className="text-text tabular-nums">{children}</span>
}

/** One command on one line: a Move call's target (package → module → function,
 *  each linked, plus its concrete type arguments), or a builtin's name with a
 *  note of what it operates on. Argument wiring is left to the full view. */
function CommandSummary({ cmd }: { cmd: TxCommand }) {
  switch (cmd.__typename) {
    case 'MoveCallCommand':
      return <MoveCallTarget fn={cmd.function} typeArguments={cmd.typeArguments} />
    case 'SplitCoinsCommand':
      return <Builtin name="split_coins" note={plural(cmd.amounts.length, 'amount')} />
    case 'MergeCoinsCommand':
      return <Builtin name="merge_coins" note={plural(cmd.coins.length, 'source')} />
    case 'TransferObjectsCommand':
      return <Builtin name="transfer_objects" note={plural(cmd.inputs.length, 'object')} />
    case 'MakeMoveVecCommand':
      return (
        <Builtin name="make_move_vec" note={plural(cmd.elements.length, 'element')}>
          {cmd.type && (
            <span className="text-muted">
              &lt;
              <TypeLink type={cmd.type.repr} />
              &gt;
            </span>
          )}
        </Builtin>
      )
    case 'PublishCommand':
      return (
        <Builtin
          name="publish"
          note={`${plural(cmd.modules.length, 'module')}, ${plural(cmd.dependencies.length, 'dependency', 'dependencies')}`}
        />
      )
    case 'UpgradeCommand':
      return (
        <Builtin name="upgrade" note={plural(cmd.modules.length, 'module')}>
          <PkgLink address={cmd.currentPackage} />
        </Builtin>
      )
  }
}

function plural(n: number, one: string, many = `${one}s`): string {
  return `${n} ${n === 1 ? one : many}`
}

/** A builtin (non-Move-call) command: its name, an optional operand, a note. */
function Builtin({
  name,
  note,
  children,
}: {
  name: string
  note: string
  children?: ReactNode
}) {
  return (
    <span className="inline-flex min-w-0 flex-wrap items-center gap-x-2">
      <span className="text-primary">{name}</span>
      {children}
      <span className="text-muted">{note}</span>
    </span>
  )
}

/** `pkg::module::function<T…>` — the package links to its page, the function to
 *  its definition there; type arguments are clickable types. */
function MoveCallTarget({ fn, typeArguments }: { fn: MoveFn | null; typeArguments: string[] }) {
  const searchHref = useSearchHref()
  if (!fn) return <span className="text-danger">unknown_function</span>
  const pkg = fn.module.package.address
  const target = `${pkg}::${fn.module.name}::${fn.name}`
  return (
    <span className="hash min-w-0 break-all">
      <PkgLink address={pkg} />
      <span className="text-muted">::{fn.module.name}::</span>
      <Link to={searchHref(target)} title={target} className="text-primary hover:underline">
        {fn.name}
      </Link>
      {typeArguments.length > 0 && (
        <span className="text-muted">
          &lt;
          {typeArguments.map((t, i) => (
            <Fragment key={i}>
              {i > 0 && ', '}
              <TypeLink type={t} />
            </Fragment>
          ))}
          &gt;
        </span>
      )}
    </span>
  )
}

/** A truncated, linked package address (no copy button — kept inline-light). */
function PkgLink({ address }: { address: string }) {
  const searchHref = useSearchHref()
  return (
    <Link
      to={searchHref(address)}
      title={address}
      className="text-text hover:text-primary hover:underline"
    >
      {truncateMiddle(address)}
    </Link>
  )
}
