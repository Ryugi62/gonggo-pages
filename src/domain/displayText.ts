// SPEC §34 AC-139 — 화면에 보일 때만 고치는 글자. 데이터 파일은 그대로. 순수.
/** `\&`·`&amp;`(이중 포함)를 `&`로 */
export function cleanDisplay(s: string): string {
  let t = s.replace(/\\&/g, '&');
  for (let i = 0; i < 3; i++) t = t.replace(/&amp;/g, '&');
  return t;
}

const DANGLING = /[\s,，·、:：;-]*(?:및|또는|그리고|혹은|등의|등|…|\.{3})?[\s,，·、:：;-]*$/;
const END = /[.。!?」』)다요음함임됨니다]$/;

/** 접속어·쉼표로 끝남 = 글이 끊긴 흔적(「등」과 낱말 뒤 말줄임은 꼬리만 걷고 앞글은 남긴다) */
const HANGING = /(?:(?:^|\s)(?:및|또는|그리고|혹은)|등의|[,，·、:：;-])\s*$/;
/** 수집이 자격 글을 자르는 길이. 이 길이에 딱 걸린 글만 꼬리가 끊겼을 수 있다 */
const CLIP = [199, 200];
/** 문장이 끝난 자리 — 「필요 없음」·「주요 업종」의 요, 「다 구간」의 다, 날짜와 줄임말(U.S.)의 점은 아니다 */
const SENTENCE = /(?<![\d\s]|\b[A-Z]|\s[가-힣])\. |[가-힣]다 |[세어아해에예려네]요 /g;

/** 문장 뒤에 다음 칸 제목만 딸려 온 꼬리(「가능합니다. 응모 방법」) */
const NEXT_HEAD = /(?<=[.。]\s*)[●■○◆※]?\s*(?:응모|참가|신청|접수|지원|모집|활동|심사|공모|제출)\s?(?:방법|내용|부문|일정|기간|혜택|서류)(?:\s?및\s?[가-힣]{2,4})?$/;
/** 끊긴 인용이면 꼬리를 걷고 마지막 문장 끝까지만 남긴다. 끊기지 않은 글은 버리지 않는다(12/28: 뒤에 온 「지원 불가」 줄이 사라지던 것) */
export function tidyQuote(q: string): string {
  const t = cleanDisplay(q).trim().replace(NEXT_HEAD, '').trim();
  if (END.test(t)) return t;
  const body = t.replace(DANGLING, '').trim();
  if (END.test(body) || (!CLIP.includes(t.length) && !HANGING.test(t))) return body;
  const cut = [...body.matchAll(SENTENCE)].reduce((_, m) => m.index + m[0].length - 1, -1);
  return body.length >= 20 && cut >= body.length * 0.4 ? body.slice(0, cut).trim() : body;
}

const MARK_BASE = '\\d{1,2}[).]\\s|[①-⑳]|[■□●○◆◇▶▪※•*]\\s?';

/** SPEC §36 AC-151 — 자격 인용을 줄로(표시만): 번호·글머리 앞에서 나누고 `**`를 지운다. `- `는 목록처럼 2번 이상 나올 때만 마커로 본다. 「①, ②, ③ 모두」처럼 쉼표로 이은 번호는 나누지 않는다(§102) */
export function quoteLines(q: string): string[] {
  const t = cleanDisplay(q).replace(/\*\*/g, '').replace(/\r/g, '');
  const dash = (t.match(/(^|\s)-\s/g) ?? []).length >= 2;
  const re = new RegExp(`(?<![①-⑳],)\\s+(?=(?:${MARK_BASE}${dash ? '|-\\s' : ''}))`);
  return t.split('\n').flatMap((ln) => ln.split(re)).map((x) => x.trim().replace(/^[■□●○◆◇▶▪•※*]\s*/, '').trim()).filter(Boolean); // §48 AC-227 장식 글머리는 뗀다(번호는 남김)
}

