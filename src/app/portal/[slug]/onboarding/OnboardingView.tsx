import { notFound } from 'next/navigation'
import { portalContext } from '@/lib/portal'
import { shortDay } from '@/lib/format'
import { Submit } from '@/components/Buttons'
import { answerStep } from '@/actions/portal'

const linkify = (t: string) => t.split(/(https?:\/\/[^\s]+)/g).map((part, i) => /^https?:\/\//.test(part) ? <a key={i} href={part} target="_blank" rel="noopener noreferrer" className="break-all text-orange-soft">{part}</a> : part)

// the client's onboarding checklist: their steps to answer, and ours to watch
export async function OnboardingView({ slug }: { slug: string }) {
  const { me, onboarding: steps, locked } = await portalContext(slug)
  if (!steps.length) notFound()
  const mine = steps.filter((x) => x.owner === 'client'), ours = steps.filter((x) => x.owner === 'team')
  const left = mine.filter((x) => !x.doneAt), first = (me.name || '').split(/\s/)[0]
  const pct = (a: number, b: number) => Math.round((a / (b || 1)) * 100)
  const doneMine = mine.length - left.length, doneOurs = ours.filter((x) => x.doneAt).length
  const sections = [...new Set(mine.map((x) => x.section))]
  const form = (x: (typeof steps)[number]) => (
    <form action={answerStep.bind(null, x.id)} className="grid gap-2">
      <textarea name="answer" rows={x.answer ? 3 : 2} maxLength={5000} defaultValue={x.answer ?? ''} placeholder="Type your answer or paste a link" aria-label={`Your answer: ${x.title}`} />
      <div className="flex flex-wrap gap-2">
        <Submit name="done" value="1" className="btn btn-primary btn-sm">{x.doneAt ? 'Update' : 'Send and mark done'}</Submit>
        <Submit name="done" value="" className="btn btn-sm">Save for later</Submit>
        {x.doneAt && <Submit name="done" value="undo" className="btn btn-ghost btn-sm">Not done</Submit>}
      </div>
    </form>
  )
  return (
    <>
      <div className="mb-5">
        <h1>{left.length ? `Welcome${first ? `, ${first}` : ''}! Let’s get you set up` : 'Thanks, you’re all set'}</h1>
        <p className="muted mt-2 text-base">{left.length ? `We need ${left.length} thing${left.length === 1 ? '' : 's'} from you to get started.${locked ? ' Your dashboard and deliverables open once these are done.' : ''}` : 'We have what we need. Your full dashboard is open, and we’ll finish our setup steps below.'}</p>
      </div>
      <div className="stats grid-cols-1 sm:grid-cols-3">
        {[['Your steps', `${doneMine}/${mine.length}`, pct(doneMine, mine.length)], ['Our steps', `${doneOurs}/${ours.length}`, pct(doneOurs, ours.length)], ['Overall', `${pct(doneMine + doneOurs, steps.length)}%`, pct(doneMine + doneOurs, steps.length)]].map(([l, v, p]) => (
          <div key={l} className="stat"><span>{l}</span><b>{v}</b><div className="progress mt-2"><i style={{ width: `${p}%` }} /></div></div>))}
      </div>
      <p className="mb-4 rounded-lg bg-amber-bg px-4 py-2.5 text-sm text-amber">Please never send passwords here. For website and account access, add us as a user with the email in your welcome email.</p>
      <div className="grid gap-4">
        {sections.map((sec) => (
          <section key={sec} className="panel">
            <h2>{sec}</h2>
            <ul className="grid gap-3">{mine.filter((x) => x.section === sec).map((x) => (
              <li key={x.id} className={`rounded-lg p-4 ${x.doneAt ? 'bg-green-bg/40' : 'bg-[#1b1b1b]'}`}>
                <div className="flex items-center gap-2.5"><span className={`grid size-6 flex-none place-items-center rounded-full border-2 text-xs ${x.doneAt ? 'border-green bg-green text-black' : 'border-line'}`}>{x.doneAt ? '✓' : ''}</span><b>{x.title}</b>{x.doneAt && <span className="sm ml-auto">Done {shortDay(x.doneAt)}</span>}</div>
                {x.details && <p className="sm mt-1.5 ml-8.5">{x.details}</p>}
                <div className="mt-3 ml-8.5">
                  {x.doneAt ? (
                    <>
                      {x.answer && <div className="mb-2 rounded-md bg-black/20 px-3 py-2 text-sm"><span className="sm">You sent</span><p className="whitespace-pre-line">{linkify(x.answer)}</p></div>}
                      <details><summary className="cursor-pointer text-sm text-orange-soft">Change</summary><div className="mt-2">{form(x)}</div></details>
                    </>
                  ) : form(x)}
                </div>
              </li>))}</ul>
          </section>
        ))}
        {ours.length > 0 && (
          <section className="panel">
            <h2>What we’re doing</h2>
            <ul className="grid gap-2 sm:grid-cols-2">{ours.map((x) => <li key={x.id} className={`flex items-center gap-2.5 text-sm ${x.doneAt ? '' : 'text-muted'}`}><span className={`grid size-5 flex-none place-items-center rounded-full border-2 text-[10px] ${x.doneAt ? 'border-green bg-green text-black' : 'border-line'}`}>{x.doneAt ? '✓' : ''}</span>{x.title}</li>)}</ul>
          </section>
        )}
      </div>
    </>
  )
}
