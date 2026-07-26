export type Metric = {
  label: string
  value: string
}

export type NavigationItem = {
  label: string
  href: string
  active?: boolean
}

export type Tag = {
  label: string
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
  brandName: string | null
  images: string[]
}
