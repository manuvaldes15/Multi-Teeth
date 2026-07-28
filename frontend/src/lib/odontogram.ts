import type { DentitionType } from './clinicalTypes'

export type ToothType = 'incisor' | 'canine' | 'premolar' | 'molar'

// Cuadrantes FDI. En pantalla, la derecha del paciente va a la izquierda.
const PERMANENT = {
  upperRight: [18, 17, 16, 15, 14, 13, 12, 11],
  upperLeft: [21, 22, 23, 24, 25, 26, 27, 28],
  lowerRight: [48, 47, 46, 45, 44, 43, 42, 41],
  lowerLeft: [31, 32, 33, 34, 35, 36, 37, 38],
}

const DECIDUOUS = {
  upperRight: [55, 54, 53, 52, 51],
  upperLeft: [61, 62, 63, 64, 65],
  lowerRight: [85, 84, 83, 82, 81],
  lowerLeft: [71, 72, 73, 74, 75],
}

export interface ArchLayout {
  upper: { right: number[]; left: number[] }
  lower: { right: number[]; left: number[] }
}

export function layoutFor(dentition: DentitionType): ArchLayout {
  // 'mixed' usa la plantilla permanente (32); 'deciduous' la temporal (20).
  const set = dentition === 'deciduous' ? DECIDUOUS : PERMANENT
  return {
    upper: { right: set.upperRight, left: set.upperLeft },
    lower: { right: set.lowerRight, left: set.lowerLeft },
  }
}

export function toothType(fdi: number): ToothType {
  const q = Math.floor(fdi / 10)
  const p = fdi % 10
  const deciduous = q >= 5
  if (p <= 2) return 'incisor'
  if (p === 3) return 'canine'
  if (deciduous) return 'molar' // temporales: 4 y 5 son molares
  return p <= 5 ? 'premolar' : 'molar'
}

export function isUpper(fdi: number): boolean {
  const q = Math.floor(fdi / 10)
  return q === 1 || q === 2 || q === 5 || q === 6
}

const QUADRANT_NAME: Record<number, string> = {
  1: 'superior derecho', 2: 'superior izquierdo', 3: 'inferior izquierdo', 4: 'inferior derecho',
  5: 'superior derecho', 6: 'superior izquierdo', 7: 'inferior izquierdo', 8: 'inferior derecho',
}

const POS_PERMANENT: Record<number, string> = {
  1: 'Incisivo central', 2: 'Incisivo lateral', 3: 'Canino',
  4: 'Primer premolar', 5: 'Segundo premolar', 6: 'Primer molar', 7: 'Segundo molar', 8: 'Tercer molar',
}
const POS_DECIDUOUS: Record<number, string> = {
  1: 'Incisivo central', 2: 'Incisivo lateral', 3: 'Canino', 4: 'Primer molar', 5: 'Segundo molar',
}

export function toothName(fdi: number): string {
  const q = Math.floor(fdi / 10)
  const p = fdi % 10
  const pos = q >= 5 ? POS_DECIDUOUS[p] : POS_PERMANENT[p]
  return `${pos ?? 'Diente'} ${QUADRANT_NAME[q] ?? ''}`.trim()
}
