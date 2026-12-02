import { useEffect, useMemo, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { getBallot, getPublicElection, submitBallot } from '../lib/api'
import type { Election, PositionWithCandidates } from '../lib/types'
import { clearVoterSession, loadVoterSession } from '../lib/session'
import { voterErrorMessage } from '../lib/errors'
import { Loading } from '../components/Loading'
import { Modal } from '../components/Modal'
import { IconArrowRight, IconCheck } from '../components/icons'
import { firstName, initials } from '../lib/format'

const ABSTAIN = '__abstain__'

export function Ballot() {
  const navigate = useNavigate()
  const session = useMemo(() => loadVoterSession(), [])
  const [election, setElection] = useState<Election | null | undefined>(undefined)
  const [positions, setPositions] = useState<PositionWithCandidates[] | null>(null)
  const [choices, setChoices] = useState<Record<string, string>>({})
  const [error, setError] = useState<string | null>(null)
  const [reviewOpen, setReviewOpen] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const [submitError, setSubmitError] = useState<string | null>(null)

  useEffect(() => {
    if (!session) navigate('/vote', { replace: true })
  }, [session, navigate])

  useEffect(() => {
    if (!session) return
    let active = true
    ;(async () => {
      try {
        const current = await getPublicElection()
        if (!active) return
        if (!current || current.id !== session.electionId) {
          clearVoterSession()
          navigate('/vote', { replace: true })
          return
        }
        setElection(current)
        const ballot = await getBallot(current.id)
        if (active) setPositions(ballot)
      } catch (err) {
        if (active) setError(err instanceof Error ? err.message : 'Unable to load the ballot.')
      }
    })()
    return () => {
      active = false
    }
  }, [session, navigate])

  if (!session) return null

  const total = positions?.length ?? 0
  const answered = positions ? positions.filter((position) => choices[position.id]).length : 0
  const allAnswered = total > 0 && answered === total

  const choose = (positionId: string, candidateId: string) =>
    setChoices((prev) => ({ ...prev, [positionId]: candidateId }))

  const abstain = (positionId: string) =>
    setChoices((prev) => ({ ...prev, [positionId]: ABSTAIN }))

  const handleSubmit = async () => {
    if (!election) return
    setSubmitting(true)
    setSubmitError(null)
    const selections = Object.fromEntries(
      Object.entries(choices).filter(([, value]) => value !== ABSTAIN),
    )
    try {
      const result = await submitBallot(election.id, session.username, session.code, selections)
      if (!result.ok) {
        setSubmitError(voterErrorMessage(result.error))
        if (result.error === 'INVALID' || result.error === 'ALREADY_VOTED') {
          clearVoterSession()
        }
        return
      }
      clearVoterSession()
      navigate('/confirmed', {
        replace: true,
        state: {
          receipt: result.receipt,
          votedAt: result.voted_at,
          electionTitle: election.title,
          displayName: session.displayName,
          answered: Object.keys(selections).length,
        },
      })
    } catch (err) {
      setSubmitError(
        err instanceof Error ? err.message : 'Your ballot could not be submitted. Please try again.',
      )
    } finally {
      setSubmitting(false)
    }
  }

  const closeReview = () => {
    if (!submitting) setReviewOpen(false)
  }

  return (
    <>
      <div className="shell ballot-head">
        <div>
          <span className="eyebrow">{election?.title ?? 'SASW Election'}</span>
          <h1 className="ballot-greeting" style={{ marginTop: 14 }}>
            Hello {firstName(session.displayName) || 'voter'}, cast your ballot.
          </h1>
          <p className="lead" style={{ marginTop: 12 }}>
            Select one candidate for each position. You may abstain on any position. Review before
            submitting — your ballot is final.
          </p>
        </div>
        <div className="ballot-progress">
          <div className="ballot-progress__label">
            <span>Answered</span>
            <span>
              {answered} / {total}
            </span>
          </div>
          <div className="progress">
            <div
              className="progress__fill"
              style={{ width: total > 0 ? `${(answered / total) * 100}%` : '0%' }}
            />
          </div>
        </div>
      </div>

      <div className="shell">
        {error ? (
          <div className="alert alert--error" style={{ marginBottom: 20 }}>
            {error}
          </div>
        ) : null}

        {election && election.status !== 'open' ? (
          <div className="center-block">
            <h2 className="section__title">Voting is not open</h2>
            <p className="lead" style={{ margin: '12px auto 24px' }}>
              {election.status === 'closed'
                ? 'This election has closed. Your ballot can no longer be submitted.'
                : 'The ballot is not open yet. Please check back later.'}
            </p>
            <Link to="/results" className="btn btn-ghost">
              View results
            </Link>
          </div>
        ) : positions === null ? (
          <Loading label="Loading your ballot…" />
        ) : positions.length === 0 ? (
          <div className="empty">No positions have been published for this election yet.</div>
        ) : (
          <>
            <div className="positions">
              {positions.map((position, index) => {
                const choice = choices[position.id]
                const hint = choice
                  ? choice === ABSTAIN
                    ? 'Abstained'
                    : 'Selected'
                  : 'Choose one'
                return (
                  <section className="position" key={position.id}>
                    <div className="position__head">
                      <div>
                        <div className="position__title-row">
                          <span className="position__index">
                            {String(index + 1).padStart(2, '0')}
                          </span>
                          <h2 className="position__title">{position.title}</h2>
                        </div>
                        {position.description ? (
                          <p className="position__desc">{position.description}</p>
                        ) : null}
                      </div>
                      <span className={`position__hint${choice ? ' is-done' : ''}`}>{hint}</span>
                    </div>

                    <div className="candidate-grid">
                      {position.candidates.map((candidate) => {
                        const selected = choice === candidate.id
                        return (
                          <button
                            key={candidate.id}
                            type="button"
                            className={`candidate${selected ? ' is-selected' : ''}`}
                            onClick={() => choose(position.id, candidate.id)}
                            aria-pressed={selected}
                          >
                            <span className="candidate__portrait">
                              {candidate.photo_url ? (
                                <img src={candidate.photo_url} alt="" loading="lazy" />
                              ) : (
                                <span className="candidate__initials">
                                  {initials(candidate.name)}
                                </span>
                              )}
                              <span className="candidate__fade" />
                              <span className="candidate__check">
                                <IconCheck size={16} />
                              </span>
                            </span>
                            <span className="candidate__body">
                              <span className="candidate__name">{candidate.name}</span>
                              {candidate.manifesto ? (
                                <span className="candidate__manifesto">{candidate.manifesto}</span>
                              ) : null}
                              <span className="candidate__select">
                                {selected ? (
                                  <>
                                    <IconCheck size={14} /> Selected
                                  </>
                                ) : (
                                  'Select candidate'
                                )}
                              </span>
                            </span>
                          </button>
                        )
                      })}
                    </div>

                    <button
                      type="button"
                      className={`candidate__abstain${choice === ABSTAIN ? ' is-active' : ''}`}
                      onClick={() => abstain(position.id)}
                    >
                      {choice === ABSTAIN ? <IconCheck size={14} /> : null}
                      Abstain from {position.title}
                    </button>
                  </section>
                )
              })}
            </div>

            <div className="ballot-actions">
              <div className="shell ballot-actions__inner">
                <span className="ballot-actions__count">
                  <strong>{answered}</strong> of <strong>{total}</strong> positions answered
                </span>
                <button
                  type="button"
                  className="btn btn-gold"
                  disabled={!allAnswered}
                  onClick={() => {
                    setSubmitError(null)
                    setReviewOpen(true)
                  }}
                >
                  Review ballot <IconArrowRight size={18} />
                </button>
              </div>
            </div>
          </>
        )}
      </div>

      <Modal
        open={reviewOpen}
        onClose={closeReview}
        title="Review your ballot"
        subtitle="Check your choices. Your ballot cannot be changed after submission."
        footer={
          <>
            <button type="button" className="btn btn-ghost" onClick={closeReview} disabled={submitting}>
              Back
            </button>
            <button type="button" className="btn btn-gold" onClick={handleSubmit} disabled={submitting}>
              {submitting ? 'Submitting…' : 'Submit ballot'}
            </button>
          </>
        }
      >
        {submitError ? (
          <div className="alert alert--error" style={{ marginBottom: 16 }}>
            {submitError}
          </div>
        ) : null}
        <div className="review-list">
          {positions?.map((position) => {
            const choice = choices[position.id]
            const candidate = position.candidates.find((item) => item.id === choice)
            const isEmpty = !choice || choice === ABSTAIN
            return (
              <div className={`review-item${isEmpty ? ' review-item--empty' : ''}`} key={position.id}>
                <div>
                  <div className="review-item__pos">{position.title}</div>
                  <div className="review-item__cand">
                    {choice === ABSTAIN
                      ? 'Abstain — no selection'
                      : candidate?.name ?? 'Not answered'}
                  </div>
                </div>
              </div>
            )
          })}
        </div>
      </Modal>
    </>
  )
}
