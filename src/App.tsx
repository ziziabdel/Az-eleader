import { BrowserRouter, HashRouter, Navigate, Route, Routes } from 'react-router-dom'
import { Shell } from './components/Shell'
import { DialogHost } from './components/ui'
import { I18nProvider } from './lib/i18n'
import { SessionProvider, useSession } from './lib/session'
import type { Role } from './lib/types'
import { ClaimsPage, SettingsPage, TargetsPage, UsersPage } from './pages/Admin'
import { CustomerDetail, CustomersList } from './pages/Customers'
import Dashboard from './pages/Dashboard'
import { TodayPage, VisitPage } from './pages/Field'
import Login from './pages/Login'
import { OrderDetail, OrdersList } from './pages/Orders'
import { CatalogPage } from './pages/Portal'
import { PricingPage, ProductsPage } from './pages/Products'
import { RoutesPage, VisitsPage } from './pages/Routes'
import { AuditsPage, SurveysPage } from './pages/Surveys'
import { DeliveriesPage, PaymentsPage, VanPage, VehiclesPage } from './pages/Van'

const HOME: Record<Role, string> = { admin: '/dashboard', manager: '/dashboard', sales: '/today', merch: '/today', driver: '/deliveries', customer: '/catalog' }

function Guard({ roles, children }: { roles: Role[]; children: React.ReactNode }) {
  const { user } = useSession()
  if (!user) return null
  return roles.includes(user.role) ? <>{children}</> : <Navigate to={HOME[user.role]} replace />
}

function AppRoutes() {
  const { user, ready } = useSession()
  if (!ready) return <div className="flex h-full items-center justify-center text-slate-400">…</div>
  if (!user) return <Login />
  const staff: Role[] = ['admin', 'manager']
  return (
    <Routes>
      <Route element={<Shell />}>
        <Route index element={<Navigate to={HOME[user.role]} replace />} />
        <Route path="dashboard" element={<Guard roles={staff}><Dashboard /></Guard>} />
        <Route path="me" element={<Guard roles={['sales']}><Dashboard /></Guard>} />
        <Route path="orders" element={<Guard roles={[...staff, 'sales', 'customer', 'driver']}><OrdersList /></Guard>} />
        <Route path="orders/:id" element={<Guard roles={[...staff, 'sales', 'customer', 'driver']}><OrderDetail /></Guard>} />
        <Route path="customers" element={<Guard roles={[...staff, 'sales', 'merch', 'driver']}><CustomersList /></Guard>} />
        <Route path="customers/:id" element={<Guard roles={[...staff, 'sales', 'merch', 'driver']}><CustomerDetail /></Guard>} />
        <Route path="van" element={<Guard roles={['sales', 'driver']}><VanPage /></Guard>} />
        <Route path="deliveries" element={<Guard roles={['driver', 'sales']}><DeliveriesPage /></Guard>} />
        <Route path="vehicles" element={<Guard roles={staff}><VehiclesPage /></Guard>} />
        <Route path="payments" element={<Guard roles={staff}><PaymentsPage /></Guard>} />
        <Route path="products" element={<Guard roles={staff}><ProductsPage /></Guard>} />
        <Route path="pricing" element={<Guard roles={staff}><PricingPage /></Guard>} />
        <Route path="routes" element={<Guard roles={staff}><RoutesPage /></Guard>} />
        <Route path="visits" element={<Guard roles={staff}><VisitsPage /></Guard>} />
        <Route path="surveys" element={<Guard roles={['admin']}><SurveysPage /></Guard>} />
        <Route path="audits" element={<Guard roles={staff}><AuditsPage /></Guard>} />
        <Route path="claims" element={<Guard roles={[...staff, 'customer']}><ClaimsPage /></Guard>} />
        <Route path="targets" element={<Guard roles={staff}><TargetsPage /></Guard>} />
        <Route path="users" element={<Guard roles={['admin']}><UsersPage /></Guard>} />
        <Route path="settings" element={<Guard roles={['admin']}><SettingsPage /></Guard>} />
        <Route path="today" element={<Guard roles={['sales', 'merch']}><TodayPage /></Guard>} />
        <Route path="visit/:customerId" element={<Guard roles={['sales', 'merch']}><VisitPage /></Guard>} />
        <Route path="catalog" element={<Guard roles={['customer']}><CatalogPage /></Guard>} />
        <Route path="*" element={<Navigate to={HOME[user.role]} replace />} />
      </Route>
    </Routes>
  )
}

// version « page publiée » : routage par # (pas de réécriture d'URL côté serveur)
const Router = import.meta.env.VITE_ARTIFACT ? HashRouter : BrowserRouter

export default function App() {
  return (
    <I18nProvider>
      <SessionProvider>
        <Router>
          <AppRoutes />
        </Router>
        <DialogHost />
      </SessionProvider>
    </I18nProvider>
  )
}
