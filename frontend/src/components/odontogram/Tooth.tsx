import { toothType, isUpper } from '../../lib/odontogram'

export interface AppliedCondition {
  id: string
  condition: { id: string; name: string; code: string; color: string; applies_to: string }
  surface: { id: string; code: string; name: string } | null
  state: { id: string; code: string; name: string; color: string | null } | null
  notes: string | null
}

interface Props {
  fdi: number
  conditions: AppliedCondition[]
  selected: boolean
  onClick: () => void
}

// Paths dibujados en orientación "superior" (raíces arriba, corona abajo), viewBox 0 0 40 58.
function shapeFor(type: string): { root: string; crown: string } {
  switch (type) {
    case 'molar':
      return {
        root: 'M9 10 C8 3 14 3 14 9 L14 28 L10 28 Z M18 7 C18 1 23 1 23 7 L24 28 L17 28 Z M31 10 C32 3 26 3 27 9 L29 28 L26 28 Z',
        crown: 'M8 27 L32 27 L32 45 C32 50 29 52 26 50 C23 53 22 49 20 51 C18 49 17 53 14 50 C11 52 8 50 8 45 Z',
      }
    case 'premolar':
      return {
        root: 'M15 5 C15 1 25 1 25 5 L23 28 L17 28 Z',
        crown: 'M11 27 L29 27 L29 44 C29 49 26 51 23 49 C21 47 19 47 17 49 C14 51 11 49 11 44 Z',
      }
    case 'canine':
      return {
        root: 'M15 2 C15 -1 25 -1 25 2 L23 28 L17 28 Z',
        crown: 'M13 27 L27 27 L26 44 C26 51 20 57 20 57 C20 57 14 51 14 44 Z',
      }
    default: // incisor
      return {
        root: 'M16 4 C16 1 24 1 24 4 L23 28 L17 28 Z',
        crown: 'M12 27 L28 27 L27 47 C27 53 24 55 20 55 C16 55 13 53 13 47 Z',
      }
  }
}

export function Tooth({ fdi, conditions, selected, onClick }: Props) {
  const type = toothType(fdi)
  const upper = isUpper(fdi)
  const { root, crown } = shapeFor(type)

  const missing = conditions.some((c) => c.condition.code === 'faltante')
  // Color de corona: condición de diente completo; si no, primera de superficie.
  const wholeTooth = conditions.find((c) => c.condition.applies_to === 'tooth' && c.condition.code !== 'faltante')
  const surfaceCond = conditions.find((c) => c.condition.applies_to !== 'tooth')
  const crownColor = wholeTooth?.condition.color ?? (surfaceCond ? '#ffffff' : '#ffffff')
  const dotColor = conditions.length === 0 ? '#22c55e' : (wholeTooth?.condition.color ?? surfaceCond?.condition.color ?? '#22c55e')

  const numberEl = (
    <span className={`text-[11px] font-medium tabular-nums ${selected ? 'text-white' : 'text-zinc-400'}`}>{fdi}</span>
  )
  const dot = <span className="h-2 w-2 rounded-full" style={{ backgroundColor: dotColor }} />

  return (
    <button
      onClick={onClick}
      title={`Diente ${fdi}`}
      className={`flex flex-col items-center gap-1 rounded-lg px-1 py-1.5 transition-colors ${
        selected ? 'bg-accent/30 ring-1 ring-accent' : 'hover:bg-white/5'
      }`}
      style={{ width: 46 }}
    >
      {upper && numberEl}
      {upper && dot}
      <svg width="40" height="58" viewBox="0 0 40 58" className={missing ? 'opacity-25' : ''}
        style={{ transform: upper ? 'none' : 'scaleY(-1)' }}>
        <path d={root} fill="#e8edf3" stroke="#c7d2df" strokeWidth="1" strokeLinejoin="round" />
        <path d={crown} fill={crownColor} stroke="#c7d2df" strokeWidth="1.2" strokeLinejoin="round" />
        {/* Marcadores de superficie (mesial=izq, distal=der, oclusal=centro) */}
        {conditions.filter((c) => c.surface).slice(0, 3).map((c, i) => (
          <circle key={c.id} cx={13 + i * 7} cy={upper ? 40 : 40} r="2.6" fill={c.condition.color} stroke="#00000022" />
        ))}
      </svg>
      {missing && <span className="-mt-6 text-lg font-bold text-red-400">✕</span>}
      {!upper && dot}
      {!upper && numberEl}
    </button>
  )
}
