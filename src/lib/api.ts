import { isDemoMode } from './config'
import { requireSupabase } from './supabase'
import * as demo from './demo'
import type {
  Candidate,
  CodeRow,
  Election,
  PositionWithCandidates,
  ResultRow,
  Selections,
  Voter,
  VoterStats,
} from './types'

function fail(message: string): never {
  throw new Error(message)
}

const ADMIN_NEEDS_SUPABASE =
  'The admin dashboard needs a connected Supabase project. Configure your .env first.'
const CANDIDATE_PHOTO_MAX_SIZE = 5 * 1024 * 1024
const CANDIDATE_PHOTO_TYPES: Record<string, string> = {
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
}

// ── Public ────────────────────────────────────────────────────

export async function getPublicElection(): Promise<Election | null> {
  if (isDemoMode) return demo.demoGetElection()
  const db = requireSupabase()
  const { data, error } = await db
    .from('elections')
    .select('*')
    .neq('status', 'draft')
    .order('created_at', { ascending: false })
    .limit(1)
    .maybeSingle()
  if (error) fail(error.message)
  return (data as Election | null) ?? null
}

export async function getBallot(electionId: string): Promise<PositionWithCandidates[]> {
  if (isDemoMode) return demo.demoGetBallot()
  const db = requireSupabase()
  const { data, error } = await db
    .from('positions')
    .select('*, candidates(*)')
    .eq('election_id', electionId)
    .order('sort_order', { ascending: true })
  if (error) fail(error.message)
  return (data ?? []).map((position) => ({
    ...position,
    candidates: ((position.candidates ?? []) as Candidate[]).sort(
      (a, b) => a.sort_order - b.sort_order,
    ),
  })) as PositionWithCandidates[]
}

export async function validateVoter(
  electionId: string,
  username: string,
  code: string,
): Promise<{ ok: boolean; error?: string; display_name?: string }> {
  if (isDemoMode) return demo.demoValidateVoter(username, code)
  const db = requireSupabase()
  const { data, error } = await db.rpc('validate_voter', {
    p_election: electionId,
    p_username: username,
    p_code: code,
  })
  if (error) fail(error.message)
  return data as { ok: boolean; error?: string; display_name?: string }
}

export async function submitBallot(
  electionId: string,
  username: string,
  code: string,
  selections: Selections,
): Promise<{ ok: boolean; error?: string; receipt?: string; voted_at?: string }> {
  if (isDemoMode) return demo.demoSubmitBallot(username, selections)
  const db = requireSupabase()
  const { data, error } = await db.rpc('submit_ballot', {
    p_election: electionId,
    p_username: username,
    p_code: code,
    p_selections: selections,
  })
  if (error) fail(error.message)
  return data as { ok: boolean; error?: string; receipt?: string; voted_at?: string }
}

export async function getResults(electionId: string): Promise<ResultRow[] | null> {
  if (isDemoMode) return demo.demoGetResults()
  const db = requireSupabase()
  const { data, error } = await db.rpc('get_results', { p_election: electionId })
  if (error) {
    if (error.message.includes('RESULTS_NOT_PUBLISHED')) return null
    fail(error.message)
  }
  return (data ?? []) as ResultRow[]
}

// ── Admin auth ────────────────────────────────────────────────

export async function checkIsAdmin(): Promise<boolean> {
  if (isDemoMode) return false
  const db = requireSupabase()
  const { data, error } = await db.rpc('is_admin')
  if (error) return false
  return Boolean(data)
}

export async function signInAdmin(email: string, password: string) {
  if (isDemoMode) fail(ADMIN_NEEDS_SUPABASE)
  const db = requireSupabase()
  const { data, error } = await db.auth.signInWithPassword({ email, password })
  if (error) fail(error.message)
  const admin = await checkIsAdmin()
  if (!admin) {
    await db.auth.signOut()
    fail('This account is not an election administrator.')
  }
  return data.user
}

