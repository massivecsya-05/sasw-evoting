import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom'
import { Layout } from './components/Layout'
import { Landing } from './pages/Landing'
import { VoteLogin } from './pages/VoteLogin'
import { Ballot } from './pages/Ballot'
import { Confirmed } from './pages/Confirmed'
import { Results } from './pages/Results'
import { AdminLogin } from './pages/admin/AdminLogin'
import { AdminDashboard } from './pages/admin/AdminDashboard'

export default function App() {
  return (
    <BrowserRouter
      basename={import.meta.env.BASE_URL}
      future={{ v7_startTransition: true, v7_relativeSplatPath: true }}
    >
      <Routes>
        <Route element={<Layout />}>
          <Route index element={<Landing />} />
          <Route path="vote" element={<VoteLogin />} />
          <Route path="ballot" element={<Ballot />} />
          <Route path="confirmed" element={<Confirmed />} />
          <Route path="results" element={<Results />} />
          <Route path="admin" element={<AdminLogin />} />
          <Route path="admin/dashboard" element={<AdminDashboard />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Route>
      </Routes>
    </BrowserRouter>
  )
}
