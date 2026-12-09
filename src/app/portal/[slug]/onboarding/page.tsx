import { OnboardingView } from './OnboardingView'

export default async function Page({ params }: { params: Promise<{ slug: string }> }) {
  return <OnboardingView slug={(await params).slug} />
}
