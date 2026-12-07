import { useState } from 'react';
import { campusPhotos, sampleCampusPhoto } from '../data/campuses';
import { api } from '../services/api';

const asset = (file) => import.meta.env.BASE_URL + 'images/' + file;

export default function CampusPhoto({ school, campus, variant = 'card', revision }) {
  const [failedSource, setFailedSource] = useState(null);
  const realPhoto = campusPhotos.get(campus);
  const uploaded = school?.hasPhoto && school.id
    ? api.schoolPhotoUrl(school.id) + (revision ? '?v=' + revision : '')
    : null;
  const src = uploaded ?? (realPhoto ? asset(realPhoto.file) : null);
  const showSample = !src || src === failedSource;
  const photoCredit = !showSample && !uploaded && realPhoto && variant === 'detail';
  const alt = showSample ? '' : realPhoto?.alt ?? `${school.name || 'University'} campus`;

  return (
    <figure className={`campus-photo campus-photo--${variant} m-0`}>
      <img src={showSample ? asset(sampleCampusPhoto(school?.name)) : src} alt={alt}
        loading={variant === 'detail' ? 'eager' : 'lazy'} decoding="async"
        onError={showSample ? undefined : () => setFailedSource(src)} />
      {showSample && <figcaption>Sample campus photo</figcaption>}
      {photoCredit && <figcaption><a className="link-light" href={realPhoto.source}>{realPhoto.credit}</a></figcaption>}
    </figure>
  );
}
