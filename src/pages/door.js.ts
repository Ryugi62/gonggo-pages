import { doorScript } from '../application/doorScript.ts';

export function GET() {
  return new Response(doorScript(), { headers: { 'Content-Type': 'text/javascript; charset=utf-8' } });
}
