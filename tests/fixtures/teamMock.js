// 화면 조작 검수(ux_interact walk --init)용 가짜 팀 API — 브라우저 안에서 /api/team/ 요청을 메모리로 받는다. 실제 서버 흐름은 deploy/api 시험·curl 실측이 맡는다.
(() => {
  const real = window.fetch.bind(window);
  const me = { id: 'p00000000aaaa', nickname: '기획하는사람', fields: ['기획'], awards: [], bio: '주말에 같이 만들 분', chatUrl: 'https://open.kakao.com/o/mine1234' };
  const people = [
    { id: 'p00000000bbbb', nickname: '새벽개발자', fields: ['개발', '데이터'], awards: [{ title: 'AI 해커톤 장려', field: '개발', selfDeclared: true }], bio: '백엔드·AI 좋아해요', score: 6, why: ['필요 분야 일치: 개발', '자기기재 수상 1건'], requestState: null },
    { id: 'p00000000cccc', nickname: '픽셀', fields: ['디자인', '개발'], awards: [], bio: 'UI 디자인 3년·프론트 조금', score: 1, why: ['필요 분야 일치: 개발'], requestState: null },
  ];
  let recruit = (() => { try { return JSON.parse(sessionStorage.getItem('gk_mock_recruit') ?? 'null'); } catch { return null; } })(); /* 실제 서버처럼 새로고침·페이지 이동 뒤에도 모집을 기억 */ let reqs = [{ id: 'r00000000aaaa', state: 'pending', message: '', needFields: ['개발'], recruitTitle: '12월 해커톤', createdAt: 2, peer: { id: 'p00000000dddd', nickname: '영상쟁이', fields: ['영상'], awards: [], bio: '' } },
    { id: 'r00000000bbbb', state: 'accepted', message: '', needFields: ['기획'], recruitTitle: '', createdAt: 1, peer: { id: 'p00000000eeee', nickname: '발표왕', fields: ['발표'], awards: [], bio: '피칭 전문', chatUrl: 'https://open.kakao.com/o/peer5678' } }];
  const out = [];
  const j = (status, body) => new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } });
  window.fetch = async (url, init = {}) => {
    const u = String(url);
    if (!u.startsWith('/api/team/')) return real(url, init);
    await new Promise((r) => setTimeout(r, 0));
    const m = (init.method ?? 'GET').toUpperCase(); const p = u.slice('/api/team'.length).split('?')[0];
    const body = init.body ? JSON.parse(init.body) : {};
    if (p === '/profile' && m === 'GET') return j(200, { profile: me });
    if (p === '/profile' && m === 'POST') return j(200, { id: me.id });
    if (p === '/profile' && m === 'DELETE') return j(200, { deleted: true });
    if (p === '/recruit' && m === 'GET') return recruit ? j(200, { recruit }) : j(404, { error: { code: 'no_recruit', message: '없어요' } });
    if (p === '/recruit' && m === 'POST') { recruit = { needFields: body.needFields, title: body.title ?? '' }; try { sessionStorage.setItem('gk_mock_recruit', JSON.stringify(recruit)); } catch {} return j(200, { recruit }); }
    if (p === '/candidates') { const need = recruit?.needFields ?? []; const hit = people.filter((x) => x.fields.some((f) => need.includes(f))); return j(200, { candidates: hit, recruit }); }   /* 실제 서버처럼 필요 분야로 거른다 */
    if (p === '/requests' && m === 'POST') { const t = people.find((x) => x.id === body.toId); if (t) { t.requestState = 'pending'; t.requestId = 'r00000000ffff'; } out.push({ id: 'r' + out.length, state: 'pending', message: '', needFields: recruit.needFields, createdAt: 3, peer: t }); return j(200, { id: 'r00000000ffff' }); }
    if (p === '/requests') return j(200, { requests: u.includes('box=out') ? out : reqs });
    if (/\/requests\/.+\/accept/.test(p)) { reqs[0].state = 'accepted'; reqs[0].peer.chatUrl = 'https://open.kakao.com/o/peer9999'; return j(200, { state: 'accepted', peer: reqs[0].peer }); }
    if (/\/requests\/.+\/cancel/.test(p)) { for (const x of people) if (x.requestId) { x.requestState = null; delete x.requestId; } out.length = 0; return j(200, { cancelled: true }); }
    if (/\/requests\/.+\/decline/.test(p)) { reqs[0].state = 'declined'; return j(200, { state: 'declined' }); }
    if (p === '/blocks' || p === '/reports') return j(200, { ok: true });
    return j(404, { error: { code: 'not_found', message: '없는 주소예요' } });
  };
})();
