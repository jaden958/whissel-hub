import { TaskPage } from '@/views/Task'

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  return <TaskPage id={(await params).id} base="/marketing/tasks" />
}
