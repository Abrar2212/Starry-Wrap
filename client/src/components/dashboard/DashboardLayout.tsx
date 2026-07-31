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
import { faLock, faStar } from '@fortawesome/free-solid-svg-icons'
import type { AuthUser, Category, InventoryProduct, Metric } from './types'

export function DashboardLayout() {
  const [products, setProducts] = useState<InventoryProduct[]>([])
  const [categories, setCategories] = useState<Category[]>([])
  const [selectedId, setSelectedId] = useState('')
  const [selectedCategory, setSelectedCategory] = useState('')
  const [activeHash, setActiveHash] = useState('#dashboard')
  const [toast, setToast] = useState<{ message: string; type: 'success' | 'error' } | null>(null)

  const showToast = useCallback((message: string, type: 'success' | 'error' = 'success') => {
    setToast({ message, type })
  }, [])

  // Auth State
  const [user, setUser] = useState<AuthUser | null>(() => {
    const storedUser = localStorage.getItem('starry_wrap_user')
    return storedUser ? JSON.parse(storedUser) : null
  })
  const [accessToken, setAccessToken] = useState<string>(() => {
    return localStorage.getItem('starry_wrap_access_token') || ''
  })
  const [isAuthModalOpen, setIsAuthModalOpen] = useState(false)
  const [authMode, setAuthMode] = useState<'login' | 'signup'>('login')
  const [authenticating, setAuthenticating] = useState(true)

  // Automatic token refresh & verification
  const verifyOrRefreshAuth = useCallback(async () => {
    setAuthenticating(true)
    let currentToken = localStorage.getItem('starry_wrap_access_token') || ''

    if (currentToken) {
      try {
        const meRes = await fetch(apiUrl('/api/auth/me'), {
          headers: { Authorization: `Bearer ${currentToken}` },
        })
        if (meRes.ok) {
          const data = await meRes.json()
          setUser(data.user)
          setAuthenticating(false)
          return currentToken
        }
      } catch {
        // Token expired, attempt refresh next
      }
    }

    // Try HTTP-only refresh token endpoint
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
        setAuthenticating(false)
        return data.accessToken
      }
    } catch {
      // Refresh failed
    }

    // Unauthenticated
    localStorage.removeItem('starry_wrap_access_token')
    localStorage.removeItem('starry_wrap_user')
    setUser(null)
    setAccessToken('')
    setAuthenticating(false)
    return null
  }, [])

  useEffect(() => {
    void verifyOrRefreshAuth()
  }, [verifyOrRefreshAuth])

  const handleOpenAuth = (mode: 'login' | 'signup' = 'login') => {
    setAuthMode(mode)
    setIsAuthModalOpen(true)
  }

  const handleLogout = async () => {
    try {
      await fetch(apiUrl('/api/auth/logout'), { method: 'POST', credentials: 'include' })
    } catch {
      // Ignore network logout errors
    }
    localStorage.removeItem('starry_wrap_access_token')
    localStorage.removeItem('starry_wrap_user')
    setUser(null)
    setAccessToken('')
    setProducts([])
    setCategories([])
  }

  const loadInventory = useCallback(async (tokenToUse?: string) => {
    const token = tokenToUse || accessToken || localStorage.getItem('starry_wrap_access_token')
    if (!token) return

    try {
      const headers = { Authorization: `Bearer ${token}` }
      const [productResponse, categoryResponse] = await Promise.all([
        fetch(apiUrl('/api/inventory/products'), { headers }),
        fetch(apiUrl('/api/inventory/categories'), { headers }),
      ])

      if (productResponse.ok && categoryResponse.ok) {
        const nextProducts = (await productResponse.json()) as InventoryProduct[]
        const nextCategories = (await categoryResponse.json()) as Category[]
        setProducts(nextProducts)
        setCategories(nextCategories)
        setSelectedId((current) => current || nextProducts[0]?.id || '')
      } else if (productResponse.status === 401 || categoryResponse.status === 401) {
        // Attempt refresh on 401
        const newToken = await verifyOrRefreshAuth()
        if (newToken) {
          const retryHeaders = { Authorization: `Bearer ${newToken}` }
          const [pRes, cRes] = await Promise.all([
            fetch(apiUrl('/api/inventory/products'), { headers: retryHeaders }),
            fetch(apiUrl('/api/inventory/categories'), { headers: retryHeaders }),
          ])
          if (pRes.ok && cRes.ok) {
            const nextProducts = (await pRes.json()) as InventoryProduct[]
            setProducts(nextProducts)
            setCategories(await cRes.json())
            setSelectedId((current) => current || nextProducts[0]?.id || '')
          }
        }
      }
    } catch {
      // Ignore network errors
    }
  }, [accessToken, verifyOrRefreshAuth])

  useEffect(() => {
    setProducts([])
    setCategories([])
    setSelectedId('')
    if (user && accessToken) {
      void loadInventory(accessToken)
    }
  }, [user?.id, accessToken, loadInventory])

  useEffect(() => {
    if (!user) return
    const timer = window.setInterval(() => void loadInventory(), 15000)
    return () => window.clearInterval(timer)
  }, [user, loadInventory])

  const [productDetails, setProductDetails] = useState<InventoryProduct | null>(null)

  useEffect(() => {
    setProductDetails(null)
    if (!selectedId) return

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
  const selectedProduct = (productDetails && productDetails.id === selectedId) ? productDetails : fallbackProduct

  const refreshSelectedProduct = useCallback((targetId?: string) => {
    const idToFetch = targetId || selectedId
    if (idToFetch) {
      authFetch(`/api/inventory/products/${idToFetch}`)
        .then((res: Response) => (res.ok ? res.json() : null))
        .then((data: InventoryProduct | null) => {
          if (data) setProductDetails(data)
        })
        .catch(() => {})
    }
    void loadInventory()
  }, [selectedId, loadInventory])

  const metrics: Metric[] = useMemo(
    () => [
      { label: 'Items in stock', value: `${products.reduce((sum, product) => sum + product.stock, 0)} units` },
      { label: 'Products', value: String(products.length) },
      { label: 'Low stock', value: String(products.filter((product) => product.stock <= product.minimumStock).length) },
      { label: 'Categories', value: String(categories.length) },
    ],
    [products, categories],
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
            /* Gated Auth Required Screen */
            <div
              className="panel"
              style={{
                maxWidth: '560px',
                margin: '40px auto',
                padding: '40px 24px',
                textAlign: 'center',
                borderRadius: '24px',
                background: 'rgba(255, 255, 255, 0.88)',
                boxShadow: '0 20px 40px rgba(38, 23, 12, 0.08)',
              }}
            >
              <div style={{ fontSize: '2.4rem', marginBottom: '12px', color: '#7b5455' }}>
                <FontAwesomeIcon icon={faLock} />
              </div>
              <span style={{ fontSize: '0.75rem', textTransform: 'uppercase', letterSpacing: '0.15em', color: '#7b5455', fontWeight: 700 }}>
                Protected Inventory System
              </span>
              <h2 style={{ fontSize: '1.8rem', margin: '8px 0 12px', color: '#26170c' }}>
                Authentication Required
              </h2>
              <p style={{ color: '#4f453f', fontSize: '0.95rem', lineHeight: 1.6, marginBottom: '24px' }}>
                Please log in or create a Starry Wrap account to access your inventory dashboard, manage product stock, and store data.
              </p>
              <div style={{ display: 'flex', gap: '12px', justifyContent: 'center', flexWrap: 'wrap' }}>
                <button
                  type="button"
                  className="button-primary"
                  onClick={() => handleOpenAuth('login')}
                  style={{ padding: '12px 28px' }}
                >
                  Log In
                </button>
                <button
                  type="button"
                  className="button-secondary"
                  onClick={() => handleOpenAuth('signup')}
                  style={{ padding: '12px 28px' }}
                >
                  Create Account
                </button>
                </div>
            </div>
          ) : authenticating ? (
            /* Loading Spinner State */
            <div style={{ textAlign: 'center', padding: '60px 20px', color: '#7b5455' }}>
              <div style={{ fontSize: '2rem', marginBottom: '10px' }}>
                <FontAwesomeIcon icon={faStar} />
              </div>
              <p style={{ fontWeight: 600 }}>Verifying authentication...</p>
            </div>
          ) : (
            /* Protected Dashboard Content */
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
                      onInventoryUpdated={() => refreshSelectedProduct()}
                      onShowToast={showToast}
                    />
                  </div>
                </div>
              ) : (
                <>
                  <div className="dashboard-breadcrumbs" aria-label="Breadcrumb">
                    <span>Inventory</span>
                    <span>Toys &amp; gifts</span>
                    <strong>{selectedProduct?.name ?? 'New inventory'}</strong>
                  </div>
                  <div className="dashboard-grid">
                    <div className="dashboard-grid__span-8">
                      <ProductOverview product={selectedProduct} onImagesUpdated={() => refreshSelectedProduct()} />
                    </div>
                    <div className="dashboard-grid__span-4">
                      <PricingCard
                        product={selectedProduct}
                        products={products}
                        onSelectProduct={setSelectedId}
                        onInventoryUpdated={() => refreshSelectedProduct()}
                      />
                    </div>
                    <div className="dashboard-grid__span-12">
                      <CategoryPanels
                        products={products}
                        categories={categories}
                        onProductAdded={(id) => {
                          setSelectedId(id)
                          refreshSelectedProduct(id)
                        }}
                        onSelectCategory={setSelectedCategory}
                      />
                    </div>
                    <div className="dashboard-grid__span-12">
                      <MetricsGrid metrics={metrics} />
                    </div>
                    <div className="dashboard-grid__span-12" id="add-category">
                      <AddCategoryPanel
                        categories={categories}
                        onCategoryAdded={() => refreshSelectedProduct()}
                        onSelectCategory={setSelectedCategory}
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
          void loadInventory(token)
        }}
      />
    </div>
  )
}
