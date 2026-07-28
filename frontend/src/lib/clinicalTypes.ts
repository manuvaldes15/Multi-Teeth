export type DentitionType = 'permanent' | 'deciduous' | 'mixed'

export interface PatientContact {
  id: string
  name: string
  relationship: string | null
  phone: string | null
  email: string | null
  is_emergency: boolean
}

export interface PatientAttachment {
  id: string
  type: 'radiografia' | 'foto_progreso' | 'documento' | 'otro'
  title: string | null
  url: string | null
  mime: string | null
  size: number | null
  tooth_number: number | null
  notes: string | null
  created_at: string
}

export interface Guardian {
  id: string
  user_id: string
  relationship: string | null
  can_manage: boolean
  user: { id: string; full_name: string; email: string } | null
}

export interface Patient {
  id: string
  tenant_id: string
  primary_doctor_id: string | null
  user_id: string | null
  first_name: string
  last_name: string
  full_name: string
  dui: string | null
  birthdate: string | null
  age: number | null
  sex: 'M' | 'F' | 'O' | null
  phone: string | null
  email: string | null
  address: string | null
  photo_url: string | null
  dentition_type: DentitionType
  suggested_dentition: DentitionType
  medical_notes: string | null
  status: 'active' | 'inactive'
  created_at: string
  has_account?: boolean
  account_email?: string | null
  primary_doctor?: { id: string; full_name: string } | null
  clinic?: { id: string; name: string } | null
  contacts?: PatientContact[]
  attachments?: PatientAttachment[]
  guardians?: Guardian[]
}

export interface DirectoryUser {
  id: string
  full_name: string
  email: string
}

export const DENTITION_LABEL: Record<DentitionType, string> = {
  permanent: 'Permanente (adulto)',
  deciduous: 'Temporal (niño)',
  mixed: 'Mixta',
}

// ---------- Fase C: tratamientos y presupuestos ----------
export interface Treatment {
  id: string
  name: string
  description: string | null
  type: 'general' | 'specific'
  default_price: string
  duration_minutes: number
  is_active: boolean
}

export interface Clinic {
  id: string
  name: string
  slug: string
  status: 'active' | 'inactive' | 'suspended'
  phone: string | null
  email: string | null
  address: string | null
  logo_url: string | null
  banner_url: string | null
  users_count?: number
}

export interface AppointmentTreatment {
  id: string
  name: string
  tooth_number: number | null
  price: string
  status: string
  duration_minutes: number
}

export type TreatmentStatus = 'planned' | 'in_progress' | 'done' | 'cancelled'

export interface PatientTreatment {
  id: string
  name: string
  tooth_number: number | null
  surface: { id: string; code: string; name: string } | null
  price: string
  status: TreatmentStatus
  performed_at: string | null
  notes: string | null
  doctor: string | null
  created_at: string
}

export const TREATMENT_STATUS_LABEL: Record<TreatmentStatus, string> = {
  planned: 'Planeado',
  in_progress: 'En curso',
  done: 'Realizado',
  cancelled: 'Cancelado',
}

export interface BudgetItem {
  id: string
  description: string
  tooth_number: number | null
  quantity: number
  unit_price: string
  subtotal: string
}

export type BudgetStatus = 'draft' | 'approved' | 'rejected' | 'completed'

export interface Budget {
  id: string
  title: string
  status: BudgetStatus
  total: string
  notes?: string | null
  items_count?: number
  items?: BudgetItem[]
  created_at: string
}

export const BUDGET_STATUS_LABEL: Record<BudgetStatus, string> = {
  draft: 'Borrador',
  approved: 'Aprobado',
  rejected: 'Rechazado',
  completed: 'Completado',
}

export const money = (v: string | number) => `$${Number(v).toFixed(2)}`

// ---------- Fase D: citas ----------
export type AppointmentStatus = 'scheduled' | 'confirmed' | 'completed' | 'cancelled'

export interface Appointment {
  id: string
  patient_id: string
  patient: string | null
  doctor_id: string | null
  doctor: string | null
  starts_at: string
  ends_at: string
  reason: string | null
  notes: string | null
  status: AppointmentStatus
  estimated_cost: string
  synced: boolean
  treatments?: AppointmentTreatment[]
}

export const APPOINTMENT_STATUS_LABEL: Record<AppointmentStatus, string> = {
  scheduled: 'Agendada',
  confirmed: 'Confirmada',
  completed: 'Completada',
  cancelled: 'Cancelada',
}

export interface CalendarStatus {
  configured: boolean
  connected: boolean
  email: string | null
}
