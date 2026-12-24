// 사람 방문 집계(SPEC §15 Q5 · §57) — /pro 사람 방문(intent.log) + 무료 페이지 사람 착지(엣지 로그, 유입원별). 봇 제외 규칙 = src/domain/visitor.ts 한 곳.
// 사용: node scripts/visits.ts [--since 2026-10-07] [--intent 파일] [--edge 파일]   (파일을 안 주면 SSH로 읽는다, DEPLOY_HOST 기본 daboyeong)
//   --ledger 파일 = 날짜별 숫자를 그 CSV에 이어 적는다(하루 한 번). 온종일 잰 날은 나중에 기록이 지워져도 줄지 않는다.
// 운영자 IP는 저장소에 두지 않는다 — privacy.local.json 의 "operatorIps"([{code,ip}])/"selfIps"(gitignore) 또는 환경 변수 GONGGO_SELF_IPS(쉼표, code=ip 또는 ip).
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { countProVisits, countLandings, countSubSteps, countAppCardClicks, countAppCardBySurface, countBridgeIntents, bridgeFunnelLine, countPortfolioSteps, countCalAdds } from '../src/application/visitCount.ts';
import { parseOperatorRegistry } from '../src/domain/traffic.ts';
import { verdict } from '../src/application/verdict.ts';
import { dayRows, mergeLedger, parseLedger, renderLedger, withPosts } from '../src/application/visitLedger.ts';
import { edgeFilesSince, edgeListCommand, edgeReadAllCommand, edgeSpanCommand, edgeSpanFiles, spanOf, type EdgeSpan } from '../src/application/edgeLogs.ts';
import { CANONICAL_ORIGIN } from '../src/infrastructure/config.ts';

const arg = (k: string) => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : undefined; };
const host = process.env.DEPLOY_HOST ?? 'daboyeong';
const since = arg('--since') ?? '2026-10-07'; // 14일 검증 D0
const local = existsSync('privacy.local.json') ? JSON.parse(readFileSync('privacy.local.json', 'utf8')) : {};
// 우리 집 인터넷 주소는 자주 바뀐다 — 서버가 보는 지금 주소가 등록된 주소와 같은 대역(앞 세 마디)이면 스스로 등록한다. 다른 곳(학교·카페)은 남들과 같이 쓰는 주소라 넣지 않는다.
if (!arg('--edge')) {
  const mine = execFileSync('ssh', [host, 'echo "${SSH_CONNECTION%% *}"'], { encoding: 'utf8' }).trim();
  const known: { code: string; ip: string }[] = Array.isArray(local.operatorIps) ? local.operatorIps : [];
  const net = (ip: string) => ip.split('.').slice(0, 3).join('.');
  if (/^\d+(\.\d+){3}$/.test(mine) && known.some((x) => net(x.ip) === net(mine)) && !known.some((x) => x.ip === mine)) {
    local.operatorIps = [{ code: `op-home-${new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Seoul' }).replaceAll('-', '')}`, ip: mine }, ...known];
    writeFileSync('privacy.local.json', JSON.stringify(local, null, 2) + '\n');
    console.log('우리 새 주소 1개를 빼는 목록에 넣었어요');
  }
}
const operators = parseOperatorRegistry({
  operatorIps: Array.isArray(local.operatorIps) ? local.operatorIps : [],
  selfIps: Array.isArray(local.selfIps) ? local.selfIps : [],
  env: process.env.GONGGO_SELF_IPS ?? '',
});
const selfIps = operators.map((x) => x.ip);
const read = (file: string | undefined, remote: string) =>
  file ? readFileSync(file, 'utf8') : execFileSync('ssh', [host, remote], { encoding: 'utf8', maxBuffer: 512 * 1024 * 1024 });

