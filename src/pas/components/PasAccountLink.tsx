import { useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Badge } from '@/components/ui/Badge'
import { useSearchHref } from '@/components/ui/links'
import { useNetwork } from '@/context/useNetwork'
import { cn } from '@/lib/cn'
import { pasAccountExists } from '../accounts'
import { pasAccountId } from '../derive'
import { pasDeployment } from '../registry'

type State = 'idle' | 'checking' | 'none' | 'failed'

/**
 * The address header's way to its PAS Account. The id is derived on render (no
 * request); clicking asks the chain whether that Account exists and opens it,
 * or says there's none. Renders nothing where PAS isn't deployed.
 */
export function PasAccountLink({ owner }: { owner: string }) {
  const { network } = useNetwork()
  const navigate = useNavigate()
  const searchHref = useSearchHref()
  const d = pasDeployment(network)
  const accountId = d ? pasAccountId(d, owner) : null
  const key = `${network}|${accountId}`
  // The state belongs to one account; another owner or network starts idle.
  const [st, setSt] = useState<{ key: string; state: State }>({ key, state: 'idle' })
  const state = st.key === key ? st.state : 'idle'
  // The account on screen, so a lookup that settles after the page moved on
  // (or unmounted) neither navigates nor sets state.
  const live = useRef<string | null>(key)
  useEffect(() => {
    live.current = key
    return () => {
      live.current = null
    }
  }, [key])
  if (!accountId) return null
  const setState = (s: State) => setSt({ key, state: s })

  if (state === 'none') {
    return (
      <Badge tone="muted" title={`no PAS Account exists for this address (it would be ${accountId})`}>
        no pas account
      </Badge>
    )
  }

  const open = () => {
    if (state === 'checking') return
    setState('checking')
    pasAccountExists(network, accountId).then(
      (exists) => {
        if (live.current !== key) return
        if (exists) navigate(searchHref(accountId))
        else setState('none')
      },
      () => {
        if (live.current === key) setState('failed')
      },
    )
  }
  return (
    <button
      type="button"
      onClick={open}
      className={cn('badge badge-muted hover:text-primary cursor-pointer transition-colors', state === 'checking' && 'opacity-60')}
      title={
        state === 'failed'
          ? 'the lookup failed — click to retry'
          : `open this address's PAS Account (${accountId}) — derived from the PAS Namespace; checked on click`
      }
    >
      {state === 'checking' ? 'pas account…' : state === 'failed' ? 'pas account · retry' : 'pas account →'}
    </button>
  )
}
