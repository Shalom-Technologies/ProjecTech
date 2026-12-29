import { lazy, Suspense } from 'react'
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom'
import { AuthProvider, RequireAuth } from './auth.jsx'
const Signup = lazy(() => import('./pages/Signup.jsx'))
const Login = lazy(() => import('./pages/Login.jsx'))
const ForgotPassword = lazy(() => import('./pages/ForgotPassword.jsx'))
const ResetPassword = lazy(() => import('./pages/ResetPassword.jsx'))
const VerifyEmail = lazy(() => import('./pages/VerifyEmail.jsx'))
const Dashboard = lazy(() => import('./pages/Dashboard.jsx'))
const Plans = lazy(() => import('./pages/Plans.jsx'))
const Account = lazy(() => import('./pages/Account.jsx'))
const BillingReturn = lazy(() => import('./pages/BillingReturn.jsx'))
const Terms = lazy(() => import('./pages/Legal.jsx').then((m) => ({ default: m.Terms })))
const Privacy = lazy(() => import('./pages/Legal.jsx').then((m) => ({ default: m.Privacy })))
const AcceptableUse = lazy(() => import('./pages/Legal.jsx').then((m) => ({ default: m.AcceptableUse })))
const Activity = lazy(() => import('./pages/Activity.jsx'))
const NewSite = lazy(() => import('./pages/NewSite.jsx'))
const SiteDetails = lazy(() => import('./pages/SiteDetails.jsx'))
const Editor = lazy(() => import('./editor/Editor.jsx'))
import Landing from './pages/Landing.jsx'
const Prices = lazy(() => import('./pages/Prices.jsx'))
const Examples = lazy(() => import('./pages/Examples.jsx'))
const Domains = lazy(() => import('./pages/Domains.jsx'))
const Help = lazy(() => import('./pages/Help.jsx'))
const DevCompare = lazy(() => import('./pages/DevCompare.jsx'))

export default function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <Suspense fallback={null}>
        <Routes>
          <Route path="/" element={<Landing />} />
          <Route path="/prices" element={<Prices />} />
          <Route path="/examples" element={<Examples />} />
          <Route path="/domains" element={<Domains />} />
          <Route path="/help" element={<Help />} />
          <Route path="/terms" element={<Terms />} />
          <Route path="/privacy" element={<Privacy />} />
          <Route path="/acceptable-use" element={<AcceptableUse />} />
          <Route path="/signup" element={<Signup />} />
          <Route path="/login" element={<Login />} />
          <Route path="/forgot-password" element={<ForgotPassword />} />
          <Route path="/reset-password" element={<ResetPassword />} />
          <Route path="/verify-email" element={<VerifyEmail />} />
          <Route path="/dashboard" element={<RequireAuth><Dashboard /></RequireAuth>} />
          <Route path="/sites/new" element={<RequireAuth><NewSite /></RequireAuth>} />
          <Route path="/sites/:id/activity" element={<RequireAuth><Activity /></RequireAuth>} />
          <Route path="/account" element={<RequireAuth><Account /></RequireAuth>} />
          <Route path="/plans" element={<RequireAuth><Plans /></RequireAuth>} />
          <Route path="/billing/return" element={<RequireAuth><BillingReturn /></RequireAuth>} />
          <Route path="/sites/:id/edit" element={<RequireAuth><Editor /></RequireAuth>} />
          <Route path="/sites/:id" element={<RequireAuth><SiteDetails /></RequireAuth>} />
          {import.meta.env.DEV && <Route path="/dev/compare" element={<DevCompare />} />}
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
        </Suspense>
      </AuthProvider>
    </BrowserRouter>
  )
}
