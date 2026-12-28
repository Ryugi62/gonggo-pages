import { describe, expect, it } from 'vitest';
import { joinSpread } from '../src/domain/spreadLabel.ts';
import { mkdtempSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { writeBodies } from '../src/adapters/bodyStore.ts';
import { readClauses } from '../src/domain/clause.ts';

// SPEC §113 — 원문이 자리 맞추려고 벌려 쓴 이름표를 붙인다
describe('AC-113 벌어진 이름표', () => {
  it('줄 머리 이름표만 붙인다', () => {
    for (const [a, b] of [['2차 심 사 : 1차 프리젠테이션 심사', '2차 심사 : 1차 프리젠테이션 심사'], ['방 문 : 광주 남구', '방문 : 광주 남구'], ['(사 업 량) 695회', '(사업량) 695회'], ['## 참 가 곡', '## 참가곡'], ['2. 지 원 금 : 6백만원', '2. 지원금 : 6백만원'], ['ㆍ(유 선) ☎ 053', 'ㆍ(유선) ☎ 053']]) expect(joinSpread(a!)).toBe(b);
  });
  it('낱말이 따로인 말과 문장 속은 그대로', () => {
    for (const s of ['낼 것: 참가신청서', '## 할 일', '## 그 외', '2027.1월 중', '3월 말', '## 볼 것', '둘 중 하나', '1월 22일 시 누리집', '개인 및 팀 : 모두', '제2조 및 제3조', '한 줄 : 소감', 'A 팀 : 10명', '사업 내용 : 가']) expect(joinSpread(s)).toBe(s);
  });
  it('새로 옮기는 공고 내용도 붙고, 칸 차례는 그대로다', () => { const f = join(mkdtempSync(join(tmpdir(), 'b')), 'b.jsonl'); writeBodies([{ url: 'u', lines: ['방 문 : 가', '나'], at: 'd', who: ['연 령 : 18세'] }], f); expect(readFileSync(f, 'utf8')).toBe('{"url":"u","lines":["방문 : 가","나"],"at":"d","who":["연령 : 18세"]}\n'); });
  it('실린 자료에 벌어진 이름표가 남아 있지 않다', () => { expect(readFileSync('data/body.jsonl', 'utf8').split('\n').filter(Boolean).flatMap((r) => JSON.parse(r).lines as string[]).filter((l) => joinSpread(l) !== l)).toEqual([]); });
  it('장부 메모에서 옮긴 조항도 붙는다', () => { expect(readClauses({ note: '「2차 심 사 : 1차 프리젠테이션 심사 (대면 심사 예정)」', gateQuote: null, gate: null, url: 'u' }).clauses[0]).toMatchObject({ kind: 'ONSITE', quote: '2차 심사 : 1차 프리젠테이션 심사 (대면 심사 예정)' }); });
});
