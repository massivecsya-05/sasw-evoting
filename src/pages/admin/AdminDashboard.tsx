import { useCallback, useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  createElection,
  getAdminElection,
  getAdminUser,
  signOutAdmin,
} from '../../lib/api'
import type { Election } from '../../lib/types'
import { Loading } from '../../components/Loading'
import { IconLogOut } from '../../components/icons'
import { OverviewTab } from './OverviewTab'
import { BallotTab } from './BallotTab'
import { VotersTab } from './VotersTab'
import { AdminResultsTab } from './AdminResultsTab'

type Tab = 'overview' | 'ballot' | 'voters' | 'results'

export function AdminDashboard() {
  const navigate = useNavigate()
  const [checking, setChecking] = useState(true)
  const [election, setElection] = useState<Election | null | undefined>(undefined)
  const [tab, setTab] = useState<Tab>('overview')
  const [error, setError] = useState<string | null>(null)

  const loadElection = useCallback(async () => {
    try {
      setElection(await getAdminElection())
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load the election.')
      setElection(null)
    }
  }, [])

  useEffect(() => {
    let active = true
    ;(async () => {
      try {
        const user = await getAdminUser()
        if (!active) return
        if (!user) {
          navigate('/admin', { replace: true })
          return
        }
        await loadElection()
      } catch {
        if (active) navigate('/admin', { replace: true })
      } finally {
        if (active) setChecking(false)
      }
    })()
    return () => {
      active = false
    }
  }, [navigate, loadElection])

  const handleSignOut = async () => {
    await signOutAdmin()
    navigate('/admin', { replace: true })
  }

  if (checking) {
    return (
      <div className="shell">
        <Loading label="Loading dashboard…" />
      </div>
    )
  }

  return (
    <div className="shell admin-shell">
      <div className="admin-head">
        <div>
          <span className="eyebrow">Election admin</span>
          <h1 className="admin-title" style={{ marginTop: 12 }}>
            {election?.title ?? 'Set up your election'}
          </h1>
          {election?.subtitle ? <p className="section__sub">{election.subtitle}</p> : null}
        </div>
        <button type="button" className="btn btn-ghost btn-sm" onClick={handleSignOut}>
          <IconLogOut size={15} /> Sign out
        </button>
      </div>

      {error ? <div className="alert alert--error" style={{ marginBottom: 20 }}>{error}</div> : null}

      {election === undefined ? (
        <Loading label="Loading election…" />
      ) : !election ? (
        <CreateElection onCreated={(created) => setElection(created)} />
      ) : (
        <>
          <div className="admin-nav" role="tablist">
            <button
              type="button"
              className={tab === 'overview' ? 'active' : ''}
              onClick={() => setTab('overview')}
            >
              Overview
            </button>
            <button
              type="button"
              className={tab === 'ballot' ? 'active' : ''}
              onClick={() => setTab('ballot')}
            >
              Positions &amp; candidates
            </button>
            <button
              type="button"
              className={tab === 'voters' ? 'active' : ''}
              onClick={() => setTab('voters')}
            >
              Voters
            </button>
            <button
              type="button"
              className={tab === 'results' ? 'active' : ''}
              onClick={() => setTab('results')}
            >
              Results
            </button>
          </div>

          {tab === 'overview' ? (
            <OverviewTab election={election} onUpdate={setElection} />
          ) : null}
          {tab === 'ballot' ? <BallotTab election={election} /> : null}
          {tab === 'voters' ? <VotersTab election={election} /> : null}
          {tab === 'results' ? (
            <AdminResultsTab election={election} onUpdate={setElection} />
          ) : null}
        </>
      )}
    </div>
  )
}

function CreateElection({ onCreated }: { onCreated: (election: Election) => void }) {
  const [title, setTitle] = useState('')
  const [subtitle, setSubtitle] = useState('Student Association of Social Workers · DMI LL Campus')
  const [description, setDescription] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const submit = async () => {
    if (!title.trim()) {
      setError('Give the election a title.')
      return
    }
    setBusy(true)
    setError(null)
    try {
      const created = await createElection({
        title: title.trim(),
        subtitle: subtitle.trim() || null,
        description: description.trim() || null,
        status: 'draft',
      })
      onCreated(created)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not create the election.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="admin-grid">
      <div className="admin-card">
        <h2 className="admin-card__title">Create the election</h2>
        <p className="admin-card__sub">
          Start in draft, add positions and candidates, import your voter roster, generate codes,
          then open voting.
        </p>
        {error ? <div className="alert alert--error" style={{ marginBottom: 14 }}>{error}</div> : null}
        <div className="stack">
          <div className="field">
            <label htmlFor="new-title">Title</label>
            <input
              id="new-title"
              className="input"
              value={title}
              onChange={(event) => setTitle(event.target.value)}
              placeholder="SASW General Election 2026"
            />
          </div>
          <div className="field">
            <label htmlFor="new-subtitle">Subtitle</label>
            <input
              id="new-subtitle"
              className="input"
              value={subtitle}
              onChange={(event) => setSubtitle(event.target.value)}
            />
          </div>
          <div className="field">
            <label htmlFor="new-description">Description</label>
            <textarea
              id="new-description"
              className="textarea"
              value={description}
              onChange={(event) => setDescription(event.target.value)}
              placeholder="What students are voting for and why it matters."
            />
          </div>
          <div className="inline">
            <button type="button" className="btn btn-gold" onClick={submit} disabled={busy}>
              {busy ? 'Creating…' : 'Create election'}
            </button>
          </div>
        </div>
      </div>
      <div className="admin-card">
        <h2 className="admin-card__title">Setup checklist</h2>
        <p className="admin-card__sub">Everything runs from this dashboard once the election exists.</p>
        <ol className="checklist">
          <li>Add each position (President, Secretary, etc.).</li>
          <li>Add candidates and short manifestos under each position.</li>
          <li>Paste the registrant list from your Google Form export.</li>
          <li>Generate one-time codes and distribute them to voters.</li>
          <li>Set the status to “Open for voting” to launch.</li>
          <li>Close voting, then publish results.</li>
        </ol>
      </div>
    </div>
  )
}
