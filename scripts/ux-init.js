// 조작 검사(ux_interact --init)용 시작 글. 시험판에는 누른 수를 받는 서버가 없어 /intent/ 요청이 404로 막힘처럼 보인다.
// 실제 서버(deploy/aws/nginx.conf)는 /intent/ 밑이면 어떤 이름이든 받으므로, 여기서는 그 답(204)만 대신 준다.
// 초안 서버(/api/team/)도 시험판엔 없어 화면 시험(track-shape-e2e)과 같은 「아직 안 만듦」 답을 준다(만들기 요청도 같은 답). 다른 요청은 그대로다.
(() => {
  const isIntent = (u) => { try { return new URL(String(u && u.url || u), location.href).pathname.startsWith('/intent/'); } catch { return false; } };
  const path = (u) => { try { return new URL(String(u && u.url || u), location.href).pathname; } catch { return ''; } };
  const f = window.fetch;
  window.fetch = function (u, o) {
    if (isIntent(u)) return Promise.resolve(new Response(null, { status: 204 }));
    if (path(u).startsWith('/api/team/'))
      return Promise.resolve(new Response(JSON.stringify({ fallback: 'frame', reason: 'not_made' }), { status: 200, headers: { 'content-type': 'application/json' } }));
    return f.apply(this, arguments);
  };
  const b = navigator.sendBeacon && navigator.sendBeacon.bind(navigator);
  if (b) navigator.sendBeacon = (u, d) => (isIntent(u) ? true : b(u, d));
})();
