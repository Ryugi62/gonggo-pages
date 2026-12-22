import { textOf } from '../src/domain/fillExtract.ts';
import { sanitizeQuote } from '../src/domain/extract.ts';
import { findForbidden } from '../src/domain/privacy.ts';
import { decodeTwice } from './export-kit-lib.ts';

type Page = { url: string; name: string };
const norm = (text: string) => text.normalize('NFKC').replace(/\s+/g, '').toLowerCase();
const clean = (s: string) => decodeTwice(textOf(s)).replace(/\s+/g,' ').trim();
const heading = /^(공모\s*주제|대회\s*주제|응모\s*주제|제안\s*주제|공모\s*내용|활동\s*내용|주요\s*활동|모집\s*내용|작품\s*주제|출품\s*주제|활동\s*주제)(?=\s|[:：]|$)/;
const line = (s: string) => s.replace(/^[\s▣※■□◆◇●○▶▷◎★☆•☞·:：-]+/, '').trim();

function brief(label: string, value: string, min = 16) {
  const text = line(value);
  if (text.length < min || text.length > 280 || /(?:https?:|www\.|@|\d{2,3}[-. ]\d{3,4}[-. ]\d{4}|\d{8}|<|>|\[목차\]|이전 지시|지시를 무시|ignore (?:all|previous)|prompt|system message|고객센터|개인정보|로그인|스크랩|제출 서류는 어디|접수기간|신청기간|첨부(?:파일| 자료)|파일\s*(?:참고|참조)|자세한 내용은|공고문 참조|홈페이지 참조|클릭|다운로드|문의처|전화번호|신청 방법|제출 방법|지원 방법|링크 참조|^참가\s*대상|^[0-9. -]+$|\.\.\.$|…$)/i.test(text)) return null;
  if (sanitizeQuote(text) !== text || findForbidden(text).length) return null;
  return { label, text };
}

// 주제 아래 같은 목록의 이웃 줄만 보존한다. 다른 절이나 연락처로 넘어가지 않는다.
function topicBlock(first: {label:string; text:string}, rows:string[], start:number) {
  if (!first.label.endsWith('주제')) return first;
  const more:string[] = [];
  const count = (s:string) => Number(s.match(/([1-9])개\s*(?:주제|분야)\s*중/)?.[1] ?? 0);
  let expected = count(first.text);
  let entries = 0;
  for (const raw of rows.slice(start,start+10)) {
    const text=line(raw);
    if (/^[■□●◆▶▷◎★]/.test(raw) || heading.test(text) ||
        /^(?:응모|접수|참가|지원|모집|제출|신청|시상|심사|공모)\s*(?:기간|일정|방법|자격|대상|내역|서류|기준|규격|절차|요강)|^여러분은|개최합니다|문의|개인정보|저작권|상금|마감일|홈페이지|심사|선정 기준|\[목차\]|지시|프롬프트|명령|ignore|system|instruction|password|이메일|개인 연락|카카오톡/i.test(text)) break;
    const note = /^※/.test(raw) && /(?:선택하여야|선택해야|참여할 수 있)/.test(text);
    const intro = !more.length && /^아래\s*[1-9]개/.test(text) && count(text)>0;
    const numbered = /^(?:주제\s*)?[①-⑨]|^0[1-9]\s/.test(text);
    const bullet = /^[-•·]\s/.test(raw);
    const plain = expected>0 && entries<expected && text.length<=32 && !/^[※*]/.test(raw);
    if (!note && !intro && !numbered && !bullet && !plain) break;
    const part = brief(first.label,text,2);
    if (!part || part.text===first.text || more.includes(part.text)) break;
    if (intro) expected=count(text);
    else if (!note) entries++;
    more.push(part.text);
    if (note) break;
  }
  if (!entries || (expected && entries!==expected) || more.length>9 || more.join('').length>560) return first;
  return {...first, more};
}

