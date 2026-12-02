// In-memory preview data. Only active when VITE_DEMO_MODE=true.
// This exists so the UI can be reviewed before a Supabase project is connected.
// It is never used in a normal configured build.

import type {
  Candidate,
  Election,
  PositionWithCandidates,
  ResultRow,
  Selections,
  Voter,
} from './types'

const election: Election = {
  id: 'demo-election',
  title: 'SASW General Election 2026',
  subtitle: 'Student Association of Social Workers · DMI LL Campus',
  description:
    'Elect the executive committee that will represent social work students for the 2026 academic year. One student, one ballot.',
  status: 'open',
  opens_at: new Date(Date.now() - 86400000).toISOString(),
  closes_at: new Date(Date.now() + 14 * 86400000).toISOString(),
  results_published: true,
  created_at: new Date().toISOString(),
}

const positions: PositionWithCandidates[] = [
  {
    id: 'pos-president',
    election_id: election.id,
    title: 'President',
    description: 'Leads the association and represents students to the faculty.',
    sort_order: 1,
    candidates: [
      { id: 'cand-1', position_id: 'pos-president', name: 'Thandiwe Banda', manifesto: 'Stronger student welfare, transparent leadership, and a voice for every year group.', photo_url: null, sort_order: 1 },
      { id: 'cand-2', position_id: 'pos-president', name: 'Chisomo Mwale', manifesto: 'Bridging students and faculty through regular open forums and clear communication.', photo_url: null, sort_order: 2 },
      { id: 'cand-3', position_id: 'pos-president', name: 'Limbani Phiri', manifesto: 'Practical support for field placements, study groups and career readiness.', photo_url: null, sort_order: 3 },
    ],
  },
  {
    id: 'pos-vice',
    election_id: election.id,
    title: 'Vice President',
    description: 'Supports the president and coordinates committees.',
    sort_order: 2,
    candidates: [
      { id: 'cand-4', position_id: 'pos-vice', name: 'Grace Kamanga', manifesto: 'Organised, dependable and ready to support every committee.', photo_url: null, sort_order: 1 },
      { id: 'cand-5', position_id: 'pos-vice', name: 'Yamikani Nkhoma', manifesto: 'Building teamwork across class reps and the executive.', photo_url: null, sort_order: 2 },
    ],
  },
  {
    id: 'pos-secretary',
    election_id: election.id,
    title: 'Secretary General',
    description: 'Keeps records, minutes and official correspondence.',
    sort_order: 3,
    candidates: [
      { id: 'cand-6', position_id: 'pos-secretary', name: 'Mphatso Zulu', manifesto: 'Accurate records and timely communication for the whole association.', photo_url: null, sort_order: 1 },
      { id: 'cand-7', position_id: 'pos-secretary', name: 'Tadala Gondwe', manifesto: 'Clear minutes, accessible notices and an open information desk.', photo_url: null, sort_order: 2 },
    ],
  },
  {
    id: 'pos-treasurer',
    election_id: election.id,
    title: 'Treasurer',
    description: 'Oversees the association finances and budgets.',
    sort_order: 4,
    candidates: [
      { id: 'cand-8', position_id: 'pos-treasurer', name: 'Ruth Msiska', manifesto: 'Honest budgeting and value for every kwacha raised.', photo_url: null, sort_order: 1 },
      { id: 'cand-9', position_id: 'pos-treasurer', name: 'Daniel Chirwa', manifesto: 'Transparent accounts and stronger fundraising for student activities.', photo_url: null, sort_order: 2 },
    ],
  },
]

const demoVoters: Record<string, { code: string; displayName: string }> = {
  sasw001: { code: 'DEMO0001', displayName: 'Demo Voter One' },
  sasw002: { code: 'DEMO0002', displayName: 'Demo Voter Two' },
  sasw003: { code: 'DEMO0003', displayName: 'Demo Voter Three' },
}

const counts: Record<string, number> = {
  'cand-1': 34,
  'cand-2': 21,
  'cand-3': 12,
  'cand-4': 28,
  'cand-5': 19,
  'cand-6': 24,
  'cand-7': 25,
  'cand-8': 31,
  'cand-9': 16,
}

const voted = new Set<string>()

export function demoGetElection(): Election {
  return election
}

export function demoGetBallot(): PositionWithCandidates[] {
  return positions
}

export function demoValidateVoter(username: string, code: string) {
  const record = demoVoters[username.trim().toLowerCase()]
  if (!record || record.code !== code.trim().toUpperCase()) {
    return { ok: false as const, error: 'INVALID' as const }
  }
  if (voted.has(username.trim().toLowerCase())) {
    return { ok: false as const, error: 'ALREADY_VOTED' as const }
  }
  return { ok: true as const, display_name: record.displayName }
}

export function demoSubmitBallot(username: string, selections: Selections) {
  const valid = demoValidateVoter(username, demoVoters[username.trim().toLowerCase()]?.code ?? '')
  if (!valid.ok) return valid
  for (const candidateId of Object.values(selections)) {
    counts[candidateId] = (counts[candidateId] ?? 0) + 1
  }
  voted.add(username.trim().toLowerCase())
  return {
    ok: true as const,
    receipt: Math.random().toString(36).slice(2, 10).toUpperCase(),
    voted_at: new Date().toISOString(),
  }
}

export function demoGetResults(): ResultRow[] {
  const rows: ResultRow[] = []
  for (const position of positions) {
    for (const candidate of position.candidates) {
      rows.push({
        position_id: position.id,
        position_title: position.title,
        position_sort: position.sort_order,
        candidate_id: candidate.id,
        candidate_name: candidate.name,
        photo_url: candidate.photo_url,
        vote_count: counts[candidate.id] ?? 0,
        candidate_sort: candidate.sort_order,
      })
    }
  }
  return rows
}

export function demoListVoters(): Voter[] {
  return Object.entries(demoVoters).map(([username, v], i) => ({
    id: `demo-voter-${i}`,
    election_id: election.id,
    username,
    display_name: v.displayName,
    phone: null,
    has_voted: voted.has(username),
    voted_at: voted.has(username) ? new Date().toISOString() : null,
    created_at: new Date().toISOString(),
  }))
}

export function demoAllCandidates(): Candidate[] {
  return positions.flatMap((p) => p.candidates)
}
