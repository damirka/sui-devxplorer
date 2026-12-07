import { useState, type ReactNode } from 'react'
import { Panel, PanelSection } from '@/components/ui/Panel'
import { Pager, usePagedList, type PagedList } from '@/components/ui/Pager'
import { CollapseToggle } from '@/components/ui/CollapseToggle'
import { useNetwork } from '@/context/useNetwork'
import { fetchObjectsByType, type TypeObject } from '@/lib/object'

/**
 * A collapsed, paged objects-of-type list (the `TypeObjects` pattern) for a
 * protocol module's overview. `type` is the defining type — a base type
 * matches every instantiation (a Policy of any currency). Each page carries the
 * objects' Move JSON, so a row can decode its object without a follow-up
 * request; the caller renders the body from the page once it's open. Nothing
 * is fetched until then.
 */
export function TypeObjectsPanel({
  label,
  type,
  children,
}: {
  label: string
  type: string
  children: (list: PagedList<TypeObject>) => ReactNode
}) {
  const { network } = useNetwork()
  const [open, setOpen] = useState(false)
  const list = usePagedList<TypeObject>(
    `${network}|json|${type}`,
    (args, signal) => fetchObjectsByType(network, type, args, signal, { json: true }),
    { enabled: open },
  )
  return (
    <Panel>
      <PanelSection
        label={<CollapseToggle open={open} onToggle={() => setOpen((o) => !o)} label={label} />}
        action={
          open ? (
            list.paged ? (
              <Pager {...list.pagerProps} label="objects" />
            ) : undefined
          ) : (
            <span className="text-muted/60 font-mono text-[0.625rem] tracking-wide">show</span>
          )
        }
      >
        {open && children(list)}
      </PanelSection>
    </Panel>
  )
}
