import { shortDay } from '@/lib/format'
import { torontoDay } from '@/lib/seo'

// a task's due date, red when it's late, amber when it's today
export function DueChip({ due, status }: { due: string | null; status: string }) {
  if (!due) return null
  const today = torontoDay(), cls = status === 'done' ? '' : due < today ? 'late' : due === today ? 'today' : ''
  return <span className={`due ${cls}`}>{cls === 'late' ? 'Overdue · ' : cls === 'today' ? 'Today · ' : '· '}{shortDay(due)}</span>
}
