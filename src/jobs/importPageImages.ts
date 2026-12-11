// Save the images on each deliverable's live page (see pageImages.ts).
// Run: pnpm images:pull [--from=2026-12] [--to=2026-12] [--client=<slug>] [--write]   (without --write it only previews)
import { pg } from './common'
import { syncPageImages } from './pageImages'

const arg = (k: string) => process.argv.find((a) => a.startsWith(`--${k}=`))?.split('=')[1]
const write = process.argv.includes('--write')

async function main() {
  const r = await syncPageImages({ write, from: arg('from') ?? '', to: arg('to'), only: arg('client'), log: console.log })
  console.log(`${write ? 'Done' : 'Preview only (add --write to save)'}: ${r.pages} pages read, ${r.images} images found${write ? `, ${r.updated} deliverables updated` : ''}.`)
  if (r.failed.length) console.log(`Problems (${r.failed.length}):\n${r.failed.slice(0, 30).map((f) => `  ${f.title}: ${f.why}`).join('\n')}`)
}
main().catch((e) => { console.error(`Failed: ${e instanceof Error ? e.message : e}`); process.exitCode = 1 }).finally(() => pg.end())
