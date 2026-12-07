// 팀 매칭 API — 로그인 없음(기기 토큰, 서버엔 sha256 해시만). 순위는 core rankCandidates(vendor 사본)만 쓴다.
import { createHash, randomBytes } from 'node:crypto';
import { rankCandidates, publicPrefs } from '../vendor/team.ts';
import { parseMatchPrefs } from '../vendor/team.ts';
import { ORIGINS } from './draft.mjs';
import { LIMITS, isInvalid, parseProfile, parseRecruit, parseRequest, parseTarget, parseReport } from './validate.mjs';

const PREFIX = '/api/team';
const HIDE_REPORTS = 3;
const sha = (s) => createHash('sha256').update(s).digest('hex');
const newId = (p) => p + randomBytes(6).toString('hex');
const kstDay = (ms) => new Date(ms + 9 * 3600 * 1000).toISOString().slice(0, 10);

class HttpError extends Error { constructor(status, code, message) { super(message); this.status = status; this.code = code; } }
const E = (status, code, message) => new HttpError(status, code, message);

export function createApp({ store, now = Date.now, draft = null }) {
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
      const mine = reqBetween(p.id, q.id)[0];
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
    if (reqBetween(p.id, toId).length) throw E(409, 'duplicate', '이미 요청했거나 받은 요청이 있어요. 요청함을 확인해 주세요');
    const dayKey = `${p.th}:${kstDay(now())}`;
    if ((db.daily[dayKey] ?? 0) >= LIMITS.perDay) throw E(429, 'daily_limit', `하루에 ${LIMITS.perDay}번까지 요청할 수 있어요. 내일 다시 해 주세요`);
    // 지난 날 카운터 정리
    for (const k of Object.keys(db.daily)) if (!k.endsWith(kstDay(now()))) delete db.daily[k];
    db.daily[dayKey] = (db.daily[dayKey] ?? 0) + 1;
    const r = { id: newId('r'), fromId: p.id, toId, message, needFields: rc.needFields, recruitTitle: rc.title, ideaLine: rc.ideaLine ?? '', state: 'pending', createdAt: now() };
    db.requests[r.id] = r;
    store.save();
    return [200, { id: r.id }];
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
        const row = { id: r.id, state: r.state, message: r.message, needFields: r.needFields, recruitTitle: r.recruitTitle, ideaLine: r.ideaLine ?? '', createdAt: r.createdAt, peer: pub(o, p) };
        if (r.state === 'accepted') row.peer.chatUrl = o.chatUrl;
        return row;
      });
    return [200, { requests: rows }];
  });

  const decide = (state) => ({ th, params }) => {
    const p = must(th);
    const r = db.requests[params[0]];
    if (!r || r.toId !== p.id) throw E(404, 'not_found', '찾을 수 없는 요청이에요');
    if (r.state !== 'pending') throw E(409, 'decided', '이미 답한 요청이에요');
    const from = db.profiles[r.fromId];
    if (!from || blocked(p.id, from.id)) throw E(404, 'not_found', '찾을 수 없는 요청이에요');
    r.state = state; r.decidedAt = now();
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
    if (r.state !== 'pending') throw E(409, 'decided', '이미 답한 요청은 취소할 수 없어요');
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
    const cors = (path) => (path === `${PREFIX}/draft` && ORIGINS.includes(origin) ? { 'access-control-allow-origin': origin, vary: 'Origin' } : {});
    const send = (status, json, path = '') => {
      const b = JSON.stringify(json);
      res.writeHead(status, { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store', 'x-content-type-options': 'nosniff', 'content-length': Buffer.byteLength(b), ...cors(path) });
      res.end(b);
    };
    try {
      const url = new URL(req.url, 'http://x');
      const path = url.pathname.replace(/\/+$/, '');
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
        // full=1(전체 초안)은 서버가 막지 않는다 — 「무료 1개·구독」 판정은 로그인 없는 서버가 알 수 없어 문(화면) 쪽 몫(SPEC-세문통일 무료 1개)
        const slug = body?.slug ?? q.get('s') ?? undefined;
        const full = body?.full === true || q.get('full') === '1';
        const r = await draft.handle({ slug, ip, full });
        return send(r.status, r.json, path);
      }
      let hit = null;
      for (const r of routes) { const m = r.re.exec(path); if (m && r.method === req.method) { hit = { r, params: m.slice(1) }; break; } }
      if (!hit) { await readBody(req).catch(() => {}); return send(404, err('not_found', '없는 주소예요')); }
      let th = null;
      if (hit.r.auth) {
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
