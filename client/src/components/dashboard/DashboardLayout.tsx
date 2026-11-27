import { useCallback, useEffect, useMemo, useState } from 'react'
import { apiUrl } from '../../config'
import { authFetch } from './api-client'
import { DashboardFooter } from './DashboardFooter'
import { MetricsGrid } from './MetricsGrid'
import { ProductOverview } from './ProductOverview'
import { PricingCard } from './PricingCard'
import { CategoryPanels } from './CategoryPanels'
import { AddCategoryPanel } from './AddCategoryPanel'
import { AllProductsTable } from './AllProductsTable'
import { AppHeader } from './AppHeader'
import { AuthModal } from './AuthModal'
import { ToastNotification } from './ToastNotification'
import { topNavigation } from './dashboard-data'
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome'
import { faLock } from '@fortawesome/free-solid-svg-icons'
import type { AuthUser, Category, InventoryProduct, Metric } from './types'

function isJwtUnexpired(token: string): boolean {
  if (!token) return false
  try {
    const payloadPart = token.split('.')[1]
    if (!payloadPart) return false
    const base64 = payloadPart.replace(/-/g, '+').replace(/_/g, '/')
    const decoded = JSON.parse(window.atob(base64)) as { exp?: number }
    return typeof decoded.exp === 'number' && decoded.exp * 1000 > Date.now() + 10_000
  } catch {
    return false
  }
}

