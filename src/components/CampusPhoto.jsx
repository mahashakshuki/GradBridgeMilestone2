import { useState } from 'react';
import { api } from '../services/api';

const defaultCampusPhoto = 'sample-campus.jpg';
const samplePhotos = new Map([
  ['technische hochschule rhein', 'campuses/rhein.jpg'],
  ['delta university of applied sciences', 'campuses/delta.jpg'],
  ['lakeshore university', 'campuses/lakeshore.jpg'],
  ['nile graduate school', 'campuses/nile.jpg'],
  ['politecnico del lago', 'campuses/lago.jpg'],
]);

export default function CampusPhoto({ school, variant = 'card', revision }) {
  const [failedSource, setFailedSource] = useState(null);
  const src = school?.hasPhoto && school.id
    ? api.schoolPhotoUrl(school.id) + (revision ? '?v=' + revision : '')
    : null;
  const showSample = !src || src === failedSource;
  // Northbridge and its backend seed account use the original sample photo.
  const schoolName = school?.name?.trim().toLowerCase();
  const samplePhoto = import.meta.env.BASE_URL + 'images/' + (samplePhotos.get(schoolName) ?? defaultCampusPhoto);
  return (
    <figure className={`campus-photo campus-photo--${variant} m-0`}>
      <img src={showSample ? samplePhoto : src} alt={showSample ? '' : `${school.name || 'University'} campus`}
        loading={variant === 'detail' ? 'eager' : 'lazy'} decoding="async"
        onError={showSample ? undefined : () => setFailedSource(src)} />
      {showSample && <figcaption>Sample campus photo</figcaption>}
    </figure>
  );
}
