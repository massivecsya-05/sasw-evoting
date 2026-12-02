import { useEffect, useState, type FormEvent } from 'react'
import { useNavigate } from 'react-router-dom'
import { getAdminUser, signInAdmin } from '../../lib/api'
import { isDemoMode } from '../../lib/config'
import { Loading } from '../../components/Loading'
import { IconLock } from '../../components/icons'

export function AdminLogin() {
  const navigate = useNavigate()
  const [checking, setChecking] = useState(true)
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    let active = true
    ;(async () => {
      try {
        const user = await getAdminUser()
        if (active && user) navigate('/admin/dashboard', { replace: true })
      } catch {
        // not signed in
      } finally {
        if (active) setChecking(false)
      }
    })()
    return () => {
      active = false
    }
  }, [navigate])

  const onSubmit = async (event: FormEvent) => {
    event.preventDefault()
    setError(null)
    if (!email.trim() || !password) {
      setError('Enter your email and password.')
      return
    }
    setSubmitting(true)
    try {
      await signInAdmin(email.trim(), password)
      navigate('/admin/dashboard', { replace: true })
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Sign-in failed. Please try again.')
    } finally {
      setSubmitting(false)
    }
  }

  if (checking) {
    return (
      <div className="shell">
        <Loading label="Checking administrator session…" />
      </div>
    )
  }

  return (
    <div className="shell admin-login-wrap">
      <div className="auth-card panel">
        <div className="auth-emblem">
          <IconLock size={22} />
        </div>
        <h1 className="auth-title">Election admin</h1>
        <p className="auth-sub">
          Sign in with the administrator account to manage the ballot, voters and results.
        </p>

        {isDemoMode ? (
          <div className="alert alert--info" style={{ marginTop: 20 }}>
            The admin dashboard requires a connected Supabase project.
          </div>
        ) : null}

        <form className="auth-form" onSubmit={onSubmit}>
          {error ? <div className="alert alert--error">{error}</div> : null}
          <div className="field">
            <label htmlFor="admin-email">Email</label>
            <input
              id="admin-email"
              type="email"
              className="input"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              autoComplete="email"
              disabled={submitting}
            />
          </div>
          <div className="field">
            <label htmlFor="admin-password">Password</label>
            <input
              id="admin-password"
              type="password"
              className="input"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              autoComplete="current-password"
              disabled={submitting}
            />
          </div>
          <button type="submit" className="btn btn-gold btn-block" disabled={submitting}>
            {submitting ? 'Signing in…' : 'Sign in'}
          </button>
        </form>

        <div className="secure-note">
          <IconLock size={15} />
          <span>Administrator access only. Accounts are created by the association.</span>
        </div>
      </div>
    </div>
  )
}
