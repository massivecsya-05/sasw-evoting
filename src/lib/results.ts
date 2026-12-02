import type { ResultPosition, ResultRow } from './types'

export function groupResults(rows: ResultRow[]): ResultPosition[] {
  const byPosition = new Map<
    string,
    { id: string; title: string; sort: number; rows: ResultRow[] }
  >()

  for (const row of rows) {
    let entry = byPosition.get(row.position_id)
    if (!entry) {
      entry = {
        id: row.position_id,
        title: row.position_title,
        sort: row.position_sort,
        rows: [],
      }
      byPosition.set(row.position_id, entry)
    }
    entry.rows.push(row)
  }

  return [...byPosition.values()]
    .sort((a, b) => a.sort - b.sort)
    .map((position) => {
      const totalVotes = position.rows.reduce((sum, row) => sum + Number(row.vote_count), 0)
      const maxVotes = Math.max(0, ...position.rows.map((row) => Number(row.vote_count)))
      const topCount = position.rows.filter((row) => Number(row.vote_count) === maxVotes).length
      return {
        id: position.id,
        title: position.title,
        totalVotes,
        candidates: position.rows
          .map((row) => {
            const votes = Number(row.vote_count)
            return {
              id: row.candidate_id,
              name: row.candidate_name,
              photo_url: row.photo_url,
              votes,
              pct: totalVotes > 0 ? Math.round((votes / totalVotes) * 100) : 0,
              winner: maxVotes > 0 && votes === maxVotes && topCount === 1,
            }
          })
          .sort((a, b) => b.votes - a.votes || a.name.localeCompare(b.name)),
      }
    })
}
