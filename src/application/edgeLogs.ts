// SPEC §34 AC-140 — 엣지 로그는 최신 하나가 아니라 gonggo-access*.log(.gz 포함) 전부. 순수: 파일 이름 → 읽는 명령.
const NAME = /^gonggo-access[\w.-]*\.log(\.\d+)?(\.gz)?$/;
export const isEdgeLog = (name: string): boolean => NAME.test(name);
/** 기록 폴더(서버 바깥에서 본 자리). 상자(edge-caddy) 안에서 읽으면 끝난 압축 풀기가 상자의 첫 프로그램(caddy)에 붙어 안 치워지고, 일 개수 상한(627)을 채워 읽기가 막혔다(12/24). */
export const EDGE_LOG_DIR = '/var/lib/docker/volumes/edge_caddy-data/_data/logs';
/** 한 파일을 읽는 셸 명령(.gz는 gzip -dc). 이름은 isEdgeLog를 통과한 것만 쓴다 */
export function edgeReadCommand(name: string, dir = EDGE_LOG_DIR): string {
  if (!isEdgeLog(name)) throw new Error(`엣지 로그 이름이 아니에요: ${name}`);
  return `${name.endsWith('.gz') ? 'gzip -dc' : 'cat'} '${dir}/${name}'`;
}

/** since(KST 날짜) 앞에 이미 닫힌 파일은 뺀다. 파일 이름의 시각은 닫힌 때(UTC)다. */
export function edgeFilesSince(names: string[], since: string): string[] {
  const from = Date.parse(`${since}T00:00:00+09:00`);
  return names.filter(isEdgeLog).filter((n) => {
    const m = /-(\d{4}-\d{2}-\d{2})T(\d{2})-(\d{2})-(\d{2})/.exec(n);
    return !m || Date.parse(`${m[1]}T${m[2]}:${m[3]}:${m[4]}Z`) >= from;
  });
}

// 하루 기록이 수백 MB라 서버에서 먼저 거른다: 페이지 열기(navigate) 중 한국어 줄 + 스캐너 줄(그 주소를 빼는 데 쓴다). 판정은 countLandings가 한다.
const KO = '"Accept-Language":\\["([^"]*,)? *ko';
const NAV = '"Sec-Fetch-Mode":\\["navigate';
const SCAN = '"uri":"[^"]*(\\.(env|git|svn|aws|ht|DS_Store|php|amplifyrc)|wp-|xmlrpc|phpmyadmin|cgi-bin|/actuator|/vendor/|/config\\.|/server-status|README\\.md)';
/** 여러 파일을 한 번에 읽어 거르는 bash 명령(서버에서 sudo bash -s 로 돌린다). 한 파일이라도 못 읽으면 0이 아닌 값으로 끝난다 — 적은 숫자를 온종일로 적지 않게. grep의 1(맞는 줄 없음)만 괜찮다. */
export const edgeReadAllCommand = (names: string[], dir = EDGE_LOG_DIR): string => {
  const reads = names.map((n) => edgeReadCommand(n, dir)).join(' && ');
  return `{ ${reads}; } | grep -iE '${KO}.*${NAV}|${NAV}.*${KO}|${SCAN}'; s=("\${PIPESTATUS[@]}"); [ "\${s[0]}" -eq 0 ] && [ "\${s[1]}" -le 1 ] || { echo "접속 기록 읽기 실패(읽기 \${s[0]}, 거르기 \${s[1]})" >&2; exit 3; }`;
};
/** 기록 폴더의 파일 이름 목록을 받는 명령 */
export const edgeListCommand = (dir = EDGE_LOG_DIR): string => `ls '${dir}'`;

const closedAt = (n: string): string => /-(\d{4}-\d{2}-\d{2}T\d{2}-\d{2}-\d{2})/.exec(n)?.[1] ?? '';
/** 첫·끝 시각을 볼 파일: 기간 안 파일에 기간 바로 앞에 닫힌 파일 하나를 더한다(자정 직전에 파일이 갈렸어도 자정부터 있었음을 알게). */
export function edgeSpanFiles(names: string[], since: string): string[] {
  const files = edgeFilesSince(names, since);
  const before = names.filter((n) => isEdgeLog(n) && closedAt(n) && !files.includes(n)).sort((a, b) => closedAt(a).localeCompare(closedAt(b))).at(-1);
  return before ? [before, ...files] : files;
}
/** 파일마다 첫 줄과 끝 줄의 시각만 낸다(거르기 전 기록이라 로봇만 온 밤에도 맞다). 한 파일이라도 못 읽으면 0이 아닌 값으로 끝난다. */
export const edgeSpanCommand = (names: string[], dir = EDGE_LOG_DIR): string => {
  const ts = 's/^[{][^{]*"ts":([0-9.]+).*/\\1/p';
  return `set -o pipefail; ${names.map((n) => `${edgeReadCommand(n, dir)} | sed -nE '1${ts};$${ts}'`).join(' && ')}`;
};
export interface EdgeSpan { first: number; last: number }
export function spanOf(out: string): EdgeSpan {
  const ts = out.split('\n').filter((x) => x.trim()).map(Number);
  if (!ts.length || ts.some((x) => !Number.isFinite(x))) throw new Error('접속 기록의 첫·끝 시각을 못 읽었어요');
  return { first: Math.min(...ts), last: Math.max(...ts) };
}
