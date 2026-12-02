export type ElectionStatus = 'draft' | 'open' | 'closed'

export interface Election {
  id: string
  title: string
  subtitle: string | null
  description: string | null
  status: ElectionStatus
  opens_at: string | null
  closes_at: string | null
  results_published: boolean
  created_at: string
}

export interface Position {
  id: string
  election_id: string
  title: string
  description: string | null
  sort_order: number
}

export interface Candidate {
  id: string
  position_id: string
  name: string
  manifesto: string | null
  photo_url: string | null
  sort_order: number
}

export interface PositionWithCandidates extends Position {
  candidates: Candidate[]
}

export interface Voter {
  id: string
  election_id: string
  username: string
  display_name: string
  phone: string | null
  has_voted: boolean
  voted_at: string | null
  created_at: string
}

export interface VoterSession {
  electionId: string
  username: string
  code: string
  displayName: string
}

export interface ResultRow {
  position_id: string
  position_title: string
  position_sort: number
  candidate_id: string
  candidate_name: string
  photo_url: string | null
  vote_count: number
  candidate_sort: number
}

export interface ResultCandidate {
  id: string
  name: string
  photo_url: string | null
  votes: number
  pct: number
  winner: boolean
}

export interface ResultPosition {
  id: string
  title: string
  candidates: ResultCandidate[]
  totalVotes: number
}

export interface VoterStats {
  total: number
  voted: number
}

export interface CodeRow {
  voter_id: string
  username: string
  display_name: string
  code: string
}

export type Selections = Record<string, string>
