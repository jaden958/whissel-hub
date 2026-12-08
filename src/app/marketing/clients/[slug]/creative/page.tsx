import { CalendarView } from '@/views/Calendar'

export default async function Page({ params, searchParams }: { params: Promise<{ slug: string }>; searchParams: Promise<{ m?: string; k?: string }> }) {
  return <CalendarView hub="marketing" slug={(await params).slug} sp={await searchParams} />
}
