import type { ResultPosition } from '../lib/types'
import { formatNumber } from '../lib/format'
import { CandidateAvatar } from './CandidateAvatar'
import { IconCrown } from './icons'

export function ResultsList({
  positions,
  final,
}: {
  positions: ResultPosition[]
  final: boolean
}) {
  if (positions.length === 0) {
    return <div className="empty">No positions have been published for this election.</div>
  }

  return (
    <div className="results">
      {positions.map((position) => (
        <section className="result-position" key={position.id}>
          <div className="result-position__head">
            <h2 className="result-position__title">{position.title}</h2>
            <span className="result-position__meta">
              {formatNumber(position.totalVotes)} vote{position.totalVotes === 1 ? '' : 's'} counted
            </span>
          </div>
          <div className="result-list">
            {position.candidates.map((candidate, index) => (
              <div
                className={`result-row${candidate.winner ? ' is-winner' : ''}`}
                key={candidate.id}
              >
                <div className="result-rank">{index + 1}</div>
                <CandidateAvatar name={candidate.name} photoUrl={candidate.photo_url} />
                <div className="result-info">
                  <div className="result-name-row">
                    <span className="result-name">{candidate.name}</span>
                    {candidate.winner ? (
                      <span className="badge badge--gold" style={{ padding: '3px 9px', fontSize: '0.66rem' }}>
                        <IconCrown size={12} /> {final ? 'Elected' : 'Leading'}
                      </span>
                    ) : null}
                  </div>
                  <div className="result-bar">
                    <div className="result-bar__fill" style={{ width: `${candidate.pct}%` }} />
                  </div>
                </div>
                <div className="result-votes">
                  <div className="result-votes__count">{formatNumber(candidate.votes)}</div>
                  <div className="result-votes__pct">{candidate.pct}%</div>
                </div>
              </div>
            ))}
          </div>
        </section>
      ))}
    </div>
  )
}
