import { useState } from 'react';
import { api } from '../services/api';

const samplePhoto = import.meta.env.BASE_URL + 'images/sample-campus.jpg';

export default function CampusPhoto({ school, variant = 'card', revision }) {
  const [failedSource, setFailedSource] = useState(null);
  const src = school?.hasPhoto && school.id
    ? api.schoolPhotoUrl(school.id) + (revision ? '?v=' + revision : '')
    : null;
  const showSample = !src || src === failedSource;
  return (
    <figure className={`campus-photo campus-photo--${variant} m-0`}>
      <img src={showSample ? samplePhoto : src} alt={showSample ? '' : `${school.name || 'University'} campus`}
        loading={variant === 'detail' ? 'eager' : 'lazy'} decoding="async"
        onError={showSample ? undefined : () => setFailedSource(src)} />
      {showSample && <figcaption>Sample campus photo</figcaption>}
    </figure>
  );
}
