import React, { createContext, useContext, useEffect, useState } from 'react'
import { NavLink, Navigate, Route, Routes, useLocation, useNavigate } from 'react-router-dom'
import { api, DEMO, getToken, setToken } from './api'
import { useT } from './i18n.jsx'
import { Button, Icon, ToastProvider, useToast } from './components/ui.jsx'
import Dashboard from './pages/Dashboard.jsx'
import POS from './pages/POS.jsx'
import Sales from './pages/Sales.jsx'
import Medicines from './pages/Medicines.jsx'
import Purchases from './pages/Purchases.jsx'
import Suppliers from './pages/Suppliers.jsx'
import Customers from './pages/Customers.jsx'
import Reports from './pages/Reports.jsx'
import Users from './pages/Users.jsx'
import Settings from './pages/Settings.jsx'
import Backup from './pages/Backup.jsx'
import Audit from './pages/Audit.jsx'
import Shifts from './pages/Shifts.jsx'

const AuthCtx = createContext(null)
export const useAuth = () => useContext(AuthCtx)

const NAV = [
  { group: 'nav.main', items: [
    { to: '/', key: 'nav.dashboard', icon: 'dashboard', perm: 'dashboard.view' },
    { to: '/pos', key: 'nav.pos', icon: 'cart', perm: 'pos.sell' },
  ] },
  { group: 'nav.sales', items: [
    { to: '/sales', key: 'nav.sales_history', icon: 'receipt', perm: 'sales.view_own' },
    { to: '/shifts', key: 'nav.shifts', icon: 'shift', perm: 'shift.self' },
  ] },
  { group: 'nav.stock', items: [
    { to: '/medicines', key: 'nav.medicines', icon: 'pill', perm: 'catalog.view' },
    { to: '/purchases', key: 'nav.purchases', icon: 'truck', perm: 'purchases.manage' },
    { to: '/suppliers', key: 'nav.suppliers', icon: 'box', perm: 'suppliers.manage' },
    { to: '/customers', key: 'nav.customers', icon: 'users', perm: 'customers.manage' },
  ] },
  { group: 'nav.admin', items: [
    { to: '/reports', key: 'nav.reports', icon: 'chart', perm: 'reports.view' },
    { to: '/users', key: 'nav.users', icon: 'userCog', perm: 'users.manage' },
    { to: '/audit', key: 'nav.audit', icon: 'shield', perm: 'audit.view' },
    { to: '/backup', key: 'nav.backup', icon: 'database', perm: 'backup.manage' },
    { to: '/settings', key: 'nav.settings', icon: 'settings', perm: 'settings.manage' },
  ] },
]

const TITLES = {
  '/': ['nav.dashboard', ''],
  '/pos': ['nav.pos', ''],
  '/sales': ['nav.sales_history', ''],
  '/medicines': ['nav.medicines', ''],
  '/purchases': ['nav.purchases', ''],
  '/suppliers': ['nav.suppliers', ''],
  '/customers': ['nav.customers', ''],
  '/reports': ['nav.reports', ''],
  '/users': ['nav.users', ''],
  '/settings': ['nav.settings', ''],
  '/backup': ['nav.backup', ''],
  '/audit': ['nav.audit', ''],
  '/shifts': ['nav.shifts', ''],
}

