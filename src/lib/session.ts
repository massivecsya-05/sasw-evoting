import type { VoterSession } from './types'

const KEY = 'sasw_voter_session'

export function saveVoterSession(session: VoterSession) {
  try {
    sessionStorage.setItem(KEY, JSON.stringify(session))
  } catch {
    // ignore storage failures (private mode); the ballot page still works in-memory
  }
}

export function loadVoterSession(): VoterSession | null {
  try {
    const raw = sessionStorage.getItem(KEY)
    if (!raw) return null
    const parsed = JSON.parse(raw) as Partial<VoterSession>
    if (!parsed.electionId || !parsed.username || !parsed.code) return null
    return {
      electionId: parsed.electionId,
      username: parsed.username,
      code: parsed.code,
      displayName: parsed.displayName ?? '',
    }
  } catch {
    return null
  }
}

export function clearVoterSession() {
  try {
    sessionStorage.removeItem(KEY)
  } catch {
    // ignore
  }
}
