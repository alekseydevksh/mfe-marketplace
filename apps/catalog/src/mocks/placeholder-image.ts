/** Deterministic hash of a string (FNV-1a), so the same id always gives the same picture. */
function hash(value: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < value.length; i += 1) {
    h ^= value.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return h >>> 0;
}

function initials(title: string): string {
  return title
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((word) => word.charAt(0).toUpperCase())
    .join('');
}

/**
 * A generated SVG placeholder as a data URI, so the app makes no external image requests
 * (mock-api spec, Seed data). The colors belong to the picture, not to the UI theme.
 */
export function placeholderImage(id: string, title: string): string {
  const hue = hash(id) % 360;
  const svg =
    `<svg xmlns="http://www.w3.org/2000/svg" width="400" height="300" viewBox="0 0 400 300">` +
    `<rect width="400" height="300" fill="hsl(${hue} 45% 88%)"/>` +
    `<circle cx="320" cy="60" r="90" fill="hsl(${(hue + 40) % 360} 50% 78%)"/>` +
    `<text x="200" y="170" font-family="sans-serif" font-size="72" font-weight="700" ` +
    `text-anchor="middle" fill="hsl(${hue} 40% 30%)">${initials(title)}</text></svg>`;
  return `data:image/svg+xml,${encodeURIComponent(svg)}`;
}