function Login({ onSignedIn }) {
  const { t, lang, setLang } = useT()
  const [username, setUsername] = useState(DEMO ? 'pharmacist' : '')
  const [password, setPassword] = useState(DEMO ? 'demo1234' : '')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  const submit = async (event) => {
    event.preventDefault()
    setBusy(true)
    setError('')
    try {
      const result = await api('/auth/login/', { method: 'POST', body: { username, password } })
      setToken(result.token)
      onSignedIn(result.user)
    } catch (err) {
      setError(err.message || t('login.error'))
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="login-page">
      <div className="login-hero">
        <div>
          <div className="brand" style={{ padding: 0 }}>
            <div className="brand-mark"><Icon name="plus" size={22} stroke={2.4} /></div>
            <div className="brand-text">
              <strong>صيدلية النور</strong>
              <span>PHARMACY MANAGER</span>
            </div>
          </div>
          <h2>نظام واحد يدير صيدليتك من أول روشتة لآخر تقرير.</h2>
          <p>بيع بالباركود، مخزون بتشغيلات وصلاحية، تقارير ربح حقيقية، وصلاحيات لكل موظف.</p>
          <div className="hero-list">
            <div><span className="tick"><Icon name="check" size={13} /></span>{t('login.feature1')}</div>
            <div><span className="tick"><Icon name="check" size={13} /></span>{t('login.feature2')}</div>
            <div><span className="tick"><Icon name="check" size={13} /></span>{t('login.feature3')}</div>
          </div>
        </div>
        <div style={{ fontSize: 11.5, color: '#7fa79b' }}>يعمل بدون إنترنت · نسخة احتياطية بضغطة</div>
      </div>
      <div className="login-form-wrap">
        <form className="login-form" onSubmit={submit}>
          <h1>{t('login.title')}</h1>
          <p className="sub">{t('login.subtitle')}</p>
          {DEMO && <div className="demo-note">{t('login.demo')}</div>}
          {error && <div className="login-err">{error}</div>}
          <div className="field">
            <label>{t('common.username')}</label>
            <input className="input ltr" value={username} autoFocus
              onChange={(e) => setUsername(e.target.value)} placeholder="admin" />
          </div>
          <div className="field">
            <label>{t('common.password')}</label>
            <input className="input ltr" type="password" value={password}
              onChange={(e) => setPassword(e.target.value)} placeholder="••••••••" />
          </div>
          <Button variant="primary" className="btn-block" size="lg" disabled={busy} type="submit">
            {busy ? '…' : t('common.signin')}
          </Button>
          <button type="button" className="chip-btn" style={{ marginTop: 14 }}
            onClick={() => setLang(lang === 'ar' ? 'en' : 'ar')}>
            <Icon name="external" size={13} /> {t('common.language')}
          </button>
          <div className="login-foot">
            {DEMO ? 'Demo' : 'v2.0'} · Django + React · بياناتك على جهازك
          </div>
        </form>
      </div>
    </div>
  )
}

function Sidebar({ user, can, onSignOut, open, onClose }) {
  const { t } = useT()
  return (
    <aside className={`sidebar ${open ? 'open' : ''}`}>
      <div className="brand">
        <div className="brand-mark"><Icon name="plus" size={22} stroke={2.4} /></div>
        <div className="brand-text">
          <strong>{localStorage.getItem('pharmacyName') || t('app.name')}</strong>
          <span>{t('app.tagline')}</span>
        </div>
      </div>
      <nav className="nav">
        {NAV.map((section) => {
          const items = section.items.filter((item) => can(item.perm))
          if (!items.length) return null
          return (
            <React.Fragment key={section.group}>
              <div className="nav-group">{t(section.group)}</div>
              {items.map((item) => (
                <NavLink key={item.to} to={item.to} end={item.to === '/'} onClick={onClose}
                  className={({ isActive }) => `nav-item ${isActive ? 'active' : ''}`}>
                  <span className="nav-icon"><Icon name={item.icon} size={18} /></span>
                  {t(item.key)}
                </NavLink>
              ))}
            </React.Fragment>
          )
        })}
      </nav>
      <div className="sidebar-foot">
        <div className="user-card">
          <div className="avatar">{(user.display_name || user.username || '؟').slice(0, 1)}</div>
          <div className="who">
            <strong>{user.display_name || user.username}</strong>
            <span>{t(`role.${user.role}`)}</span>
          </div>
          <button className="icon-btn" onClick={onSignOut} title={t('common.signout')}
            style={{ marginInlineStart: 'auto' }}>
            <Icon name="logout" size={17} />
          </button>
        </div>
      </div>
    </aside>
  )
}

function Topbar({ alerts, onOpenAlerts, onMenu }) {
  const { t, lang, setLang } = useT()
  const location = useLocation()
  const navigate = useNavigate()
  const [query, setQuery] = useState('')
  const titleKey = TITLES[location.pathname]?.[0] || 'nav.dashboard'
  const counts = alerts?.counts || {}
  const total = (counts.low_stock || 0) + (counts.out_of_stock || 0) + (counts.expiring || 0) + (counts.expired || 0)

  return (
    <header className="topbar">
      <button className="icon-btn menu-btn" onClick={onMenu} aria-label={t('common.menu')}>
        <Icon name="menu" size={20} />
      </button>
      <div>
        <div className="page-title">{t(titleKey)}</div>
        <div className="page-sub">{new Date().toLocaleDateString(lang === 'ar' ? 'ar-EG' : 'en-GB',
          { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}</div>
      </div>
      <div className="topbar-spacer" />
      <form className="global-search" onSubmit={(e) => {
        e.preventDefault()
        if (query.trim()) navigate(`/medicines?q=${encodeURIComponent(query.trim())}`)
      }}>
        <span className="search-icon"><Icon name="search" size={16} /></span>
        <input value={query} onChange={(e) => setQuery(e.target.value)}
          placeholder={`${t('common.search')}…`} />
      </form>
      <button className="chip-btn bell" onClick={onOpenAlerts} title={t('dash.alerts')}>
        <Icon name="bell" size={16} />
        {total > 0 && <span className="dot" />}
      </button>
      <button className="chip-btn lang-btn" onClick={() => setLang(lang === 'ar' ? 'en' : 'ar')}>
        {t('common.language')}
      </button>
    </header>
  )
}

function Forbidden() {
  const { t } = useT()
  return (
    <div className="content">
      <div className="card"><div className="empty">
        <div className="icon"><Icon name="shield" size={22} /></div>
        <strong>{t('error.forbidden')}</strong>
      </div></div>
    </div>
  )
}

function AppInner() {
  const { t } = useT()
  const [user, setUser] = useState(null)
  const [loading, setLoading] = useState(Boolean(getToken()) || DEMO)
  const [alerts, setAlerts] = useState(null)
  const [alertsOpen, setAlertsOpen] = useState(false)
  const [navOpen, setNavOpen] = useState(false)
  const routerLocation = useLocation()
  const toast = useToast()

  useEffect(() => { setNavOpen(false) }, [routerLocation.pathname])

  const loadUser = async () => {
    try {
      const me = await api('/auth/me/')
      setUser(me)
      if (me.permissions?.includes('reports.view')) {
        api('/reports/dashboard/').then((data) => setAlerts(data.alerts || null)).catch(() => {})
      }
    } catch {
      setToken('')
      setUser(null)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    if (DEMO) {
      api('/auth/me/').then((me) => { setUser(me); setLoading(false) })
        .catch(() => setLoading(false))
      return
    }
    if (getToken()) loadUser()
    else setLoading(false)
    const onLogout = () => setUser(null)
    window.addEventListener('pharmacy:logout', onLogout)
    return () => window.removeEventListener('pharmacy:logout', onLogout)
  }, [])

  useEffect(() => {
    api('/settings/').then((row) => {
      localStorage.setItem('pharmacyName', row.name_ar)
      localStorage.setItem('currency', row.currency)
    }).catch(() => {})
  }, [user])

  const signOut = async () => {
    try { await api('/auth/logout/', { method: 'POST' }) } catch { /* ignore */ }
    setToken('')
    setUser(null)
  }

  if (loading) {
    return <div className="content"><div className="card"><div className="card-body">
      <div className="skeleton" style={{ width: 200, marginBottom: 10 }} />
      <div className="skeleton" style={{ width: '60%' }} />
    </div></div></div>
  }
  if (!user) return <Login onSignedIn={(u) => { setUser(u); toast(t('common.saved')) }} />

  const can = (perm) => user.permissions?.includes(perm)
  const guard = (perm, element) => (can(perm) ? element : <Forbidden />)

  return (
    <AuthCtx.Provider value={{ user, can, setUser }}>
      <div className="shell">
        <div className={`nav-backdrop ${navOpen ? 'open' : ''}`} onClick={() => setNavOpen(false)} />
        <Sidebar user={user} can={can} onSignOut={signOut} open={navOpen} onClose={() => setNavOpen(false)} />
        <div className="main">
          <Topbar alerts={alerts} onOpenAlerts={() => setAlertsOpen((v) => !v)} onMenu={() => setNavOpen(true)} />
          {DEMO && <DemoRibbon user={user} setUser={setUser} />}
          {alertsOpen && (
            <div style={{ position: 'relative' }}>
              <div className="popover" style={{ position: 'absolute', insetInlineEnd: 26, top: -6 }}>
                <h4>{t('dash.alerts')}</h4>
                <a href="#/medicines?status=low" onClick={() => setAlertsOpen(false)}>
                  <span>{t('dash.low_stock')}</span><strong>{alerts?.counts?.low_stock ?? 0}</strong></a>
                <a href="#/medicines?status=out" onClick={() => setAlertsOpen(false)}>
                  <span>{t('dash.out_stock')}</span><strong>{alerts?.counts?.out_of_stock ?? 0}</strong></a>
                <a href="#/medicines?status=expiring" onClick={() => setAlertsOpen(false)}>
                  <span>{t('dash.expiring')}</span><strong>{alerts?.counts?.expiring ?? 0}</strong></a>
                <a href="#/medicines?status=expired" onClick={() => setAlertsOpen(false)}>
                  <span>{t('dash.expired')}</span><strong>{alerts?.counts?.expired ?? 0}</strong></a>
              </div>
            </div>
          )}
          <Routes>
            <Route path="/" element={guard('dashboard.view', <Dashboard />)} />
            <Route path="/pos" element={guard('pos.sell', <POS />)} />
            <Route path="/sales" element={guard('sales.view_own', <Sales />)} />
            <Route path="/medicines" element={guard('catalog.view', <Medicines />)} />
            <Route path="/purchases" element={guard('purchases.manage', <Purchases />)} />
            <Route path="/suppliers" element={guard('suppliers.manage', <Suppliers />)} />
            <Route path="/customers" element={guard('customers.manage', <Customers />)} />
            <Route path="/reports" element={guard('reports.view', <Reports />)} />
            <Route path="/users" element={guard('users.manage', <Users />)} />
            <Route path="/settings" element={guard('settings.manage', <Settings />)} />
            <Route path="/backup" element={guard('backup.manage', <Backup />)} />
            <Route path="/audit" element={guard('audit.view', <Audit />)} />
            <Route path="/shifts" element={guard('shift.self', <Shifts />)} />
            <Route path="*" element={<Navigate to={can('dashboard.view') ? '/' : '/pos'} replace />} />
          </Routes>
        </div>
      </div>
    </AuthCtx.Provider>
  )
}

function DemoRibbon({ user, setUser }) {
  const { t } = useT()
  const [role, setRole] = useState(user.role)
  const switchRole = async () => {
    const { setDemoRole } = await import('./demo/mockApi.js')
    const next = role === 'pharmacist' ? 'cashier' : 'pharmacist'
    const me = setDemoRole(next)
    setRole(next)
    setUser(me)
  }
  return (
    <div className="demo-ribbon">
      <span>{t('demo.banner')}</span>
      <button onClick={switchRole}>
        {role === 'pharmacist' ? t('demo.as_cashier') : t('demo.as_pharmacist')}
      </button>
    </div>
  )
}

export default function App() {
  return (
    <ToastProvider>
      <AppInner />
    </ToastProvider>
  )
}
