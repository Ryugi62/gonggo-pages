# 접속 기록을 누가 채웠나 — 서버에서 돈다. 파일마다(그리고 전체) 요청을 무리로 나눠 비율을 낸다. 주소(IP)는 출력하지 않는다.
# 사용(맥에서): npm run visits:who   (우리 주소는 privacy.local.json에서 읽어 넘긴다)
import gzip, ipaddress, json, os, re, sys
from collections import Counter

DIR = '/var/lib/docker/volumes/edge_caddy-data/_data/logs'
OURS = set(a for a in sys.argv[1:] if a)
AI = re.compile(r'ExaUser|exa\.ai|GPTBot|ChatGPT|OAI-SearchBot|ClaudeBot|Claude-|anthropic|PerplexityBot|Perplexity|Bytespider|Amazonbot|meta-external|CCBot|Google-Extended|GoogleOther|cohere|Diffbot|YouBot|DuckAssist|Applebot', re.I)
SEARCH = re.compile(r'Googlebot|bingbot|Yeti|Daum|YandexBot|Baiduspider|DuckDuckBot|SeznamBot|PetalBot', re.I)
TOOL = re.compile(r'bot|crawl|spider|slurp|python|curl|wget|httpx|okhttp|java/|go-http|node-fetch|axios|scrapy|Semrush|Ahrefs|monitor|uptime|Lighthouse|PTST|scan|preview|facebookexternalhit|compatible;', re.I)
NAMES = ['우리 주소(검수·점검)', '서버 자신', '이름 밝힌 AI 로봇', '검색 로봇', '다른 이름 밝힌 로봇·도구', '브라우저 흉내(주소 돌리는 리눅스 크롬·머리 없는 크롬·언어 없음)', '사람으로 보이는 브라우저']

def kind(r):
  ip = r.get('client_ip') or r.get('remote_ip') or ''
  if ip in OURS: return 0
  try:
    if ipaddress.ip_address(ip).is_private: return 1
  except ValueError: pass
  h = r.get('headers') or {}
  ua = ' '.join(h.get('User-Agent') or [])
  if AI.search(ua): return 2
  if SEARCH.search(ua): return 3
  if 'Headless' in ua: return 5
  if TOOL.search(ua) or not ua: return 4
  lang = ' '.join(h.get('Accept-Language') or [])
  # 12/22~24 실측: 사람처럼 보이던 요청 대부분이 리눅스 데스크톱 크롬·영어·주소 수천 개를 돌려 가며 오는 것 — 사람은 한국어다
  if not lang or ('Linux x86_64' in ua and 'Android' not in ua and 'ko' not in lang): return 5
  return 6

def opener(p): return gzip.open(p, 'rt', errors='replace') if p.endswith('.gz') else open(p, errors='replace')
files = sorted(f for f in os.listdir(DIR) if re.match(r'^gonggo-access[\w.-]*\.log(\.gz)?$', f))
total = Counter()
for f in files:
  c = Counter()
  with opener(os.path.join(DIR, f)) as fh:
    for line in fh:
      try: c[kind(json.loads(line).get('request') or {})] += 1
      except ValueError: c['깨진 줄'] += 1
  total.update(c)
  n = sum(c.values()) or 1
  top = ' · '.join(f'{NAMES[k] if isinstance(k, int) else k} {v * 100 // n}%' for k, v in c.most_common(3))
  print(f'{f}: {n}줄 · {top}')
n = sum(total.values()) or 1
print('전체 ' + str(n) + '줄: ' + ' · '.join(f'{NAMES[k] if isinstance(k, int) else k} {v * 1000 // n / 10}%' for k, v in total.most_common()))
