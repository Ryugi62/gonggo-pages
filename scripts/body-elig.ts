// SPEC §66 AC-66-19 — 옮겨 둔 공고 내용의 자격이 모음 사이트 분류(「제한 없음」)와 어긋나면 원문 자격으로 바꾼다. 매일 회차가 공고 내용 채우기 바로 뒤에 부른다(네트워크 없음).
import { confirmElig, isClassCell } from '../src/domain/eligConfirm.ts';
import { bizinfoWho, eligFromBody, isMenuElig, labelWho, saidQuote, spacePolicyCommas, tidyElig, whoLines } from '../src/domain/bodyElig.ts';
import { isBodyHead, whoLineOf } from '../src/application/detailBody.ts';
import { eligQuoteShown } from '../src/domain/displayText.ts';
import { readBodies } from '../src/adapters/bodyStore.ts';
import { readListings, writeListings } from '../src/adapters/listingWriter.ts';
import { LISTINGS_PATH } from '../src/infrastructure/config.ts';

const file = readListings(LISTINGS_PATH);
const bodies = readBodies();
// 같은 공고가 여러 사이트에 있으면, 내용을 못 옮긴 쪽은 옮긴 쪽의 자격으로 판정한다(이름·마감이 같을 때만)
const key = (l: { name: string; deadline: string | null }) => `${l.name.replace(/\s/g, '')}|${l.deadline}`;
const twins = new Map(file.listings.flatMap((l) => { const b = bodies.get(l.url); return b?.who?.length ? [[key(l), b] as const] : []; }));
let n = 0;
const stat = { sure: 0, unsure: 0, abroad: 0 };
const listings = file.listings.map((raw) => {
  if (!raw.rolling && !raw.deadline) return { ...raw, eligibilityQuote: raw.eligibilityQuote && spacePolicyCommas(raw.eligibilityQuote), clauses: raw.clauses.map((c) => ({ ...c, quote: spacePolicyCommas(c.quote) })) }; // 접수가 닫힌 안내는 기존 자격을 보존한다(§102 쉼표 뒤 한 칸만).
  const own = bodies.get(raw.url), menu = (x: string | null) => !!x && !!own && !!whoLineOf(own.lines) && isMenuElig(x); // §115 옮긴 글에 진짜 자격이 있으면 모음 사이트 메뉴 글자는 자격이 아니다
  const tidy = (x: string | null) => (menu(x) ? null : tidyElig(x));
  const q = tidy(raw.eligibilityQuote), machine = raw.clauses.some((c) => tidy(c.quote) !== c.quote);
  const l = q === raw.eligibilityQuote && !machine ? raw : { ...raw, eligibilityQuote: q, clauses: raw.clauses.flatMap((c) => { const t = tidy(c.quote); return t ? [{ ...c, quote: t }] : []; }) };
  const b = bodies.get(l.url) ?? twins.get(key(l)), e = raw.constraints.unsure ? null : eligFromBody(l, b?.lines ?? [], b?.who);
  if (e) { n++; if (process.env.SHOW) console.log(`${l.slug} | ${l.name.slice(0, 40)} | ${l.tags.join('+')} → ${e.tags.join('+') || '-'} | ${(l.eligibilityQuote ?? '').slice(0, 40)} → ${(e.eligibilityQuote ?? '').slice(0, 170)}`); }
  const at = b && whoLineOf(b.lines), who = !b ? [] : b.who?.length ? b.who : [...bizinfoWho(l.url, b.lines), ...labelWho(b.lines)].slice(0, 1);
  // 본문에 자격 묶음(## )이 없고 자격 칸도 비었거나 분류뿐이면 원문의 자격 줄을 옮긴다. 줄 하나로만 적힌 자격(「모집 대상: …」)도 옮긴다(§117)
  const said = !b || (at && isBodyHead(at)) ? null : b.hand && b.who?.length && (!eligQuoteShown(l) || (!!l.eligibilityQuote && isClassCell(l.eligibilityQuote))) ? b.who.join('\n') : saidQuote(l, who);
  return sure(e ? { ...l, ...e } : said ? { ...l, eligibilityQuote: said } : l, b);
});
/** §67 — 「누구나」「대학생」은 원문의 자격 문장으로 확인된 것만 남긴다. 화면·목록·질문 3개·앱 자료가 모두 이 값을 쓴다 */
function sure(l: (typeof file.listings)[number], b: ReturnType<typeof bodies.get>) {
  const said = b?.who?.length ? b.who : whoLines(b?.lines ?? []);
  const e = confirmElig(l, said, b?.narrow ?? null, b?.lines ?? []);
  const lost = !!e.constraints.unsure;
  if (e.constraints.abroad) stat.abroad++; else if (lost) stat.unsure++; else if (e.tags.some((t) => t === '누구나' || t === '대학생')) stat.sure++;
  // 분류칸을 그대로 옮긴 자격 조항도 원문의 답이 아니다
  const clauses = e.constraints.unsure ? l.clauses.filter((c) => c.kind !== 'ELIGIBILITY' || !isClassCell(c.quote)) : l.clauses;
  // 손으로 옮긴 자격(「성인」 「26학번 이상 선배」)에 대학생이라는 낱말이 없어도 목록 거르기의 대학생에서는 빠지지 않는다. unsure의 태그는 화면에 적지 않는다(§117)
  const tags = b?.hand && lost ? [...new Set([...e.tags, ...l.tags.filter((t) => t === '대학생')])] : e.tags;
  return { ...l, ...e, tags, clauses };
}
writeListings(LISTINGS_PATH, file.generatedAt, listings);
console.log(`원문 자격으로 바꾼 공고 ${n} · 누구나/대학생 확인됨 ${stat.sure} · 확인 못 해 뗌 ${stat.unsure} · 다른 나라만 ${stat.abroad}`);
