// Brings the SEO deliverables in from the Google Sheets (see sheetsSync.ts for what it changes).
//   pnpm sheets:import                  preview: what would be added or updated, changes nothing
//   pnpm sheets:import --write          does it
//   pnpm sheets:import --client=<slug>  one client only
// The nightly run does the same with --write while SHEETS_SYNC=on is in .env.
import { pg } from './common'
import { syncSheets } from './sheetsSync'

const write = process.argv.includes('--write'), only = process.argv.find((a) => a.startsWith('--client='))?.split('=')[1]

syncSheets({ write, only, log: console.log })
  .then((r) => {
    console.log(`\n${write ? 'Done' : 'Preview only, nothing changed'}: ${r.added} new, ${write ? `${r.updated} updated (${r.statusChanged} status changes)` : `${r.updated} already in the hub`}.`)
    if (write && r.keptHubEdits) console.log(`${r.keptHubEdits} had been edited in the hub, so only their empty fields were filled.`)
    if (!write) console.log('Run again with --write to import.')
  })
  .catch((e) => { console.error(e instanceof Error ? e.message : e); process.exitCode = 1 })
  .finally(() => pg.end())
