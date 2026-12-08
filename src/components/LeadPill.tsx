import { LEAD_STATUS, LEAD_STATUS_PILL } from '@/lib/leads'

export const LeadPill = ({ status, guess }: { status: string; guess?: boolean }) => (
  <span className="flex gap-1"><span className={`pill ${LEAD_STATUS_PILL[status] ?? ''}`}>{LEAD_STATUS.find(([k]) => k === status)?.[1] ?? status}</span>{guess && status === 'new' && <span className="pill pill-amber">Looks like spam</span>}</span>
)
