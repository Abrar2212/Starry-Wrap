export const API_URL = (
  import.meta.env.VITE_API_URL || 'http://localhost:5000'
).replace(/\/$/, '')

export function apiUrl(path: string): string {
  if (!path || typeof path !== 'string') return ''
  const trimmed = path.trim()
  if (
    trimmed.startsWith('http://') ||
    trimmed.startsWith('https://') ||
    trimmed.startsWith('data:image/') ||
    trimmed.startsWith('blob:')
  ) return trimmed
  if (!trimmed.startsWith('/') && !trimmed.startsWith('uploads/')) {
    return ''
  }
  const cleanPath = trimmed.startsWith('/') ? trimmed : `/${trimmed}`
  return `${API_URL}${cleanPath}`
}