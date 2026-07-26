import type { Metric, NavigationItem, Tag, Transaction } from './types'

export const topNavigation: NavigationItem[] = [
  { label: 'Dashboard', href: '#dashboard' },
  { label: 'Inventory', href: '#inventory', active: true },
  { label: 'History', href: '#history' },
]

export const sidebarNavigation: NavigationItem[] = [
  { label: 'Dashboard', href: '#dashboard' },
  { label: 'Inventory', href: '#inventory', active: true },
  { label: 'Categories', href: '#categories' },
  { label: 'Reports', href: '#reports' },
  { label: 'History', href: '#history' },
]

export const metrics: Metric[] = [
  { label: 'Current stock', value: '42 units' },
  { label: 'Safety stock', value: '15 units' },
  { label: 'Warehouses', value: '3 locations' },
  { label: 'Last update', value: '2 min ago' },
]

export const categories: Tag[] = [
  { label: 'Furniture' },
  { label: 'Living Room' },
  { label: 'Premium' },
]

export const transactionHistory: Transaction[] = [
  {
    dateTime: '2024-10-24 14:22',
    action: 'Order fulfillment (#ORD-892)',
    userInitials: 'JD',
    userName: 'Jane Doe',
    change: '-2 units',
    balance: '42',
    variant: 'down',
  },
  {
    dateTime: '2024-10-23 09:15',
    action: 'Warehouse receiving (+INV)',
    userInitials: 'SK',
    userName: 'Sam King',
    change: '+15 units',
    balance: '44',
    variant: 'up',
  },
  {
    dateTime: '2024-10-21 16:45',
    action: 'Manual audit adjustment',
    userInitials: 'WM',
    userName: 'Admin',
    change: '-1 unit',
    balance: '29',
    variant: 'down',
  },
]
