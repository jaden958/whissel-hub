import type { PageImage } from '@/db/schema'
import { shortDay } from '@/lib/format'

// The images on a deliverable's live page (src/jobs/pageImages.ts). The team also sees which images have no alt text;
// clients see the section only when there are images.
export function PageImages({ images, at, liveUrl, team }: { images: PageImage[] | null; at: Date | null; liveUrl: string | null; team: boolean }) {
  if (!team && !images?.length) return null
  return (
    <section className="panel" id="images">
      <div className="mb-3 flex flex-wrap items-baseline justify-between gap-2">
        <h2 className="m-0">Images{images?.length ? <span className="sm ml-2 font-normal">{images.length}</span> : null}</h2>
        {at && <span className="sm">From the live page, {shortDay(at)}</span>}
      </div>
      {images?.length ? (
        <div className="img-grid">
          {images.map((im) => (
            <figure key={im.src}>
              <a href={im.src} target="_blank" rel="noopener noreferrer"><img src={im.src} alt={im.alt} loading="lazy" /></a>
              <figcaption>{im.featured && <span className="pill pill-orange mr-1">Featured</span>}{im.alt || (team && <span className="pill pill-red">No alt text</span>)}</figcaption>
            </figure>
          ))}
        </div>
      ) : <p className="sm m-0">{liveUrl ? (at ? 'No images on the live page.' : 'Not pulled from the live page yet.') : 'Pulled from the live page once it’s up.'}</p>}
    </section>
  )
}
