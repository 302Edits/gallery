const staticSnapshot = import.meta.env.VITE_STATIC_ZONERAMA === 'true';
export const isStaticSnapshot = staticSnapshot;
const base = import.meta.env.BASE_URL;

export function zoneramaUrl(path = '') {
  if (!staticSnapshot) return `/api/zonerama${path}`;
  const file = path ? `api/zonerama${path}.json` : 'api/zonerama/index.json';
  return `${base}${file}`.replace(/\/{2,}/g, '/');
}

export function siteHome() {
  return base;
}

export function sourcePhotoUrl(albumId, photoId) {
  return `https://eu.zonerama.com/302Edits/Photo/${encodeURIComponent(albumId)}/${encodeURIComponent(photoId)}`;
}

export function originalDownloadUrl(photoId) {
  return staticSnapshot ? `https://eu.zonerama.com/Download/Photo/?id=${photoId}&original=true` : '';
}


export function photoImageUrl(photoId, width = 1920, height = 1280) {
  return `https://eu.zonerama.com/social/img/photo/${encodeURIComponent(photoId)}?width=${width}&height=${height}`;
}
