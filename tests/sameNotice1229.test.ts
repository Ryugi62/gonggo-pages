import { expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
// AC-69-8
const moved = JSON.parse(readFileSync('data/moved.json','utf8'));
const rows = JSON.parse(readFileSync('data/listings.json','utf8')).listings as {slug:string}[];
const pairs: [string,string][] = [
  [
    "2026-2027-sdgs-c89802be",
    "2026-2027-sdgs-49e172e5"
  ],
  [
    "2026-e6a6d621",
    "2027-5d42b7a4"
  ],
  [
    "2026-r-d-2-58b4a1ee",
    "2026-r-d-2-d4f47db8"
  ],
  [
    "2027-14-0fdffe7c",
    "2027-14-993e6845"
  ],
  [
    "2027-6-8434f562",
    "6-b3defea8"
  ],
  [
    "prisma-art-prize-21st-edition-year-6-fdb4f379",
    "21-prisma-art-prize-e3a1442a"
  ],
  [
    "400-edfd11fe",
    "400-3524f4f8"
  ],
  [
    "ai-ced4f64f",
    "2026-imagining-new-architecture-ai-8e0af28e"
  ],
  [
    "bb-lab-2027-z-bbglz-1-27b20e76",
    "2027-bb-lab-bbglz-1-d30cf8a8"
  ],
  [
    "x-book-439689e0",
    "book-97cb26d0"
  ],
  [
    "x-book-5befadfc",
    "book-97cb26d0"
  ]
];
it.each(pairs)('%s → %s', (old, keep) => {
  expect(rows.some(x=>x.slug===old)).toBe(false);
  expect(moved[old]?.to).toBe(keep);
});