export async function getAdminUser() {
  if (isDemoMode) return null
  const db = requireSupabase()
  const { data } = await db.auth.getSession()
  if (!data.session) return null
  const admin = await checkIsAdmin()
  return admin ? data.session.user : null
}

export async function signOutAdmin() {
  if (isDemoMode) return
  const db = requireSupabase()
  await db.auth.signOut()
}

// ── Admin: election ───────────────────────────────────────────

export async function getAdminElection(): Promise<Election | null> {
  if (isDemoMode) fail(ADMIN_NEEDS_SUPABASE)
  const db = requireSupabase()
  const { data, error } = await db
    .from('elections')
    .select('*')
    .order('created_at', { ascending: false })
    .limit(1)
    .maybeSingle()
  if (error) fail(error.message)
  return (data as Election | null) ?? null
}

export async function createElection(input: {
  title: string
  subtitle?: string | null
  description?: string | null
  status?: Election['status']
  opens_at?: string | null
  closes_at?: string | null
}): Promise<Election> {
  if (isDemoMode) fail(ADMIN_NEEDS_SUPABASE)
  const db = requireSupabase()
  const { data, error } = await db.from('elections').insert(input).select().single()
  if (error) fail(error.message)
  return data as Election
}

export async function updateElection(
  id: string,
  patch: Partial<Pick<Election, 'title' | 'subtitle' | 'description' | 'status' | 'opens_at' | 'closes_at' | 'results_published'>>,
): Promise<Election> {
  if (isDemoMode) fail(ADMIN_NEEDS_SUPABASE)
  const db = requireSupabase()
  const { data, error } = await db.from('elections').update(patch).eq('id', id).select().single()
  if (error) fail(error.message)
  return data as Election
}

// ── Admin: positions ──────────────────────────────────────────

export async function createPosition(input: {
  election_id: string
  title: string
  description?: string | null
  sort_order?: number
}) {
  if (isDemoMode) fail(ADMIN_NEEDS_SUPABASE)
  const db = requireSupabase()
  const { data, error } = await db.from('positions').insert(input).select().single()
  if (error) fail(error.message)
  return data
}

export async function updatePosition(
  id: string,
  patch: Partial<{ title: string; description: string | null; sort_order: number }>,
) {
  if (isDemoMode) fail(ADMIN_NEEDS_SUPABASE)
  const db = requireSupabase()
  const { data, error } = await db.from('positions').update(patch).eq('id', id).select().single()
  if (error) fail(error.message)
  return data
}

export async function deletePosition(id: string) {
  if (isDemoMode) fail(ADMIN_NEEDS_SUPABASE)
  const db = requireSupabase()
  const { error } = await db.from('positions').delete().eq('id', id)
  if (error) fail(error.message)
}

// ── Admin: candidates ─────────────────────────────────────────

export async function uploadCandidatePhoto(
  file: File,
): Promise<{ path: string; url: string }> {
  if (isDemoMode) fail(ADMIN_NEEDS_SUPABASE)
  const extension = CANDIDATE_PHOTO_TYPES[file.type]
  if (!extension) {
    fail('Choose a JPEG, PNG or WebP image.')
  }
  if (file.size > CANDIDATE_PHOTO_MAX_SIZE) {
    fail('Candidate photos must be 5 MB or smaller.')
  }

  const db = requireSupabase()
  const path = `${crypto.randomUUID()}.${extension}`
  const { error } = await db.storage.from('candidate-photos').upload(path, file, {
    cacheControl: '3600',
    contentType: file.type,
    upsert: false,
  })
  if (error) fail(error.message)

  return {
    path,
    url: db.storage.from('candidate-photos').getPublicUrl(path).data.publicUrl,
  }
}

export async function removeCandidatePhoto(path: string): Promise<void> {
  if (isDemoMode) fail(ADMIN_NEEDS_SUPABASE)
  const { error } = await requireSupabase().storage.from('candidate-photos').remove([path])
  if (error) fail(error.message)
}

