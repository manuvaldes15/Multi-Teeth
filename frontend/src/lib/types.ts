export interface Tenant {
  id: string
  name: string
  slug: string
  status: 'active' | 'inactive' | 'suspended'
  users_count?: number
}

export interface RoleRef {
  id: string
  name: string
  slug: string
}

export interface User {
  id: string
  tenant_id: string | null
  tenant?: { id: string; name: string; slug: string; logo_url?: string | null; banner_url?: string | null } | null
  email: string
  first_name: string
  last_name: string
  full_name: string
  sex: 'M' | 'F' | 'O' | null
  dui: string | null
  phone: string | null
  avatar_url: string | null
  status: 'active' | 'inactive' | 'blocked'
  is_system_admin: boolean
  last_login_at: string | null
  created_at: string
  roles?: RoleRef[]
  permissions?: string[]
}

export interface Permission {
  id: string
  name: string
  slug: string
  description: string | null
  is_system: boolean
}

export interface Role {
  id: string
  tenant_id: string | null
  name: string
  slug: string
  description: string | null
  is_system: boolean
  permissions?: string[]
  users_count?: number
  created_at: string
}

export interface Paginated<T> {
  data: T[]
  current_page: number
  last_page: number
  total: number
  per_page: number
}
