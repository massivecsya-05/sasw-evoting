import { useEffect, useState, type FormEvent } from 'react'
import { getBallot, getVoterStats, updateElection } from '../../lib/api'
import type { Election, ElectionStatus, VoterStats } from '../../lib/types'
import { StatusBadge } from '../../components/StatusBadge'

function toLocalInput(value: string | null): string {
  if (!value) return ''
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return ''
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(
    date.getHours(),
  )}:${pad(date.getMinutes())}`
}

function fromLocalInput(value: string): string | null {
  if (!value) return null
  const date = new Date(value)
  return Number.isNaN(date.getTime()) ? null : date.toISOString()
}

export function OverviewTab({
  election,
  onUpdate,
}: {
  election: Election
  onUpdate: (election: Election) => void
}) {
  const [stats, setStats] = useState<VoterStats | null>(null)
  const [positionCount, setPositionCount] = useState<number | null>(null)

  const [title, setTitle] = useState(election.title)
  const [subtitle, setSubtitle] = useState(election.subtitle ?? '')
  const [description, setDescription] = useState(election.description ?? '')
  const [status, setStatus] = useState<ElectionStatus>(election.status)
  const [opensAt, setOpensAt] = useState(toLocalInput(election.opens_at))
  const [closesAt, setClosesAt] = useState(toLocalInput(election.closes_at))

  const [saving, setSaving] = useState(false)
  const [publishing, setPublishing] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)

  useEffect(() => {
    setTitle(election.title)
    setSubtitle(election.subtitle ?? '')
    setDescription(election.description ?? '')
    setStatus(election.status)
    setOpensAt(toLocalInput(election.opens_at))
    setClosesAt(toLocalInput(election.closes_at))
  }, [election])

  useEffect(() => {
    let active = true
    ;(async () => {
      try {
        const [voterStats, ballot] = await Promise.all([
          getVoterStats(election.id),
          getBallot(election.id),
        ])
        if (!active) return
        setStats(voterStats)
        setPositionCount(ballot.length)
      } catch (err) {
        if (active) setError(err instanceof Error ? err.message : 'Unable to load election stats.')
      }
    })()
    return () => {
      active = false
    }
  }, [election.id])

  const turnout = stats && stats.total > 0 ? Math.round((stats.voted / stats.total) * 100) : 0

  const save = async (event: FormEvent) => {
    event.preventDefault()
    if (!title.trim()) {
      setError('The election title is required.')
      return
    }
    setSaving(true)
    setError(null)
    setNotice(null)
    try {
      const updated = await updateElection(election.id, {
        title: title.trim(),
        subtitle: subtitle.trim() || null,
        description: description.trim() || null,
        status,
        opens_at: fromLocalInput(opensAt),
        closes_at: fromLocalInput(closesAt),
      })
      onUpdate(updated)
      setNotice('Election settings saved.')
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save settings.')
    } finally {
      setSaving(false)
    }
  }

  const togglePublish = async () => {
    setPublishing(true)
    setError(null)
    setNotice(null)
    try {
      const updated = await updateElection(election.id, {
        results_published: !election.results_published,
      })
      onUpdate(updated)
      setNotice(
        updated.results_published
          ? 'Results are now public.'
          : 'Results are now hidden from the public.',
      )
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not update result visibility.')
    } finally {
      setPublishing(false)
    }
  }

  return (
    <div className="admin-panel">
      {error ? <div className="alert alert--error">{error}</div> : null}
      {notice ? <div className="alert alert--ok">{notice}</div> : null}

      <div className="stat-grid">
        <div className="stat">
          <div className="stat__value">{stats ? stats.total : '—'}</div>
          <div className="stat__label">Registered voters</div>
        </div>
        <div className="stat">
          <div className="stat__value">{stats ? stats.voted : '—'}</div>
          <div className="stat__label">Ballots cast</div>
        </div>
        <div className="stat">
          <div className="stat__value">{stats ? `${turnout}%` : '—'}</div>
          <div className="stat__label">Turnout</div>
        </div>
        <div className="stat">
          <div className="stat__value">{positionCount ?? '—'}</div>
          <div className="stat__label">Positions</div>
        </div>
      </div>

      <div className="admin-grid">
        <div className="admin-card">
          <h2 className="admin-card__title">Election details</h2>
          <p className="admin-card__sub">Shown on the public landing page and results page.</p>
          <form className="stack" onSubmit={save}>
            <div className="form-grid">
              <div className="field span-2">
                <label htmlFor="election-title">Title</label>
                <input
                  id="election-title"
                  className="input"
                  value={title}
                  onChange={(event) => setTitle(event.target.value)}
                />
              </div>
              <div className="field span-2">
                <label htmlFor="election-subtitle">Subtitle</label>
                <input
                  id="election-subtitle"
                  className="input"
                  value={subtitle}
                  onChange={(event) => setSubtitle(event.target.value)}
                />
              </div>
              <div className="field span-2">
                <label htmlFor="election-description">Description</label>
                <textarea
                  id="election-description"
                  className="textarea"
                  value={description}
                  onChange={(event) => setDescription(event.target.value)}
                />
              </div>
              <div className="field">
                <label htmlFor="election-status">Status</label>
                <select
                  id="election-status"
                  className="select"
                  value={status}
                  onChange={(event) => setStatus(event.target.value as ElectionStatus)}
                >
                  <option value="draft">Draft — hidden</option>
                  <option value="open">Open for voting</option>
                  <option value="closed">Closed</option>
                </select>
              </div>
              <div className="field">
                <label htmlFor="election-opens">Opens at (optional)</label>
                <input
                  id="election-opens"
                  type="datetime-local"
                  className="input"
                  value={opensAt}
                  onChange={(event) => setOpensAt(event.target.value)}
                />
              </div>
              <div className="field">
                <label htmlFor="election-closes">Closes at (optional)</label>
                <input
                  id="election-closes"
                  type="datetime-local"
                  className="input"
                  value={closesAt}
                  onChange={(event) => setClosesAt(event.target.value)}
                />
              </div>
            </div>
            <div className="inline">
              <button type="submit" className="btn btn-gold" disabled={saving}>
                {saving ? 'Saving…' : 'Save settings'}
              </button>
              <span className="hint">
                Set the status to “Open for voting” when you are ready to launch.
              </span>
            </div>
          </form>
        </div>

        <div className="admin-card">
          <h2 className="admin-card__title">Publish results</h2>
          <p className="admin-card__sub">
            Published results are visible to everyone on the public results page.
          </p>
          <div className="inline" style={{ marginBottom: 16 }}>
            <StatusBadge status={election.status} />
            {election.results_published ? (
              <span className="badge badge--ok">Results published</span>
            ) : (
              <span className="badge">Results hidden</span>
            )}
          </div>
          <button
            type="button"
            className={election.results_published ? 'btn btn-ghost' : 'btn btn-gold'}
            onClick={togglePublish}
            disabled={publishing}
          >
            {publishing
              ? 'Updating…'
              : election.results_published
                ? 'Unpublish results'
                : 'Publish results'}
          </button>

          <div style={{ marginTop: 26 }}>
            <h3 className="admin-card__title" style={{ fontSize: '1.02rem' }}>
              Turnout
            </h3>
            <div className="progress" style={{ marginTop: 10 }}>
              <div className="progress__fill" style={{ width: `${turnout}%` }} />
            </div>
            <p className="hint" style={{ marginTop: 8 }}>
              {stats
                ? `${stats.voted} of ${stats.total} registered voters have cast a ballot.`
                : 'Loading turnout…'}
            </p>
          </div>
        </div>
      </div>
    </div>
  )
}
