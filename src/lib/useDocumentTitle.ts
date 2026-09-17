import { useEffect, useLayoutEffect } from 'react'
import { useNetwork } from '@/context/useNetwork'
import { detectSearchKind, KIND_META, type SearchKind } from './search'
import { formatIdentifier } from './format'

/** Landing-page title — must match the static `<title>` in `index.html`, which
 *  is what crawlers and link previews see before JavaScript runs. */
export const SITE_TITLE = 'DevXplorer — Sui explorer for developers'

/**
 * The tab title of a result: `<kind> <id> · <network> · DevXplorer`
 * (`tx 5Gh…xYz · mainnet · DevXplorer`), so a row of open tabs or a browser
 * history search tells the pages apart. The dashboards carry no id. A bare
 * package id reads `package` — `KIND_META`'s `move` tag is for `::` paths.
 */
export function resultTitle(kind: SearchKind, value: string, network: string): string {
  const tag =
    kind === 'unknown'
      ? 'not found'
      : kind === 'package' && !value.includes('::')
        ? 'package'
        : KIND_META[kind].tag
  const id =
    kind === 'checkpoints' || kind === 'validators' ? '' : ` ${formatIdentifier(value)}`
  return `${tag}${id} · ${network} · DevXplorer`
}

/**
 * Tab / history / bookmark title for the current route. The landing page keeps
 * the site title; a result page gets `resultTitle` for the search string's
 * *static* classification — which can only guess: an account address and an
 * object id share a shape, and a bare id may turn out to be a package. The
 * view's `ResultHeader` then refines it with what it resolved
 * (`useResultTitle`).
 *
 * A layout effect, deliberately: React runs every layout effect of a commit
 * before any passive effect, so this guess always lands *before* the header's
 * refinement — never over it — even when both fire in the same commit.
 */
export function useDocumentTitle(search: string) {
  const { network } = useNetwork()
  useLayoutEffect(() => {
    if (!search) {
      document.title = SITE_TITLE
      return
    }
    const { kind, value } = detectSearchKind(search)
    document.title = resultTitle(kind, value, network)
  }, [search, network])
}

/**
 * Set the tab title from what a result view *resolved* the search to — the
 * kind its `ResultHeader` shows, and the id or the name it was reached by —
 * over the static guess `useDocumentTitle` made from the search string alone.
 */
export function useResultTitle(kind: SearchKind, value: string) {
  const { network } = useNetwork()
  useEffect(() => {
    document.title = resultTitle(kind, value, network)
  }, [kind, value, network])
}
