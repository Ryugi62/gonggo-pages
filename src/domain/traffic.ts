// 운영자·시험 트래픽 분리 도메인(SPEC §57) — 순수 함수(프레임워크·I/O 없음).
import { isHumanUserAgent } from './visitor.ts';

export type TrafficClass = 'customer' | 'operator' | 'test' | 'bot';

export interface OperatorEntry {
  code: string;
  ip: string;
}

export interface OperatorRegistryInput {
  operatorIps?: Array<{ code?: string; ip?: string }>;
  selfIps?: string[];
  env?: string;
}

export const TEST_QUERY_RE = /[?&]gk_test=(?:1|true)(?:&|$|#)/i;
const TEST_COOKIE_RE = /(?:^|;\s*)gk_test=(?:1|true)(?:;|$)/i;
const TEST_HEADER_RE = /^(?:1|true)$/i;

/** 운영자 IP 레지스트리 파싱 — operatorIps(코드 이름), 레거시 selfIps, GONGGO_SELF_IPS(ip 또는 code=ip)를 통합하고 중복 IP 제거. */
export function parseOperatorRegistry(input: OperatorRegistryInput): OperatorEntry[] {
  const out: OperatorEntry[] = [];
  const seen = new Set<string>();
  let autoIdx = 1;

  const add = (rawIp: string | undefined, rawCode?: string) => {
    const ip = (rawIp ?? '').trim();
    if (!ip || seen.has(ip)) return;
    seen.add(ip);
    const code = (rawCode ?? '').trim() || `op-${autoIdx++}`;
    out.push({ code, ip });
  };

  for (const item of input.operatorIps ?? []) add(item?.ip, item?.code);
  for (const ip of input.selfIps ?? []) add(ip);
  for (const token of (input.env ?? '').split(',')) {
    const t = token.trim();
    if (!t) continue;
    const eq = t.indexOf('=');
    if (eq > 0) add(t.slice(eq + 1), t.slice(0, eq));
    else add(t);
  }
  return out;
}

function parseIpv4(ip: string): number | null {
  const parts = ip.split('.');
  if (parts.length !== 4) return null;
  let num = 0;
  for (const p of parts) {
    if (!/^\d{1,3}$/.test(p)) return null;
    const n = Number(p);
    if (n < 0 || n > 255) return null;
    num = (num << 8) | n;
  }
  return num >>> 0;
}

function ipMatchesRule(ip: string, rule: string): boolean {
  if (ip === rule) return true;
  const slash = rule.indexOf('/');
  if (slash < 0) return false;
  const bits = Number(rule.slice(slash + 1));
  if (!Number.isInteger(bits) || bits < 0 || bits > 32) return false;
  const a = parseIpv4(ip);
  const b = parseIpv4(rule.slice(0, slash));
  if (a === null || b === null) return false;
  if (bits === 0) return true;
  const mask = (0xffffffff << (32 - bits)) >>> 0;
  return (a & mask) === (b & mask);
}

/** IP가 운영자 레지스트리(단일 IP 또는 IPv4 CIDR)에 매칭되면 코드 이름 반환, 아니면 null. */
export function matchOperatorCode(ip: string, registry: readonly OperatorEntry[]): string | null {
  const trimmed = ip.trim();
  if (!trimmed) return null;
  for (const entry of registry) {
    if (ipMatchesRule(trimmed, entry.ip)) return entry.code;
  }
  return null;
}

export interface TestMarkSignals {
  uri?: string;
  referer?: string;
  cookie?: string;
  header?: string;
}

/** 시험 표식 판별 — URI/Referer의 gk_test=1(true), Cookie의 gk_test=1(true), X-Gk-Test: 1(true). */
export function hasTestMark(s: TestMarkSignals): boolean {
  if (s.uri && TEST_QUERY_RE.test(s.uri)) return true;
  if (s.referer && TEST_QUERY_RE.test(s.referer)) return true;
  if (s.cookie && TEST_COOKIE_RE.test(s.cookie)) return true;
  if (s.header && TEST_HEADER_RE.test(s.header.trim())) return true;
  return false;
}

export function classifyTraffic(p: {
  ua: string | null | undefined;
  ip: string;
  testMarked: boolean;
  operators: readonly OperatorEntry[];
}): { kind: TrafficClass; operatorCode: string | null } {
  if (!isHumanUserAgent(p.ua)) return { kind: 'bot', operatorCode: null };
  const operatorCode = matchOperatorCode(p.ip, p.operators);
  if (operatorCode) return { kind: 'operator', operatorCode };
  if (p.testMarked) return { kind: 'test', operatorCode: null };
  return { kind: 'customer', operatorCode: null };
}
