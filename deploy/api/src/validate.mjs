import { parseMatchPrefs, ideaLineProblem, IDEA_LINE_MAX } from '../vendor/team.ts';
// 입력 검증 — 개인정보 최소(닉네임·분야·수상·한 줄 소개·오픈채팅 링크). 성별·학교·연락처·실명 칸은 없다.
export const FIELDS = ['기획', '디자인', '개발', '영상', '마케팅', '발표', '데이터', '글쓰기'];
export const REPORT_REASONS = ['스팸·광고', '부적절한 말', '사칭·허위', '기타'];
export const LIMITS = { nickname: [2, 12], bio: 60, awards: 3, awardTitle: 40, fields: 4, needFields: 4, recruitTitle: 30, recruitNote: 60, ideaLine: IDEA_LINE_MAX, message: 80, detail: 100, body: 4096, perDay: 20 };

const ALLOWED_PROFILE = new Set(['nickname', 'fields', 'awards', 'bio', 'chatUrl', 'consent', 'prefs']);
const HTML_CHARS = /[<>]/;
const CONTROL = /[\u0000-\u001f\u007f]/;

class Invalid extends Error { constructor(message) { super(message); this.name = 'Invalid'; } }
export const isInvalid = (e) => e instanceof Invalid;
const bad = (m) => { throw new Invalid(m); };

/** 문자열 칸 — 앞뒤 공백 제거, 제어문자·꺾쇠 금지, 길이 상한. */
export function text(v, label, { min = 0, max }) {
  if (v === undefined || v === null) v = '';
  if (typeof v !== 'string') bad(`${label} 형식이 맞지 않아요`);
  const s = v.trim();
  if (CONTROL.test(s) || HTML_CHARS.test(s)) bad(`${label}에는 < > 문자를 쓸 수 없어요`);
  if ([...s].length < min) bad(`${label}은 ${min}자 이상이어야 해요`);
  if ([...s].length > max) bad(`${label}은 ${max}자까지 쓸 수 있어요`);
  return s;
}

function fieldList(v, label, max) {
  if (!Array.isArray(v) || !v.length) bad(`${label}을 하나 이상 골라 주세요`);
  const u = [...new Set(v)];
  if (u.length > max) bad(`${label}은 ${max}개까지 고를 수 있어요`);
  if (u.some((f) => !FIELDS.includes(f))) bad(`${label}에 없는 분야가 있어요`);
  return u;
}

/** 오픈채팅 링크 — https://open.kakao.com/o/<id> 또는 /me/<id>만. 쿼리·해시·계정부분 금지. 통과하면 정규형, 아니면 null. */
export function validateChatUrl(v) {
  if (typeof v !== 'string' || v.length > 100) return null;
  let u;
  try { u = new URL(v.trim()); } catch { return null; }
  if (u.protocol !== 'https:' || u.hostname !== 'open.kakao.com' || u.port || u.username || u.password || u.search || u.hash) return null;
  const m = /^\/(o|me)\/([A-Za-z0-9_-]{3,40})$/.exec(u.pathname);
  return m ? `https://open.kakao.com/${m[1]}/${m[2]}` : null;
}

export function parseProfile(b) {
  if (!b || typeof b !== 'object' || Array.isArray(b)) bad('요청 형식이 맞지 않아요');
  const extra = Object.keys(b).filter((k) => !ALLOWED_PROFILE.has(k));
  if (extra.length) bad('받지 않는 항목이 있어요. 닉네임·분야·수상·한 줄 소개·오픈채팅 링크만 받아요');
  if (b.consent !== true) bad('수집 항목과 목적에 동의해야 등록할 수 있어요');
  const fields = fieldList(b.fields, '내 분야', LIMITS.fields);
  const awardsIn = b.awards ?? [];
  if (!Array.isArray(awardsIn) || awardsIn.length > LIMITS.awards) bad(`수상은 ${LIMITS.awards}개까지 적을 수 있어요`);
  const awards = awardsIn.map((a) => {
    if (!a || typeof a !== 'object') bad('수상 형식이 맞지 않아요');
    if (!FIELDS.includes(a.field)) bad('수상 분야가 목록에 없어요');
    return { title: text(a.title, '수상 이름', { min: 1, max: LIMITS.awardTitle }), field: a.field };
  });
  const chatUrl = validateChatUrl(b.chatUrl);
  if (!chatUrl) bad('오픈채팅 링크는 https://open.kakao.com/o/… 형식만 받아요');
  return {
    nickname: text(b.nickname, '닉네임', { min: LIMITS.nickname[0], max: LIMITS.nickname[1] }),
    fields, awards, bio: text(b.bio, '한 줄 소개', { max: LIMITS.bio }), chatUrl,
    // 선택 조건 — 모르는 키는 버리고, 어긋난 값은 null, 성별은 genderPublic일 때만(core parseMatchPrefs)
    prefs: parseMatchPrefs(b.prefs),
  };
}

function ideaLine(v) {
  const s = text(v, '아이디어 한 줄', { max: 1000 });   // 꺾쇠·제어문자 거절은 text, 길이는 core 문장으로
  const m = ideaLineProblem(s);
  if (m) bad(m);
  return s;
}

export function parseRecruit(b) {
  if (!b || typeof b !== 'object') bad('요청 형식이 맞지 않아요');
  return { needFields: fieldList(b.needFields, '필요한 분야', LIMITS.needFields), title: text(b.title, '모집 제목', { max: LIMITS.recruitTitle }), note: text(b.note, '모집 설명', { max: LIMITS.recruitNote }),
    ideaLine: ideaLine(b.ideaLine), prefs: b.prefs === undefined ? undefined : parseMatchPrefs(b.prefs), ...recruitListing(b) };
}

/** §64 모집이 가리키는 공고(선택) — 요청이 이 공고를 들고 가서 받는 사람이 어느 공고의 요청인지 본다. 없으면 null */
function recruitListing(b) {
  if (b.listingSlug === undefined || b.listingSlug === null || b.listingSlug === '') return { listingSlug: null, listingName: null };
  if (typeof b.listingSlug !== 'string' || !/^[A-Za-z0-9_-]{1,160}$/.test(b.listingSlug)) bad('공고 주소가 맞지 않아요');
  const name = text(b.listingName, '공고 이름', { max: 200 });
  return { listingSlug: b.listingSlug, listingName: name || null };
}

export function parseRequest(b) {
  if (!b || typeof b.toId !== 'string' || !/^p[0-9a-f]{12}$/.test(b.toId)) bad('보낼 사람을 골라 주세요');
  return { toId: b.toId, message: text(b.message, '메시지', { max: LIMITS.message }) };
}

export function parseTarget(b) {
  if (!b || typeof b.targetId !== 'string' || !/^p[0-9a-f]{12}$/.test(b.targetId)) bad('대상을 골라 주세요');
  return b.targetId;
}

export function parseReport(b) {
  const targetId = parseTarget(b);
  if (!REPORT_REASONS.includes(b.reason)) bad('신고 사유를 목록에서 골라 주세요');
  return { targetId, reason: b.reason, detail: text(b.detail, '신고 내용', { max: LIMITS.detail }) };
}
