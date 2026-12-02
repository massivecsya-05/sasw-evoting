import { useCallback, useEffect, useState } from 'react'
import { getPublicElection, getResults } from '../lib/api'
import type { Election, ResultRow } from '../lib/types'
import { groupResults } from '../lib/results'
import { ResultsList } from '../components/ResultsList'
import { StatusBadge } from '../components/StatusBadge'
import { Loading } from '../components/Loading'
import { IconRefresh } from '../components/icons'
import { formatDate } from '../lib/format'

export function Results() {
  const [election, setElection] = useState<Election | null | undefined>(undefined)
  const [rows, setRows] = useState<ResultRow[] | null>(null)
  const [notPublished, setNotPublished] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)

  const load = useCallback(async () => {
    setLoading(true)
    setError(null)
    setNotPublished(false)
    try {
      const current = await getPublicElection()
      setElection(current)
      if (current) {
        const result = await getResults(current.id)
        if (result === null) {
          setNotPublished(true)
          setRows(null)
        } else {
          setRows(result)
        }
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load results.')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    load()
  }, [load])

  const positions = rows ? groupResults(rows) : []

  return (
    <div className="shell">
      <div className="section__head" style={{ marginTop: 40 }}>
        <div>
          <span className="eyebrow">SASW · DMI LL Campus</span>
          <h1 className="section__title" style={{ marginTop: 14 }}>
            Election results
          </h1>
          {election ? <p className="section__sub">{election.title}</p> : null}
        </div>
        <div className="inline">
          {election ? <StatusBadge status={election.status} /> : null}
          {election?.results_published ? <span className="badge badge--ok">Published</span> : null}
          <button
            type="button"
            className="btn btn-ghost btn-sm"
            onClick={load}
            disabled={loading}
          >
            <IconRefresh size={15} /> Refresh
          </button>
        </div>
      </div>

      {loading ? (
        <Loading label="Loading results…" />
      ) : error ? (
        <div className="alert alert--error">{error}</div>
      ) : !election ? (
        <div className="empty">No election has been published yet.</div>
      ) : notPublished ? (
        <div className="card" style={{ maxWidth: 560 }}>
          <h2 className="section__title" style={{ fontSize: '1.5rem' }}>
            Results are not published yet.
          </h2>
          <p className="lead" style={{ marginTop: 10 }}>
            {election.status === 'open'
              ? `Voting is still open. Results will appear here after the ballot closes${
                  election.closes_at ? ` on ${formatDate(election.closes_at)}` : ''
                }.`
              : 'The election has closed. The association will publish the results shortly.'}
          </p>
        </div>
      ) : (
        <ResultsList positions={positions} final={election.status === 'closed'} />
      )}
    </div>
  )
}
