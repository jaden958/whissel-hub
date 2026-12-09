import { PathTabs } from '@/components/PathTabs'

export const MarketingNav = ({ base, report, leads }: { base: string; report: boolean; leads: boolean }) => (
  <PathTabs label="Marketing" className="chips mb-5" items={[{ href: base, label: 'Overview' }, ...(report ? [{ href: `${base}/ads`, label: 'Ads running' }, { href: `${base}/report`, label: 'Monthly report' }] : []), ...(leads ? [{ href: `${base}/leads`, label: 'Leads' }] : [])]} />
)
