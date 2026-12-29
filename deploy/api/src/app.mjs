// 팀 매칭 API — 로그인 없음(기기 토큰, 서버엔 sha256 해시만). 순위는 core rankCandidates(vendor 사본)만 쓴다.
import { createHash, randomBytes } from 'node:crypto';
import { rankCandidates, publicPrefs } from '../vendor/team.ts';
import { parseMatchPrefs } from '../vendor/team.ts';
import { ORIGINS } from './draft.mjs';
import { isCrawler } from './crawler.mjs';
import { FIELDS, LIMITS, isInvalid, parseProfile, parseRecruit, parseRequest, parseTarget, parseReport } from './validate.mjs';

const PREFIX = '/api/team';
const HIDE_REPORTS = 3;
const sha = (s) => createHash('sha256').update(s).digest('hex');
const newId = (p) => p + randomBytes(6).toString('hex');
const kstDay = (ms) => new Date(ms + 9 * 3600 * 1000).toISOString().slice(0, 10);

class HttpError extends Error { constructor(status, code, message) { super(message); this.status = status; this.code = code; } }
const E = (status, code, message) => new HttpError(status, code, message);

export function createApp({ store, now = Date.now, draft = null, listings = [] }) {
  const db = store.db;
  const me = (th) => Object.values(db.profiles).find((p) => p.th === th) ?? null;
  const reporters = (id) => new Set(db.reports.filter((r) => r.target === id).map((r) => r.by ?? Symbol())).size;
  const hidden = (id) => reporters(id) >= HIDE_REPORTS;
  const blocked = (a, b) => db.blocks.some((x) => (x.by === a && x.target === b) || (x.by === b && x.target === a));
  // 조건 칩 — 성별은 보는 사람이 팀 성비 선호(같은 성별·섞어서)를 고른 경우에만 보인다. 원값(gender)은 응답에 싣지 않는다.
  const wantsMix = (v) => v?.prefs?.mix === '같은 성별' || v?.prefs?.mix === '섞어서';
  const chips = (p, viewer) => publicPrefs(p.prefs && !wantsMix(viewer) ? { ...p.prefs, genderPublic: false, gender: null } : p.prefs);
  const pub = (p, viewer) => ({ id: p.id, nickname: p.nickname, fields: p.fields, awards: p.awards.map((a) => ({ ...a, selfDeclared: true })), bio: p.bio, publicPrefs: viewer ? chips(p, viewer) : [] });
  const reqBetween = (a, b) => Object.values(db.requests).filter((r) => (r.fromId === a && r.toId === b) || (r.fromId === b && r.toId === a));

  function must(th) { const p = me(th); if (!p) throw E(404, 'no_profile', '먼저 프로필을 등록해 주세요'); return p; }

  function removeProfile(p) {
    delete db.profiles[p.id];
    delete db.recruits[p.id];
    for (const post of Object.values(db.posts ?? {})) if (post.owner === p.id) delete db.posts[post.id];
    for (const r of Object.values(db.requests)) if (r.fromId === p.id || r.toId === p.id) delete db.requests[r.id];
    db.blocks = db.blocks.filter((x) => x.by !== p.id && x.target !== p.id);
    db.reports = db.reports.filter((r) => r.target !== p.id).map((r) => (r.by === p.id ? { ...r, by: null } : r));
  }

  const routes = [];
  const route = (method, pattern, fn, { auth = true } = {}) => routes.push({ method, re: new RegExp(`^${PREFIX}${pattern}$`), fn, auth });

  route('GET', '/health', () => [200, { ok: true }], { auth: false });

  // 프로필이 아직 없는 건 정상 상태 — 404가 아니라 200 {profile:null}(브라우저가 오류로 세지 않게)
  route('GET', '/profile', ({ th }) => { const p = me(th); return [200, { profile: p ? { ...pub(p), chatUrl: p.chatUrl, prefs: p.prefs ?? parseMatchPrefs(undefined) } : null }]; });
  route('POST', '/profile', ({ th, body }) => {
    const v = parseProfile(body);
    const cur = me(th);
    const t = now();
    if (cur) Object.assign(cur, v, { updatedAt: t });
    else { const p = { id: newId('p'), th, ...v, consentAt: t, createdAt: t, updatedAt: t }; db.profiles[p.id] = p; }
    store.save();
    return [200, { id: (cur ?? me(th)).id }];
  });
  route('DELETE', '/profile', ({ th }) => { removeProfile(must(th)); store.save(); return [200, { deleted: true }]; });

  route('GET', '/recruit', ({ th }) => { const r = db.recruits[must(th).id]; return r ? [200, { recruit: r }] : [404, err('no_recruit', '만든 모집이 없어요')]; });
  route('POST', '/recruit', ({ th, body }) => {
    const p = must(th);
    db.recruits[p.id] = { ...parseRecruit(body), createdAt: now() };
    store.save();
    return [200, { recruit: db.recruits[p.id] }];
  });

  route('GET', '/candidates', ({ th }) => {
    const p = must(th);
    const rc = db.recruits[p.id];
    if (!rc) throw E(409, 'no_recruit', '필요한 분야를 먼저 골라 주세요');
    const pool = Object.values(db.profiles).filter((q) => q.id !== p.id && !blocked(p.id, q.id) && !hidden(q.id))
      .map((q) => ({ id: q.id, fields: q.fields, awards: q.awards.map((a) => ({ ...a, verified: false })), prefs: q.prefs }));
    const ranked = rankCandidates({ needFields: rc.needFields, prefs: rc.prefs ?? p.prefs, ideaLine: rc.ideaLine }, pool).slice(0, 50);
    const candidates = ranked.map((r) => {
      const q = db.profiles[r.candidate.id];
      const mine = reqBetween(p.id, q.id).find(request=>requestState(request)!=='expired');
      return { ...pub(q, p), score: r.score, why: r.why, requestState: mine ? (mine.fromId === p.id ? mine.state : `incoming-${mine.state}`) : null, ...(mine?.state === 'accepted' ? { chatUrl: q.chatUrl } : {}), ...(mine && mine.fromId === p.id && mine.state === 'pending' ? { requestId: mine.id } : {}) };
    });
    return [200, { candidates, recruit: rc }];
  });

  route('POST', '/requests', ({ th, body }) => {
    const p = must(th);
    const { toId, message } = parseRequest(body);
    if (toId === p.id) throw E(400, 'self', '나에게는 요청할 수 없어요');
    const to = db.profiles[toId];
    if (!to || blocked(p.id, toId) || hidden(toId)) throw E(404, 'not_found', '찾을 수 없는 사람이에요');
    const rc = db.recruits[p.id];
    if (!rc) throw E(409, 'no_recruit', '필요한 분야를 먼저 골라 주세요');
    const post=Object.values(posts).find(x=>x.owner===p.id && x.slug===rc.listingSlug && remaining(x));
    const role=rc.needFields[0];
    if(post && rc.needFields.length===1 && rolesOf(post).some(n=>n.role===role)){
      if(!vacant(post,role)) throw full();
      return sendRequest(p,toId,rc,message,post.id);
    }
    return sendRequest(p,toId,rc,message);
  });

  function sendRequest(p,toId,rc,message,postId=null) {
    if (reqBetween(p.id, toId).some(q => requestState(q)!=='expired' && (q.postId && q.postId === postId || (!postId || !q.postId || q.state === 'pending')))) throw E(409, 'duplicate', '이미 요청했거나 받은 요청이 있어요. 요청함을 확인해 주세요');
    const dayKey = `${p.th}:${kstDay(now())}`;
    if ((db.daily[dayKey] ?? 0) >= LIMITS.perDay) throw E(429, 'daily_limit', `하루에 ${LIMITS.perDay}번까지 요청할 수 있어요. 내일 다시 해 주세요`);
    // 지난 날 카운터 정리
    for (const k of Object.keys(db.daily)) if (!k.endsWith(kstDay(now()))) delete db.daily[k];
    db.daily[dayKey] = (db.daily[dayKey] ?? 0) + 1;
    const r = { id: newId('r'), ...(postId ? {postId} : {}), fromId: p.id, toId, message, needFields: rc.needFields, recruitTitle: rc.title, ideaLine: rc.ideaLine ?? '', listingSlug: rc.listingSlug ?? null, listingName: rc.listingName ?? null, state: 'pending', createdAt: now() }; // §64 어느 공고의 요청인지
    db.requests[r.id] = r;
    store.save();
    return [200, { id: r.id }];
  }

  // 후보 추천의 내 모집과 별도로, 직접 공개를 선택한 공고·역할·인원·활동 지역만 보여 준다.
  const catalog = listings instanceof Map ? listings : new Map(listings.map(l => [l.slug,l])); // Map이면 서버가 내용을 바꿔 가며 쓴다(§66)
  const meetings = ['평일 낮','평일 저녁','주말','시간 협의','비동기 위주'];
  const experiences = ['처음도 환영','경험자 선호','경험 필수'];
  const regions = ['온라인','서울','경기','인천','강원','대전','세종','충북','충남','광주','전북','전남','대구','경북','부산','울산','경남','제주'];
  const posts = db.posts ??= {};
  const rolesOf = p => p.needs ?? [{role:p.role,slots:p.slots}];
  const full = () => E(409,'role_full','이 역할은 방금 다 찼어요. 다른 역할을 골라 주세요');
  function vacancies(post) {
    const open=remaining(post)>0;
    const filled=new Map();
    for(const r of Object.values(db.requests)) if(r.postId===post.id && r.state==='accepted'){
      const role=r.needFields[0];
      filled.set(role,(filled.get(role)??0)+1);
    }
    return rolesOf(post).map(({role,slots})=>({role,slots,remaining:open?Math.max(0,slots-(filled.get(role)??0)):0}));
  }
  const vacant=(post,role)=>vacancies(post).some(n=>n.role===role && n.remaining>0);
  function remaining(post, accepted) {
    const l=catalog.get(post.slug);
    if(!l || post.closed || post.until < kstDay(now())) return 0;
    if(l.deadline && (l.deadline<kstDay(now()) || (l.deadlineTime && l.deadlineTime!=='00:00' && now()>=Date.parse(l.deadline+'T'+l.deadlineTime+':00+09:00')))) return 0;
    const filled=accepted ? accepted.get(post.id)??0 : Object.values(db.requests).filter(r => r.postId===post.id && r.state==='accepted').length;
    return Math.max(0,rolesOf(post).reduce((sum,n)=>sum+n.slots,0)-filled);
  }
  // 정원이 차거나 마감되면 답이 없는 지원을 대기·거절로 잘못 표시하지 않는다.
  function requestState(r) {
    if (r?.state==='pending' && r.postId && (!posts[r.postId] || !vacant(posts[r.postId],r.needFields[0]))) return 'expired';
    return r?.state ?? null;
  }
  function finishPost(post) {
    post.closed=true;
    for(const r of Object.values(db.requests)) {
      if(r.postId===post.id && r.state==='pending') {r.state='expired'; r.decidedAt=now();}
    }
  }
  // 모든 공고를 한 번에 조회한다. 공개에 동의한 모집의 수만 내보내며 지원 수와 프로필은 포함하지 않는다.
  function visiblePost(p, viewer) {
    return catalog.has(p.slug) && db.profiles[p.owner] && !hidden(p.owner) && !(viewer && blocked(p.owner,viewer.id));
  }
  route('GET','/board/counts',({th})=>{
    if(!catalog.size) throw E(503,'catalog','공고 목록을 갱신하고 있어요');
    const viewer=th?me(th):null, accepted=new Map(), counts=Object.create(null);
    for(const r of Object.values(db.requests)){
      if(r.postId && r.state==='accepted') accepted.set(r.postId,(accepted.get(r.postId)??0)+1);
    }
    for(const p of Object.values(posts)){
      if(visiblePost(p,viewer) && remaining(p,accepted)>0) counts[p.slug]=(counts[p.slug]??0)+1;
    }
    return [200,{counts}];
  },{auth:'optional'});
  route('GET','/board',({th})=>{
    const viewer=me(th);
    if(!catalog.size) throw E(503,'catalog','공고 목록을 갱신하고 있어요');
    const rows=Object.values(posts).filter(p => visiblePost(p,viewer)).map(p=>{
      const {id,slug,region,until}=p;
      const needs=vacancies(p);
      const {role,slots,remaining:left}=needs.find(n=>n.remaining>0)??needs[0];
      const req=viewer && viewer.id!==p.owner && Object.values(db.requests).findLast(r=>r.postId===id && (r.fromId===viewer.id || r.toId===viewer.id));
      return {id,slug,role,region,slots,until,needs,filled:Object.values(db.requests).filter(r=>r.postId===id && r.state==='accepted').length,applied:req?req.needFields[0]:null,
        ...(meetings.includes(p.meeting)?{meeting:p.meeting}:{}),
        ...(experiences.includes(p.experience)?{experience:p.experience}:{}),
        mine:viewer?.id===p.owner,remaining:left,state:requestState(req)};
    });
    return [200,{posts:rows.sort((a,b)=>a.until.localeCompare(b.until)),registered:!!viewer,regions,roles:FIELDS,meetings,experiences}];
  });
  route('POST','/board',({th,body})=>{
    const owner=must(th).id;
    const {slug,region,until,publish,meeting,experience}=body??{};
    const raw=body?.needs===undefined?[body]:body.needs;
    if(!Array.isArray(raw) || !raw.length || raw.length>FIELDS.length ||
       raw.some(n=>!FIELDS.includes(n?.role) || !Number.isInteger(n.slots) || n.slots<1) ||
       new Set(raw.map(n=>n.role)).size!==raw.length || raw.reduce((s,n)=>s+n.slots,0)>20)
      throw E(400,'bad_post','역할과 모집 인원을 확인해 주세요');
    const needs=raw.map(({role,slots})=>({role,slots}));
    const l=catalog.get(slug);
    const day=typeof until==='string' && /^20\d\d-\d\d-\d\d$/.test(until) ? Date.parse(until+'T00:00:00Z') : NaN;
    if(!l || publish!==true || !regions.includes(region)
      || !Number.isFinite(day) || new Date(day).toISOString().slice(0,10)!==until || until<kstDay(now()) || (l.deadline && until>l.deadline))
      throw E(400,'bad_post','공고, 역할, 모집 인원과 마감일, 공개 동의를 확인해 주세요');
    if((meeting!==undefined && !meetings.includes(meeting)) || (experience!==undefined && !experiences.includes(experience)))
      throw E(400,'bad_post','모임 시간과 경험 조건을 다시 선택해 주세요');
    const post={id:newId('b'),owner,slug,needs,region,until,createdAt:now(),
      ...(meeting?{meeting}:{}),...(experience?{experience}:{})};
    if(hidden(owner) || !remaining(post)) throw E(409,'closed','모집할 수 없는 공고예요');
    if(Object.values(posts).some(p=>p.owner===owner && p.slug===slug && remaining(p)>0)) throw E(409,'duplicate','이 공고는 이미 모집 중이에요');
    posts[post.id]=post; store.save(); return [200,{id:post.id}];
  });
  route('POST','/board/(b[0-9a-f]{12})/close',({th,params})=>{
    const owner=must(th).id;
    const post=posts[params[0]];
    if(!post || post.owner!==owner) throw E(404,'missing','내가 올린 모집을 찾지 못했어요');
    finishPost(post);store.save();return [200,{closed:true}];
  });
  route('POST','/board/(b[0-9a-f]{12})/join',({th,params,body})=>{
    const p=must(th);
    const post=posts[params[0]];
    if(!post || !db.profiles[post.owner] || blocked(p.id,post.owner) || hidden(post.owner) || hidden(p.id)) throw E(404,'missing','모집을 찾지 못했어요');
    if(p.id===post.owner) throw E(400,'self','내가 올린 모집이에요');
    if(!remaining(post)) throw E(409,'closed','마감된 모집이에요');
    const role=body?.role===undefined?vacancies(post).find(n=>n.remaining>0)?.role:body.role;
    if(!rolesOf(post).some(n=>n.role===role)) throw E(400,'bad_role','지원할 역할을 골라 주세요');
    if(!vacant(post,role)) throw full();
    const rc={listingSlug:post.slug,listingName:catalog.get(post.slug).name,title:role+' 지원',needFields:[role]};
    return sendRequest(p,post.owner,rc,role+' 역할로 함께하고 싶어요',post.id);
  });

  // Home needs counts and opaque IDs for local read receipts only.
  route('GET', '/activity', ({ th }) => {
    const p = me(th);
    const summary = { pending: 0, accepted: [] };
    if (p) for (const r of Object.values(db.requests)) {
      if (r.toId !== p.id && r.fromId !== p.id) continue;
      const incoming = r.toId === p.id;
      const peer = db.profiles[incoming ? r.fromId : r.toId];
      if (!peer || blocked(p.id, peer.id)) continue;
      const state = requestState(r);
      if (incoming && state === 'pending') summary.pending++;
      if (!incoming && state === 'accepted') summary.accepted.push(r.id);
    }
    return [200, summary];
  });

  route('GET', '/requests', ({ th, query }) => {
    const p = must(th);
    const box = query.get('box') === 'out' ? 'out' : 'in';
    const rows = Object.values(db.requests)
      .filter((r) => (box === 'in' ? r.toId === p.id : r.fromId === p.id))
      .filter((r) => { const o = db.profiles[box === 'in' ? r.fromId : r.toId]; return o && !blocked(p.id, o.id); })
      .sort((a, b) => b.createdAt - a.createdAt)
      .map((r) => {
        const o = db.profiles[box === 'in' ? r.fromId : r.toId];
        const row = { id: r.id, postId:r.postId, invitation:!!r.postId && posts[r.postId]?.owner===r.fromId, state: requestState(r), message: r.message, needFields: r.needFields, recruitTitle: r.recruitTitle, ideaLine: r.ideaLine ?? '', listingSlug: r.listingSlug ?? null, listingName: r.listingName ?? null, createdAt: r.createdAt, peer: pub(o, p) };
        if (r.state === 'accepted') row.peer.chatUrl = o.chatUrl;
        return row;
      });
    return [200, { requests: rows }];
  });

  const decide = (state) => ({ th, params }) => {
    const p = must(th);
    const r = db.requests[params[0]];
    if (!r || r.toId !== p.id) throw E(404, 'not_found', '찾을 수 없는 요청이에요');
    if(state==='accepted' && r.postId && requestState(r)==='expired' && posts[r.postId] && remaining(posts[r.postId])) throw full();
    if (requestState(r) !== 'pending') throw E(409, 'decided', '이미 답한 요청이에요');
    const from = db.profiles[r.fromId];
    if (!from || blocked(p.id, from.id)) throw E(404, 'not_found', '찾을 수 없는 요청이에요');
    if (state==='accepted' && r.postId && (!posts[r.postId] || !remaining(posts[r.postId]) || hidden(from.id) || hidden(p.id))) throw E(409,'closed','마감됐거나 정원이 찼어요');
    r.state = state; r.decidedAt = now();
    if (r.postId && state==='accepted') {
      const post=posts[r.postId];
      if(!remaining(post)) finishPost(post);
      else if(!vacant(post,r.needFields[0])) for(const q of Object.values(db.requests)){
        if(q.postId===r.postId && q.state==='pending' && q.needFields[0]===r.needFields[0]){
          q.state='expired'; q.decidedAt=now();
        }
      }
    }
    store.save();
    return [200, state === 'accepted' ? { state, peer: { ...pub(from, p), chatUrl: from.chatUrl } } : { state }];
  };
  route('POST', '/requests/(r[0-9a-f]{12})/accept', decide('accepted'));
  route('POST', '/requests/(r[0-9a-f]{12})/decline', decide('declined'));
  // 보낸 사람이 답 전 요청을 거둬들인다(검수 r16·r19) — 기록을 지워 받은 쪽에서도 사라지고 다시 보낼 수 있다
  route('POST', '/requests/(r[0-9a-f]{12})/cancel', ({ th, params }) => {
    const p = must(th);
    const r = db.requests[params[0]];
    if (!r || r.fromId !== p.id) throw E(404, 'not_found', '찾을 수 없는 요청이에요');
    if (requestState(r) !== 'pending') throw E(409, 'decided', '이미 답한 요청은 취소할 수 없어요');
    delete db.requests[params[0]];
    store.save();
    return [200, { cancelled: true }];
  });

  function addBlock(p, targetId) {
    if (targetId === p.id) throw E(400, 'self', '나 자신은 차단할 수 없어요');
    if (!db.profiles[targetId]) throw E(404, 'not_found', '찾을 수 없는 사람이에요');
    if (!db.blocks.some((x) => x.by === p.id && x.target === targetId)) db.blocks.push({ by: p.id, target: targetId, at: now() });
    for (const r of reqBetween(p.id, targetId)) delete db.requests[r.id]; // 수락된 링크도 함께 사라진다
  }
  route('GET', '/blocks', ({ th }) => { const p = must(th); return [200, { blocks: db.blocks.filter((x) => x.by === p.id && db.profiles[x.target]).map((x) => ({ id: x.target, nickname: db.profiles[x.target].nickname })) }]; });
  route('POST', '/blocks', ({ th, body }) => { const p = must(th); addBlock(p, parseTarget(body)); store.save(); return [200, { blocked: true }]; });
  route('DELETE', '/blocks/(p[0-9a-f]{12})', ({ th, params }) => {
    const p = must(th);
    db.blocks = db.blocks.filter((x) => !(x.by === p.id && x.target === params[0]));
    store.save();
    return [200, { blocked: false }];
  });

  route('POST', '/reports', ({ th, body }) => {
    const p = must(th);
    const { targetId, reason, detail } = parseReport(body);
    if (targetId === p.id) throw E(400, 'self', '나 자신은 신고할 수 없어요');
    if (!db.profiles[targetId]) throw E(404, 'not_found', '찾을 수 없는 사람이에요');
    if (db.reports.some((r) => r.target === targetId && r.by === p.id)) throw E(409, 'duplicate', '이미 신고했어요');
    db.reports.push({ target: targetId, by: p.id, reason, detail, at: now() });
    addBlock(p, targetId); // 신고하면 나에게서도 바로 숨긴다
    store.save();
    return [200, { reported: true, blocked: true }];
  });

  const err = (code, message) => ({ error: { code, message } });

  async function readBody(req) {
    const chunks = []; let size = 0; let over = false;
    for await (const c of req) { size += c.length; if (size > LIMITS.body) over = true; else chunks.push(c); }
    if (over) throw E(413, 'too_large', '보내는 내용이 너무 길어요');
    if (!chunks.length) return undefined;
    try { return JSON.parse(Buffer.concat(chunks).toString('utf8')); } catch { throw E(400, 'bad_json', '요청 형식이 맞지 않아요'); }
  }

  return async function handle(req, res) {
    // CORS — 초안 경로만 열린다(미니앱·웹 입구 Origin 목록 밖은 헤더 없음 = 브라우저가 막는다)
    const origin = req.headers.origin;
    // §65·단위 170: 팀 API도 같은 출처 목록(미니앱·웹 입구)에 연다 — 토스 미니앱이 팀원 모집·요청·수락을 직접 부른다. 목록 밖은 헤더 없음
    const cors = (path) => ((path === `${PREFIX}/draft` || path.startsWith(`${PREFIX}/`)) && ORIGINS.includes(origin) ? { 'access-control-allow-origin': origin, vary: 'Origin' } : {});
    let curPath = '';   // 팀 API 응답도 같은 출처 머리(§65) — 경로를 넘기지 않은 send도 지금 요청 경로로 판정
    const send = (status, json, path = curPath) => {
      const b = JSON.stringify(json);
      res.writeHead(status, { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store', 'x-content-type-options': 'nosniff', 'content-length': Buffer.byteLength(b), ...cors(path) });
      res.end(b);
    };
    try {
      const url = new URL(req.url, 'http://x');
      const path = url.pathname.replace(/\/+$/, '');
      curPath = path;
      if (path === `${PREFIX}/draft`) {
        if (req.method === 'OPTIONS') {
          res.writeHead(204, { ...cors(path), 'access-control-allow-methods': 'GET, POST, OPTIONS', 'access-control-allow-headers': 'content-type', 'access-control-max-age': '86400', 'content-length': 0 });
          return res.end();
        }
        if (req.method !== 'GET' && req.method !== 'POST') return send(405, err('method', '지원하지 않는 요청이에요'), path);
        if (!draft) return send(503, { fallback: 'frame', reason: 'llm_error' }, path);
        const body = req.method === 'POST' ? await readBody(req) : undefined;
        const q = url.searchParams;
        // 속도 제한 키 = X-Forwarded-For 첫 값(nginx가 넘김, 없으면 소켓 주소)
        const ip = String(req.headers['x-forwarded-for'] ?? '').split(',')[0].trim() || req.socket.remoteAddress || 'unknown';
        // GET = 화면이 열림(저장된 초안만) · POST make/아이디어 = 사람이 누름(새로 만들기) · POST 아이디어 + make:false = 만드는 중인 것을 다시 묻기. full=1이면 전체 항목
        const slug = body?.slug ?? q.get('s') ?? undefined;
        const full = body?.full === true || q.get('full') === '1';
        const r = await draft.handle({ slug, ip, full, idea: body?.idea ?? '', make: body?.make === true || (body?.make !== false && !!body?.idea), who: typeof body?.who === 'string' ? body.who : '', warm: body?.warm === true, crawler: isCrawler(req.headers['user-agent']) });   // §65 아이디어는 POST 본문으로만(주소·로그에 남지 않게)
        return send(r.status, r.json, path);
      }
      if (req.method === 'OPTIONS' && path.startsWith(`${PREFIX}/`)) {   // 팀 API 사전 요청(미니앱 출처) — x-team-token 머리 허용
        res.writeHead(204, { ...cors(path), 'access-control-allow-methods': 'GET, POST, DELETE, OPTIONS', 'access-control-allow-headers': 'content-type, x-team-token', 'access-control-max-age': '86400', 'content-length': 0 });
        return res.end();
      }
      let hit = null;
      for (const r of routes) { const m = r.re.exec(path); if (m && r.method === req.method) { hit = { r, params: m.slice(1) }; break; } }
      if (!hit) { await readBody(req).catch(() => {}); return send(404, err('not_found', '없는 주소예요')); }
      let th = null;
      if (hit.r.auth && !(hit.r.auth==='optional' && req.headers['x-team-token']===undefined)) {
        const t = req.headers['x-team-token'];
        if (typeof t !== 'string' || !/^[a-f0-9]{32,64}$/.test(t)) { await readBody(req).catch(() => {}); return send(401, err('no_token', '이 기기 확인에 실패했어요. 페이지를 새로 열어 주세요')); }
        th = sha(t);
      }
      const body = req.method === 'POST' ? await readBody(req) : undefined;
      const [status, json] = hit.r.fn({ th, body, params: hit.params, query: url.searchParams });
      return send(status, json);
    } catch (e) {
      if (isInvalid(e)) return send(400, err('invalid', e.message));
      if (e instanceof HttpError) return send(e.status, err(e.code, e.message));
      console.error('team-api', e?.message);
      return send(500, err('server', '잠시 문제가 생겼어요. 조금 뒤에 다시 해 주세요'));
    }
  };
}
