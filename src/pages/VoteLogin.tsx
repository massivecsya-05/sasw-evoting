import { useEffect, useState, type FormEvent } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { getPublicElection, validateVoter } from '../lib/api'
import type { Election } from '../lib/types'
import { saveVoterSession } from '../lib/session'
import { voterErrorMessage } from '../lib/errors'
import { Loading } from '../components/Loading'
import { IconArrowRight, IconKey, IconLock } from '../components/icons'
import { formatDate } from '../lib/format'

export function VoteLogin() {
  const navigate = useNavigate()
  const [election, setElection] = useState<Election | null | undefined>(undefined)
  const [username, setUsername] = useState('')
  const [code, setCode] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    let active = true
    ;(async () => {
      try {
        const current = await getPublicElection()
        if (active) setElection(current)
      } catch (err) {
        if (!active) return
        setError(err instanceof Error ? err.message : 'Unable to reach the voting service.')
        setElection(null)
      }
    })()
    return () => {
      active = false
    }
  }, [])

  const subtitle = election
    ? election.status === 'open' && election.closes_at
      ? `${election.title} · closes ${formatDate(election.closes_at)}`
      : election.title
    : 'Student Association of Social Workers election'

  const onSubmit = async (event: FormEvent) => {
    event.preventDefault()
    if (!election) return
    setError(null)
    if (!username.trim() || !code.trim()) {
      setError('Enter both your username and voting code.')
      return
    }
    setSubmitting(true)
    try {
      const result = await validateVoter(election.id, username.trim(), code.trim().toUpperCase())
      if (!result.ok) {
        setError(voterErrorMessage(result.error))
        return
      }
      saveVoterSession({
        electionId: election.id,
        username: username.trim(),
        code: code.trim().toUpperCase(),
        displayName: result.display_name ?? '',
      })
      navigate('/ballot')
    } catch (err) {
      setError(err instanceof Error ? err.message : 'We could not verify your details. Please try again.')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="shell auth-wrap">
      <div className="auth-card panel">
        <div className="auth-emblem">
          <IconKey size={22} />
        </div>
        <h1 className="auth-title">Verify to vote</h1>
        <p className="auth-sub">{subtitle}</p>

        {election === undefined ? (
          <Loading label="Checking the election…" />
        ) : !election ? (
          <div className="stack" style={{ marginTop: 24 }}>
            <div className="alert alert--info">
              No election is open for voting right now. Check back when the association announces
              the ballot.
            </div>
            <Link to="/" className="btn btn-ghost btn-block">
              Back to home
            </Link>
          </div>
        ) : election.status !== 'open' ? (
          <div className="stack" style={{ marginTop: 24 }}>
            <div className="alert alert--info">
              {election.status === 'closed'
                ? 'Voting has closed for this election.'
                : 'Voting has not opened yet.'}{' '}
              Results will appear once published.
            </div>
            <Link to="/results" className="btn btn-gold btn-block">
              View results
            </Link>
            <Link to="/" className="btn btn-ghost btn-block">
              Back to home
            </Link>
          </div>
        ) : (
          <form className="auth-form" onSubmit={onSubmit}>
            {error ? <div className="alert alert--error">{error}</div> : null}
            <div className="field">
              <label htmlFor="username">Username</label>
              <input
                id="username"
                className="input"
                value={username}
                onChange={(event) => setUsername(event.target.value)}
                placeholder="e.g. sasw001"
                autoCapitalize="none"
                autoCorrect="off"
                spellCheck={false}
                autoComplete="username"
                disabled={submitting}
              />
            </div>
            <div className="field">
              <label htmlFor="code">Voting code</label>
              <input
                id="code"
                className="input input--code"
                value={code}
                onChange={(event) => setCode(event.target.value.toUpperCase())}
                placeholder="XXXXXXXX"
                maxLength={12}
                autoCapitalize="characters"
                autoCorrect="off"
                spellCheck={false}
                autoComplete="one-time-code"
                disabled={submitting}
              />
              <span className="hint">The 8-character code sent to you by the association.</span>
            </div>
            <button type="submit" className="btn btn-gold btn-block" disabled={submitting}>
              {submitting ? (
                'Verifying…'
              ) : (
                <>
                  Verify &amp; continue <IconArrowRight size={18} />
                </>
              )}
            </button>
          </form>
        )}

        <div className="secure-note">
          <IconLock size={15} />
          <span>
            Your code is validated against the association’s voter list and works only once. Codes
            are stored as hashes, never in plain text.
          </span>
        </div>
      </div>
    </div>
  )
}
