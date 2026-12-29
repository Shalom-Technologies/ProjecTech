import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom'
import { AuthProvider, RequireAuth } from './auth.jsx'
import Signup from './pages/Signup.jsx'
import Login from './pages/Login.jsx'
import ForgotPassword from './pages/ForgotPassword.jsx'
import ResetPassword from './pages/ResetPassword.jsx'
import VerifyEmail from './pages/VerifyEmail.jsx'
import Dashboard from './pages/Dashboard.jsx'
import Plans from './pages/Plans.jsx'
import Account from './pages/Account.jsx'
import BillingReturn from './pages/BillingReturn.jsx'
import { Terms, Privacy, AcceptableUse } from './pages/Legal.jsx'
import Activity from './pages/Activity.jsx'
import NewSite from './pages/NewSite.jsx'
import SiteDetails from './pages/SiteDetails.jsx'
import Editor from './editor/Editor.jsx'
import Landing from './pages/Landing.jsx'
import Prices from './pages/Prices.jsx'
import Examples from './pages/Examples.jsx'
import Domains from './pages/Domains.jsx'
import Help from './pages/Help.jsx'
import DevCompare from './pages/DevCompare.jsx'

export default function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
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
      </AuthProvider>
    </BrowserRouter>
  )
}
