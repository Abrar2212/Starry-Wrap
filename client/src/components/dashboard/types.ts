export type AuthUser = {
  id: string
  name: string
  email: string
  role?: string
}

export type Metric = {
  label: string
  value: string
  tone?: 'crimson'
}

export type NavigationItem = {
  label: string
  href: string
  active?: boolean
}

export type Tag = {
  label: string
}

export type Category = {
  id: string
  name: string
  slug?: string
  description?: string | null
}

export type Transaction = {
  dateTime: string
  action: string
  userInitials: string
  userName: string
  change: string
  balance: string
  variant?: 'up' | 'down'
}

export type InventoryProduct = {
  id: string
  name: string
  description: string | null
  stock: number
  minimumStock: number
  price: string
  categoryName: string | null
  categoryId?: string | null
  brandName: string | null
  image_url?: string | null
  image_public_id?: string | null
  images: string[]
}
