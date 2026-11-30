// A listing's photos and details as car search stores them in deal_listings
// (db/013) and the buyer's Deal Tracker shows them (adr/0003). Shared by
// car-search.js, which checks a submission, deal-tracker.js, which reads it, and
// the ops dashboard, which shows each car's first photo on Mason's deal page.

// The listing details the page may show, by the key car search stores them
// under in deal_listings.details, with the label shown.
export const DETAIL_FIELDS = Object.freeze([
  ['trim', 'Trim'], ['body_type', 'Body'], ['drivetrain', 'Drivetrain'], ['engine', 'Engine'],
  ['transmission', 'Transmission'], ['fuel_type', 'Fuel'], ['mpg', 'MPG'], ['interior_color', 'Interior'],
  ['seats', 'Seats'], ['doors', 'Doors']
]);
export const MAX_FEATURES = 40;
export const MAX_PHOTOS = 20;

// A photo URL the server may fetch for the page: https, a host name rather than
// an address, no login in it (adr/0003).
export function photoUrl(value) {
  try {
    const url = new URL(String(value ?? ''));
    if (url.protocol !== 'https:' || url.username || url.password || url.port) return null;
    const host = url.hostname.toLowerCase();
    if (!host.includes('.') || /^[\d.]+$/.test(host) || host.startsWith('[') || host === 'localhost' || host.endsWith('.localhost')
      || host.endsWith('.internal') || host.endsWith('.local')) return null;
    return url.href;
  } catch { return null; }
}


// A listing's stored photos (deal_listings.photo_urls, a JSON array or its text)
// as the URLs the server may fetch, in order.
export function photoList(value) {
  let list = value;
  if (typeof value === 'string') { try { list = JSON.parse(value); } catch { list = null; } }
  return Array.isArray(list) ? list.map(photoUrl).filter(Boolean).slice(0, MAX_PHOTOS) : [];
}

// A listing photo passed through: an image type, under Vercel's 4.5 MB response cap.
const PHOTO_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp', 'image/gif', 'image/avif']);
const PHOTO_MAX_BYTES = 4 * 1024 * 1024;
const PHOTO_TIMEOUT_MS = 8000;

// Fetches one listing photo and hands back its bytes and type, or null when it
// can't be had as a small image. No cookies, no referrer, no redirects followed:
// a redirect could point anywhere.
export async function fetchPhoto(url, { fetchImpl = fetch } = {}) {
  try {
    const response = await fetchImpl(url, {
      redirect: 'manual', credentials: 'omit', referrerPolicy: 'no-referrer',
      headers: { Accept: 'image/avif,image/webp,image/jpeg,image/png,image/*;q=0.8' },
      signal: AbortSignal.timeout(PHOTO_TIMEOUT_MS)
    });
    if (response.status !== 200) return null;
    const type = String(response.headers.get('content-type') ?? '').split(';', 1)[0].trim().toLowerCase();
    if (!PHOTO_TYPES.has(type)) return null;
    const length = Number(response.headers.get('content-length'));
    if (Number.isFinite(length) && length > PHOTO_MAX_BYTES) return null;
    const body = Buffer.from(await response.arrayBuffer());
    if (!body.length || body.length > PHOTO_MAX_BYTES) return null;
    return { body, type };
  } catch {
    return null;
  }
}
