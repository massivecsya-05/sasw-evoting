import { useCallback, useEffect, useRef, useState } from 'react'
import {
  createCandidate,
  createPosition,
  deleteCandidate,
  deletePosition,
  getBallot,
  removeCandidatePhoto,
  uploadCandidatePhoto,
  updateCandidate,
  updatePosition,
} from '../../lib/api'
import type { Candidate, Election, PositionWithCandidates } from '../../lib/types'
import { Loading } from '../../components/Loading'
import { Modal } from '../../components/Modal'
import { CandidateAvatar } from '../../components/CandidateAvatar'
import { IconPlus, IconTrash } from '../../components/icons'

type PositionForm = { id?: string; title: string; description: string }
type CandidateForm = {
  id?: string
  positionId: string
  name: string
  manifesto: string
  photo_url: string
  photoFile: File | null
}

export function BallotTab({ election }: { election: Election }) {
  const [positions, setPositions] = useState<PositionWithCandidates[] | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)
  const [positionForm, setPositionForm] = useState<PositionForm | null>(null)
  const [candidateForm, setCandidateForm] = useState<CandidateForm | null>(null)
  const [saving, setSaving] = useState(false)
  const [photoPreview, setPhotoPreview] = useState<string | null>(null)
  const photoInput = useRef<HTMLInputElement>(null)

  useEffect(() => {
    if (!candidateForm?.photoFile) {
      setPhotoPreview(null)
      return
    }
    const preview = URL.createObjectURL(candidateForm.photoFile)
    setPhotoPreview(preview)
    return () => URL.revokeObjectURL(preview)
  }, [candidateForm?.photoFile])

  const load = useCallback(async () => {
    try {
      setPositions(await getBallot(election.id))
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load positions.')
    }
  }, [election.id])

  useEffect(() => {
    load()
  }, [load])

  const savePosition = async () => {
    if (!positionForm) return
    if (!positionForm.title.trim()) {
      setError('Position title is required.')
      return
    }
    setSaving(true)
    setError(null)
    setNotice(null)
    try {
      if (positionForm.id) {
        await updatePosition(positionForm.id, {
          title: positionForm.title.trim(),
          description: positionForm.description.trim() || null,
        })
        setNotice('Position updated.')
      } else {
        await createPosition({
          election_id: election.id,
          title: positionForm.title.trim(),
          description: positionForm.description.trim() || null,
          sort_order: (positions?.length ?? 0) + 1,
        })
        setNotice('Position added.')
      }
      setPositionForm(null)
      await load()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save the position.')
    } finally {
      setSaving(false)
    }
  }

  const saveCandidate = async () => {
    if (!candidateForm) return
    if (!candidateForm.name.trim()) {
      setError('Candidate name is required.')
      return
    }
    setSaving(true)
    setError(null)
    setNotice(null)
    let uploadedPhotoPath: string | null = null
    try {
      let photoUrl = candidateForm.photo_url.trim() || null
      if (candidateForm.photoFile) {
        const uploadedPhoto = await uploadCandidatePhoto(candidateForm.photoFile)
        uploadedPhotoPath = uploadedPhoto.path
        photoUrl = uploadedPhoto.url
      }
      const payload = {
        name: candidateForm.name.trim(),
        manifesto: candidateForm.manifesto.trim() || null,
        photo_url: photoUrl,
      }
      if (candidateForm.id) {
        await updateCandidate(candidateForm.id, payload)
        setNotice('Candidate updated.')
      } else {
        const position = positions?.find((item) => item.id === candidateForm.positionId)
        await createCandidate({
          position_id: candidateForm.positionId,
          sort_order: (position?.candidates.length ?? 0) + 1,
          ...payload,
        })
        setNotice('Candidate added.')
      }
      uploadedPhotoPath = null
      setCandidateForm(null)
      await load()
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Could not save the candidate.'
      if (uploadedPhotoPath) {
        try {
          await removeCandidatePhoto(uploadedPhotoPath)
        } catch (cleanupError) {
          const cleanupMessage =
            cleanupError instanceof Error ? cleanupError.message : 'Unknown cleanup error.'
          setError(`${message} The unused uploaded photo could not be removed: ${cleanupMessage}`)
          return
        }
      }
      setError(message)
    } finally {
      setSaving(false)
    }
  }

  const removePosition = async (position: PositionWithCandidates) => {
    const confirmed = window.confirm(
      `Delete “${position.title}” and all of its candidates? Any votes in this position will also be removed.`,
    )
    if (!confirmed) return
    try {
      await deletePosition(position.id)
      setNotice('Position deleted.')
      await load()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not delete the position.')
    }
  }

  const removeCandidate = async (candidate: Candidate) => {
    const confirmed = window.confirm(`Delete candidate “${candidate.name}”?`)
    if (!confirmed) return
    try {
      await deleteCandidate(candidate.id)
      setNotice('Candidate deleted.')
      await load()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not delete the candidate.')
    }
  }

  const openNewPosition = () => setPositionForm({ title: '', description: '' })
  const openNewCandidate = (positionId: string) =>
    setCandidateForm({ positionId, name: '', manifesto: '', photo_url: '', photoFile: null })
  const openEditCandidate = (positionId: string, candidate: Candidate) =>
    setCandidateForm({
      id: candidate.id,
      positionId,
      name: candidate.name,
      manifesto: candidate.manifesto ?? '',
      photo_url: candidate.photo_url ?? '',
      photoFile: null,
    })

  const activePosition = candidateForm
    ? positions?.find((item) => item.id === candidateForm.positionId)
    : null

  return (
    <div className="admin-panel">
      {error ? <div className="alert alert--error">{error}</div> : null}
      {notice ? <div className="alert alert--ok">{notice}</div> : null}

      <div className="admin-card">
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            gap: 16,
            flexWrap: 'wrap',
            alignItems: 'center',
          }}
        >
          <div>
            <h2 className="admin-card__title">Positions &amp; candidates</h2>
            <p className="admin-card__sub" style={{ marginBottom: 0 }}>
              Each position is a section on the ballot. Each candidate is a card within it.
            </p>
          </div>
          <button type="button" className="btn btn-gold btn-sm" onClick={openNewPosition}>
            <IconPlus size={15} /> Add position
          </button>
        </div>
      </div>

      {positions === null ? (
        <Loading label="Loading positions…" />
      ) : positions.length === 0 ? (
        <div className="empty">No positions yet. Add the first position to start building the ballot.</div>
      ) : (
        positions.map((position) => (
          <div className="admin-card" key={position.id}>
            <div
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                gap: 16,
                flexWrap: 'wrap',
                alignItems: 'flex-start',
                marginBottom: 14,
              }}
            >
              <div>
                <h3 className="admin-card__title" style={{ fontSize: '1.15rem' }}>
                  {position.title}
                </h3>
                {position.description ? (
                  <p className="admin-card__sub" style={{ marginBottom: 0 }}>
                    {position.description}
                  </p>
                ) : null}
              </div>
              <div className="inline">
                <button
                  type="button"
                  className="btn btn-ghost btn-sm"
                  onClick={() =>
                    setPositionForm({
                      id: position.id,
                      title: position.title,
                      description: position.description ?? '',
                    })
                  }
                >
                  Edit
                </button>
                <button
                  type="button"
                  className="btn btn-danger btn-sm"
                  onClick={() => removePosition(position)}
                >
                  <IconTrash size={14} /> Delete
                </button>
              </div>
            </div>

            {position.candidates.length === 0 ? (
              <div className="empty">No candidates yet.</div>
            ) : (
              <div className="table-wrap">
                <table className="table">
                  <thead>
                    <tr>
                      <th>Candidate</th>
                      <th>Manifesto</th>
                      <th aria-label="Actions" />
                    </tr>
                  </thead>
                  <tbody>
                    {position.candidates.map((candidate) => (
                      <tr key={candidate.id}>
                        <td>
                          <span className="candidate-table-name">
                            <CandidateAvatar name={candidate.name} photoUrl={candidate.photo_url} size={36} />
                            {candidate.name}
                          </span>
                        </td>
                        <td className="muted" style={{ maxWidth: 360 }}>
                          {candidate.manifesto ?? '—'}
                        </td>
                        <td>
                          <div className="cell-actions">
                            <button
                              type="button"
                              className="btn btn-quiet"
                              onClick={() => openEditCandidate(position.id, candidate)}
                            >
                              Edit
                            </button>
                            <button
                              type="button"
                              className="btn btn-quiet"
                              onClick={() => removeCandidate(candidate)}
                            >
                              Delete
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}

            <button
              type="button"
              className="btn btn-ghost btn-sm"
              style={{ marginTop: 14 }}
              onClick={() => openNewCandidate(position.id)}
            >
              <IconPlus size={14} /> Add candidate
            </button>
          </div>
        ))
      )}

      <Modal
        open={positionForm !== null}
        onClose={() => {
          if (!saving) setPositionForm(null)
        }}
        title={positionForm?.id ? 'Edit position' : 'Add position'}
        subtitle="Give the role a clear title and an optional one-line description."
        footer={
          <>
            <button
              type="button"
              className="btn btn-ghost"
              onClick={() => setPositionForm(null)}
              disabled={saving}
            >
              Cancel
            </button>
            <button type="button" className="btn btn-gold" onClick={savePosition} disabled={saving}>
              {saving ? 'Saving…' : 'Save position'}
            </button>
          </>
        }
      >
        {positionForm ? (
          <div className="stack">
            <div className="field">
              <label htmlFor="position-title">Title</label>
              <input
                id="position-title"
                className="input"
                value={positionForm.title}
                onChange={(event) =>
                  setPositionForm((prev) => (prev ? { ...prev, title: event.target.value } : prev))
                }
                placeholder="e.g. President"
              />
            </div>
            <div className="field">
              <label htmlFor="position-description">Description</label>
              <textarea
                id="position-description"
                className="textarea"
                value={positionForm.description}
                onChange={(event) =>
                  setPositionForm((prev) =>
                    prev ? { ...prev, description: event.target.value } : prev,
                  )
                }
                placeholder="What this role is responsible for (optional)."
              />
            </div>
          </div>
        ) : null}
      </Modal>

      <Modal
        open={candidateForm !== null}
        onClose={() => {
          if (!saving) setCandidateForm(null)
        }}
        title={candidateForm?.id ? 'Edit candidate' : 'Add candidate'}
        subtitle={activePosition ? `Position: ${activePosition.title}` : undefined}
        footer={
          <>
            <button
              type="button"
              className="btn btn-ghost"
              onClick={() => setCandidateForm(null)}
              disabled={saving}
            >
              Cancel
            </button>
            <button type="button" className="btn btn-gold" onClick={saveCandidate} disabled={saving}>
              {saving ? 'Saving…' : 'Save candidate'}
            </button>
          </>
        }
      >
        {candidateForm ? (
          <div className="stack">
            <div className="field">
              <label htmlFor="candidate-name">Full name</label>
              <input
                id="candidate-name"
                className="input"
                value={candidateForm.name}
                onChange={(event) =>
                  setCandidateForm((prev) => (prev ? { ...prev, name: event.target.value } : prev))
                }
                placeholder="Candidate’s full name"
              />
            </div>
            <div className="field">
              <label htmlFor="candidate-manifesto">Manifesto</label>
              <textarea
                id="candidate-manifesto"
                className="textarea"
                value={candidateForm.manifesto}
                onChange={(event) =>
                  setCandidateForm((prev) =>
                    prev ? { ...prev, manifesto: event.target.value } : prev,
                  )
                }
                placeholder="A short line shown on the candidate card (optional)."
              />
            </div>
            <div className="field">
              <label htmlFor="candidate-photo">Candidate photo</label>
              <div className="candidate-photo-editor">
                {photoPreview || candidateForm.photo_url ? (
                  <img
                    className="candidate-photo-preview"
                    src={photoPreview ?? candidateForm.photo_url}
                    alt={`Photo preview for ${candidateForm.name || 'candidate'}`}
                  />
                ) : (
                  <CandidateAvatar name={candidateForm.name || 'Candidate'} photoUrl={null} size={76} />
                )}
                <div className="candidate-photo-controls">
                  <input
                    ref={photoInput}
                    id="candidate-photo"
                    className="input photo-file-input"
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    disabled={saving}
                    onChange={(event) => {
                      const file = event.currentTarget.files?.[0]
                      if (!file) return
                      if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
                        setError('Choose a JPEG, PNG or WebP image.')
                        event.currentTarget.value = ''
                        return
                      }
                      if (file.size > 5 * 1024 * 1024) {
                        setError('Candidate photos must be 5 MB or smaller.')
                        event.currentTarget.value = ''
                        return
                      }
                      setError(null)
                      setCandidateForm((prev) => (prev ? { ...prev, photoFile: file } : prev))
                    }}
                  />
                  <span className="hint">JPEG, PNG or WebP. Maximum file size: 5 MB.</span>
                  {candidateForm.photoFile || candidateForm.photo_url ? (
                    <button
                      type="button"
                      className="btn btn-quiet photo-remove"
                      disabled={saving}
                      onClick={() => {
                        setCandidateForm((prev) =>
                          prev ? { ...prev, photo_url: '', photoFile: null } : prev,
                        )
                        if (photoInput.current) photoInput.current.value = ''
                      }}
                    >
                      Remove photo
                    </button>
                  ) : null}
                </div>
              </div>
            </div>
          </div>
        ) : null}
      </Modal>
    </div>
  )
}
