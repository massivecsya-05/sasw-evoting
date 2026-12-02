import type { ElectionStatus } from '../lib/types'

const labels: Record<ElectionStatus, { label: string; className: string; dot: boolean }> = {
  open: { label: 'Voting open', className: 'badge badge--gold', dot: true },
  closed: { label: 'Voting closed', className: 'badge', dot: false },
  draft: { label: 'Draft', className: 'badge', dot: false },
}

export function StatusBadge({ status }: { status: ElectionStatus }) {
  const config = labels[status]
  return (
    <span className={config.className}>
      {config.dot ? <span className="badge__dot" /> : null}
      {config.label}
    </span>
  )
}
