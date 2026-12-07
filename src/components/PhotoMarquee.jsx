import { campusPhotos } from '../data/campuses';

/** Scrolling strip of the official-catalog campus photos, with their credits. */
export default function PhotoMarquee() {
  const photos = [...campusPhotos.values()];
  return (
    <section className="marquee" aria-label="Universities in the official catalog">
      <div className="marquee-track">
        {[...photos, ...photos].map((photo, i) => (
          <figure key={i} className="marquee-item" aria-hidden={i >= photos.length || undefined}>
            <img src={`${import.meta.env.BASE_URL}images/${photo.file}`} alt={photo.alt} />
            <figcaption>
              <a href={photo.source} tabIndex={i >= photos.length ? -1 : undefined}>{photo.credit}</a>
            </figcaption>
          </figure>
        ))}
      </div>
    </section>
  );
}
