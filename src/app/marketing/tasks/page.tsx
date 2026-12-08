import { TaskBoard } from '@/views/Tasks'

export default async function Page({ searchParams }: { searchParams: Promise<{ who?: string; c?: string; new?: string; item?: string }> }) {
  return <TaskBoard base="/marketing/tasks" sp={await searchParams} />
}
