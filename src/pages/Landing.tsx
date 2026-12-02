import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { getBallot, getPublicElection } from '../lib/api'
import type { Election, PositionWithCandidates } from '../lib/types'
import { StatusBadge } from '../components/StatusBadge'
import {
  IconArrowRight,
  IconBallot,
  IconCalendar,
  IconShield,
} from '../components/icons'
import { formatDate } from '../lib/format'

export function Landing() {
  const [election, setElection] = useState<Election | null | undefined>(undefined)
  const [ballot, setBallot] = useState<PositionWithCandidates[]>([])
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    let active = true
    ;(async () => {
      try {
        const current = await getPublicElection()
        if (!active) return
        setElection(current)
        if (current) {
          const positions = await getBallot(current.id)
          if (active) setBallot(positions)
        }
      } catch (err) {
        if (!active) return
        setError(err instanceof Error ? err.message : 'Unable to load this election.')
        setElection(null)
      }
    })()
    return () => {
      active = false
    }
  }, [])

  const isOpen = election?.status === 'open'
  const candidateCount = ballot.reduce((sum, position) => sum + position.candidates.length, 0)

  return (
    <>
      <section className="hero">
        <div className="shell hero__inner">
          <span className="eyebrow">Student Association of Social Workers · DMI LL Campus</span>
          <h1 className="hero__title">
            Your voice,
            <br />
            <span className="serif-italic">your association.</span>
          </h1>
          <p className="hero__lead">
            {election?.description ??
              'Elect the executive committee that represents social work students at DMI LL Campus. One student, one ballot — every vote counts.'}
          </p>

          {error ? (
            <div className="alert alert--error" style={{ marginTop: 24 }}>
              {error}
            </div>
          ) : null}

          <div className="hero__actions">
            {isOpen ? (
              <Link to="/vote" className="btn btn-gold">
                Cast your vote <IconArrowRight size={18} />
              </Link>
            ) : (
              <button type="button" className="btn btn-gold" disabled>
                {election?.status === 'closed'
                  ? 'Voting closed'
                  : election
                    ? 'Voting not open'
                    : 'Voting unavailable'}
              </button>
            )}
            <Link to="/results" className="btn btn-ghost">
              View results
            </Link>
          </div>

          <div className="hero__meta">
            {election ? <StatusBadge status={election.status} /> : null}
            {election?.closes_at ? (
              <span className="badge">
                <IconCalendar size={14} /> Closes {formatDate(election.closes_at)}
              </span>
            ) : null}
            {ballot.length > 0 ? (
              <span className="badge">
                <IconBallot size={14} /> {ballot.length} positions · {candidateCount} candidates
              </span>
            ) : null}
            <span className="badge">
              <IconShield size={14} /> One ballot per student
            </span>
          </div>
        </div>
      </section>

      <div className="shell">
        <div className="hero__rule" />
      </div>

      <section className="shell" aria-label="How voting works">
        <div className="steps">
          <div className="step">
            <span className="step__index">01 — Verify</span>
            <h2 className="step__title">Use your personal code</h2>
            <p className="step__text">
              Enter the username and one-time code the association issued to you. Codes work once
              and are checked against the voter list.
            </p>
          </div>
          <div className="step">
            <span className="step__index">02 — Choose</span>
            <h2 className="step__title">One pick per position</h2>
            <p className="step__text">
              Select a candidate for each position on the ballot. You may abstain on any position
              you prefer not to decide.
            </p>
          </div>
          <div className="step">
            <span className="step__index">03 — Submit</span>
            <h2 className="step__title">Confirm your ballot</h2>
            <p className="step__text">
              Review your choices, then submit. Your ballot is recorded once and cannot be changed
              afterwards.
            </p>
          </div>
        </div>
      </section>
    </>
  )
}
