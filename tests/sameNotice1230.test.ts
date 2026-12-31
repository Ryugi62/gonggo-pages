import { it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { todayKst } from '../src/infrastructure/config.ts';
const moved = JSON.parse(readFileSync('data/moved.json','utf8'));
const ids = new Set(JSON.parse(readFileSync('data/listings.json','utf8')).listings.map((x: {slug:string})=>x.slug));
const pairs = [
  [
    "2027-49193b56",
    "2027-02d795e8"
  ],
  [
    "g-8c9b856f",
    "g-d6ec75db"
  ],
  [
    "2026-2-bok-play-13eb477b",
    "2026-2-bok-play-3eafa0b7"
  ],
  [
    "2-bok-play-2556545a",
    "2026-2-bok-play-3eafa0b7"
  ],
  [
    "bb-lab-2027-z-bbglz-1-c2f3aaab",
    "2027-bb-lab-bbglz-1-d30cf8a8"
  ],
  [
    "bb-lab-2027-z-bbglz-1-1ba23942",
    "2027-bb-lab-bbglz-1-d30cf8a8"
  ],
  [
    "2026-a45a7621",
    "g-dbf780b3"
  ],
  [
    "2026-ai-x-solution-ir-acd81104",
    "2026-ai-x-solution-ir-993975ab"
  ],
  [
    "2027-3093269c",
    "2027-7ca3a4a7"
  ],
  [
    "2027-2416c665",
    "2027-27297131"
  ],
  [
    "2026-934487b2",
    "g-60299030"
  ],
  [
    "g-345791a3",
    "g-60299030"
  ],
  [
    "19-91f10a28",
    "19-3df487d0"
  ],
  [
    "2027-2eebc00c",
    "2027-aither-artist-open-call-2027-16ab09fc"
  ],
  [
    "g-60c7e93d",
    "14-e7ecceb1"
  ],
  [
    "2027-4-beba5ce9",
    "2027-4-b2a0c2c8"
  ],
  [
    "2-1-901f7b22",
    "g-2e215e10"
  ],
  [
    "2027-53faba57",
    "2027-128a5dfb"
  ],
  [
    "2026-8de1def6",
    "2026-2fd2b35b"
  ],
  [
    "2026-sdgs-a6a71e4d",
    "2026-sdgs-4bc49d6a"
  ],
  [
    "2026-sdgs-96be36df",
    "2026-sdgs-4bc49d6a"
  ]
];
it.each(pairs)('%s → %s', (old, target) => {
  expect(ids.has(old)).toBe(false);
  expect(moved[old]?.to).toBe(target);
});
const requiredTerms: Record<string, string[]> = {
  "2027-02d795e8": [
    "기간 내 인증 미신청 시 선정 취소"
  ],
  "2026-2-bok-play-3eafa0b7": [
    "모집 글마다"
  ],
  "2027-bb-lab-bbglz-1-d30cf8a8": [
    "총 25명"
  ],
  "g-dbf780b3": [
    "발표 심사"
  ],
  "2027-7ca3a4a7": [
    "정책 모니터링"
  ],
  "g-60299030": [
    "팀원 전원이 학생",
    "중복 응모",
    "이메일 도착 기준",
    "보호자 동의",
    "전원 서명"
  ],
  "19-3df487d0": [
    "연령별 제출서류"
  ],
  "2027-128a5dfb": [
    "이메일 접수 불가"
  ],
  "2026-2fd2b35b": [
    "줄간격 180%"
  ],
  "2026-sdgs-4bc49d6a": [
    "중복 출품 불가",
    "AI 활용 표기"
  ]
};
const bodies = new Map<string,string>();
for (const file of ['body','body-borrow']) {
  for (const line of readFileSync(`data/${file}.jsonl`,'utf8').trim().split('\n')) {
    const row = JSON.parse(line);
    bodies.set(row.url, (bodies.get(row.url) ?? '') + row.lines.join(' '));
  }
}
const active = JSON.parse(readFileSync('data/listings.json','utf8')).listings;
it.each(Object.entries(requiredTerms))('%s 신청 조건 보존', (slug, terms) => {
  const item = active.find((entry: {slug:string})=>entry.slug===slug);
  if (!item || item.deadline < todayKst()) return;
  for (const term of terms) expect(bodies.get(item.url)).toContain(term);
});
