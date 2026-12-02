// Environment configuration and safety checks.
// The browser bundle must only ever hold the Supabase publishable / anon key.

const url = import.meta.env.VITE_SUPABASE_URL?.trim()
const key = import.meta.env.VITE_SUPABASE_ANON_KEY?.trim()

export const isDemoMode = import.meta.env.VITE_DEMO_MODE === 'true'

function looksLikeSecretKey(value: string): boolean {
  if (value.startsWith('sb_secret_')) return true
  const parts = value.split('.')
  if (parts.length === 3) {
    try {
      const payload = JSON.parse(
        atob(parts[1].replace(/-/g, '+').replace(/_/g, '/')),
      ) as { role?: string }
      return payload.role === 'service_role'
    } catch {
      return false
    }
  }
  return false
}

export const configError: string | null = (() => {
  if (isDemoMode) return null
  if (!url || !key) {
    return 'Supabase is not configured. Add VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY to your .env file.'
  }
  if (looksLikeSecretKey(key)) {
    return 'The configured Supabase key is a secret/service_role key. Replace it with the publishable (anon) key before continuing.'
  }
  return null
})()

export const isConfigured = !isDemoMode && configError === null

export const supabaseUrl = url ?? ''
export const supabaseAnonKey = key ?? ''