const intent = read(arg('--intent'), 'cat /home/ubuntu/gonggo/logs/intent.log 2>/dev/null || true');
// 엣지 로그(회전·.gz 포함) — 상자 밖(서버)에서 거른 줄만 한 번에 받는다. 한 파일이라도 못 읽으면 execFileSync가 던져 멈춘다(적은 숫자를 장부에 안 적음). 아이피는 출력하지 않는다.
const readEdge = (): { text: string; span: EdgeSpan } => {
  const names = execFileSync('ssh', [host, `sudo -n ${edgeListCommand()}`], { encoding: 'utf8' }).split('\n').map((x) => x.trim());
  const files = edgeFilesSince(names, since);
  if (!files.length) throw new Error('접속 기록 파일이 없어요');
  const run = (input: string) => execFileSync('ssh', [host, 'sudo -n bash -s'], { input, encoding: 'utf8', maxBuffer: 512 * 1024 * 1024 });
  const span = spanOf(run(edgeSpanCommand(edgeSpanFiles(names, since)))); // 시각을 먼저 읽는다. 뒤에 읽는 본문이 그 시각까지는 꼭 담는다
  return { text: run(edgeReadAllCommand(files)), span };
};
const readLocal = (file: string): { text: string; span: EdgeSpan } => {
  const text = readFileSync(file, 'utf8');
  return { text, span: spanOf([...text.matchAll(/^[{][^{]*"ts":([\d.]+)/gm)].map((m) => m[1]).join('\n')) };
};
const { text: edge, span } = arg('--edge') ? readLocal(arg('--edge')!) : readEdge();
const opts = { since, selfIps, operators, host: new URL(CANONICAL_ORIGIN).host, origin: CANONICAL_ORIGIN };
const pro = countProVisits(intent, opts);
const land = countLandings(edge, opts);
const fmt = (o: Record<string, number>) => Object.entries(o).map(([k, v]) => `${k} ${v}`).join(' · ') || '없음';
const opCodes = operators.map((x) => x.code).join(', ') || '없음';
console.log(`기준 ${since}~ (KST) · 운영자 IP 제외 ${operators.length}개 (코드: ${opCodes})`);
console.log(`분리 제외(무료 착지): 운영자 ${land.excluded.operator}명 (${fmt(land.excluded.operatorByCode)}) · 시험(gk_test) ${land.excluded.test}명`);
console.log(`/pro 사람 방문 ${pro.view} (H1 ${pro.byArm.H1} · H2 ${pro.byArm.H2}) · 가격 클릭 ${pro.price} · 결제 요청 ${pro.request} · 날짜별: ${fmt(pro.byDay)} · 입구별(from): ${fmt(pro.byFrom)}`);
const sub = countSubSteps(intent, opts);
console.log(`메일 구독(SPEC §25) 폼 펼침 ${sub.click} · 저장 완료 ${sub.request} (기준 ${since}~, 운영자 IP·gk_test 제외)`);
const calAdds = countCalAdds(intent, opts);
console.log(`공유로 들어온 사람 ${land.bySource.share ?? 0} · 캘린더에 담기 누른 사람 ${calAdds.people}, 담은 공고 ${calAdds.adds} (SPEC §72, 기준 ${since}~, 운영자 IP·gk_test 제외)`);
const bridge = countBridgeIntents(intent, opts);
console.log(`문 클릭(SPEC §33·§58 /intent/app-card) ${countAppCardClicks(intent, opts)} · 면별: ${fmt(countAppCardBySurface(intent, opts) as Record<string, number>)} · 기기: mobile ${bridge.byDevice.mobile} · pc ${bridge.byDevice.pc} · 행동: cta_click ${bridge.byAction.cta_click} · qr_open ${bridge.byAction.qr_open} · 제외: 운영자 ${bridge.excluded.operator} · 시험 ${bridge.excluded.test} (기준 ${since}~, 운영자 IP·헤드리스·gk_test 제외, ping+비콘은 한 사람·하루 1)`);
console.log(`${bridgeFunnelLine(land.bySource, bridge.byChannel)} (SPEC §61: 착지=사이트 전체 사람 착지, 노출=마감 카드 card_view, 클릭=cta_click+qr_open, 사람·하루 1)`);
console.log(`무료 페이지 사람 착지 ${land.visitors}명 · 페이지뷰 ${land.pageviews} · 모바일 상세 보기 ${land.mobileDetailViews}(12/09 판정: ≥50에 문 클릭 <3) · 유입원: ${fmt(land.bySource)} · 날짜별: ${fmt(land.byDay)}`);
const search = ['google', 'naver', 'daum', 'bing', 'chatgpt'].reduce((n, k) => n + (land.bySource[k] ?? 0), 0);
console.log(`검색 착지(google+naver+daum+bing+chatgpt) ${search} — 목표 10/21 ≥ 30 · /pro 목표 ≥ 5`);
console.log(`14일 검증 판정(검증설계 §4) — ${verdict(pro, new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Seoul' })).line}`);
for (const [track, actions] of Object.entries(countPortfolioSteps(intent, opts))) console.log(`포트폴리오 모바일 · ${track} · ${fmt(actions)}`);
console.log(`글마다(utm_campaign) 사람 방문: ${fmt(withPosts(land.byCampaign, new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Seoul' })))} (사람·하루·글마다 1)`);
const ledger = arg('--ledger');
if (ledger) {
  const now = new Date().toLocaleString('sv-SE', { timeZone: 'Asia/Seoul' }).slice(0, 16);
  const rows = mergeLedger(existsSync(ledger) ? parseLedger(readFileSync(ledger, 'utf8')) : [], dayRows(edge, opts, now, span));
  writeFileSync(`${ledger}.tmp`, renderLedger(rows));
  renameSync(`${ledger}.tmp`, ledger);
  console.log(`날짜별 장부 ${rows.length}줄: ${ledger}`);
}
