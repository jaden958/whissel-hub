import { CLIENT_LABEL } from '@/lib/portal'
import { STATUS_PILL } from '@/lib/seo'

// a status in the client's words
export const StatusTag = ({ status }: { status: string }) => <span className={`pill ${STATUS_PILL[status] ?? ''}`}>{CLIENT_LABEL[status] ?? 'In production'}</span>
