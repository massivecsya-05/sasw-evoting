import { useCallback, useEffect, useMemo, useState, type ChangeEvent, type FormEvent } from 'react'
import {
  addVoters,
  deleteVoter,
  generateCodes,
  getVoterStats,
  listVoters,
} from '../../lib/api'
import type { CodeRow, Election, Voter, VoterStats } from '../../lib/types'
import { Loading } from '../../components/Loading'
import { IconDownload, IconKey, IconPlus, IconTrash } from '../../components/icons'
import { downloadCsv, formatDateTime } from '../../lib/format'

type VoterRow = { username: string; display_name: string; phone?: string | null }

function parseVoterCsv(text: string): VoterRow[] {
  const lines = text
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean)
  const rows: VoterRow[] = []
  lines.forEach((line, index) => {
    const parts = line.split(/[,\t;]/).map((part) => part.trim())
    const [username, displayName, phone] = parts
    if (!username) return
    if (index === 0 && /username/i.test(username) && /name/i.test(displayName ?? '')) return
    rows.push({
      username,
      display_name: displayName || username,
      phone: phone || null,
    })
  })
  return rows
}

export function VotersTab({ election }: { election: Election }) {
  const [voters, setVoters] = useState<Voter[] | null>(null)
  const [stats, setStats] = useState<VoterStats | null>(null)
  const [codes, setCodes] = useState<CodeRow[] | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [search, setSearch] = useState('')
  const [showImport, setShowImport] = useState(false)
  const [showAdd, setShowAdd] = useState(false)
  const [importText, setImportText] = useState('')
  const [fileName, setFileName] = useState('')
  const [single, setSingle] = useState({ username: '', display_name: '', phone: '' })

  const load = useCallback(async () => {
    try {
      const [list, voterStats] = await Promise.all([
        listVoters(election.id),
        getVoterStats(election.id),
      ])
      setVoters(list)
      setStats(voterStats)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load voters.')
    }
  }, [election.id])

  useEffect(() => {
    load()
  }, [load])

  const filtered = useMemo(() => {
    if (!voters) return []
    const query = search.trim().toLowerCase()
    if (!query) return voters
    return voters.filter(
      (voter) =>
        voter.username.toLowerCase().includes(query) ||
        voter.display_name.toLowerCase().includes(query),
    )
  }, [voters, search])

  const pending = stats ? Math.max(0, stats.total - stats.voted) : 0
  const turnout = stats && stats.total > 0 ? Math.round((stats.voted / stats.total) * 100) : 0

  const onFile = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0]
    if (!file) return
    try {
      const text = await file.text()
      setImportText(text)
      setFileName(file.name)
      setShowImport(true)
      setError(null)
    } catch {
      setError('Could not read that file.')
    } finally {
      event.target.value = ''
    }
  }

  const importRows = async () => {
    const rows = parseVoterCsv(importText)
    if (rows.length === 0) {
      setError('Paste at least one row formatted as username, full name, phone (optional).')
      return
    }
    setBusy(true)
    setError(null)
    setNotice(null)
    try {
      const count = await addVoters(election.id, rows)
      setNotice(
        `Imported ${count} voter${count === 1 ? '' : 's'}. Existing usernames were skipped.`,
      )
      setImportText('')
      setFileName('')
      setShowImport(false)
      await load()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not import voters.')
    } finally {
      setBusy(false)
    }
  }

  const addOne = async (event: FormEvent) => {
    event.preventDefault()
    if (!single.username.trim() || !single.display_name.trim()) {
      setError('Username and full name are required.')
      return
    }
    setBusy(true)
    setError(null)
    setNotice(null)
    try {
      await addVoters(election.id, [single])
      setNotice('Voter added.')
      setSingle({ username: '', display_name: '', phone: '' })
      setShowAdd(false)
      await load()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not add the voter.')
    } finally {
      setBusy(false)
    }
  }

  const makeCodes = async () => {
    setBusy(true)
    setError(null)
    setNotice(null)
    setCodes(null)
    try {
      const result = await generateCodes(election.id)
      if (result.length === 0) {
        setNotice('Every voter already has a code. Import more voters to generate new codes.')
      } else {
        setCodes(result)
        setNotice(
          `Generated ${result.length} code${result.length === 1 ? '' : 's'}. Copy or download now — codes are shown only once.`,
        )
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not generate codes.')
    } finally {
      setBusy(false)
    }
  }

  const downloadCodes = () => {
    if (!codes) return
    downloadCsv('sasw-voting-codes.csv', [
      ['username', 'display_name', 'code'],
      ...codes.map((row) => [row.username, row.display_name, row.code]),
    ])
  }

  const downloadTemplate = () => {
    downloadCsv('sasw-voters-template.csv', [
      ['username', 'display_name', 'phone'],
      ['sasw001', 'Thandiwe Banda', '+265 999 000 000'],
    ])
  }

  const removeVoter = async (voter: Voter) => {
    const confirmed = window.confirm(
      `Remove ${voter.display_name} (${voter.username})?${voter.has_voted ? ' This voter has already voted.' : ''}`,
    )
    if (!confirmed) return
    try {
      await deleteVoter(voter.id)
      setNotice('Voter removed.')
      await load()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not remove the voter.')
    }
  }

  return (
    <div className="admin-panel">
      {error ? <div className="alert alert--error">{error}</div> : null}
      {notice ? <div className="alert alert--ok">{notice}</div> : null}

      <div className="stat-grid">
        <div className="stat">
          <div className="stat__value">{stats ? stats.total : '—'}</div>
          <div className="stat__label">Registered</div>
        </div>
        <div className="stat">
          <div className="stat__value">{stats ? stats.voted : '—'}</div>
          <div className="stat__label">Voted</div>
        </div>
        <div className="stat">
          <div className="stat__value">{stats ? pending : '—'}</div>
          <div className="stat__label">Pending</div>
        </div>
        <div className="stat">
          <div className="stat__value">{stats ? `${turnout}%` : '—'}</div>
          <div className="stat__label">Turnout</div>
        </div>
      </div>

      <div className="admin-grid">
        <div className="admin-card">
          <h2 className="admin-card__title">Import voters</h2>
          <p className="admin-card__sub">
            Paste or upload the registrant list from your Google Form export. One voter per line:
            username, full name, phone (optional).
          </p>
          <div className="inline" style={{ marginBottom: 14 }}>
            <button type="button" className="btn btn-ghost btn-sm" onClick={downloadTemplate}>
              <IconDownload size={14} /> Template
            </button>
            <button
              type="button"
              className="btn btn-ghost btn-sm"
              onClick={() => setShowImport((value) => !value)}
            >
              Paste list
            </button>
            <button
              type="button"
              className="btn btn-ghost btn-sm"
              onClick={() => setShowAdd((value) => !value)}
            >
              <IconPlus size={14} /> Add one
            </button>
          </div>
          <input
            type="file"
            className="input"
            accept=".csv,text/csv,text/plain"
            onChange={onFile}
            aria-label="Upload voter CSV"
          />
          {fileName ? <p className="hint" style={{ marginTop: 8 }}>Loaded {fileName}</p> : null}

          {showImport ? (
            <div className="stack" style={{ marginTop: 14 }}>
              <textarea
                className="textarea"
                value={importText}
                onChange={(event) => setImportText(event.target.value)}
                placeholder={'sasw001, Thandiwe Banda, +265 999 000 000\nsasw002, Chisomo Mwale'}
                rows={6}
              />
              <div className="inline">
                <button type="button" className="btn btn-gold btn-sm" onClick={importRows} disabled={busy}>
                  {busy ? 'Importing…' : 'Import voters'}
                </button>
                <span className="hint">{parseVoterCsv(importText).length} row(s) detected</span>
              </div>
            </div>
          ) : null}

          {showAdd ? (
            <form className="stack" style={{ marginTop: 14 }} onSubmit={addOne}>
              <div className="form-grid">
                <div className="field">
                  <label htmlFor="v-username">Username</label>
                  <input
                    id="v-username"
                    className="input"
                    value={single.username}
                    onChange={(event) => setSingle((prev) => ({ ...prev, username: event.target.value }))}
                    placeholder="sasw001"
                  />
                </div>
                <div className="field">
                  <label htmlFor="v-name">Full name</label>
                  <input
                    id="v-name"
                    className="input"
                    value={single.display_name}
                    onChange={(event) =>
                      setSingle((prev) => ({ ...prev, display_name: event.target.value }))
                    }
                  />
                </div>
                <div className="field span-2">
                  <label htmlFor="v-phone">Phone (optional)</label>
                  <input
                    id="v-phone"
                    className="input"
                    value={single.phone}
                    onChange={(event) => setSingle((prev) => ({ ...prev, phone: event.target.value }))}
                  />
                </div>
              </div>
              <button type="submit" className="btn btn-gold btn-sm" disabled={busy}>
                Add voter
              </button>
            </form>
          ) : null}
        </div>

        <div className="admin-card">
          <h2 className="admin-card__title">Voting codes</h2>
          <p className="admin-card__sub">
            Generate a unique one-time code for every voter who does not have one. Only a hash is
            stored — the codes below are shown once, so download or copy them before leaving.
          </p>
          <button type="button" className="btn btn-gold" onClick={makeCodes} disabled={busy}>
            <IconKey size={16} /> {busy ? 'Generating…' : 'Generate codes'}
          </button>

          {codes ? (
            <div style={{ marginTop: 16 }}>
              <div className="code-box">
                {codes.map((row) => `${row.username}  ·  ${row.code}`).join('\n')}
              </div>
              <div className="inline" style={{ marginTop: 12 }}>
                <button type="button" className="btn btn-ghost btn-sm" onClick={downloadCodes}>
                  <IconDownload size={14} /> Download CSV
                </button>
                <button type="button" className="btn btn-quiet" onClick={() => setCodes(null)}>
                  Hide codes
                </button>
              </div>
            </div>
          ) : null}
        </div>
      </div>

      <div className="admin-card">
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            gap: 16,
            flexWrap: 'wrap',
            alignItems: 'center',
            marginBottom: 14,
          }}
        >
          <div>
            <h2 className="admin-card__title">Voter roster</h2>
            <p className="admin-card__sub" style={{ marginBottom: 0 }}>
              {voters ? `${voters.length} registered voter${voters.length === 1 ? '' : 's'}` : 'Loading…'}
            </p>
          </div>
          <input
            className="input"
            style={{ maxWidth: 260 }}
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Search username or name"
            aria-label="Search voters"
          />
        </div>

        {voters === null ? (
          <Loading label="Loading voters…" />
        ) : filtered.length === 0 ? (
          <div className="empty">
            {voters.length === 0
              ? 'No voters yet. Import your registrant list above.'
              : 'No voters match that search.'}
          </div>
        ) : (
          <div className="table-wrap">
            <table className="table">
              <thead>
                <tr>
                  <th>Username</th>
                  <th>Full name</th>
                  <th>Status</th>
                  <th>Voted at</th>
                  <th aria-label="Actions" />
                </tr>
              </thead>
              <tbody>
                {filtered.map((voter) => (
                  <tr key={voter.id}>
                    <td>{voter.username}</td>
                    <td>{voter.display_name}</td>
                    <td>
                      {voter.has_voted ? (
                        <span className="badge badge--ok">Voted</span>
                      ) : (
                        <span className="badge">Pending</span>
                      )}
                    </td>
                    <td className="faint">{voter.voted_at ? formatDateTime(voter.voted_at) : '—'}</td>
                    <td>
                      <div className="cell-actions">
                        <button
                          type="button"
                          className="btn btn-quiet"
                          onClick={() => removeVoter(voter)}
                        >
                          <IconTrash size={14} /> Remove
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  )
}
