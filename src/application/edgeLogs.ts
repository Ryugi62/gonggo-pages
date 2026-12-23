// SPEC §34 AC-140 — 엣지 로그는 최신 하나가 아니라 gonggo-access*.log(.gz 포함) 전부. 순수: 파일 이름 → 읽는 명령.
const NAME = /^gonggo-access[\w.-]*\.log(\.\d+)?(\.gz)?$/;
export const isEdgeLog = (name: string): boolean => NAME.test(name);
/** 컨테이너 안에서 한 파일을 읽는 셸 명령(.gz는 zcat). 이름은 isEdgeLog를 통과한 것만 쓴다 */
export function edgeReadCommand(name: string): string {
  if (!isEdgeLog(name)) throw new Error(`엣지 로그 이름이 아니에요: ${name}`);
  return `${name.endsWith('.gz') ? 'zcat' : 'cat'} /data/logs/${name}`;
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
/** 여러 파일을 한 번에 읽어 거르는 명령(edge-caddy 안에서 sh -s 로 돌린다) */
export const edgeReadAllCommand = (names: string[]): string => `{ ${names.map(edgeReadCommand).join('; ')}; } | grep -iE '${KO}.*${NAV}|${NAV}.*${KO}|${SCAN}' || true`;