export function DashboardLayout() {
  const [products, setProducts] = useState<InventoryProduct[]>([])
  const [categories, setCategories] = useState<Category[]>([])
  const [selectedId, setSelectedId] = useState('')
  const [selectedCategory, setSelectedCategory] = useState('')
  const [activeHash, setActiveHash] = useState('#dashboard')
  const [toast, setToast] = useState<{ message: string; type: 'success' | 'error' } | null>(null)
  const [productDetails, setProductDetails] = useState<InventoryProduct | null>(null)

  const showToast = useCallback((message: string, type: 'success' | 'error' = 'success') => {
    setToast({ message, type })
  }, [])

  const [user, setUser] = useState<AuthUser | null>(() => {
    try {
      const storedUser = localStorage.getItem('starry_wrap_user')
      return storedUser ? (JSON.parse(storedUser) as AuthUser) : null
    } catch {
      return null
    }
  })
  const [accessToken, setAccessToken] = useState<string>(() => {
    return localStorage.getItem('starry_wrap_access_token') || ''
  })
  const [isAuthModalOpen, setIsAuthModalOpen] = useState(false)
  const [authMode, setAuthMode] = useState<'login' | 'signup'>('login')

  const [authenticating, setAuthenticating] = useState<boolean>(() => {
    const hasCachedUser = Boolean(localStorage.getItem('starry_wrap_user'))
    const hasSessionHint = localStorage.getItem('starry_wrap_has_session') === '1'
    return !hasCachedUser && hasSessionHint
  })

  useEffect(() => {
    fetch(apiUrl('/api/health'), { method: 'GET', mode: 'cors' }).catch(() => {})
  }, [])

  const verifyOrRefreshAuth = useCallback(async () => {
    const currentToken = localStorage.getItem('starry_wrap_access_token') || ''
    const hasSessionHint = localStorage.getItem('starry_wrap_has_session') === '1'

    if (!currentToken && !hasSessionHint) {
      setAuthenticating(false)
      return null
    }

    if (currentToken && isJwtUnexpired(currentToken)) {
      try {
        const meRes = await fetch(apiUrl('/api/auth/me'), {
          headers: { Authorization: `Bearer ${currentToken}` },
          cache: 'no-store',
        })
        if (meRes.ok) {
          const data = await meRes.json()
          setUser(data.user)
          localStorage.setItem('starry_wrap_user', JSON.stringify(data.user))
          localStorage.setItem('starry_wrap_has_session', '1')
          setAuthenticating(false)
          return currentToken
        }
      } catch {
        // Fall through to refresh
      }
    }

    try {
      const refreshRes = await fetch(apiUrl('/api/auth/refresh'), {
        method: 'POST',
        credentials: 'include',
      })
      if (refreshRes.ok) {
        const data = await refreshRes.json()
        setUser(data.user)
        setAccessToken(data.accessToken)
        localStorage.setItem('starry_wrap_access_token', data.accessToken)
        localStorage.setItem('starry_wrap_user', JSON.stringify(data.user))
        localStorage.setItem('starry_wrap_has_session', '1')
        setAuthenticating(false)
        return data.accessToken as string
      }
    } catch {
      // Refresh failed
    }

    localStorage.removeItem('starry_wrap_access_token')
    localStorage.removeItem('starry_wrap_user')
    localStorage.removeItem('starry_wrap_has_session')
    setUser(null)
    setAccessToken('')
    setAuthenticating(false)
    return null
  }, [])

  useEffect(() => {
    const id = window.setTimeout(() => {
      void verifyOrRefreshAuth()
    }, 0)
    return () => window.clearTimeout(id)
  }, [verifyOrRefreshAuth])

  const handleOpenAuth = (mode: 'login' | 'signup' = 'login') => {
    setAuthMode(mode)
    setIsAuthModalOpen(true)
  }

  const handleLogout = async () => {
    localStorage.removeItem('starry_wrap_access_token')
    localStorage.removeItem('starry_wrap_user')
    localStorage.removeItem('starry_wrap_has_session')
    setUser(null)
    setAccessToken('')
    setProducts([])
    setCategories([])
    setProductDetails(null)
    try {
      await fetch(apiUrl('/api/auth/logout'), { method: 'POST', credentials: 'include' })
    } catch {
      // Ignore network logout errors
    }
  }

  const loadInventory = useCallback(async (tokenToUse?: string) => {
    const token = tokenToUse || accessToken || localStorage.getItem('starry_wrap_access_token')
    if (!token) return

    try {
      const headers = { Authorization: `Bearer ${token}` }
      const [productResponse, categoryResponse] = await Promise.all([
        fetch(apiUrl('/api/inventory/products'), { headers, cache: 'no-store' }),
        fetch(apiUrl('/api/inventory/categories'), { headers, cache: 'no-store' }),
      ])

      if (productResponse.ok && categoryResponse.ok) {
        const nextProducts = (await productResponse.json()) as InventoryProduct[]
        const nextCategories = (await categoryResponse.json()) as Category[]
        setProducts(nextProducts)
        setCategories(nextCategories)
        setSelectedId((current) => {
          if (current && nextProducts.some((p) => p.id === current)) return current
          return nextProducts[0]?.id || ''
        })
      } else if (productResponse.status === 401 || categoryResponse.status === 401) {
        const newToken = await verifyOrRefreshAuth()
        if (newToken) {
          const retryHeaders = { Authorization: `Bearer ${newToken}` }
          const [pRes, cRes] = await Promise.all([
            fetch(apiUrl('/api/inventory/products'), { headers: retryHeaders, cache: 'no-store' }),
            fetch(apiUrl('/api/inventory/categories'), { headers: retryHeaders, cache: 'no-store' }),
          ])
          if (pRes.ok && cRes.ok) {
            const nextProducts = (await pRes.json()) as InventoryProduct[]
            setProducts(nextProducts)
            setCategories(await cRes.json())
            setSelectedId((current) => {
              if (current && nextProducts.some((p) => p.id === current)) return current
              return nextProducts[0]?.id || ''
            })
          }
        }
      }
    } catch {
      // Ignore network errors
    }
  }, [accessToken, verifyOrRefreshAuth])

  const userId = user?.id
  useEffect(() => {
    if (!userId || !accessToken) return
    const id = window.setTimeout(() => {
      void loadInventory(accessToken)
    }, 0)
    return () => window.clearTimeout(id)
  }, [userId, accessToken, loadInventory])

  useEffect(() => {
    if (!user) return
    const timer = window.setInterval(() => void loadInventory(), 20000)
    return () => window.clearInterval(timer)
  }, [user, loadInventory])

  useEffect(() => {
    if (!selectedId || selectedId.startsWith('temp-')) return

    let isMounted = true
    authFetch(`/api/inventory/products/${selectedId}`)
      .then((res: Response) => (res.ok ? res.json() : null))
      .then((data: InventoryProduct | null) => {
        if (isMounted && data && data.id === selectedId) setProductDetails(data)
      })
      .catch(() => {})
    return () => {
      isMounted = false
    }
  }, [selectedId])

  const fallbackProduct = products.find((product) => product.id === selectedId) || products[0] || null
  const selectedProduct = productDetails && productDetails.id === selectedId ? productDetails : fallbackProduct

  // --- 0ms Optimistic State Mutators ---
  const handleProductPatch = useCallback((productId: string, patch: Partial<InventoryProduct>) => {
    setProducts((prev) => prev.map((p) => (p.id === productId ? { ...p, ...patch } : p)))
    setProductDetails((prev) => (prev && prev.id === productId ? { ...prev, ...patch } : prev))
  }, [])

  const handleProductRemoved = useCallback((productId: string) => {
    let snapshot: InventoryProduct[] = []
    setProducts((prev) => {
      snapshot = prev
      const remaining = prev.filter((p) => p.id !== productId)
      setSelectedId((curr) => (curr === productId ? remaining[0]?.id || '' : curr))
      return remaining
    })
    setProductDetails((prev) => (prev && prev.id === productId ? null : prev))
    return () => {
      // Rollback helper if server delete fails
      setProducts(snapshot)
    }
  }, [])

  const handleOptimisticProductInsert = useCallback((tempProduct: InventoryProduct) => {
    setProducts((prev) => [tempProduct, ...prev])
    setProductDetails(tempProduct)
    setSelectedId(tempProduct.id)
  }, [])

  const handleFinalizeProductInsert = useCallback((tempId: string, realProduct: InventoryProduct | null) => {
    if (!realProduct) {
      setProducts((prev) => {
        const remaining = prev.filter((p) => p.id !== tempId)
        setSelectedId((curr) => (curr === tempId ? remaining[0]?.id || '' : curr))
        return remaining
      })
      setProductDetails((prev) => (prev && prev.id === tempId ? null : prev))
      return
    }
    setProducts((prev) =>
      prev.map((p) => (p.id === tempId ? realProduct : p)).sort((a, b) => a.name.localeCompare(b.name))
    )
    setProductDetails((prev) => (prev && prev.id === tempId ? realProduct : prev))
    setSelectedId((curr) => (curr === tempId ? realProduct.id : curr))
  }, [])

  const handleCategoryInserted = useCallback((newCategory: Category) => {
    setCategories((prev) => {
      if (prev.some((c) => c.id === newCategory.id || c.name.toLowerCase() === newCategory.name.toLowerCase())) {
        return prev
      }
      return [...prev, newCategory].sort((a, b) => a.name.localeCompare(b.name))
    })
  }, [])

  const refreshSelectedProduct = useCallback((targetId?: string) => {
    const idToFetch = targetId || selectedId
    if (idToFetch && !idToFetch.startsWith('temp-')) {
      authFetch(`/api/inventory/products/${idToFetch}`)
        .then((res: Response) => (res.ok ? res.json() : null))
        .then((data: InventoryProduct | null) => {
          if (data) setProductDetails(data)
        })
        .catch(() => {})
    }
    void loadInventory()
  }, [selectedId, loadInventory])

  const lowStockCount = useMemo(
    () => products.filter((product) => product.stock <= product.minimumStock).length,
    [products],
  )

  const metrics: Metric[] = useMemo(
    () => [
      { label: 'Total Stock', value: `${products.reduce((sum, product) => sum + product.stock, 0)} units` },
      { label: 'Active Products', value: String(products.length) },
      { label: 'Low Stock Alerts', value: String(lowStockCount), tone: lowStockCount > 0 ? 'crimson' : undefined },
      { label: 'Categories', value: String(categories.length) },
    ],
    [products, categories, lowStockCount],
  )

  return (
    <div className="dashboard-shell">
      <ToastNotification message={toast?.message ?? null} type={toast?.type} onClose={() => setToast(null)} />

      <AppHeader
        navigation={topNavigation}
        user={user}
        activeHash={activeHash}
        onNavigate={(hash) => {
          setActiveHash(hash)
          if (hash === '#add-category') {
            setActiveHash('#dashboard')
            setTimeout(() => {
              document.getElementById('add-category')?.scrollIntoView({ behavior: 'smooth', block: 'start' })
            }, 100)
          }
        }}
        onOpenAuth={handleOpenAuth}
        onLogout={handleLogout}
      />

      <main className="dashboard-main">
        <div className="dashboard-main__inner">
          {!user && !authenticating ? (
            <div className="panel auth-gate-card">
              <div className="auth-gate-icon" aria-hidden="true">
                <FontAwesomeIcon icon={faLock} />
              </div>
              <p className="panel__eyebrow" style={{ color: 'var(--crimson)' }}>Protected Workspace</p>
              <h2 style={{ fontSize: '1.5rem', marginBottom: '8px' }}>Authentication Required</h2>
              <p className="panel__description" style={{ marginBottom: '24px' }}>
                Sign in or create a Starry Wrap account to access inventory operations, stock tracking, and product management.
              </p>
              <div style={{ display: 'flex', gap: '10px', justifyContent: 'center', flexWrap: 'wrap' }}>
                <button
                  type="button"
                  className="button-primary"
                  onClick={() => handleOpenAuth('login')}
                >
                  Log In
                </button>
                <button
                  type="button"
                  className="button-secondary"
                  onClick={() => handleOpenAuth('signup')}
                >
                  Create Account
                </button>
              </div>
            </div>
          ) : authenticating ? (
            <div style={{ textAlign: 'center', padding: '72px 20px', color: 'var(--fg-muted)' }}>
              <p className="panel__eyebrow" style={{ color: 'var(--crimson)' }}>Starry Wrap</p>
              <p style={{ fontWeight: 500, margin: 0, color: 'var(--fg-primary)' }}>Restoring session…</p>
            </div>
          ) : (
            <>
              {activeHash === '#all-products' ? (
                <div className="dashboard-grid">
                  <div className="dashboard-grid__span-12">
                    <AllProductsTable
                      products={products}
                      categories={categories}
                      onSelect={(id) => {
                        setSelectedId(id)
                        refreshSelectedProduct(id)
                        setActiveHash('#dashboard')
                      }}
                      selectedCategory={selectedCategory}
                      onCategoryChange={setSelectedCategory}
                      onProductPatch={handleProductPatch}
                      onProductRemoved={handleProductRemoved}
                      onInventoryUpdated={() => void loadInventory()}
                      onShowToast={showToast}
                    />
                  </div>
                </div>
              ) : (
                <>
                  <div className="dashboard-topbar">
                    <div className="dashboard-breadcrumbs" aria-label="Breadcrumb">
                      <span>Inventory</span>
                      <span>{selectedProduct?.categoryName || 'Catalog'}</span>
                      <strong>{selectedProduct?.name ?? 'Overview'}</strong>
                    </div>
                  </div>

                  <MetricsGrid metrics={metrics} />

                  <div className="dashboard-grid">
                    <div className="dashboard-grid__span-8">
                      <ProductOverview
                        product={selectedProduct}
                        onImagesUpdated={() => refreshSelectedProduct()}
                      />
                    </div>

                    <div className="dashboard-grid__span-4">
                      <PricingCard
                        product={selectedProduct}
                        products={products}
                        onSelectProduct={setSelectedId}
                        onProductPatch={handleProductPatch}
                        onProductRemoved={handleProductRemoved}
                        onShowToast={showToast}
                      />
                    </div>

                    <div className="dashboard-grid__span-12">
                      <CategoryPanels
                        products={products}
                        categories={categories}
                        onOptimisticInsert={handleOptimisticProductInsert}
                        onFinalizeInsert={handleFinalizeProductInsert}
                        onSelectCategory={(catName) => {
                          setSelectedCategory(catName)
                          setActiveHash('#all-products')
                        }}
                        onShowToast={showToast}
                        sideSlot={
                          <div id="add-category">
                            <AddCategoryPanel
                              categories={categories}
                              onCategoryInserted={handleCategoryInserted}
                              onSelectCategory={(catName) => {
                                setSelectedCategory(catName)
                                setActiveHash('#all-products')
                              }}
                            />
                          </div>
                        }
                      />
                    </div>
                  </div>
                </>
              )}
            </>
          )}
        </div>
      </main>

      <DashboardFooter />

      <AuthModal
        isOpen={isAuthModalOpen}
        initialMode={authMode}
        onClose={() => setIsAuthModalOpen(false)}
        onAuthSuccess={(authUser, token) => {
          setUser(authUser)
          setAccessToken(token)
          localStorage.setItem('starry_wrap_access_token', token)
          localStorage.setItem('starry_wrap_user', JSON.stringify(authUser))
          localStorage.setItem('starry_wrap_has_session', '1')
          void loadInventory(token)
        }}
      />
    </div>
  )
}
