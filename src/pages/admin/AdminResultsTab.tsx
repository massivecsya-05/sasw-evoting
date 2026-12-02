import { useCallback, useEffect, useState } from 'react'
import { getAdminResults, updateElection } from '../../lib/api'
import type { Election, ResultRow } from '../../lib/types'
import { groupResults } from '../../lib/results'
import { ResultsList } from '../../components/ResultsList'
import { Loading } from '../../components/Loading'
import { IconRefresh } from '../../components/icons'

export function AdminResultsTab({
  election,
  onUpdate,
}: {
  election: Election
  onUpdate: (election: Election) => void
}) {
  const [rows, setRows] = useState<ResultRow[] | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  const load = useCallback(async () => {
    setError(null)
    try {
      setRows(await getAdminResults(election.id))
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load the tally.')
    }
  }, [election.id])

  useEffect(() => {
    load()
  }, [load])

  const togglePublish = async () => {
    setBusy(true)
    setError(null)
    try {
      const updated = await updateElection(election.id, {
        results_published: !election.results_published,
      })
      onUpdate(updated)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not update result visibility.')
    } finally {
      setBusy(false)
    }
  }

  const positions = rows ? groupResults(rows) : []

  return (
    <div className="admin-panel">
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          gap: 16,
          flexWrap: 'wrap',
          alignItems: 'flex-end',
        }}
      >
        <div>
          <h2 className="admin-card__title">Live tally</h2>
          <p className="admin-card__sub" style={{ marginBottom: 0 }}>
            {election.results_published
              ? 'These results are visible to the public.'
              : 'Visible to administrators only until you publish.'}
          </p>
        </div>
        <div className="inline">
          <button type="button" className="btn btn-ghost btn-sm" onClick={load} disabled={busy}>
            <IconRefresh size={15} /> Refresh
          </button>
          <button
            type="button"
            className={election.results_published ? 'btn btn-ghost btn-sm' : 'btn btn-gold btn-sm'}
            onClick={togglePublish}
            disabled={busy}
          >
            {election.results_published ? 'Unpublish results' : 'Publish results'}
          </button>
        </div>
      </div>

      {error ? <div className="alert alert--error">{error}</div> : null}

      {rows === null ? (
        <Loading label="Loading tally…" />
      ) : (
        <ResultsList positions={positions} final={election.status === 'closed'} />
      )}
    </div>
  )
}