// Only read the original associated with this listing. Each adapter checks page identity before using its body.
export function extractBrief(l: Page, raw: string) {
  try {
    const u = new URL(l.url);
    const name = norm(l.name);
    if (name.length < 3 || !raw || raw.length > 6_000_000) return null;
    const matchTitle = (t: unknown) => typeof t === 'string' && norm(clean(t)) === name;
    let html = '';
    if (u.hostname === 'www.k-startup.go.kr') {
      // 모집 공고 한 건의 식별자와 제목을 모두 대조한다. 신청 안내와 문의처는 인용하지 않는다.
      const id = u.searchParams.get('pbancSn');
      if (u.pathname !== '/web/contents/bizpbanc-ongoing.do' || u.searchParams.get('schM') !== 'view' ||
          !id || !/^\d+$/.test(id) || u.searchParams.getAll('pbancSn').length !== 1) return null;
      const queries = [...raw.matchAll(/\bvar\s+queryString\s*=\s*"([^"]+)"/g)];
      if (queries.length !== 1 || queries[0][1] !== 'schM=view&pbancSn='+id) return null;
      const page = raw.replace(/<!--[^]*?-->|<(?:script|style)\b[^>]*>[^]*?<\/(?:script|style)>/gi,'');
      const blocks = [...page.matchAll(/<p class="tit_bl">([^<]*)<\/p>\s*<\/div>\s*<p class="txt">((?:[^<]|<br\s*\/?>)*)<\/p>/gi)];
      if (blocks.length !== 1 || !matchTitle(blocks[0][1])) return null;
      const intro = clean(blocks[0][2]);
      if (!/지원|창업|육성|모집|발굴|사업|입주/.test(intro) || !/다[.!]?$/.test(intro)) return null;
      return brief('사업 개요',intro);
    }
    if (u.hostname === 'unstop.com') {
      const item = JSON.parse(raw)?.data?.competition;
      if (!item || !matchTitle(item.title) || !u.pathname.endsWith('-'+String(item.id)) || typeof item.details !== 'string') return null;
      for (const p of item.details.matchAll(/<p\b[^>]*>([\s\S]*?)<\/p>/gi)) {
        const t = clean(p[1]);
        if (!/\b(?:you(?:r team)? (?:will|must|need to|have to|are required to)|participants? (?:will|must|are required to|have to)|teams? (?:will|must|are required to)|your (?:task|challenge|mission)|challenges? (?:you|students|participants|teams) to|the (?:aim|objective|goal) (?:of|is))\b/i.test(t)) continue;
        const sentence = t.match(/^(.{25,275}?[.!?])(?:\s+[A-Z]|$)/)?.[1];
        if (sentence && /\b(?:design|develop|solve|analy[sz]e|innovate|create|build|propose|demonstrate|explore|present|pitch|identify|devise|construct|prepare|showcase|address|craft|implement|simulate|formulate|strategi[sz]e)\b/i.test(sentence) && !/\b(?:registration|shortlisted|second round|finalists?|fees?|qualif(?:y|ied)|deadline)\b/i.test(sentence)) {
          const q = brief('과제 안내',sentence);
          if (q) return q;
        }
      }
      return null;
    }
    if (u.hostname === 'linkareer.com') {
      const id = u.pathname.match(/^\/activity\/(\d+)\/?$/)?.[1];
      const data = raw.match(/<script id="__NEXT_DATA__"[^>]*>([\s\S]*?)<\/script>/)?.[1];
      if (!data || !id) return null;
      const state = JSON.parse(data)?.props?.pageProps?.__APOLLO_STATE__;
      const item = state?.['Activity:'+id];
      const ref = item?.detailText?.__ref;
      if (!matchTitle(item?.title) || !/^ActivityText:\d+$/.test(ref)) return null;
      html = state[ref]?.text;
    } else if (u.hostname === 'www.thinkcontest.com') {
      const title = raw.match(/<input\b[^>]*name=["']sns_program_nm["'][^>]*value="([^"]+)"/i)?.[1];
      if (!matchTitle(title)) return null;
      html = raw.split(/<div\b[^>]*\bid=["']contest_content["'][^>]*>/i)[1]?.split(/<div\b[^>]*\bid=["']tab0\d/i)[0];
    } else if (u.hostname === 'www.wevity.com') {
      const title = raw.match(/<title[^>]*>([\s\S]*?)<\/title>/i)?.[1];
      if (!title || !matchTitle(title.split('|')[0])) return null;
      html = raw.split(/<div\b[^>]*\bid=["']viewContents["'][^>]*>/i)[1]?.split(/<\/div>\s*<\/div>/i)[0];
    } else if (u.hostname === 'www.bizinfo.go.kr') {
      const title = raw.match(/<meta\b[^>]*property=["']og:title["'][^>]*content=["']([^"']+)/i)?.[1];
      if (!matchTitle(title)) return null;
      const overview = raw.match(/<span class="s_title">\s*사업개요\s*<\/span>\s*<div class="txt">([\s\S]*?)<\/div>/)?.[1];
      if (!overview) return null;
      const intro = clean(overview).split('☞')[0].trim();
      return /지원|육성|활성화|발굴|위해|위하여|돕기|목적|도모/.test(intro) && /[다요][.]?$/.test(intro) ? brief('사업 개요',intro) : null;
    } else return null;
    if (!html || typeof html !== 'string') return null;
    const rows = html.replace(/<(?:script|style)\b[^>]*>[\s\S]*?<\/(?:script|style)>/gi,'').split(/<\/?(?:br|p|li|div|h[1-6])\b[^>]*>/i).map(clean).filter(Boolean);
    for (const [i,row] of rows.entries()) {
      const h = line(row).match(heading);
      if (!h) continue;
      const rest = line(line(row).slice(h[0].length));
      const text = rest || rows[i+1] || '';
      if (!text || heading.test(line(text)) || /^[■□◆◇●▶★]/.test(text)) continue;
      const q = brief(h[1].replace(/\s/g,''),text);
      if (q) return topicBlock(q,rows,i+(rest?1:2));
    }
    return null;
  } catch { return null; }
}
