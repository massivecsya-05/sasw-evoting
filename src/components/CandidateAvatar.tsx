import { initials } from '../lib/format'

export function CandidateAvatar({
  name,
  photoUrl,
  size = 46,
}: {
  name: string
  photoUrl: string | null
  size?: number
}) {
  return (
    <span className="result-avatar" style={{ width: size, height: size }}>
      {photoUrl ? <img src={photoUrl} alt="" loading="lazy" /> : initials(name)}
    </span>
  )
}