export async function createCandidate(input: {
  position_id: string
  name: string
  manifesto?: string | null
  photo_url?: string | null
  sort_order?: number
}) {
  if (isDemoMode) fail(ADMIN_NEEDS_SUPABASE)
  const db = requireSupabase()
  const { data, error } = await db.from('candidates').insert(input).select().single()
  if (error) fail(error.message)
  return data
}

export async function updateCandidate(
  id: string,
  patch: Partial<{ name: string; manifesto: string | null; photo_url: string | null; sort_order: number }>,
) {
  if (isDemoMode) fail(ADMIN_NEEDS_SUPABASE)
  const db = requireSupabase()
  const { data, error } = await db.from('candidates').update(patch).eq('id', id).select().single()
  if (error) fail(error.message)
  return data
}

export async function deleteCandidate(id: string) {
  if (isDemoMode) fail(ADMIN_NEEDS_SUPABASE)
  const db = requireSupabase()
  const { error } = await db.from('candidates').delete().eq('id', id)
  if (error) fail(error.message)
}

// ── Admin: voters ─────────────────────────────────────────────

export async function listVoters(electionId: string): Promise<Voter[]> {
  if (isDemoMode) return demo.demoListVoters()
  const db = requireSupabase()
  const { data, error } = await db
    .from('voters')
    .select('id, election_id, username, display_name, phone, has_voted, voted_at, created_at')
    .eq('election_id', electionId)
    .order('created_at', { ascending: true })
  if (error) fail(error.message)
  return (data ?? []) as Voter[]
}

export async function addVoters(
  electionId: string,
  rows: { username: string; display_name: string; phone?: string | null }[],
): Promise<number> {
  if (isDemoMode) fail(ADMIN_NEEDS_SUPABASE)
  const db = requireSupabase()
  const payload = rows.map((row) => ({
    election_id: electionId,
    username: row.username.trim().toLowerCase(),
    display_name: row.display_name.trim(),
    phone: row.phone?.trim() || null,
  }))
  const { data, error } = await db
    .from('voters')
    .upsert(payload, { onConflict: 'election_id,username', ignoreDuplicates: true })
    .select('id')
  if (error) fail(error.message)
  return data?.length ?? 0
}

export async function deleteVoter(id: string) {
  if (isDemoMode) fail(ADMIN_NEEDS_SUPABASE)
  const db = requireSupabase()
  const { error } = await db.from('voters').delete().eq('id', id)
  if (error) fail(error.message)
}

export async function getVoterStats(electionId: string): Promise<VoterStats> {
  if (isDemoMode) {
    const voters = demo.demoListVoters()
    return { total: voters.length, voted: voters.filter((v) => v.has_voted).length }
  }
  const db = requireSupabase()
  const total = await db
    .from('voters')
    .select('id', { count: 'exact', head: true })
    .eq('election_id', electionId)
  const voted = await db
    .from('voters')
    .select('id', { count: 'exact', head: true })
    .eq('election_id', electionId)
    .eq('has_voted', true)
  if (total.error) fail(total.error.message)
  if (voted.error) fail(voted.error.message)
  return { total: total.count ?? 0, voted: voted.count ?? 0 }
}

export async function generateCodes(electionId: string): Promise<CodeRow[]> {
  if (isDemoMode) fail(ADMIN_NEEDS_SUPABASE)
  const db = requireSupabase()
  const { data, error } = await db.rpc('admin_generate_codes', { p_election: electionId })
  if (error) fail(error.message)
  return (data ?? []) as CodeRow[]
}

export async function getAdminResults(electionId: string): Promise<ResultRow[]> {
  if (isDemoMode) return demo.demoGetResults()
  const db = requireSupabase()
  const { data, error } = await db.rpc('admin_results', { p_election: electionId })
  if (error) fail(error.message)
  return (data ?? []) as ResultRow[]
}
