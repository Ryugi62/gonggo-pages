import { doorScript } from '../application/doorScript.ts';
import { makeSlug } from '../domain/slug.ts';
import moved from '../../data/moved.json';

export function GET() {
  return new Response(doorScript(Object.keys(moved).length ? makeSlug('', JSON.stringify(moved)) : undefined), { headers: { 'Content-Type': 'text/javascript; charset=utf-8' } });
}
