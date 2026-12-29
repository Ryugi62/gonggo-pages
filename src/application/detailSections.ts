// 상세의 묶음(정한모양-웹상세 12/28) — 첫머리 상금, 자격 묶음 옮기기, 겹친 심사 기준. 순수. 자격 글을 줄로 나누는 규칙은 core noticeLines.ts
import { bodyText, isBodyHead } from './detailBody.ts';

const AWARD_HEAD = /시상|상금|수상\s*혜택/;
const TOP = /^(?:[\s·•●○■▶※\-*①]|1\.)*(총\s*상금|대상|최우수상|금상|1등|1위)(?=[\s(:：/,·–\-]|$)/;
const WON = /(\d[\d,.]*)\s*(억|천만|백만|만|천)?\s*원/g;
/** 첫머리 상금 — 자료에 상금이 없을 때만, 시상 묶음에서 가장 큰 상의 금액 하나. 한 줄에 금액이 둘이거나, 부문마다 같은 상의 금액이 다르거나, 현금이 아니면 말하지 않는다 */
export function topPrize(lines: readonly string[]): string | null {
  let on = false; const got: [string, string][] = [];
  for (const l of lines) {
    if (isBodyHead(l)) { on = AWARD_HEAD.test(bodyText(l)) && !/제외|대상작|자격/.test(l); continue; }
    const m = on ? TOP.exec(l) : null; if (!m) continue;
    const won = [...l.matchAll(WON)], name = m[1]!.replace(/\s+/g, '');
    if (got.length && got[0]![0] !== name) continue;
    if (won.length !== 1 || /상품권|숙박|포인트|지원금|상당|이용권|바우처|최대|크레딧|부터/.test(l)) return null;
    const n = Number(won[0]![1]!.replace(/,/g, '')), whole = !won[0]![2] && n >= 10_000 && n % 10_000 === 0;   // 2,000,000원 → 200만 원
    got.push([name, whole ? `${(n / 10_000).toLocaleString('ko-KR')}만 원` : `${won[0]![1]}${won[0]![2] ?? ''} 원`]);
  }
  return got.length && got.every((g) => g[1] === got[0]![1]) ? got[0]!.join(' ') : null;
}

/** 공고 내용의 자격 묶음(제목과 그 아래 줄). 자격 칸이 비었을 때만 위로 옮긴다 */
export function takeWho(lines: readonly string[], head: string | undefined): { who: string[]; left: string[] } {
  const at = head && isBodyHead(head) ? lines.indexOf(head) : -1;
  if (at < 0) return { who: [], left: [...lines] };
  let to = at + 1; while (to < lines.length && !isBodyHead(lines[to]!)) to++;
  return { who: lines.slice(at + 1, to), left: [...lines.slice(0, at), ...lines.slice(to)] };
}

/** 심사 기준이 공고 내용에 이미 있는지 — 심사 제목이 있고 낱말 열에 여섯이 본문에 있으면 같은 말이다 */
export function criteriaInBody(criteria: readonly string[], lines: readonly string[]): boolean {
  if (!lines.some((l) => isBodyHead(l) && /심사\s*기준|평가\s*기준|배점|judging|criteria/i.test(l))) return false;
  const all = lines.join(' ');
  if (criteria.filter((l) => l.length <= 30 && !/[:：\d]/.test(l) && !all.includes(l)).length > 2) return false; // 본문에는 둘째 라운드 기준만 있는 공고 — 이름만 적힌 항목이 셋 넘게 빠졌으면 같은 말이 아니다(§122)
  const words = criteria.join(' ').split(/[^0-9A-Za-z가-힣]+/).filter((w) => w.length > 1);
  return words.length > 0 && words.filter((w) => all.includes(w)).length >= words.length * 0.6;
}
