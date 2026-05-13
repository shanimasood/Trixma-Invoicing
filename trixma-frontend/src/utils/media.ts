import { API_URL } from '../constants/config';

// Backend returns avatar URLs as relative paths like "/uploads/images/abc.png".
// Resolve them against the API host (stripping the /api/v1 prefix).
export function mediaUrl(path: string | null | undefined): string | null {
  if (!path) return null;
  if (/^https?:\/\//i.test(path)) return path;
  const base = API_URL.replace(/\/api\/v\d+\/?$/, '');
  const normalized = path.startsWith('/') ? path : `/${path}`;
  return `${base}${normalized}`;
}