/** SPEC §36 AC-151 — 자격 문장: 원문 인용, 없으면 찾은 ELIGIBILITY 조항 문장, 둘 다 없으면 null */
export function eligibilityText(l: { eligibilityQuote: string | null; clauses: { kind: string; quote: string }[] }): string | null {
  return l.eligibilityQuote ?? l.clauses.find((c) => c.kind === 'ELIGIBILITY')?.quote ?? null;
}

/** SPEC §37 AC-166 — 화면 표시용 제목: 꼬리 「 분야 : …」·머리 「(은혜준비)」류만 뗀다(title 태그·구조화 데이터·URL은 원래 이름 그대로). 통째로 지우지 않는다 */
export function displayTitle(name: string): string {
  let t = cleanDisplay(name).trim();
  const cut = t.replace(/\s+분야\s*:.*$/, '').trim();
  if (cut.length >= 4) t = cut;
  const due = t.replace(/\s*\(\s*~\s*\d{1,2}\s*\/\s*\d{1,2}[^)]*\)?\s*$/, '').trim(); // §47 AC-220 제목 마감 괄호(마감 줄이 따로 있다)
  if (due.length >= 4) t = due;
  const head = t.replace(/^\((?!주\)|유\)|사\)|재\))[^)]{1,12}\)\s+/, '').trim();
  if (head.length >= 4) t = head;
  return t;
}

const ANYONE = new Set(['제한없음', '누구나', '일반인', '전국민', '제한없음(누구나)']);
/** SPEC §42 AC-184 — 인용을 쉼표·가운뎃점·공백으로 쪼갠 낱말이 모두 태그면 인용은 새 정보가 없다(칩과 겹침). 순수 */
export function quoteAddsInfo(quote: string, tags: readonly string[]): boolean {
  const words = cleanDisplay(quote).split(/[\s,，·、/]+/).map((w) => w.trim()).filter(Boolean);
  if (!words.length) return false;
  const set = new Set(tags.map((t) => t.trim()));
  const joined = cleanDisplay(quote).replace(/\s+/g, '');
  if (set.has('누구나') && ANYONE.has(joined)) return false; // 「제한없음」·「제한 없음」·「일반인」 = 칩 「누구나」와 같은 뜻(§44 AC-199)
  return !words.every((w) => set.has(w) || (set.has('누구나') && ANYONE.has(w)));
}

const ELIG_FILLER = /응모자격|참가자격|지원자격|신청자격|참여자격|응모방법|참가방법|지원방법|참가\s*대상|응모\s*대상|지원\s*대상|자격|대상|가능|참여|참가|지원|신청/g;
/** 23회차 r1 — 짧은(≤30자) 인용이 칩 낱말·머리표(응모자격·가능…)만이면 칩과 되풀이라 숨긴다. 칩에 없는 말(대한민국 국민 등)이 하나라도 남으면 숨기지 않는다 */
export function eligEchoesTags(tidy: string, tags: readonly string[]): boolean {
  if (tags.length === 0 || tidy.length > 30) return false;
  let rest = cleanDisplay(tidy);
  for (const t of tags) rest = rest.split(t).join('');
  rest = rest.replace(ELIG_FILLER, '').replace(/[^\p{L}\p{N}]/gu, '');
  return rest.length === 0;
}

/** 상세 「누가 낼 수 있나요?」 인용 한 곳 — 자격 문장(인용 → ELIGIBILITY 조항)이 칩에 없는 말을 담을 때만 돌려준다. 화면·FAQ·시험이 같은 답을 쓴다 */
export function eligQuoteShown(l: { eligibilityQuote: string | null; clauses: { kind: string; quote: string }[]; tags: readonly string[] }): string | undefined {
  const raw = eligibilityText(l);
  if (!raw) return undefined;
  const tidy = tidyQuote(raw);
  return quoteAddsInfo(tidy, l.tags) && !eligEchoesTags(tidy, l.tags) ? raw : undefined;
}
