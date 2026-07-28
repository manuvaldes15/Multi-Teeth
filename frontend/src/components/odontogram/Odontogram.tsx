import { Tooth, type AppliedCondition } from './Tooth'
import { layoutFor } from '../../lib/odontogram'
import type { DentitionType } from '../../lib/clinicalTypes'

export interface ConditionCatalogItem {
  id: string
  name: string
  code: string
  color: string
  applies_to: string
  has_state: boolean
}

interface Props {
  dentition: DentitionType
  teeth: Record<number, AppliedCondition[]>
  selected: number | null
  onSelect: (fdi: number) => void
  legend: ConditionCatalogItem[]
}

export function Odontogram({ dentition, teeth, selected, onSelect, legend }: Props) {
  const layout = layoutFor(dentition)

  const renderRow = (right: number[], left: number[]) => (
    <div className="flex items-start justify-center gap-4 overflow-x-auto py-1">
      <div className="flex">
        {right.map((fdi) => (
          <Tooth key={fdi} fdi={fdi} conditions={teeth[fdi] ?? []} selected={selected === fdi} onClick={() => onSelect(fdi)} />
        ))}
      </div>
      <div className="mt-6 w-px self-stretch bg-white/15" />
      <div className="flex">
        {left.map((fdi) => (
          <Tooth key={fdi} fdi={fdi} conditions={teeth[fdi] ?? []} selected={selected === fdi} onClick={() => onSelect(fdi)} />
        ))}
      </div>
    </div>
  )

  return (
    <div className="rounded-2xl bg-zinc-900 p-5 text-white shadow-soft ring-1 ring-white/10">
      {/* Leyenda */}
      <div className="mb-5">
        <h3 className="mb-2.5 text-sm font-semibold text-zinc-200">Leyenda de estados</h3>
        <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-6">
          {legend.map((c) => (
            <div key={c.id} className="flex items-center gap-2 rounded-lg bg-white/5 px-2.5 py-1.5 text-xs text-zinc-300">
              <span className="h-3.5 w-3.5 shrink-0 rounded" style={{ backgroundColor: c.color }} />
              <span className="truncate">{c.name}</span>
            </div>
          ))}
        </div>
      </div>

      <div className="space-y-2">
        <p className="text-center text-sm font-medium text-zinc-400">Dentadura superior</p>
        {renderRow(layout.upper.right, layout.upper.left)}
        <div className="my-2 h-px bg-white/10" />
        {renderRow(layout.lower.right, layout.lower.left)}
        <p className="text-center text-sm font-medium text-zinc-400">Dentadura inferior</p>
      </div>
    </div>
  )
}
