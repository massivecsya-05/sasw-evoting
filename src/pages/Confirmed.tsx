import { Link, useLocation } from 'react-router-dom'
import { firstName, formatDateTime } from '../lib/format'
import { IconArrowRight, IconCheck } from '../components/icons'

type ConfirmState = {
  receipt?: string
  votedAt?: string
  electionTitle?: string
  displayName?: string
  answered?: number
}

export function Confirmed() {
  const location = useLocation()
  const state = (location.state ?? null) as ConfirmState | null

  if (!state?.receipt) {
    return (
      <div className="shell center-block">
        <h1 className="section__title">No ballot to show</h1>
        <p className="lead" style={{ margin: '12px auto 24px' }}>
          This page appears after you submit a ballot. If you have already voted, your record is
          safe.
        </p>
        <Link to="/" className="btn btn-ghost">
          Back to home
        </Link>
      </div>
    )
  }

  return (
    <div className="shell confirm-wrap">
      <div className="receipt panel">
        <div className="receipt__icon">
          <IconCheck size={30} />
        </div>
        <h1 className="receipt__title">Your ballot is in.</h1>
        <p className="receipt__text">
          Thank you{state.displayName ? `, ${firstName(state.displayName)}` : ''}. Your vote has
          been recorded and your code can no longer be used.
        </p>
        <div className="receipt__code">{state.receipt}</div>
        <div className="receipt__meta">
          <span>Submitted {formatDateTime(state.votedAt)}</span>
          <span>
            {state.answered ?? 0} position{state.answered === 1 ? '' : 's'} recorded
          </span>
          {state.electionTitle ? <span>{state.electionTitle}</span> : null}
        </div>
        <div className="inline" style={{ justifyContent: 'center', marginTop: 28 }}>
          <Link to="/" className="btn btn-ghost">
            Done
          </Link>
          <Link to="/results" className="btn btn-gold">
            View results <IconArrowRight size={18} />
          </Link>
        </div>
      </div>
    </div>
  )
}
