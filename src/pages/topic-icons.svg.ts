// The icon sprite of the navigation (src/lib/icons.ts): a static file, /topic-icons.svg, that every page refers to.
import { sprite } from '../lib/icons';

export function GET() {
  return new Response(sprite(), { headers: { 'Content-Type': 'image/svg+xml; charset=utf-8' } });
}
