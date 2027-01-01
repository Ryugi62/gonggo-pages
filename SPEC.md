# 공고콕 — SPEC (SDD 스펙, v0.1 2026-10-02)

## 0. 한 줄
대학생·청년·예비창업자가 「○○ 공모전 자격」을 검색했을 때, 공모전·해커톤·지원사업·장학 공고 1건마다 **자격·마감·상금을 원문 인용으로 정리한 정적 페이지**를 보여 주고 원문 공고로 보낸다.
본질 = "공고 모음 사이트가 아니라, 공고 1건 = 검색 착지 페이지 1장(롱테일 검색 유입 장치)".

## 1. 성공 조건 (숫자) · 마감 · 비목표
- 레퍼런스: 위비티·링커리어(공고 1건 = 상세 페이지 1장, 검색 상위). 신규 도메인이라 롱테일(공고명+자격/마감/상금)부터.
- 성공(MVP 출고 게이트):
  - S1 색인 가능 페이지 ≥ 400 (sitemap.xml URL 수, 공고 상세 + 목록)
  - S2 `npm run build` ≤ 60초 (로컬 M-시리즈 맥)
  - S3 Lighthouse SEO ≥ 90 (상세 1장·홈 1장)
  - S4 상세 페이지 HTML ≤ 40KB, 페이지당 요청 수 ≤ 3(HTML·CSS·분석 스크립트), 외부 폰트·CDN 0
  - S5 개인정보 테스트 0 위반: 공개 내보내기에 금지 토큰(운영자 개인 식별 5종 + 사용자결정·tier·opp-·GO·GU·hold + 내부 메모 표지) 0
- 이후 지표(MVP 범위 밖, 측정만): 30일 검색 유입 방문, 「마감 알림 받기」 클릭 의향 → 유료 알림 전환.
- 마감: 2026-10-02 MVP 배포.
- **비목표**: 계정·로그인 없음 · 결제 없음 · 런타임 스크래핑 없음(빌드 때 이미 정리된 파일만 읽음) · 서버 API 없음 · 알림 실제 발송 없음 · 원문 전문 복제 없음(자격 문장 인용만).

## 2. 제약
- 원천: 운영자의 내부 공고 목록(`opportunities.jsonl`, 스키마 v3). **내부 판단·식별자·개인 정보는 절대 공개하지 않는다** — 공개 필드 허용 목록(allowlist)만 뽑는다.
- 공개 대상 행: `state ∈ {후보, 신청예정}` ∧ (마감일 ≥ 오늘(KST) ∨ 상시). 마감 미상(날짜 없음·미확인)은 제외. 대출·크레딧 종류는 제외(개인 금융·계정 상품).
- 비용: Vercel Hobby(무료)·Web Analytics(무료 한도)만. 유료 기능 0.
- 저작권: 원문은 링크로 보내고, 자격은 짧은 인용(≤300자)만.

## 3. 유비쿼터스 언어 (용어집) — 코드 식별자와 1:1
| 용어 | 뜻 | 코드 이름 |
|---|---|---|
| 원천 행 | 내부 목록 1줄 | `SourceRow` |
| 공개 공고 | 공개 허용 필드만 남은 1건 | `PublicListing` |
| 공개 내보내기 | 원천 행 → 공개 공고 목록 변환 | `exportPublicListings` |
| 금지 토큰 | 공개물에 나오면 안 되는 문자열. 개인 식별 토큰은 저장소에 평문 없이 지문(`PRIVATE_TOKEN_HASHES`)만, 평문은 운영자 로컬 `privacy.local.json`(gitignore) | `FORBIDDEN_TOKENS`, `PRIVATE_TOKEN_HASHES`, `findForbidden` |
| 분류 | 공모전·해커톤·지원사업·장학·대외활동 | `Category` |
| 자격 인용 | 공고 원문의 자격 문장 그대로 | `eligibilityQuote` |
| 자격 태그 | 대학생·청년·누구나·창업자 | `EligibilityTag` |
| 자격 조건 | 인용에서 읽은 나이·학생·지역·사업자 조건 | `Constraints` |
| 내 조건 | 방문자가 체커에 넣은 값(브라우저 밖으로 안 나감) | `Profile` |
| 판정 | 맞음·확인 필요·안 맞음 | `MatchVerdict`, `matchListing` |
| 마감 주 | 마감일이 속한 주의 월요일 | `deadlineWeek` |
| 상시 | 마감일 없이 수시 모집 | `rolling` |

## 4. 도메인 모델
- 컨텍스트: 공고 공개(Publishing).
- 값 객체: `PublicListing { slug, name, category, kind, deadline(YYYY-MM-DD|null), deadlineTime, rolling, url, organizer, prize, eligibilityQuote, tags[], constraints }`.
- 도메인 서비스: `classify(kind)`, `parseConstraints(quote, name)`, `tagsFor(quote, name, constraints)`, `matchListing(constraints, profile)`, `makeSlug(name, url)`, `findForbidden(text)`.
- 포트: `SourceRowReader`(jsonl 읽기), `ListingWriter`(json 쓰기).

## 5. 유스케이스
| UC | 입력 | 출력 | 규칙 |
|---|---|---|---|
| UC-1 공개 내보내기 | 원천 행[], 오늘 | 공개 공고[] | 허용 필드만, 금지 토큰 0, 상태·마감 필터 |
| UC-2 사이트 색인 구성 | 공개 공고[] | 분류별·주별·태그별 목록, 관련 공고 | 마감 임박순 |
| UC-3 자격 체커 | 공개 공고[], 내 조건 | 맞음/확인 필요/안 맞음 | 브라우저 안에서만 |
| UC-4 sitemap/robots | 페이지 경로[] | sitemap.xml, robots.txt | 절대 URL |

## 6. 수용 기준 (Given/When/Then)
- AC-1: Given 상태가 조건불가·제출함·탈락·중복인 행 When 내보내면 Then 결과에 없다.
- AC-2: Given 마감일이 어제인 후보 행 When 내보내면 Then 없다 / 마감일이 오늘이면 있다 / due에 「상시」면 rolling=true로 있다 / 날짜 미상이면 없다.
- AC-3: Given note·why·due·gate_quote·source에 운영자 개인 식별 토큰·사용자결정·tier·opp-·GO·GU·hold가 섞인 행 When 내보내면 Then 내보낸 JSON 전체 문자열에 금지 토큰 0.
- AC-4: Given 공개 공고 When 키를 보면 Then 허용 목록(slug·name·category·kind·deadline·deadlineTime·rolling·url·organizer·prize·eligibilityQuote·tags·constraints) 밖의 키가 없다.
- AC-5: Given note에 `자격:「만 19세 이상 대학생」` When 내보내면 Then eligibilityQuote가 그 문장이고 태그에 대학생, 조건 minAge=19.
- AC-6: Given 「본문에 자격 줄 없음」 같은 내부 메모 인용 When 내보내면 Then eligibilityQuote=null.
- AC-7: Given 내 조건(나이 25, 학생 아님) When 「대학생만」 공고를 판정하면 Then 안 맞음 / 조건 없는 공고는 확인 필요 / 「누구나」는 맞음.
- AC-8: Given 같은 원천 When 두 번 내보내면 Then slug가 같다(안정적) 그리고 slug는 `[a-z0-9-]`만.
- AC-9: Given 저장소의 `data/listings.json`(실제 내보내기) When 검사하면 Then 금지 토큰 0, 허용 키만.
- AC-10: Given 빌드 결과 When 상세 페이지를 보면 Then `<title>`이 「<공고명> 자격·마감·상금 정리」, meta description·canonical·og:title·JSON-LD(BreadcrumbList)·원문 링크·면책 문구가 있다.
- AC-11: Given 빌드 결과 When sitemap.xml을 세면 Then URL 수 = 생성된 HTML 페이지 수(404 제외) ≥ 400.
- AC-12: Given 빌드 결과 When 루트를 보면 Then 구글(google09201ae909576b2d.html)·네이버(naver834f…html — 옛 주소용, naver228e…html — 정식 주소 gonggo.oaksoo.com용 2026-10-06) 소유확인 파일과 홈 `naver-site-verification` 메타가 있고, 이 파일들은 sitemap 페이지 수에 넣지 않는다.
- AC-14 (Pro v0.1, 2026-10-06): Given 상태가 조건불가·제출함·탈락인 행 When 내보내면 Then 공고는 공개되고(상태·gate 사유는 안 나감), 중복·수혜완료만 제외. **AC-1을 대체한다.**
- AC-15 조항 판독: Given 메모의 「」 원문 인용 When 내보내면 Then 종류(자격·AI 사용·본인 창작 서약·중복수혜·중복수상·현장 참석·팀 구성·업력)로 분류된 `clauses[]`가 원문 그대로 나가고, 사용자 발화(「사용자 M/D 「…」」)·메일 회신·구어체·내부 분석 메모·제목 인용은 버린다. GU 행은 괄호 원문 인용만.
- AC-16 AI 사용 판정: 금지 문장(같은 문장 25자 이내 「AI … 불가/금지/심사 제외/활용하지 않은」) → FORBIDDEN(상세 첫 화면 「AI 초안 사용 불가」), 허용 문장 → ALLOWED, 그 밖 → UNSTATED(「원문에서 AI 사용 규정을 찾지 못했으니 지원 전 원문을 확인해 주세요.」, 「허용」 단정 금지). 금지가 허용을 이긴다.
- AC-16b 부정문·내부 메모 오판 수리(10/22): Given AI 문장에 부정(「No … AI-generated … is allowed」·「허용되지 않는다」) When 판독하면 Then ALLOWED가 아니라 FORBIDDEN. Given 인용이 내부 메모(「저작 모드: 컷(AI금지)」) When 내보내면 Then 조항으로 나가지 않고 판독 근거가 되지 않는다. 긍정문(「AI coding assistants are allowed」)은 그대로 ALLOWED.
- AC-17 주간 페이지 `/week/`: 오늘~6일 뒤(7일) 마감하는 창업 공고(지원사업·창업자 태그·이름에 창업/스타트업) 마감 임박순, sitemap·홈 링크 포함.
- AC-18 결제 0: 어떤 페이지에도 카드 입력·결제 버튼·가격 없음(Pro 가격은 상업 허용 호스트에서 10/7 이후).
- AC-13: Given 상세 페이지 When 「마감 알림 받기」를 켜면 Then Vercel Analytics에 가상 페이지뷰 `/intent/alert/<slug>`를 1회 보낸다(무료 플랜은 커스텀 이벤트가 없어 페이지뷰로 센다). 끌 때는 보내지 않는다.

## 7. 아키텍처 (Clean) — 의존성은 안쪽으로만
```
src/domain/        순수 TS(파일·네트워크·Astro 모름)
src/application/   UC-1·UC-2·UC-4 (domain만 import)
src/adapters/      jsonl 읽기·json 쓰기(node:fs), Astro 페이지/컴포넌트(src/pages, src/components)
src/infrastructure/ 설정(SITE_URL, 경로)·composition root(scripts/export.ts)
```
역방향 import 금지 — `tests/architecture.test.ts`가 grep으로 검사.

## 8. UI 수용 기준 (토스 원칙 체크리스트 10 구체화) — 자동 = `tests/dist/ui.test.ts`(+ `ui_audit.py` fail 0), 수동 = 볼트 `UI검수-YYYY-MM-DD.md`
1. 모바일 퍼스트: 390px 가로 스크롤 0, 1280px 본문 폭 ≤ 720px 중앙. [자동: viewport·확대 차단 없음·.wrap 720 / 가로 스크롤·캡처는 수동 — UI검수 기록]
2. 한 화면 한 질문: 자격 체커는 입력 4개 → 2스텝(나이·학생 / 지역·사업자), 스텝당 ≤2, 진행 표시. [수동 — UI검수 기록]
3. 타이포: 제목 ≥22px 700, 본문 16px, 보조 13px. [자동: 본문 16px·12px 미만 0·굵기 ≥400]
4. 여백·라운드: 섹션 간 ≥24px, 카드 라운드 16px, 그림자 0~1단계. [자동: ui_audit spacing(warn 허용 — 사유는 검수 기록) · 터치 ≥44]
5. 하단 고정 CTA: 상세 페이지 「원문 공고 보기」 1개, 하단 고정, 높이 ≥52px, 전폭(모바일). **그 외 버튼은 모두 보조 스타일(btn primary 0)** — 페이지마다 주 행동 1개. [자동]
6. 숫자 먼저: 상세 첫 카드 = 「D-n」(≥28px), 그 아래 마감일·상금 1줄. 체커 결과 = 「낼 수 있는 공고 N개」. /pro는 가격 카드가 질문 목록보다 앞이고 하단 고정 버튼에 가리지 않게 아래 여백 ≥112px. [자동: 순서·크기·여백 / 첫 화면 안 위치는 수동]
7. 근거는 접힘: 정리 기준·출처 안내는 `<details>`(닫힘). 조항 판독 인용은 제품 본문이라 예외(차별 축). [자동: open 속성 0]
8. 마이크로카피: 존댓말·짧게(「모르면 비워도 돼요」), 공고명 뒤에 조사를 조립하지 않는다(AC-54). [수동 — UI검수 기록]
9. 색: 흰 배경 + #3182F6 1색 + 상태 3색(원칙 쌍), 본문 대비 ≥4.5:1, `prefers-color-scheme: dark` 최소 대응. [자동: 다크 규칙·outline 유지·ui_audit contrast fail 0]
10. 성능: 시스템 폰트, 외부 CDN 0, 상세 페이지 JS = D-day 계산·알림 의향 인라인 소량. [자동: 외부 의존 0]

## 9. 물리 검증 계획
- `npm run export`(실데이터) → 내보낸 건수·제외 사유별 수 출력.
- `npm run build` 시간 측정, `dist/` HTML 수·sitemap URL 수 대조.
- 상세 1장·홈 1장 Lighthouse(로컬 크로미움) SEO 점수.
- 390/1280 캡처 2장씩 육안.
- 배포 후 curl: 200·sitemap URL 수·상세 title/meta·`/_vercel/insights/script.js` 200.

## 10. 변경 이력
- v1.0 2026-10-14 §18 규칙 감사 2차 — 공고명 HTML 엔티티 해제·체커 오류/빈 상태/뒤로·홈·목록 보조 버튼·.astro 로직 domain 이동(AC-60~64).
- v0.1 2026-10-02 최초(MVP).
- v0.2 2026-10-06 공고콕 Pro 검증 SPEC(볼트 `projects/공고콕-Pro-2026/SPEC`) 1단계 — AC-14~18, 공개 1,698건·조항 1칸 이상 64%. 호스팅에 AWS(기존 EC2, edge-caddy 뒤 nginx 1개, `deploy/aws/`) 추가 — Vercel Hobby는 가격 페이지 금지라 `/pro`는 AWS에만. 문구 조정: SPEC의 「원문에 AI 사용 규정이 없어요」는 원문 전문을 다 읽지 않은 상태의 단정이라 「원문에서 AI 사용 규정을 찾지 못했어요」로.
- v0.3 2026-10-06 §11 성장 장치 ① 마감 캘린더 루프(AC-19~24).
- v0.4 2026-10-07 §12 Pro 가격 페이지·결제 요청 저장(AC-25~32, AWS 빌드 전용).
- v0.5 2026-10-06 §13 정식 주소 https://gonggo.oaksoo.com 전환(AC-33~38) — 도메인 구매 0원(기존 oaksoo.com 하위 호스트).
- v0.6 2026-10-08 §14 /pro 첫 화면 v2 — 고객 원문 인용·「판정마다 원문 조항」(AC-39~43).
- v0.7 2026-10-08 §15 검색 유입 장치 — 고객 말 제목·설명·FAQ 구조화 데이터·IndexNow·사람 방문 계측(AC-44~50).
- v1.1 2026-10-15 §11 C2 — 피드 설명에서 원문 주소·주최 제외(공고당 ~555→423B, 전체 1,233,494→940,570B), 1MB 초과 시 창 자동 축소(공고 2배 가정 시 90→14일, 984,238B). 상한 1MB는 유지.
- v0.8 2026-10-08 §16 목록 페이지 /pro 맥락 입구 — 분류·주간·홈에 `?from=c|week|home` 링크 1개, 출처별 /pro 방문 집계(AC-51~53). §15 비목표 「무료 페이지 CTA 개편」 중 목록 페이지 입구 1개만 해제.
- v1.7 2026-11-02 §25 마감 임박 메일 구독 입구 v0 — 구독 폼 1개(AWS 빌드 전용)·저장은 기존 `POST /api/pro-request`에 `kind:"sub"` 1키 추가(§21과 같은 방식, 새 location·프로세스 0). 해제 범위: §1 비목표 「알림 실제 발송 없음」과 §11 「이메일 알림 발송 없음」은 그대로 — 이 절은 **주소 수집만** 연다(발송은 메인 세션 주 1회 손, 코드 발송 0). 「서버 API 없음」은 §12가 이미 푼 nginx 한 줄 저장 경로 재사용이라 추가 해제 없음.

## 11. 성장 장치 ① 마감 캘린더 루프 (v0.3, 2026-10-06 — 볼트 `projects/자동성장-서비스-2026` ④)
**목적**: 사용 행위(「내 캘린더에 마감 넣기」·「분류 구독」)가 곧 재방문·전파가 되는 루프. 캘린더 일정 1건 = 우리 상세 페이지 링크 1개(`?from=cal`)가 사용자 캘린더에 박혀, 마감 알림이 울릴 때마다 사람 손 0으로 재방문이 생긴다. 구독 링크는 동아리·단톡방에 그대로 공유된다.
**숫자 성공 조건(배포 게이트)**
- C1 마감일 있는 공개 공고 **100%**(현재 1,574/1,698)의 상세 페이지에 「구글 캘린더에 추가」(템플릿 URL, 날짜 정확)와 `.ics` 링크가 있다. 상시·마감 미상 공고 0건에 노출.
- C2 구독 피드 = 전체 1 + 분류(공고 있는 것) + 대상 태그(공고 있는 것) + 이번 주 창업 1. 피드엔 **오늘~90일 안 마감**만(전체 피드 1MB 상한 — 2026-10-06 실측 1,574건 전부 넣으면 986KB). **전체 피드가 1MB를 넘으면 창을 마감 날짜 단위로 줄여 1MB 안에 드는 가장 넓은 창(0~90일)을 모든 피드에 같이 쓴다**(`fitWindowDays`, 2026-10-15 — 90일 창 2,224건이 1,233,494B로 상한 초과). 피드마다 VEVENT 수 = 그 창의 공고 수(±0), 파일 ≤ 1MB. 피드 일정 설명은 마감·상금·상세 링크만(원문 주소·주최·안내 문장은 상세 페이지와 단건 .ics에만).
- C3 RFC 5545: CRLF 줄끝 · 모든 줄 ≤ 75옥텟(접기, UTF-8 문자 안 자름) · `, ; \ 줄바꿈` 이스케이프 · UID 공고마다 고유(`<slug>@gonggo`) · DTSTAMP · 종일 일정 DTEND=마감 다음 날(월·연 넘김 포함) · 단건 `.ics`엔 VALARM 7일 전·1일 전 아침 9시(§69).
- C4 루프: 모든 VEVENT의 DESCRIPTION과 URL에 상세 페이지 절대 주소 + `?from=cal`이 있다(100%).
- C5 계측(가상 페이지뷰, 입력값 0): 추가 클릭 `/intent/cal/add/<slug>` · 구독 클릭 `/intent/cal/sub/<feed>` · 캘린더에서 돌아온 방문 `/intent/cal/return/<slug>`. 피드 요청은 AWS 엣지 접근 로그(UA별)로 센다 → 구독 피드 주소는 AWS 호스트(`FEED_ORIGIN`).
- C6 개인정보: 모든 `.ics`에서 금지 토큰 0 · 상세 HTML ≤ 40KB 유지 · sitemap은 HTML만(.ics 제외).
- C7 라이브: AWS·Vercel 둘 다 `/cal/all.ics` 200 + `Content-Type: text/calendar`. 실파서(python icalendar 또는 동급)로 전체 피드 파싱 오류 0.
- 결과 지표(30일, 판정 2026-11-06): 추가+구독 클릭 ≥ 20(자체 검증 클릭 제외) · `from=cal` 재방문 ≥ 5 · 피드 요청 UA 중 캘린더 클라이언트(Google-Calendar-Importer 등) ≥ 1. 미달이면 위치(첫 화면 노출)부터 바꾼다.
**비목표**: 이메일 알림 발송·계정·서버 API·푸시 없음. 비공개 캘린더 쓰기(OAuth) 없음.
**용어**: 마감 일정 `DeadlineEvent` · 피드 `CalendarFeed{slug,name,items}` · 직렬화 `serializeCalendar` · 구글 추가 링크 `googleAddUrl` · 구독 링크 `googleSubscribeUrl`/`webcalUrl`.
- AC-19: Given 마감 2026-10-30 23:59 공고 When 일정을 만들면 Then DTSTART;VALUE=DATE:20261030 · DTEND;VALUE=DATE:20261031 · SUMMARY 「[마감] <공고명> 23:59」, 12-31 마감이면 DTEND 다음 해 0101.
- AC-20: Given 긴 한글 공고명·쉼표·세미콜론·줄바꿈 When 직렬화하면 Then 모든 줄 ≤ 75옥텟·CRLF·이스케이프되고, 접은 줄을 다시 펴면 원문과 같다.
- AC-21: Given 상시·마감 미상·어제 마감 공고 When 피드를 만들면 Then 들어가지 않는다 / 오늘 마감은 들어간다.
- AC-22: Given 빌드 결과 When 마감일 있는 상세 페이지를 보면 Then 구글 템플릿 링크(dates=YYYYMMDD/YYYYMMDD+1)·`/cal/g/<slug>.ics`가 있고, 상시 공고 페이지엔 없다. 분류·태그·이번 주·홈에 구독 상자(구글 구독 링크·webcal 링크)가 있다.
- AC-23: Given dist의 모든 `.ics` When 검사하면 Then 금지 토큰 0, C2·C3·C4 만족.
- AC-24: Given nginx 설정 When `.ics`를 서빙하면 Then `text/calendar; charset=utf-8`.

## 12. Pro 가격 페이지 `/pro/` + 결제 요청 저장 (v0.4, 2026-10-07 — 볼트 `projects/공고콕-Pro-2026/SPEC` §5-4~7·§7-1·§7-2)
**목적**: 검색으로 들어온 예비·초기 창업자가 Pro(내 계획서 × 공고 배점 채점) 가격 **1안**을 보고, 돈이 나가지 않는 「창립 회원 신청」(= 결제 요청: 이메일 + 창립가 결제 의사 체크 + 개인정보 동의)을 남기게 한다. 14일 검증(D0 = 이 페이지 라이브일, D14 판정)의 보기 → 가격 클릭 → 결제 요청을 셀 수 있어야 한다. Vercel Hobby는 상품 판매 광고 금지라 **AWS(상업 이용 허용, 기존 EC2) 빌드에만** 만들고, 저장은 새 프로세스 없이 기존 nginx가 요청 본문을 파일에 한 줄씩 남긴다(데몬·DB·외부 폼 서비스 0).
**숫자 성공 조건(배포 게이트)**
- P1 `DEPLOY_TARGET=aws` 빌드에만 `/pro/`·`/terms/`·`/refund/`·`/privacy/` 4장이 생기고, 기본(Vercel) 빌드엔 0장 + `vercel.json`이 4경로를 AWS로 돌린다(리다이렉트 4). 가격 숫자(19,900·49,000)는 AWS 빌드에서도 `/pro/` 밖 0.
- P2 `/pro/` HTML ≤ 40KB, 외부 요청 0(같은 출처만 — 외부 스크립트·폰트·Vercel 분석 스크립트 0), 390px 가로 넘침 0.
- P3 저장: `POST /api/pro-request`(JSON ≤ 1KB) → 204, 서버 호스트 파일 `/home/ubuntu/gonggo/logs/pro-requests.jsonl`에 1줄(`{"t":시각,"body":본문}`). GET은 거절(403), 같은 IP 분당 5회 초과(버스트 3) 429. 컨테이너를 다시 만들어도(재배포) 파일이 남는다.
- P4 계측: `/intent/pro/{view,price,request}/<H1|H2>`가 같은 출처 GET 비콘으로 나가 호스트 `logs/intent.log`에 남는다(재배포 뒤에도 보존 — 옛 컨테이너 안 로그는 재생성 전에 옮긴다). 경로에 입력값 0.
- P5 고지: 4장 모두 하단에 사업자 정보(상호·사업자등록번호·통신판매업 신고번호·문의 메일) + 이용약관·환불 규정·개인정보처리방침 링크.
- P6 수집 최소: 요청 본문 키 = `email`·`arm`·`pledge`·`consent` 4개뿐(그 밖 키가 있으면 집계에서 버린다). 보관 2026-11-21까지 후 파기.
- 결과 지표(D14 = 2026-10-21): 적격 방문 ≥ 100 전제 결제 요청 ≥ 3(지인·자체 검증 제외) · 가격 클릭률 ≥ 8% · 결제 요청률 ≥ 2%.
**용어**: 결제 요청 `PaymentRequest{email, arm, pledge, consent}` · 저장 줄 `StoredPaymentRequest{t, email, arm}` · 로그 읽기 `parsePaymentRequestLog` · 운영자 고지 `OPERATOR` · 배포 대상 `DEPLOY_TARGET`.
- AC-25: Given `DEPLOY_TARGET` 없음 When 빌드 Then `dist/pro/` 없음·가격 문자열 0(AC-18 유지) / Given `DEPLOY_TARGET=aws` Then 4장이 있고 canonical은 AWS 주소, sitemap엔 넣지 않는다.
- AC-26: Given 같은 브라우저 When `/pro/`를 두 번 열면 Then 같은 가격안(저장소 키 고정, 저장소가 막히면 그 방문만 무작위). 첫 화면엔 그 가격안 카드 1장만 보이고, 카드 첫 요소는 큰 숫자 「월 19,900원」(또는 49,000원).
- AC-27: Then `/pro/`에 「결제는 오픈 때 · 창립가 고정 · 30일 무조건 환불 · 지금은 돈이 나가지 않아요」와 「계획서는 본인이 씁니다 — 공고콕은 조항 판독·배점 채점·보완 제안만」이 보이고, 카드 입력·「결제하기」 버튼 0. 이용약관에도 대필 아님 문구.
- AC-28: Given `/pro/` 보기 When 「창립 회원 신청」 → 이메일 → 동의 2개 → 신청 Then `/intent/pro/view/<arm>` · `/intent/pro/price/<arm>` · `/intent/pro/request/<arm>`가 순서대로 1회씩(request는 저장 204 뒤에만). 입력 스텝은 한 화면 한 질문(이메일 / 체크 2개).
- AC-29: Given 저장 파일 When `parsePaymentRequestLog`로 읽으면 Then 검증 통과 줄만(이메일 형식·가격안·두 체크·허용 키 4개), 같은 이메일은 마지막 1건, 가격안별 수를 돌려준다. 깨진 줄·허용 밖 키는 버린 수로 센다.
- AC-30: Given nginx 설정 Then `location = /api/pro-request`는 POST만·`client_max_body_size 1k`·`limit_req`·`escape=json` 로그 형식으로 `/var/log/gonggo/pro-requests.jsonl`에 쓰고, 계측 비콘은 `/var/log/gonggo/intent.log`. 배포 스크립트는 `$R/logs`를 마운트하고, AWS 빌드가 아닌 dist는 배포를 거절한다.
- AC-31: Given 개인정보처리방침 Then 수집 항목(이메일·접속 기록)·목적·보유 기간(2026-11-21 파기)·처리 위탁(AWS 서울 리전)·정보주체 권리·문의처가 있다. 환불 규정 = 지금 결제 0 + 오픈 뒤 첫 결제 30일 무조건 전액 환불.
- AC-32: Given dist 전체 When 금지 토큰을 검사하면 Then 0 — 단, 선언된 운영자 고지 문자열(`OPERATOR`)은 4장에서만 허용하고 그 밖 페이지에 나오면 실패.
**비목표**: 실결제·PG·카드 입력 · 계정·로그인 · 메일 자동 발송(신청자 메일은 메인 세션 손) · 새 서버 앱·데몬·DB · 도메인 구매 · Vercel에 가격 노출.

## 13. 정식 주소 전환 — https://gonggo.oaksoo.com (v0.5, 2026-10-06)
**목적**: 검색 유입이 vercel.app(가격 페이지 금지·/pro 입구 없음)으로 가던 것을 AWS의 정식 주소 1곳으로 모은다. 검색 방문 = /pro 입구가 있는 페이지 방문이 되게 한다(볼트 Pro 로그 「메인 결정 1」). 도메인 구매 0원 — 기존 oaksoo.com의 하위 호스트(Cloudflare DNS only A → 기존 EC2, 엣지 caddy가 인증서 자동 발급).
**정식 주소** `CANONICAL_ORIGIN = https://gonggo.oaksoo.com` — `SITE_URL`(astro `site`)·`PRO_ORIGIN`·`FEED_ORIGIN`의 기본값이 모두 이것.
**숫자 성공 조건(배포 게이트)**
- R1 dist의 모든 HTML(소유확인 파일 제외) canonical·og:url 100%가 `https://gonggo.oaksoo.com/`로 시작. sitemap `<loc>` 100% · robots `Sitemap:` · `.ics`의 상세 링크 100%도 같은 호스트.
- R2 dist 전체(HTML·xml·txt·ics·json)에 옛 주소(`gonggo-pages*.vercel.app`·`*.sslip.io`) 문자열 0. (공고 원문 링크가 남의 vercel.app인 것은 원문 주소라 허용.)
- R3 옛 주소: `gonggo-pages.vercel.app`의 모든 경로 → 같은 경로의 정식 주소로 **301**(검색 소유확인 파일 google*/naver*.html만 제외 — 옛 속성 확인 유지). `gonggo.43-202-151-104.sslip.io`의 페이지 → 정식 주소 같은 경로 **301**, 단 `/cal/*`(이미 구독한 캘린더)·`/api/*`(POST 저장)·`/intent/*`(비콘)는 301 없이 그대로 서빙.
- R4 계측 유지: 정식 주소(AWS 빌드)엔 Vercel 분석 스크립트가 없으므로 `window.va('pageview',{path:'/intent/…'})`가 같은 출처 GET 비콘(`/intent/…`, nginx intent.log)으로 나간다. `/intent/`로 시작하지 않는 경로는 보내지 않는다.
- R5 라이브: `https://gonggo.oaksoo.com/`·`/pro/` 200, 페이지 소스 canonical = 정식 주소. 같은 EC2의 다른 서비스(daboyeong.kr·oaksoo.com·EIP:7860) 상태 코드 전후 동일.
**용어**: 정식 주소 `CANONICAL_ORIGIN` · 옛 주소 `LEGACY_ORIGINS`(vercel.app·sslip.io).
- AC-33: Given 환경 변수 없음 When 설정을 읽으면 Then `SITE_URL`·`PRO_ORIGIN`·`FEED_ORIGIN` = `CANONICAL_ORIGIN` = `https://gonggo.oaksoo.com`, astro `site` 기본값도 같다.
- AC-34: Given `vercel.json` When `/`·`/g/<slug>/`·`/pro/`·`/sitemap.xml`를 맞추면 Then 리다이렉트 1개가 `https://gonggo.oaksoo.com/<같은 경로>`·statusCode 301로 보내고, `google09201ae909576b2d.html`·`naver….html`은 맞지 않는다. (§12 P1의 「4경로 → AWS」를 대체 — 4경로도 이 규칙에 포함.)
- AC-35: Given 엣지 스니펫 When 읽으면 Then 정식 호스트 블록은 `reverse_proxy gonggo-web:80`, sslip 블록은 `/cal/*`·`/api/*`·`/intent/*`만 프록시하고 나머지는 `redir https://gonggo.oaksoo.com{uri} 301`. 블록은 공고콕 호스트 2개뿐·전역 설정 없음.
- AC-36: Given 빌드 결과 When 모든 페이지·sitemap·robots·`.ics`를 보면 Then R1·R2.
- AC-37: Given AWS 빌드 When 페이지를 보면 Then `/_vercel/insights/script.js` 없음 + `va` 비콘 심(R4). 기본(Vercel) 빌드는 지금처럼 Vercel 스크립트.
- AC-38: Given 라이브 When curl(맥 DNS 음성 캐시면 `--resolve`/1.1.1.1) Then R3·R5.
**비목표**: 도메인 구매 · Vercel 사용자 지정 도메인 연결 · 서치 콘솔 새 속성 등록·주소 변경 도구(계정 행위 — 메인 몫) · 결제 연결.

## 14. /pro 첫 화면 v2 — 고객 원문으로 다시 쓰기 (v0.6, 2026-10-08 — 볼트 `projects/공고콕-Pro-2026/회차-01-2026-10-08`)
**목적**: D0 이후 /pro 사람 방문 0 상태에서, 첫 화면을 창업자가 실제로 쓴 문장(「쳇지피티는 받을수 있다는데 영 못믿겠어서요!」)으로 시작하고 「우리만」(판정마다 공고 원문 조항을 인용해 사용자가 직접 대조 + AI 사용·중복 수혜·업력·서약 조항 따로 판독)을 헤드라인으로 올린다. 경쟁(지원금AI) 실측: 요약형·자격 판정은 있으나 조항 인용 0.
**숫자 성공 조건(배포 게이트)**
- V1 블라인드 3관점(예비창업자·다건 병행 초기 창업자·컨설턴트) 평균이 기존 문구보다 높을 때만 배포(2026-10-08 기존 3.67 → 새 6.67).
- V2 고객 인용은 선언 목록 `CUSTOMER_VOICES`에서만, 각 인용 = 원문 그대로 + 누구(익명 묘사)·어디(매체)·날짜(YYYY-MM-DD)·원문 링크. 닉네임·실명 0.
- V3 과장 0: 「모든 공고·100%·완벽·정확히·합격 보장·대신 판단」 같은 낱말 0, 원문에서 못 찾으면 「찾지 못했어요」라고 말한다는 문장과 「공고 원문만 읽는다(협약서·운영지침은 아님)」 경계 문장이 있다.
- V4 §12 유지: AC-26~28 문구·흐름·계측 그대로, HTML ≤ 40KB, 외부 요청 0.
**용어**: 고객 원문 `CustomerVoice{quote, who, where, date, url}` · 목록 `CUSTOMER_VOICES`.
- AC-39: Given AWS 빌드 When `/pro/`의 `#step-intro`를 보면 Then 첫 요소(작은 글씨 다음)가 `CUSTOMER_VOICES[0]` 인용 blockquote이고 출처·날짜·원문 링크(`rel` noopener)가 붙어 있다. 나머지 인용도 전부 출처와 함께 보인다.
- AC-40: Then h1 = 「「받을 수 있다」는 답마다, 근거가 된 공고 원문 문장을 붙여 드려요」, 옛 h1(「계획서 하나로, 낼 수 있는 공고만 골라 그 배점표로 채점해 드려요」)은 0.
- AC-41: Then V3 금지 낱말 0 · 「찾지 못했어요」 · 「협약서·운영지침」 경계 문장이 있다.
- AC-42: Then 첫 화면 버튼 문구 = 「창립가로 먼저 신청 · 지금 0원」(이후 스텝 문구 `다음`·`신청하기`·`공고 둘러보기` 유지).
- AC-43: Given `CUSTOMER_VOICES` When 검사하면 Then 3개 이상, 날짜는 ISO, 링크는 https, 인용에 「」 없음.

## 15. 검색 유입 장치 — 고객이 검색하는 말로 상세 페이지를 다시 달기 (v0.7, 2026-10-08 — 볼트 `projects/공고콕-Pro-2026/회차-01-2026-10-08`)
**왜 이 채널인가(10/8 실측)**: 엣지 접근 로그(10/6 02:49~10/8 17:14 KST, 14,462줄) 중 사람으로 보이는 페이지 방문(브라우저 UA·Accept-Language·Sec-Fetch-Mode navigate·스캐너 IP 제외) = 한국어 2명(둘 다 `?utm_source=chatgpt.com` → `/c/contest/`), 외부 Referer 0. /pro 사람 방문 0. 상세 1,698장 전부에 이미 `/pro/?from=g` 링크가 있다 → 「무료 페이지에 사람이 오는데 /pro로 안 넘어온다」가 아니라 **무료 페이지에도 사람이 거의 0** → 맥락 CTA가 아니라 검색 유입이 병목. 색인: Naver `site:` 0건, Bing `site:` 무시(0으로 봄), Google `site:` curl 불가(null). ChatGPT-User가 55개 페이지를 101회 읽음 = AI 검색이 이미 인용 중.
**고객 원문 → 검색어**: 「받을 수 있나요?」(지식iN 2025-12-03) · 「중복 수혜 가능한가요?」(네이버 카페 2026-02-04) · 「예비 단계인지 이미 창업기업인지」(카페 2026-04-07) · 「쳇지피티는 받을수 있다는데 영 못믿겠어서요」 → 제목·설명·질문 문장을 이 말로 단다.
**숫자 성공 조건(배포 게이트)**
- Q1 상세 1,698장 100%의 `<title>`이 「<공고명> <신청|참가> 자격·…·마감 — 나도 <받을|낼|참가할> 수 있나요?」 형태(분류별 동사). 조항이 있으면 고객이 묻는 조항 1개(중복 수혜 > AI 사용 > 중복 수상 > 업력 > 팀 구성 > 현장 참석)가 제목에 들어간다.
- Q2 description은 질문으로 시작하고, 자격은 인용 표시 없이 「자격: …」으로 싣는다. ≤ 158자, 금지 토큰·V3 과장 낱말 0.
- Q3 상세마다 `FAQPage` JSON-LD 1개 — 질문·답 전부가 **화면에 보이는 문장 그대로**(누가 낼 수 있나요? / AI(챗GPT)로 쓴 내용을 내도 되나요? / 조항별 질문). 답은 공고 원문 인용이나 「찾지 못했어요」뿐 — 우리가 지어낸 결론 0. 질문 ≥ 1(AI 질문은 모든 상세에 있다).
- Q4 IndexNow: 키 파일 `/<키>.txt`(본문 = 키)가 dist에 있고, `npm run indexnow`가 dist/sitemap.xml의 정식 주소 URL 전부를 `api.indexnow.org`·네이버 `searchadvisor.naver.com/indexnow`에 보낸다(계정·로그인 0, 응답 코드 기록). sitemap 밖 주소·옛 주소 0.
- Q5 사람 방문 계측 고정: `npm run visits` 1개가 (a) intent.log에서 /pro 사람 방문 (b) 엣지 로그에서 무료 페이지 사람 착지(유입원별: google·naver·daum·bing·chatgpt·기타·직접)를 센다. 봇 제외 규칙은 코드 1곳(`isHumanUserAgent`).
- Q6 상세 HTML ≤ 40KB 유지, 기존 테스트 전부 초록.
- 결과 지표(판정 2026-10-21, 회차 01과 같은 날): 무료 페이지 검색 착지(google+naver+daum+bing+chatgpt) 사람 ≥ 30 · /pro 사람 방문 ≥ 5. 미달이면 제목 문형이 아니라 채널(외부 게시)을 바꾼다.
**사람 판별 규칙(`isHumanUserAgent` + 로그별 조건)**
- UA: `Mozilla/5.0 (` + 플랫폼(Windows NT·Macintosh·iPhone·iPad·Android·X11·Linux)으로 시작하고, 봇 낱말(bot·crawl·spider·Google(Other|-…)·compatible;·Headless·Lighthouse·preview·scan·GPT·Claude·Perplexity·Yeti·Daum… 등) 0.
- intent.log(/pro): `GET /intent/pro/view/<H1|H2>` · 204 · Referer가 정식 주소 `/pro/`(페이지가 쏜 비콘) · 운영자 IP 제외(`privacy.local.json`의 `selfIps`, 저장소엔 없음) · D0(2026-10-07 KST) 이후 · 같은 (IP, UA, KST 날짜)는 1명.
- 엣지 로그(무료 페이지): 정식 호스트 · GET 200 · HTML 경로 · Accept-Language에 한국어(ko) · Sec-Fetch-Mode navigate · 스캐너 경로(`.env`·`.git`·`wp-`·`.php` 등)를 한 번이라도 친 IP 제외 · 하루 페이지 30장 초과 IP 제외 · 운영자 IP 제외. 유입원 = Referer 호스트 또는 `utm_source`.
**용어**: 검색 제목 `searchTitle` · 검색 설명 `searchDescription` · 자주 묻는 질문 `listingFaq` → `faqJsonLd` · 조항 질문 `CLAUSE_QUESTION` · AI 문장 `aiUseSentence` · 사람 UA `isHumanUserAgent` · /pro 방문 집계 `countProVisits` · 무료 착지 집계 `countLandings` · 색인 알림 `indexNowPayloads`.
- AC-44: Given 지원사업 공고(중복 수혜 조항 있음) When 제목을 만들면 Then 「<공고명> 신청 자격·중복 수혜·마감 — 나도 받을 수 있나요?」 / 공모전(상금 있음, 조항 없음) Then 「<공고명> 참가 자격·상금·마감 — 나도 낼 수 있나요?」 / 해커톤·대외활동은 「참가할 수 있나요?」.
- AC-45: Given 자격 인용 있는 공고 When 설명을 만들면 Then 질문(「…수 있나요?」)으로 시작, 「자격: 」 포함, ≤ 158자 / 인용 없으면 「자격은 원문 공고에서 확인」.
- AC-46: Given 공고 When `listingFaq` Then 자격 인용이 있으면 첫 질문 「누가 낼 수 있나요?」·답은 정리한 자격 값만, AI 질문은 항상 있고 답 = `aiUseSentence`(+ AI 조항 인용), 조항 종류마다(자격·AI 제외) 첫 인용 1개로 `CLAUSE_QUESTION` 질문. `faqJsonLd`는 `@type: FAQPage`·`Question`/`acceptedAnswer`.
- AC-47: Given 빌드 결과 When 상세를 보면 Then `<title>`=`searchTitle`, `"@type":"FAQPage"` 1개, FAQ의 모든 질문 문자열이 화면 본문에 있다.
- AC-48: Given 정식 주소·키·URL 목록(옛 주소·다른 호스트 섞임) When `indexNowPayloads` Then host=`gonggo.oaksoo.com`·key·keyLocation=`https://gonggo.oaksoo.com/<키>.txt`, urlList는 정식 호스트만·중복 0·10,000개씩 나눔. dist에 키 파일이 있고 본문 = 키.
- AC-49: Given intent.log 줄(구글봇·GoogleOther·compatible; UA·Referer 없는 직접 호출·운영자 IP·D0 이전·같은 사람 2회·사람 1명 H2) When `countProVisits` Then 사람 view 1, 가격안별·날짜별 수.
- AC-50: Given 엣지 JSON 줄(사람 chatgpt 착지·google 착지·스캐너 IP·Accept-Language 없는 봇·한국어 아닌 단발 방문·하루 31장 IP·옛 호스트) When `countLandings` Then 사람 2명, 유입원 chatgpt 1·google 1.
**비목표**: 서치 콘솔·네이버 서치어드바이저 로그인 행위(메인 몫) · 원문 공고 재수집(데이터는 `data/listings.json` 그대로) · 무료 페이지 CTA 개편(이 회차 변수 밖) · 외부 커뮤니티 게시.

## 16. 목록 페이지 /pro 맥락 입구 (v0.8, 2026-10-08 — 볼트 `projects/공고콕-Pro-2026/회차-01-2026-10-08`)
**왜(10/8 실측)**: 사람 착지 2명(둘 다 `utm_source=chatgpt.com`)이 `/c/contest/`(분류 페이지)에 내렸는데, /pro 입구는 상세 1,698장에만 있고 홈·분류·주간 페이지엔 0. ChatGPT-User가 55쪽을 101회 읽는 중 = 목록 페이지가 실제 입구.
**숫자 성공 조건(배포 게이트)**
- E1 AWS 빌드의 홈 `/`·분류 `/c/*/`·주간 `/week/`·`/w/*/` 마다 `/pro/` 링크 정확히 1개, `href="/pro/?from=<home|c|week>"`. 기본(Vercel) 빌드엔 0(AC-25 유지).
- E2 문구는 /pro v2와 같은 결(고객이 묻는 말 「나 내도 되나?」 + 「답마다 근거가 된 공고 원문 조항을 붙여 드려요」) + 「오픈 준비 중」 표기. V3 과장 낱말 0, 없는 기능 약속 0.
- E3 목록 첫 화면 안(건수 카드 바로 뒤, 목록보다 위) — 긴 목록 끝에 묻히지 않게. 390/1280px 가로 넘침 0.
- E4 `npm run visits`가 /pro 사람 방문을 `from=` 값별로 센다(비콘 Referer `…/pro/?from=x` 기준, 없으면 `none`).
**용어**: /pro 입구 `proEntry` · 입구 출처 `ProEntryFrom`(`home`·`c`·`week`) · 출처별 방문 `byFrom`.
- AC-51: Given `proEntry('c', '지원사업')` When 문구를 만들면 Then href=`/pro/?from=c`, 제목에 「지원사업」·「받을 수 있나?」·「공고 원문 조항」, 보조 문구에 「오픈 준비 중」. `proEntry('home')`·`proEntry('week')`는 href `?from=home`·`?from=week`. 모든 문구에 V3 금지 낱말 0.
- AC-52: Given AWS 빌드 When 홈·분류 5장·`/week/`·`/w/*/`를 보면 Then `/pro/` 링크가 정확히 1개(`?from=` 값 일치)이고 목록(`ListingList`)보다 앞에 있다. Given 기본 빌드 Then 0.
- AC-53: Given intent.log view 비콘(Referer `from=c`·`from=week`·`from=g`·from 없음, 봇 1줄) When `countProVisits` Then `byFrom` = {c:1, week:1, g:1, none:1}.


## 17. AI 검색 인용 장치 — 답변 엔진이 판독 문장을 그대로 집어 가게 (v0.9, 2026-10-14 — 볼트 `projects/공고콕-Pro-2026/실측-2026-10-14` 후보 1)
**왜(10/14 실측)**: 28시간 nginx 로그 GPTBot 621·ClaudeBot 905·OAI-SearchBot 503·ChatGPT-User 240 대비 사람 방문 수십 건, 검색 유입 0. 답변 엔진이 이미 우리 판독 페이지를 읽는다 → 읽은 쪽이 「한 문장 요약 + 원문 인용 FAQ」를 바로 집을 수 있고, 사이트 전체 지도를 한 파일로 받게 한다. 새 판정은 만들지 않는다 — 기존 `aiUseSentence`·원문 인용만 재배치.
**숫자 성공 조건(배포 게이트)**
- I1 FAQ(§15 Q3) 유지·확인: 상세 100%에 `FAQPage` 1개, 「AI(챗GPT)로 쓴 내용을 내도 되나요?」 질문 100%, 자격 인용이 있으면 「누가 낼 수 있나요?」, 중복 수상 조항이 있으면 「다른 대회에서 상 받은 작품도 낼 수 있나요?」 — 답은 원문 인용·`aiUseSentence`뿐.
- I2 상세 100%의 `<h1>` 바로 다음 첫 단락 `<p class="lead">` ≤ 2문장, 문장 재료는 공고명·분류·마감·`aiUseSentence`(기존 판독 문장)뿐. 상세 HTML ≤ 40KB 유지.
- I3 사이트 루트 `/llms.txt`(text/plain, UTF-8): 첫 줄 `# 공고콕`, 인용문 `> 설명`에 자격·마감·상금의 요약 가능성을 명시, 정식 주소 절대 링크만(옛 주소·sslip 0), 주요 경로(`/`·`/week/`·`/check/`·`/about/`·`/rolling/`·분류 `/c/*/`·`/sitemap.xml`·`/cal/all.ics`), 이번 주 마감 창업 공고(주간 페이지 항목, 최대 30건, 각 줄 = 링크 + 마감 + AI 문장), 금지 토큰 0, ≤ 20KB. sitemap에는 넣지 않는다.
- I4 배포 뒤 curl: 표본 상세 3장 200 + JSON-LD 파싱 성공 + `/llms.txt` 200 text/plain, 다른 주소(daboyeong.kr·oaksoo.com·www) 상태 전후 동일.
- 결과 지표(며칠 뒤, 로그): `/llms.txt` 요청 수 · ChatGPT-User·OAI-SearchBot의 상세 재방문 · `utm_source=chatgpt.com` 등 답변 엔진 착지 사람(`npm run visits`). 10/21 판정 지표(§15)는 그대로.
**용어**: 첫 요약 `leadSummary` · 모델용 사이트 안내 `llmsTxt` · 이번 주 줄 `weekLines`.
- AC-54: Given 공고(AI 금지 / 허용 / 미언급) When `leadSummary` Then 문장 배열 길이 2, 첫 문장 = 「「<공고명>」 — <마감> 마감하는 <분류> 공고예요.」(상시면 「상시 모집하는」). 조사(은/는)를 조립하지 않는다 — 공고명 끝이 영문·숫자·문장이어도 받침 판별이 틀리므로 이름을 낫표로 감싼다(원칙-디자인 8, 10/14 감사 #2), 둘째 = `aiUseSentence`와 같은 문자열. 금지 토큰·과장 낱말 0.
- AC-55: Given 빌드 When 상세 전부를 보면 Then `<h1>` 다음 첫 `<p>`가 `class="lead"`이고 본문이 `leadSummary` 문장 이음과 같다.
- AC-56: Given 공고 목록·주간 When `llmsTxt` Then I3 형식 전부(첫 줄·인용문·절대 링크만·주간 ≤30건·금지 토큰 0). Given 빌드 Then `dist/llms.txt`가 있고 같은 내용.
- AC-57: Given 상세 전부 When FAQ를 보면 Then I1(AI 질문 100%, 조항이 있을 때만 해당 질문, 질문 문자열이 화면에 있음 — AC-47과 합쳐 검증).
**비목표**: 새 판정·점수·요약 생성(LLM 호출) · 외부 게시 · 서버 설정 변경 · `llms-full.txt`(공고 1,700장 본문 복제 — 한 사실 한 곳).
- AC-58: Given 배포 전 `logs/pro-requests.jsonl`·`intent.log` When 배포 뒤 어느 파일이든 줄 수가 줄었거나 사라졌으면 Then `deploy/aws/logguard.sh verify`가 exit 1(배포 실패)이고 사본은 `logs.bak/`에 남는다. 배포 전 `snapshot`이 컨테이너 교체보다 앞이다(tests/proDeploy.test.ts). 10/14 감사 #3. 10/8 08:10Z 0바이트 원인: 배포 스크립트·compose·nginx 설정에 truncate/rm 없음 → 미확인(정본 기록은 볼트 UI검수/규칙감사 후속).
- AC-59: Given 빌드 산출물 When `tests/dist/ui.test.ts`와 `ui_audit.py` Then §8 자동 항목 통과·fail 0. 수동 항목은 볼트 `UI검수-*.md`.


## 18. 규칙 감사 2차 수정 (v1.0, 2026-10-14 — 볼트 `projects/공고콕-Pro-2026/규칙감사-2026-10-14` #4·#6·#8, `UI검수-2026-10-14` 수동 8)
**비목표 불변**: 계정·결제·서버 API 없음. 빌드 때 정리한 파일과 브라우저 안 계산만 쓴다.
**숫자 성공 조건**: 산출 HTML의 이중 엔티티(`&amp;#NNN;`·`&amp;lt;` 등) 0 · 체커 문구 3종(오류·빈 상태·뒤로) 각 1개 이상 · `btn primary` 0(404 제외 없이 전 페이지) · `.astro` `<script>`가 계산·판정을 하지 않음(domain 호출만).
**용어**: 체커 문구 `checkerCopy` · 체커 단계 `checkerStep` · Pro 단계 `proStep`.
- AC-60: Given 원천 공고명에 `&#034;`·`&lt;`·`&gt;`·`&amp;` When `exportPublicListings` Then 공개 이름·주최·상금·자격 인용에 엔티티가 풀린 글자(`"`·`<`·`>`·`&`)만 남는다. Given 빌드 When 산출 HTML 전부를 보면 Then `&amp;(#\d+|#x[0-9a-f]+|lt|gt|quot|amp);` 0건.
- AC-61: Given 체커 When 공고 파일을 못 불러오면 Then 「공고를 불러오지 못했어요. 인터넷을 확인하고 다시 눌러 주세요.」와 버튼 「다시 불러오기」. Given 결과 0개 When 보면 Then 「아직 맞는 공고가 없어요. 조건을 바꿔 다시 골라 보세요.」(확인 필요 탭이면 「확인할 공고가 없어요.」). 뒤로: 2스텝과 결과에 「이전」 보조 버튼, 입력값은 유지.
- AC-62: Given 홈·목록의 캘린더 구독 카드 When 보면 Then 버튼은 모두 보조 스타일이고 `btn primary`는 404(유일한 행동 1개) 외 전 페이지 0, 주 행동은 하단 고정 `.cta` 1개.
- AC-63: Given `nextStep`·`proNextStep`·`checkerCounts`·`dDayLabel` When 단위 호출 Then 위 화면 상태가 domain 순수 함수로 결정된다(`.astro`에 D-day 계산·상태 전이 중복 없음).
- AC-64: Given `tests/architecture.test.ts` When `.astro` 전부 Then 비-inline `<script>`는 domain/application만 import하고 `Date.parse`·`Math.round` 계산을 하지 않는다. 예외 1: `is:inline` 스크립트(D-day 표시·비콘·알림 의향)는 번들러를 못 쓰므로 소량 인라인 허용(§8-10).
- AC-65: Given `/pro` 사람 방문·가격 클릭·결제 요청 수 When `verdict(counts, today)` Then 방문 ≥100 ∧ 요청 ≥3 ∧ 가격 클릭 ≥8% ∧ 요청률 ≥2% = GO, 방문 <100 = 보류(D45 11/21 이후 채널 실패), 요청 1~2 = 보류, 그 외 NO-GO. `npm run visits` 끝에 판정 1줄(10/14 감사 #10).
- AC-66: Given 상세 When `?from=cal`로 열면 Then 페이지 load 뒤 1.5초에 `/intent/cal/return/<slug>` 비콘이 나가도록 인라인 스크립트가 있다(10/14 감사 #9, tests/dist/ui.test.ts).


## 19. 실험 X1·X3 — 상세 조항 미리보기 + 조항 모음 페이지 (v1.1, 2026-10-22 — 볼트 `projects/공고콕-Pro-2026/회차-02-2026-10-22/실험.md` X1·X3)
**왜(10/22 실측)**: 10/20~21 이틀 착지 35명 중 /pro 진입 0. 상세 화면 첫 장면에 Pro가 주는 것(그 공고의 AI·중복 조항 판독)이 안 보임(X1). 「중복 수상 되나」「AI로 써도 되나」를 공고별로 답하는 곳이 없음(X3). 메인 J 결정 10/22: §15 비목표 「무료 페이지 CTA 개편」 중 상세 조항 미리보기 1줄만 해제.
**데이터 현실(10/22 실측, 2,321건)**: AI 판독 15건(허용 11·금지 4), 중복 수상 조항 3건(모두 「제한」 문장 — 「허용」 문장 0), 중복 지원 허용 문장 2건. 그래서 **원문 인용이 판독 방향과 일치하는 것만** 쓴다(허용 판독인데 인용이 「AI-generated … is allowed」를 부정하는 8건 등 불일치는 모두 제외).
**숫자 성공 조건(배포 게이트)**
- P1 상세: 근거 있는 공고(AI 인용 일치 또는 중복 인용 방향 분명)에만 `<h1>` 뒤 미리보기 1줄(`.clause-preview`), 근거 없는 상세엔 0개. 줄은 인용을 70자까지만(넘으면 …) 옮기고 새 판정 문장을 만들지 않는다.
- P2 AWS 빌드에서만 `/pro/?from=gp` 링크 1개(기존 하단 `from=g` 타일과 구분되는 X1 전용 출처), 기본 빌드엔 0(AC-25).
- P3 모음 `/clauses/ai/`·`/clauses/duplicate/`: 항목마다 공고 링크 + 원문 인용 + 마감 + 「<generatedAt> 판독」 표기, 근거 없는 공고 0, 항목 수 = 근거 있는 공고 수. 「중복」 모음은 **허용(중복 지원 가능)** 과 **제한(수상·중복 제한)** 을 갈라 쓰고, 중복 수상 허용 문장이 없으면 그렇게 적는다(없는 것을 만들지 않음).
- P4 두 주소가 sitemap·llms.txt에 들어간다. 금지 토큰 0, V3 과장 낱말 0, 상세 HTML ≤ 40KB.
- P5 배포 뒤 curl: 두 모음 200 · 미리보기가 붙은 상세 2장 200 + 줄 원문 확인.
**용어**: 조항 미리보기 `clausePreview` · AI 근거 `aiEvidence` · 중복 근거 `duplicateEvidence` · 모음 `clauseCollections`.
- AC-67: Given AI 판독 ALLOWED + 허용 인용 / FORBIDDEN + 금지 인용 When `aiEvidence` Then {verdict, quote}. Given 판독과 인용이 어긋남(ALLOWED인데 「…not allowed」·FORBIDDEN인데 내부 메모 「저작 모드: 컷」) 또는 인용 없음 Then null.
- AC-68: Given 중복 조항 인용 When `duplicateEvidence` Then 「가능」 계열은 ALLOW, 「불가·제외·취소·환수·경력 없음」 계열은 LIMIT, 둘 다 아니면 null.
- AC-69: Given 공고 When `clausePreview` Then 근거 0이면 null, 있으면 「이 공고의 AI 사용·중복수상 조항」으로 시작하고 인용이 ≤70자.
- AC-70: Given 빌드 When 상세 전부를 보면 Then 미리보기 줄 수 = `clausePreview`가 null이 아닌 공고 수이고, AWS에서만 `from=gp` 링크가 줄 안에 1개.
- AC-71: Given 공고 목록 When `clauseCollections` Then ai.allowed/forbidden, duplicate.allow/limit가 근거 있는 것만 마감 순으로 나온다. 빌드에 `/clauses/ai/`·`/clauses/duplicate/`가 있고 sitemap에 포함, 항목 수 일치.
**비목표**: 새 판정·분류기 수정(`clause.ts` 불일치 8건은 원천 수정 대상으로 메인에 넘김) · 결제·가격 · 외부 게시 · 서버 API.


## 20. 주간 마감 임박 요약 글 `/digest/<날짜>/` (v1.2, 2026-10-28)
**왜**: 자체 채널 주 3건 게시(볼트 공고콕-Pro 상태판 jarvis_channel). 목록 페이지와 달리 「이번 주 마감 대학생·청년 공고 상위 8건」을 한 글로 묶어 검색·AI 인용 착지를 늘린다.
**규칙**: 오늘+1 ~ 오늘+10일 마감 ∧ 태그 대학생|청년 ∧ 분류 공모전|해커톤|지원사업 ∧ 상금 문구에 원화 금액 ∧ 한글 공고명 ∧ 이름에 「청소년」 없음. (마감, 상금 큰 순) 정렬, 같은 (마감, 상금)은 1건만, 상위 8건.
- AC-72: Given 공고 목록 When `weeklyDigest(listings, today)` Then 위 규칙대로 ≤8건이 나온다(범위 밖·상금 없음·영문명·청소년·중복 제외).
- AC-73: Given 빌드 When `/digest/<generatedAt>/`를 보면 Then 항목 수 = `weeklyDigest` 수, 항목마다 공고 상세 링크 + 원문 URL + 마감일, sitemap 포함, 금지 토큰 0, 글 끝에 /pro 안내 1줄(AWS 빌드만, `from=digest` 아닌 기존 `from=week`).
**비목표**: 메일 발송 · 개인 계정 게시 · 새 판정.

## 21. 실험 A — 「무료 공고 판독 요청」 입구 (v1.3, 2026-10-29 — 볼트 `raw/2026-10-29-리서치-공고콕-새판로.md` §4, track-stall 2026-W44)
**목적**: 착지한 사람 대부분이 AI 답변에서 건너온 정보 확인형이라 /pro 가격 카드(돈 약속)는 문턱이 높다. 돈 약속 없이 「내가 가진 이 공고의 원문 조항을 읽어 주세요」를 남길 수 있는 입구를 첫 화면에 하나 두고, 요청 내용 자체를 Pro 수요 신호로 센다. 처리는 운영자(메인 세션)가 접수 24시간 안에 원문 조항 인용으로 정리해 그 이메일 1통으로만 답한다.
**저장**: 새 백엔드 없음 — 기존 `POST /api/pro-request`(§12 P3, nginx 한 줄 기록, ≤1KB, 분당 5회)와 `/intent/` 비콘을 그대로 쓴다. 구분은 본문 키 `kind: "read"` 하나. AWS 빌드에서만 입구가 생긴다(저장 경로가 AWS에만 있음).
**숫자 성공 조건**
- R1 입구: AWS 빌드의 공고 상세·`/clauses/ai/`·`/clauses/duplicate/` 페이지마다 입구 정확히 1개(`data-read-entry`), 기본(Vercel) 빌드 0개. 가격 숫자(19,900·49,000) 0, 카드 입력·결제 버튼 0.
- R2 폼 3칸: 공고 링크 1 + 이메일 1 + 개인정보 동의 1뿐. 본문 키 = `kind`·`link`·`email`·`consent` 4개(그 밖 키는 버린다). 직렬화 최대 길이 ≤ 1KB(링크 ≤ 400자 ASCII, 이메일 ≤ 254자).
- R3 계측: 입구 펼침 `/intent/read/click`, 저장 204 뒤 `/intent/read/request`, 사건마다 1회, 경로에 입력값 0.
- R4 고지: 개인정보처리방침에 수집 목적 「공고 판독 요청」 1줄(공고 링크·이메일, 답신 1통에만 사용, 2026-11-21 파기). 입구 문구에 「무료」「24시간 안 메일 1통」「가격·광고 안내 없음」.
- R5 성공(7일): 시작 후 7일 안 유효 제출 ≥ 1(확장 판정 ≥ 3) — 운영자·자체 테스트·같은 이메일 중복 제외. Kill: 입구 클릭 < 3이면 위치·문구 문제, 클릭 ≥ 3인데 제출 0이면 폼 1칸으로 축소, 두 번 연속 제출 0이면 「정보 확인형 유입은 접촉을 안 만든다」로 기록(볼트 실험 대장이 정본).
**용어**: 판독 요청 `ReadRequest{kind,link,email,consent}` · 저장 줄 `StoredReadRequest{t,email,link}` · 입구 `ReadRequestEntry` · 집계 `parseReadRequestLog`.
- AC-74: Given 판독 요청 When `validateReadRequest` Then 링크가 http(s) URL(≤400자 ASCII)·이메일 형식·동의 true·허용 키 4개일 때만 통과하고, 항목별 오류(`link`·`email`·`consent`·`kind`·`extra`)를 돌려준다. 최대 길이 입력의 JSON ≤ 1024바이트.
- AC-75: Given 저장 파일 When `parseReadRequestLog(text, {exclude})` Then 검증 통과 줄만, 같은 이메일은 처음 1건, 제외 이메일은 센 수만 따로 돌려준다. 깨진 줄은 버린 수로 센다. 결제 요청 집계(`parsePaymentRequestLog`)는 `kind:"read"` 줄을 결제 요청으로도 버린 줄로도 세지 않는다.
- AC-76: Given 이벤트 When `readFunnelPath` Then `/intent/read/click`·`/intent/read/request`이고 입력값 자리가 없다.
- AC-77: Given AWS 빌드 When 상세·모음 페이지를 보면 Then 입구가 1개씩 있고 폼 입력은 3칸(링크·이메일·동의)이며 기본 빌드엔 0개. 입구 문구에 과장 낱말 0.
- AC-78: Given 개인정보처리방침 Then 「공고 판독 요청」 목적 1줄이 있고 보관 기한은 기존과 같다.
- AC-79: Given nginx 설정 Then 기존 `/api/pro-request`·`/intent/` 블록이 그대로이고 새 location·프로세스가 없다.
**비목표**: 결제·PG·카드 입력 · 계정·로그인 · 메일 자동 발송(답신은 메인 세션 손, 접수에 대한 응답 1통) · 새 서버 앱·데몬·DB · 답신에 Pro 가격·광고 문구(별도 동의 없이) · 원문 전문 복제 · 외부 게시.

## 22. 「AI 활용 허용 · 마감 임박 공고」 주간 목록 `/ai-ok/<날짜>/` (v1.4, 2026-10-30 — 볼트 `projects/공고콕-Pro-2026` jarvis_channel)
**목적**: 「AI로 만들어도 되는 공모전」을 찾는 검색·AI 답변 질문에 착지하는 새 목록 1장. 원문에 AI 활용을 허용하는 문장이 있는 공고만, 마감 순으로, 원문 인용 1줄과 원문 링크를 붙인다. 기존 `/g/`·`/digest/` 유형이 못 낸 새 URL을 주 1장 만든다.
**규칙**: `aiUse = ALLOWED` ∧ AI_USE 조항 인용이 있음 ∧ 상시 아님 ∧ 오늘 ≤ 마감 ≤ 오늘+14일. (마감, 공고명) 정렬. 인용은 160자까지(넘으면 「…」), 원문 전문 복제 없음.
**숫자 성공 조건**
- A1 항목 수 = `aiOkList` 수(0이면 페이지·sitemap 항목 모두 만들지 않는다). 항목마다 상세 링크 1 + 원문 링크 1 + 마감일 + 원문 인용 1줄.
- A2 AI 허용 문장 없는 공고(UNSTATED·FORBIDDEN)·마감 지난 공고·범위 밖·상시 공고 0건.
- A3 금지 토큰 0, sitemap 포함, AWS 빌드에서만 /pro 입구 정확히 1개 `href="/pro/?from=ai-ok"`(기본 빌드 0).
- A4 라이브 `https://gonggo.oaksoo.com/ai-ok/<날짜>/` 200.
**용어**: AI 허용 목록 `aiOkList` · 입구 출처 `ProEntryFrom`에 `ai-ok` 추가.
- AC-80: Given 공고 목록 When `aiOkList(listings, today)` Then A2 규칙대로 걸러져 마감순으로 나오고 각 항목에 인용이 있다.
- AC-81: Given 빌드 When `/ai-ok/<generatedAt>/`를 보면 Then A1·A3을 만족한다.
**비목표**: 새 판정 · 메일 발송 · 개인 계정 게시 · 원문 전문 복제 · 사용자 전용 공고 전략 기능(반대편 분석·모의 심사) 노출.

## 23. 「혼자 낼 수 있는(1인 참가 가능) · 11월 마감 공고」 목록 `/solo/<날짜>/` (v1.5, 2026-10-30 — 볼트 `projects/공고콕-Pro-2026` jarvis_channel)
**목적**: 「혼자 나갈 수 있는 공모전」을 찾는 검색·AI 답변 질문에 착지하는 새 목록 1장. 원문에 개인(1인) 참가가 가능하다고 적힌 문장이 있는 공모전·해커톤만 마감 순으로, 원문 인용 1줄과 원문 링크를 붙인다.
**규칙**: 분류 공모전|해커톤 ∧ 상시 아님 ∧ 오늘 ≤ 마감 ≤ 2026-11-30 ∧ TEAM|ELIGIBILITY 조항 인용에 「개인 또는/및/·/으로/참가」「1인 참가」「혼자 참가」 등이 있음(「개인정보」「개인사업자」, 법인·기업·기관·입주 대상 문장, 「입력」 자리표시자 인용 제외). (마감, 공고명) 정렬, 같은 (공고명, 마감) 1건, 인용은 160자까지(넘으면 「…」), 원문 전문 복제 없음.
**숫자 성공 조건**
- S1 항목 수 = `soloList` 수 ≥ 3(3건 미만이면 페이지·sitemap 항목 모두 만들지 않는다 = kill). 항목마다 상세 링크 1 + 원문 링크 1 + 마감일 + 원문 인용 1줄.
- S2 개인 참가 문장 없는 공고·11월 밖·마감 지난·상시·지원사업 등 다른 분류 0건.
- S3 금지 토큰 0, sitemap 포함, AWS 빌드에서만 /pro 입구 정확히 1개 `href="/pro/?from=solo"`(기본 빌드 0).
- S4 라이브 `https://gonggo.oaksoo.com/solo/<날짜>/` 200.
- AC-82: Given 공고 목록 When `soloList(listings, today)` Then S2 규칙대로 걸러져 마감순으로 나오고 각 항목에 인용이 있다.
- AC-84: Given 빌드 When `/solo/<generatedAt>/`를 보면 Then S1·S3을 만족한다.
**비목표**: 새 판정 · 메일 발송 · 개인 계정 게시 · 원문 전문 복제 · 사용자 전용 공고 전략 기능 노출.

## 24. /pro 첫 화면 v3 — 판독 샘플·정확도 1줄·무료/Pro 비교 (v1.6, 2026-11-01 — 볼트 `projects/공고콕-Pro-2026/회차-03-2026-10-31/착수`)
**목적**: 독립 블라인드 3인(평균 4.0/10)의 공통 지적 「창업알리미 Pro 5,000원 대비 4배인데 근거 없음」(3/3)·「실제 판독 결과 샘플·정확도 숫자 없음」(2/3)에 답한다. 가격 블록 바로 아래에 ① 실제 공고 1건 판독 샘플 ② 표본 대조 정확도 1줄 ③ 무료/Pro 2열 비교.
**규칙**: 샘플은 공개 공고 원문에서 옮긴 문장만(2026-11-01 원문 재조회로 대조한 것). 「찾지 못했어요」 사례 1줄 포함. 정확도 숫자는 볼트 `판독표본-원문대조-2026-10-06` 실측값(표본 10건 중 10건 일치)만 — 퍼센트로 바꾸지 않고, 표본이 작다는 말을 같은 줄에 붙인다. 가격·환불·무료 체험 문구는 바꾸지 않는다.
**숫자 성공 조건**
- V1 /pro/ 첫 화면(`#step-intro`)에서 가격 카드 다음 순서로 샘플 → 정확도 → 비교. 샘플 행 ≥ 3(그중 「찾지 못했어요」 1), 인용마다 「」, 공고 원문 링크 1(`rel` noopener).
- V2 정확도 줄에 「10건 중 10건」·「2026-10-06」 포함, 「100%」 0. V3 비교 2열(무료·Pro) 각 항목 ≥ 2. V4 /pro/ ≤ 40KB·외부 요청 0·과장 낱말 0 유지.
- V5 라이브 `https://gonggo.oaksoo.com/pro/`에서 세 블록 문구 3개 curl로 확인.
- AC-85: Given `PRO_SAMPLE`·`PRO_ACCURACY`·`PRO_COMPARE` When 시험 Then V1~V3 규칙 충족. AC-86: Given AWS 빌드 When `dist/pro/index.html` Then V1·V2·V3·V4.
**용어**: 판독 샘플 `PRO_SAMPLE` · 표본 정확도 `PRO_ACCURACY` · 무료/Pro 비교 `PRO_COMPARE`.
**비목표**: 가격·결제·환불·무료 체험 정책 변경 · 책임 보장 문구 · 퍼센트 환산.

## 25. 마감 임박 메일 구독 입구 v0 (v1.7, 2026-11-02 — 볼트 `projects/공고콕-Pro-2026` channels 3번째)
**목적**: 무료 착지 16명·/pro 방문 5·결제 요청 0(10/28)의 병목 = 무료 → 유료 입구. 돈 약속 없이 「마감 임박 공고를 주 1회 메일로」만 남기게 해 재방문 접촉을 쌓는다. 발송은 코드가 아니라 메인 세션이 주 1회(받는 사람 ≤ 수십 명 규모에서) 손으로 한다.
**저장**: 새 백엔드·가입·데몬 0. 기존 `POST /api/pro-request`(§12 P3)에 본문 키 `kind: "sub"` 하나로 구분(§21 방식). AWS 빌드에서만 폼이 생긴다.
**숫자 성공 조건**
- U1 폼: AWS 빌드의 공고 상세 전부 + `/week/` + `/digest/<날짜>/` 페이지마다 폼 정확히 1개(`data-sub-entry`), 기본(Vercel) 빌드 0개. 입력 3개(이메일 · 관심 분야 선택 1 · 동의 체크). 동의 안 하면 제출 불가(오류 문구, 전송 0).
- U2 본문 키 = `kind`·`email`·`topic`·`consent` 4개뿐, 직렬화 최대 ≤ 1KB. `topic` ∈ {contest, support, scholarship, all}.
- U3 동의 문구에 항목(이메일·관심 분야)·목적(주 1회 마감 임박 공고 메일)·보유 기간·거부 권리(거부해도 무료 기능 그대로)가 모두 있다. 처리방침에 「마감 임박 메일 구독」 목적 1줄 + 보유 기간(구독을 끊는 날 또는 2027-11-02 중 빠른 날).
- U4 계측: 폼 펼침 `/intent/sub/click`, 저장 204 뒤 `/intent/sub/request`, 사건마다 1회, 경로에 입력값 0. `visits.ts`가 구독 단계 수를 센다.
- U5 집계: `parseSubscribeLog` — 검증 통과 줄만, 같은 이메일은 마지막 1건(관심 분야 변경 반영), `example.com`/`.test`/`.invalid` 예약 도메인은 시험 제출로 따로 센다. 결제 요청·판독 요청 집계는 `kind:"sub"` 줄을 버린 줄로 세지 않는다.
- U6 문안: `npm run sub:digest`가 오늘~7일 안 마감 공고 5건을 뽑아 본문 초안을 출력한다(발송 0). 본문에 수신 거부 안내·운영자 고지·가격/광고 문구 0.
- U7 라이브: 배포 뒤 외부 curl로 폼 있는 페이지 200, 시험 제출 `test+gonggo@example.com` 1건이 서버 `logs/pro-requests.jsonl`에 쌓임(삭제 대신 예약 도메인 규칙으로 시험 표시), 390px 가로 넘침 0.
- 결과 지표(7일, 2026-11-09): 폼 펼침 ≥ 5(자체 제외) · 유효 구독 ≥ 1. 두 번 연속 0이면 위치(첫 화면)부터 바꾼다.
**용어**: 구독 요청 `SubscribeRequest{kind,email,topic,consent}` · 관심 분야 `SubscribeTopic` · 입구 `SubscribeEntry` · 집계 `parseSubscribeLog` · 주간 추출 `pickDeadlineSoon`.
- AC-87: Given 구독 요청 When `validateSubscribeRequest` Then kind·이메일 형식·topic 4종·동의 true·허용 키 4개일 때만 통과하고 항목별 오류(`kind`·`email`·`topic`·`consent`·`extra`)를 돌려준다. 최대 길이 JSON ≤ 1024바이트.
- AC-88: Given 저장 파일 When `parseSubscribeLog(text)` Then 유효 줄·같은 이메일 마지막 1건·시험 제출 수·버린 줄 수를 돌려준다. 결제·판독 집계는 sub 줄을 세지 않는다.
- AC-89: Given 이벤트 When `subFunnelPath` Then `/intent/sub/click`·`/intent/sub/request`.
- AC-90: Given AWS 빌드 When 상세·주간·digest를 보면 Then 폼 1개·입력 3개·동의 문구 4요소, 기본 빌드엔 0. 가격 숫자·카드·결제 문구 0.
- AC-91: Given 처리방침 Then 「마감 임박 메일 구독」 목적 1줄과 보유 기간이 있다. Given nginx Then 새 location 0(기존 7개 그대로).
- AC-92: Given 공고 목록·오늘 When `pickDeadlineSoon` Then 오늘~7일 안 마감만 마감순 최대 5건, 상시·마감 미상 제외, 팀 전용(최소 2인) 제외.
**비목표**: 메일 코드 발송·발송 서비스 가입·데몬·cron · 계정·로그인 · 자동 수신 거부 링크(수신 거부는 답장 1통 → 메인 세션이 그 줄을 파기 기록) · 가격·광고 문구 · 결제.

## 26. /pro 무료·Pro 비교를 표로 (v1.8, 2026-11-03 — 볼트 `projects/공고콕-Pro-2026/회차-03-2026-10-31` 실험 X3)
**목적**: §24 비교(2열 목록)가 표가 아니라 행별 차이가 한눈에 안 보인다(11/03 실측 `<table` 0). 같은 문구를 표(항목·무료·Pro)로 바꿔 보기 → 가격 클릭 전환을 돕는다. 무료 열은 지금 라이브 기능만, Pro 열은 「오픈 준비 중」 약속(pricing.ts)만. 가격·결제 문구 불변.
- AC-93: Given AWS 빌드 When `dist/pro/index.html` Then `#compare` 안에 `<table>` 1개, 열 머리 「무료」「Pro」, 본문 행 ≥ 3, 행마다 칸 3개. 과장 낱말 0·≤ 40KB 유지.
**비목표**: 가격 변경 · 책임 보장 문구 · 새 기능 약속.
**변경 이력**: v1.8 2026-11-03 §26 표 비교 추가.

## 27. 자격 인용 보강 — 원문 받기(fill quote) (v1.9, 2026-11-17 — 볼트 `.scratch/data-fill-1117`)
**목적**: 공개 내보내기 1,634건 중 854건이 자격 인용(eligibilityQuote)이 없다(메모에서 정규식으로만 뽑기 때문). 서버 렌더에 자격 칸이 있는 4곳(contestkorea·thinkcontest·linkareer·bizinfo)의 원문 마크업에서 자격 문장 인용 1개(보강 인용, **fill quote**)를 결정적으로 뽑아 채운다.
**용어(유비쿼터스)**: 보강 인용 = fill quote · 보강 파일 = `data/fill.jsonl`(url·quote·site·fetchedAt) · 원문 받기 = `scripts/fill-eligibility.ts`(빌드와 따로 도는 일회성 수집, 런타임 아님) · 로컬 캐시 = `.cache/fill/`(원문 전문, 커밋 안 함).
**성공 조건(숫자)**: 4곳 대상 합계 348건 중 채움 ≥ 150건(예측 목표: 보유 780 → 1,080 이상, 달성 시 사실대로 보고 · 미달이면 미달로 기록). 표본 20건 인용이 받은 원문 글자(태그 뺀)에 20/20 들어 있음.
- AC-94: Given 사이트별 저장 마크업 조각 When `extractFillQuote(site, html)` Then contestkorea=`<h2>`(참가자격·응시자격·참여대상) 다음 `<p>` · thinkcontest=`.tit`가 참가자격인 칸의 `<li>` 이음 · linkareer=`참여대상` dt의 dd · bizinfo=사업개요 안 첫 `☞` 문장, 자격 칸이 없으면 null.
- AC-95: Given note에서 자격 인용을 못 뽑은 행과 같은 url의 fill 행 When 내보내기 Then eligibilityQuote = fill quote(isClean·INTERNAL_QUOTE_RE·clip(MAX_QUOTE)·assertPublicSafe 통과분만). note에서 뽑았으면 fill을 쓰지 않는다.
- AC-96: domain 추출기는 I/O를 모른다(입력 글자 → 문자열|null), 받기·파일은 scripts/adapters.
**비목표**: AI 조항 추출 · allforyoung·unstop(앱 셸·자유 본문) · 로그인·가입·발신 · 원문 전문 커밋 · 런타임 스크래핑. 충돌 점검: 저장하는 것은 자격 문장 인용 1개와 url뿐(원문 전문 복제 없음), 빌드는 fill.jsonl만 읽는다.
**변경 이력**: v1.9 2026-11-17 §27 추가.

## 28. 토스 미니앱 열기 링크 (v1.10, 2026-11-19 — 볼트 `projects/공고콕-앱인토스-2026` 실험 X5)
**목적**: 웹 검색(네이버 79%·처음 온 사람 92%)으로 착지한 방문자를 토스 앱의 미니앱 「공고콕」으로 보내, 웹 → 미니앱 외부 유입을 잰다. 기준선: 웹판 7일 사람 착지 66(2026-11-19 접속 실측), 예상 이동 ~2명.
**용어(유비쿼터스)**: 토스 미니앱 링크 = `TOSS_MINIAPP_URL`(앱인토스 콘솔 「홍보 소재」 공식 단축 링크 `https://minion.toss.im/L5iKJAEk`) · 링크 줄 = `TossMiniappLink` 컴포넌트(타일 1개).
**위치(대안안 채택)**: 상단 띠(첫 화면을 밀어 내려 본 과업을 가림)보다 본문 과업 뒤 타일 줄을 채택 — 홈은 「마감 임박」 목록 뒤, 상세는 「내 조건으로 낼 수 있는 공고 찾기」 타일 뒤. 과업 수 1(누르면 토스 앱의 미니앱으로).
**숫자 성공 조건**
- T1: 게시 7일(~11/26) 외부 유입 신규 ≥ 1(콘솔 지표 기준선 위 실측). 0이면 위치(첫 화면)부터 바꾼다.
- AC-97: Given 빌드 산출물(기본·AWS 둘 다) When 홈과 공고 상세 전부를 보면 Then 페이지마다 `href="https://minion.toss.im/L5iKJAEk"` 링크가 정확히 1개, `target="_blank"`·`rel="noopener"`.
- AC-98: Given `TOSS_MINIAPP_URL`·문구 When 시험 Then URL이 위 값과 정확히 같고 문구는 해요체 한 줄(≤ 40자).
- 유지: 상세 HTML ≤ 40KB(S4), 페이지 요청 수 ≤ 3.
**비목표**: 추적 스크립트 추가 0 · 딥링크(`servicetoss://`) 직접 생성 0 · 새 요청·이미지·외부 스크립트 0 · 배너·그림자·음수 여백.
**변경 이력**: v1.10 2026-11-19 §28 추가.

## 29. 공고 상세 「공모 읽는 법」 맛보기 카드 (v1.11, 2026-11-22 — 볼트 `projects/공고콕-앱인토스-2026/유입실험-2026-11-22/SPEC` 실험 E1)
**목적**: 공고 정보는 경쟁자도 무료라 검색 착지가 머물 이유가 없다. 「이 공고는 이렇게 읽어요」 4칸(니즈·평가 전략·맞춤 아이디어·완성도)을 상세에 싣고, 전체 카드는 토스 앱 미니앱으로 잇는다.
**용어**: 읽는 법 카드 `ReadCard` · 축 `Axis` · 유형 `ReadKind`(해커톤·공모전·지원사업·대외활동, 장학 제외) · 맛보기. 데이터 `data/readcards.json`(유형 4 × 축 4, 줄 1문장 ≤60자 + 체크 3개 ≤30자) · 도메인 `src/domain/readCard.ts` · 컴포넌트 `ReadCard.astro`.
**성공 조건(배포일 D, 측정 = `npm run visits`)**: D+14 웹 무료 착지 ≥ 40/주(기준 약 21) · 카드 앱 열기 클릭 ≥ 착지의 5% · D+21 착지 < 25/주 이고 클릭 < 2%이면 문구 1회 재작성, 같으면 kill.
- AC-99: Given 기본·AWS 빌드 When 4유형 상세 Then `#read-card` 1개 · 소제목 4 · 줄 4 · 체크 12. 장학엔 0개.
- AC-100: Given 카드 When 링크 Then `href`=`TOSS_MINIAPP_URL`·`target="_blank"`·`rel="noopener"`·`ping="/intent/app-card"`, 문구 해요체 ≤40자. 페이지당 minion 링크는 정확히 1개 — 카드 상세에선 카드 링크가 기존 타일을 대체한다(AC-97 유지).
- AC-101: Given `readcards.json` Then 「우승·1위·합격 보장·확실·무조건」·점수/% 단정 0, 카드 아래 고정 문장 「원문 공고가 기준이에요」.
- AC-102: Given 데이터·산출물 Then `privacy.ts` 금지 토큰·장부 id(`L0xxx`)·「모의」「블라인드」「우승게이트」 0. 카드 문장은 교훈 장부를 일반화해 새로 쓴 지원자 문장(원문 복사 0).
- AC-103: Given `domain/readCard.ts` Then fs·astro·adapters import 0. 카드 섹션 ≤ 3KB, 상세 ≤ 40KB.
- AC-104: Given 배포 When `npm run visits` Then 「앱 카드 클릭」 줄(`/intent/app-card` POST·GET, 같은 IP·UA·날 1명, 운영자·봇 제외). Firefox는 ping 기본 꺼짐 — Chrome·Safari·모바일 기준.
- AC-105 (맨 위로, 11/22 UX 실조작 막힘 해소): Given 공고 상세(카드로 약 1화면 길어져 4~5화면) When 한 화면 넘게 내려간 뒤 위로 스크롤하면 Then 오른쪽 아래 `aria-label="맨 위로"` 버튼(48px, 하단 CTA 바 있으면 그 위)이 나타나고 누르면 맨 위로 간다. 처음엔 `hidden`, 인라인 스크립트 1개(판정·계산 없음, AC-64 예외 범위).
**비목표**: 앱 번들·결제·가격 숫자 · 공고별 맞춤 카드(앱 유료) · 새 nginx location · 추적 스크립트 · 「수상 보장」류 약속.
**변경 이력**: v1.11 2026-11-22 §29 추가.

## 30. 공고 상세 흐름 재설계 — 읽는 법 별도 화면 + 공고별 앱 링크 (v1.12, 2026-11-22 — 토스 UX 1회차 검수 r1 43·r2 38·r3 43, 막힘 2 겹침)
**목적**: 상세 한 화면 과업 12 → 3, 자격 원문이 첫 화면, 토스 링크가 「이 공고」 약속을 지킨다.
- AC-106: `data/app-slugs.json` = 앱 번들(`~/dev/gonggo-appsintoss/dist/p`)과 웹 공고에 같은 slug가 있는 목록(11/22 실측 988/2,169). 정렬·중복 0.
- AC-107: 앱에 있는 공고는 링크에 `data-intoss="intoss://gonggokok/p/<slug>.html"`(휴대폰에서 먼저 열고 1.5초 안에 앱이 안 열리면 기본 링크), 없으면 앱 홈. 문구 「토스 앱에서 이 공고 열기」/「…공고콕 열기」.
- AC-108: 4유형 상세는 `/g/<slug>/read/`(noindex, sitemap 제외)로 가는 ListRow 1줄만 두고 4칸은 그 화면에. 판독 요청·구독·Pro·조건 찾기·토스 앱은 상세 하단 「더 해 볼 수 있어요」 한 묶음. 「준비 중」 버튼 제거. 장학은 4칸 데이터가 없어 진입 행만 없다.
- AC-109: 상단바 sticky, 호버(hover:hover)·눌림 반응, 간격 4배수, 위계 17/15/13, 체크 아이콘, 맨 위로 24px 아이콘·사용자 입력 뒤에만, .ics 받은 뒤 안내 한 줄, 푸터 「공고콕은」.

## 31. 데이터 신선도 + 마감 흐름 + 상세 정리 (v1.13, 2026-11-22 — 토스 UX 2회차 검수 r1 61·r2 58·r3 57, 3/3 겹침)
**목적**: 정리 기준일이 11/02에 멈춰 상세 1,892 중 1,186(63%)이 마감이고 그중 1,183건은 비슷한 공고 6건도 전부 마감이었다(마감 → 마감 고리). 9617fee는 새 export가 만료 행을 빼 옛 /g/ URL 1,100개(검색 착지 45%)가 사라질 뻔해 데이터를 11/02로 되돌렸다 — 그 원인(덮어쓰기 export)을 병합으로 바꿔 URL은 지키고 열린 공고를 더한다.
**용어**: 병합 `mergeListings` · 열림 `isOpen`(상시 또는 마감일 ≥ 정리 기준일) · 마감 상세 · 마감 시각 대조 `quoteDeadlineTime` · 조항 중복 제거 `dedupeClauses` · 4칸 한 줄 `axisFacts`.
**성공 조건**: 병합 전후 slug 집합 ⊇ 기존(소멸 0), 정리 기준일 = 오늘, 마감 상세는 열린 비슷한 공고 3건(100%), 마감 시각 불일치 0, 상세 HTML ≤ 40KB, 3회차 독립 검수 각 ≥80·평균 ≥85·막힘 0.
- AC-111: Given 옛 목록(이미 공개한 slug)과 새 export When `npm run export`(병합) Then 옛 slug는 하나도 없어지지 않고(만료 공고는 마감 페이지로), 새 열린 공고가 더해지고, 같은 slug·같은 원문 주소는 새 값으로 갱신(주소 slug는 옛 것), 멱등. 공개 필드 allowlist 불변. `MERGE=0`이면 옛 덮어쓰기.
- AC-112: Given 자격 인용에 마감일 뒤 「N시까지·HH:MM 마감」 When 병합 Then `deadlineTime`이 그 시각(원문이 맞다). 다른 날짜의 시각은 읽지 않는다.
- AC-113: 목록·색인·피드·llms·체커는 열린 공고만, `/g/<slug>/`·`.ics`·sitemap의 /g/ URL은 전부. 비슷한 공고 = 열린 것만(마감 상세 3건, 열린 상세 5건).
- AC-114: 읽는 법 4칸 각 칸에 공개 필드(주최·상금·대상·마감)에서 뽑은 「이 공고」 한 줄.
- AC-115: 조항 판독은 자격 원문과 같은 문장을 되풀이하지 않는다(FAQ 구조화 데이터도 같은 목록).
- 상세(마감): 첫 화면 「마감됐어요」 배지 + 「지금 낼 수 있는 비슷한 공고」 3건 → 하단 고정 「지금 낼 수 있는 공고 보기」(분류 목록), 캘린더·3일 전 알림 숨김, 끝난 원문은 하단 묶음 행.
- 상세(열림): 제목 → 마감 배지·한 줄(+캘린더 텍스트 링크 2) → 자격 원문 → 읽는 법 행(첫 화면 안) → 조항 판독 → 비슷한 공고(구분선 행+D-day 배지) → 더 해 볼 수 있어요. 「한눈에 보기」·제목 되풀이 리드·미리보기 회색 줄·회색 카드 제거. 읽는 법 돌아가기 = 상세에서 왔으면 `history.back()`.
- 개인정보 동의 문구의 지난 날짜(2026-11-21)는 「받은 날부터 30일 뒤」로(상대 표현).
**비목표**: 앱 번들 재빌드 · 새 요청·스크립트 · 서버 API · 배포(검수 통과 전 금지).
**변경 이력**: v1.13 2026-11-22 §31 추가.

## 32. 상세 전면 교체 + 내부 메모 차단 + 목록 첫 화면 (v1.14, 2026-11-22 — 토스 UX 3회차 r1 75·r2 70·r3 64, 평균 69.7 < 75 → kill 「r1 대안 전면 교체」 발동)
**목적**: 3/3 겹친 지적 — ① 마감 출구 /c/contest/ 첫 화면 결과 0건(막힘) ② 자격 칸에 내부 분석 메모 ③ 비슷한 공고가 마감일만 같음 ④ 마감 공고 읽는 법에 마감 표시 없음.
**성공 조건(숫자)**: 4회차 독립 검수 3명 각 ≥80·평균 ≥85·막힘 0. 자격·조항 인용의 내부 판단 낱말 전수 0건(3,062건). 목록 첫 화면(390×844) 결과 ≥3건. kill: 4회차 평균 80 미만이면 E1 배포를 접고 상세 변경 없이 데이터 병합·메모 차단만 재배포.
- AC-116: Given 자격·조항 인용 When 내보내기·병합·`assertPublicSafe` Then 「분석 결과·과거 수상작·수상 가능성·& 제안·우승·블라인드·모의 심사」가 있으면 `scrubQuote`가 메모 문단을 버리고(「참가 자격은 …」 문장만 남김, 없으면 null) 못 버리면 빌드 실패. 공고 이름·주최는 대상 아님(「정책 제안 공모전」 정상). 병합은 옛 목록도 정리.
- AC-117: 비슷한 공고 = 같은 유형 + 같은 세부 분야(`topicsOf`, 이름 주제어 19종) 겹침 많은 순 → 같은 유형 → 같은 태그 → 전체, 칸 안은 마감 가까운 순.
- AC-118: `isAudition`(오디션·캐스팅·아역·엑스트라…)은 읽는 법 행·화면·Pro 행 없음.
- AC-119 상세 = 제목 · 마감 배지 1개+날짜 줄 · (AI 배지) · 자격 원문 · 읽는 법 행 1 · 비슷한 공고 · 접힘 조항 판독, 하단 고정 CTA 1개(열림 「원문 공고 보기」·마감 「지금 낼 수 있는 공고 보기」). 판독 요청·구독·Pro·조건 찾기·캘린더·토스는 상세 0개 → `/read/` 맨 아래 「더 해 볼 수 있어요」(토스는 열림=하단 CTA, 마감=묶음 행). 마감 상세엔 끝난 원문 작은 링크. /g/<slug>/ URL·제목·자격 본문·구조화 데이터 유지.
- AC-120 읽는 법 화면: 마감이면 맨 위 「마감됐어요」(1번)+열린 비슷한 공고 3행, 4칸은 칸별 목록 행(`.rc-row`, 제목 17·본문 15·보조 13), 공개 필드에서 못 뽑은 「공고별 한 줄」은 줄째 감춤, 「맨 위로」가 보이면 행 오른쪽 여백 52px. AWS는 폼이 같이 있어 ≤ 40KB(AC-103 갱신).
- AC-121 목록 /c/<분류>/: 건수는 머리 한 줄, 결과 구분선 행이 Pro·캘린더 상자보다 먼저(회색 카드 목록 폐지).
**비목표**: 개인정보 처리방침 문구 변경 · 배포(검수 통과 전 금지).
**변경 이력**: v1.14 2026-11-22 §32 추가.

## 33. 한 서비스 두 문 — 옛 웹판 가격 숨김 + 앱 문 되살림 (v1.15, 2026-11-24 — 사용자 16:08 「공고콕을 서비스 전체 이름으로. 가격 숨겨. 앱으로 가는 링크 살려」, 볼트 `projects/공고콕-앱인토스-2026/하나로-기획-2026-11-24`)
**목적**: 옛 웹판은 무료로 찾고 읽는 입구, 돈을 받는 곳은 앱 하나. 11/22 21:47 핫픽스로 열린 상세 40/40쪽에서 앱 링크가 사라졌고(클릭 0), 웹의 19,900원은 사람 방문 9·신청 0이었다. 가격은 숨기고 문(앱 링크)은 되살려 「검색 착지 → 상세 → 문 클릭」을 센다.
**용어**: 문 `appDoor`(앱으로 가는 링크 1개 = `TOSS_MINIAPP_URL` 첫 화면 공식 링크, 공고별 딥링크 없음) · 문 클릭 `app-card`(`/intent/app-card`) · 면 `surface`(상세·홈·/pro·read — 클릭 Referer 경로로 나눔).
**숫자 성공 조건**: 열린 상세 문 링크 100%(건수 출력) · 딥링크(`data-intoss`·`intoss://`) 0 · dist의 「19,900」「19900」「49,000」「창립가」「Pro 사전 신청」는 약관·환불·처리방침 3장 밖 0 · /pro/ 200 유지 · 사이트맵 주소 라이브 대비 소멸 0 · 독립 검수 3명 각 ≥80·평균 ≥85·막힘 0(검수는 메인).
- AC-126(문): Given 열린 공고 상세 When 390×844 첫 화면 Then 문 링크 정확히 1개(`href` = 공식 단축 링크, `target=_blank rel=noopener`, 문구 「토스에서 공고콕 써보기」, 토스 로고·제휴·공식·인증 낱말 0). 마감 공고도 같다. 읽는 법 화면·홈도 같은 함수 한 곳(`appDoor()`)에서 나온다.
- AC-127(PC): 폭 ≥ 960px에서는 문 아래 「휴대폰의 토스 앱에서 열려요」 한 줄(CSS 폭으로만 보임)이 있어 PC가 막다른 길이 아니다.
- AC-128(세기): 문은 `ping="/intent/app-card"`와 `data-intent="/intent/app-card"`를 함께 가진다(ping 안 보내는 브라우저 대비). 집계는 (IP·UA·KST날짜·면) 하나로 합쳐 한 클릭이 두 번 세지지 않는다. 운영자 IP·헤드리스·자동화 UA·`gk_test=1` Referer는 뺀다. 면은 Referer 경로(상세 `/g/<slug>/`·읽는 법 `/g/<slug>/read/`·홈 `/`·`/pro/`·그 밖)로 나눠 읽힌다.
- AC-129(모바일 상세 보기): `npm run visits`가 「모바일 상세 보기」(휴대폰 UA의 `/g/<slug>/` 착지·읽는 법 제외)를 한 줄로 낸다. 12/09 판정 = 모바일 상세 보기 ≥50에 문 클릭 <3.
- AC-130(가격 숨김): `/pro/`는 200이고 앱 안내 문장 + 문 1개뿐(가격·창립가·사전 신청 폼·비교표·관련 스크립트 없음). 상세·목록·홈·조항 모음·읽는 법·주간·digest·영어·사이트맵·llms.txt·JSON-LD·메타설명에서 `/pro` 링크·가격 문구 0. `/terms/ /refund/ /privacy/`는 내용 그대로 200. 구독 폼·`/api/pro-request`·nginx·서버 기록·`scripts/pro-requests.ts`는 그대로.
- 옛 약속을 바꾼 이유: AC-26(가격 카드)·AC-27~28(사전 신청 입력)·AC-39~42·AC-86·AC-93(/pro 첫 화면)·AC-52(목록 /pro 입구)·AC-97(상세 링크 0)은 사용자 승인(11/24 16:08)으로 대체된다. 가격 문구 시험은 「가격이 없다」 시험으로 뒤집었다.
**비목표**: 웹 결제 · 앱 가격 · 데이터 다시 뽑기(`data/listings.json` 불변) · 공고 원본·판정 칸 합치기 · 공고별 앱 딥링크 · 서버 설정·배포(검수 통과 전 금지).
**UI 수용기준(토스)**: 첫 화면 과업 = 마감·자격 읽기 + 문 1(곁가지, 행 1줄 ListRow) + 하단 CTA 1. 새 상자·그림자 0, 간격 4배수, 눌림·호버 반응은 기존 `.row`.
**되돌리는 법**: `git revert`(가지 단위) 또는 직전 `dist` 재배포(`deploy/aws/deploy.sh`). 데이터·서버 기록 변경 0이라 되돌려도 손실 없음.
**변경 이력**: v1.15 2026-11-24 §33 추가.

## 34. 문 2회차 — 기준일을 빌드 날로 · 지난 공고 걷기 · 상세 순서 (v1.16, 2026-11-24 — 토스 UX 1회차 검수 58·61·58, 막힘 2 겹침)
**목적**: ① 데이터 기준일(`generatedAt` 11/22)로 「열림」을 판정해 11/24 빌드의 목록·홈 「마감 임박」 앞이 전부 「마감」이었다(첫 화면 낼 수 있는 공고 0건) ② 빌드 뒤 날이 지나도 큰 배지가 안 바뀌어 149쪽이 「D-day」로 남았다 ③ `.wrap`이 `main` 여백을 0으로 덮었다 ④ 앱 문이 자격보다 먼저, 홈은 타일·상세는 행·read/pro는 버튼으로 세 모양.
**용어**: 빌드 날 `buildDay()`(KST 오늘, 시험은 `GK_TODAY`로 주입) · 정리 기준일 `generatedAt`(글자·`/digest/` `/ai-ok/` `/solo/` 날짜 경로만) · 걷기 `data-row-deadline` · 문 `appDoor()`(§33).
**숫자 성공 조건**: 열린 상세 = 빌드 날 기준(약 1,731) 전부 문 1개 · 홈·목록 첫 화면(390×844) 열린 공고 ≥3행·「마감」 행 0 · 오늘을 주입해도 큰 배지 「D-day」가 지난 날짜면 0 · 사이트맵 주소 라이브 대비 소멸 0(빈 `/w/` `/t/` `/c/` `/digest/` 도 200) · 열린 상세 표본 200쪽(긴 제목·긴 인용 포함)에서 문 행 전체가 하단 CTA 위(좌표 100%) · walk 터치·PC 막힘 0.
- AC-131(기준일): `isOpen`·`dDay`·비슷한 공고 기준·홈 건수·목록·이번 주·digest·ai-ok·solo·캘린더 묶음은 `buildDay()`로 판정한다(순수 함수에 인자). 「정리 기준일」 글자와 위 세 날짜 경로는 `generatedAt` 그대로. 사이트맵은 열림이 줄어도 모든 `/w/` `/t/` `/c/` `/digest/` `/ai-ok/` `/solo/` 주소를 싣고, 비는 쪽은 「지금 접수 중인 공고가 없어요」+ 행동 한 줄.
- AC-132(날이 지난 뒤): 배지 스크립트가 큰 배지(lg) 예외 없이 지난 날짜면 「마감됐어요」, 상세 CTA는 「지금 낼 수 있는 공고 보기」로 바꾸고, 목록·홈 「마감 임박」(여유 40행 중 앞 10행)·비슷한 공고에서 지난 행을 감추며 건수·빈 상태를 다시 센다. 스크립트 본문은 한 곳(`DAY_SCRIPT`)이고 오늘을 주입해 시험한다.
- AC-133(여백): `main.wrap{padding-top:24px;padding-bottom:32px}`.
- AC-134(상세 순서): 제목·마감 → 「누가 낼 수 있나요」(인용 4줄 접고 「더 보기」) → 문 행 → 읽는 법 → 비슷한 공고 → 조항 판독. 문 행(보조문 한 줄)은 홈·상세·read가 한 부품이고(홈 타일 폐지), PC 안내는 문 행 바로 위. /pro는 이 화면의 유일한 행동이라 하단 CTA가 문이고 안내는 그 바로 위. /pro에 토스 그래픽 없음.
- AC-135(비슷한 공고): 같은 마감일에 작은 쪽 제목 낱말(3개 이상)의 75% 이상이 겹치면 같은 대회로 보고 하나만. 자기 자신과 같은 대회도 뺀다.
- AC-136(홈·목록): 홈은 건수 한 줄 → 마감 임박 행 → … , 주별 칩은 앞 4개만 보이고 나머지는 접힘(링크는 DOM 유지). 목록은 건수 줄 아래 태그 칩 ≤5(기존 `/t/` 링크).
- AC-137(read): 「더 해 볼 수 있어요」 묶음은 접힌 한 줄(`<details>`, 안의 폼·id 그대로).
- AC-138(/check): 단계는 `history.pushState`로 쌓여 뒤로가 한 단계씩, 결과에서 공고를 열고 뒤로 가면 결과·스크롤이 복원된다(`sessionStorage`).
- AC-139(표기): 화면 글자의 `\&`·`&amp;`는 표시할 때만 `&`로, 인용 끝이 접속어·쉼표·말줄임이면 표시할 때 마지막 문장 경계(없으면 그 꼬리만)에서 자른다. 데이터 파일은 불변.
- AC-140(집계): 같은 (IP·UA·날짜)에 `gk_test=1` 줄이 하나라도 있으면(ping은 Referer가 비어 표식이 안 잡힘) 그 사람·날 문 클릭을 모두 뺀다. `scripts/visits.ts`는 엣지 로그를 `gonggo-access*.log`(`.gz`는 zcat) 전부 읽는다.
- AC-140-1(날짜별 장부): 하루는 거르기 전 기록 파일의 첫 시각이 그날 0시 이전이고 끝 시각이 다음 날 0시 이후일 때만 「온종일」이다. 우리 블로그 글은 올린 날부터 0명이어도 글마다 칸에 0으로 적는다(`tests/visitLedger.test.ts`).
- 옛 약속을 바꾼 이유: AC-97·§33 홈 타일(AC-126 「홈도 같은 함수」는 유지, 모양만 행으로)·§32 상세 순서(문을 자격 뒤로)는 검수 1회차 3/3 겹침.
**비목표**: 약관·환불·개인정보 글 · 딥링크 · 새 서버 설정 · 데이터 재수집(`data/listings.json` 불변) · 배포.
**되돌리는 법**: `git revert`(커밋 단위).
**변경 이력**: v1.16 2026-11-24 §34 추가.

## 35. 문 3회차 — 목록 밀림 제거 · 마감 시각 · 약속 정리 (v1.17, 2026-11-24 — 2회차 검수 80·78·70, 막힘 1 겹침)
**목적**: ① `body.tt-on .row{padding-right:52px}`가 「맨 위로」가 뜰 때 목록 716줄을 다시 줄바꿈하고 `overflow-anchor:none`이 보정을 꺼서, 위로 올리면 최대 21건이 튀고 뒤로 가도 누른 공고를 잃었다 ② 「00:00 마감」 169쪽·오늘 이미 지난 시각이 D-day로 남았다 ③ 마감으로 바뀐 상세에 원문 길이 없다 ④ 목록 칩이 분류를 풀고 다른 목록으로 나간다 ⑤ 지킬 수 없는 약속(캘린더 「알아서」·메일 「주 1회」·앱 부제 「AI 사용 규정」)·조사 오류.
**숫자 성공 조건**: 목록 20,000px에서 60px 올릴 때 같은 공고 이동 60±2px, 누른 행이 뒤로 간 뒤 화면 안 · 시각이 지난 공고 0 D-day · 열린 상세 문 링크 100%·문 묶음이 390×844 하단 CTA 위 1,731/1,731 · 사이트맵 소멸 0 · 가격 grep 0 · walk 막힘 0.
- AC-141(밀림 0): `body.tt-on .row`·`.row`의 `padding-right` 전환·`overflow-anchor:none`이 CSS에 없다. 「맨 위로」 버튼은 글 위에 떠 있고 행 폭은 늘 같다.
- AC-142(마감 시각): 시각이 `00:00`이면 화면에 싣지 않고 「마감 시각은 원문에서 확인」(작은 글씨)만. 시각이 있는 공고는 오늘 마감이고 그 시각이 지났으면(KST, 빌드 때는 `GK_NOW=HH:MM`, 브라우저는 지금) 열림이 아니다 — `isOpen(l, today, nowHM)`·`badgeState(…, large, deadlineTime, nowHM)`·`DAY_SCRIPT`(`data-deadline-time`·`data-row-time`).
- AC-143(마감 화면 원문 길): 모든 상세에 「끝난 원문 공고 보기」 행이 있고, 열린 상세는 숨겨 두었다가(`data-closed-show`) 마감으로 바뀌면 `DAY_SCRIPT`가 보인다.
- AC-144(칩): 목록 칩은 분류를 유지한 채 그 자리에서 좁힌다(`CHIP_SCRIPT`: 행의 `data-tags`, 주소 `?t=<slug>`, 건수 다시 셈, 뒤로 복원). JS가 없으면 기존 `/t/` 링크. 이름 「대상으로 좁히기」.
- AC-145(상세 순서): 제목·마감 → 자격 → (실제로 찾은 조항이 있을 때만) 조항 → 앱 문+읽는 법 한 묶음 `rows`(같은 구분선·간격) → 비슷한 공고. 못 찾은 조항 줄은 숨긴다. 문 묶음이 하단 CTA 위에 100% 안 들어가면 문 묶음을 자격 바로 아래로. PC 안내는 앱 줄 부제 안.
- AC-146(약속): 앱 부제 「마감 임박 공고를 앱에서도 봐요」(AI 사용 규정 약속 없음). `/pro`는 「원문을 보고 정리했어요」, 앱에서 보는 것 3행(앱 SPEC AC-3·AC-4·AC-494로 확인한 것: 마감 임박순 목록·AI 사용 표시·내 조건 저장). 읽는 법 화면에 토스 3D 이모지 없음(토스 밖 사이트의 자산 논란 방지). 캘린더 문구는 「지금 정리된 공고의 마감이 들어와요, 새로 정리된 공고는 사이트를 갱신할 때 반영」, 메일 구독 문구는 「주 1회」 단정 대신 「운영자가 공고를 정리할 때 마감이 가까운 공고를 골라 보내요」(`sub-digest`는 초안만 출력하고 발송은 사람 손).
- AC-147(read 폼): 구독·조항 요청 버튼은 주 색, 빈칸 안내는 고정 CTA에 가리지 않게(`scroll-margin-bottom`).
- AC-148(조사): 「창업자이 낼 수 있는」류는 `domain/josa.ts` 한 곳(받침 따라 이/가·은/는)에서 만들고, 「제 사업이」는 「내 사업이」.
- AC-149(check·푸터): /check 결과 행은 목록 행 부품과 같은 모양, PC 푸터 링크가 고정 CTA에 가리지 않는다.
- 옛 약속을 바꾼 이유: §34 AC-131의 「상세 CTA 마감 전환」은 유지하되 원문 길이 사라지던 것(검수 r4)을 3/3 중 2명 지적으로 고침. 3D 이모지(§30)는 토스 밖 자산 판단(11/24 사용자 지시)으로 뺌.
**비목표**: 약관·환불·개인정보 글 · 딥링크 · 서버 · 데이터 재수집 · 배포.
**되돌리는 법**: `git revert`(커밋 단위).
**변경 이력**: v1.17 2026-11-24 §35 추가.

## 36. 문 4회차 — 시각 없음·자격 줄·겹침·칩 0건 (v1.18, 2026-11-24 — 3회차 검수 81·82·83, 막힘 0, 구조는 그대로)
**목적**: 마지막 다듬기. 새 디자인 0, 구조 변경 0.
**숫자 성공 조건**: 시험 전부 · 사이트맵 소멸 0 · 열린 상세 링크 100% · 문 위치 전수 여유 ≥10px · 가격 0 · walk 막힘 0 · PC 1280 고정 바와 글 겹침 0.
- AC-150(시각 없음): `deadlineTime`이 `00:00`이면 시각 없음 — 그날 23:59까지 열림(`deadlineTimeOf()` 한 함수를 빌드·`DAY_SCRIPT`·칩·목록이 같이 쓴다). 표시 안내(「마감 시각은 원문에서 확인」)는 §35 그대로.
- AC-151(자격): 자격 인용은 표시할 때만 `1)`·`①`·`-`·`●○■`·`*` 앞에서 줄을 나누고 `**`를 지운다(`quoteLines()`). 자격 문장이 없는데 찾은 ELIGIBILITY 조항이 있으면 그 문장이 자격 자리에 온다(`eligibilityText()`). 문장도 칩도 없으면 「원문에서 자격을 확인해 주세요」 한 줄(칩만 있어도 같은 한 줄). 제목 태그·메타는 바꾸지 않는다.
- AC-152(고정 바): PC 1280에서 고정 바(안내 포함)와 본문 글이 겹치지 않는다 — 안내가 있는 바는 불투명 배경, 본문 아래 여백 확보.
- AC-153(여백·선): 칩으로 걸러 첫 보이는 행 위의 선을 지우고(`data-top`, 스크립트가 첫 보이는 행에 표시), 제목 → 행 간격은 `h2 + .rows` 0으로 통일.
- AC-154(홈): 캘린더 구독 주소 줄은 접고 버튼만. 주별 칩은 앞 4개 보임, 다음 4개는 접힘 안에서 연도와 함께, 나머지는 한 겹 더 접힌 안에 DOM 링크 유지. 마감 임박 끝에 「마감 임박 전체 보기」 행(이번 주 마감 목록).
- AC-155(read): 마감이면 비슷한 공고를 읽는 법 본문 뒤로. 폼을 열어도 제목 줄이 남고 다시 누르면 접히며, 폼이 열려 있는 동안 고정 CTA를 감춰 채운 파란 버튼은 하나, 초점 테두리는 파랑.
- AC-156(칩 0건): 칩에 건수, 걸러서 0건이면 「필터 풀고 N건 보기」 버튼(「지금 접수 중인 공고가 없어요」는 진짜 빈 목록일 때만).
- AC-157(중복): 목록(분류·대상·주·상시)에서 제목·마감이 같은 공고는 한 줄로(건수 반영). 상세 주소는 그대로. 단, 둘 다 기업마당 글이고 글 번호(pblancId)가 다르면 둘 다 남긴다 — 같은 사업을 수행기관마다 따로 받는 글이다(12/26 청년일자리도약장려금 스탭스·국제커리어). 기업마당 수정·재공고 겹침은 merge-same과 일찍 닫힘이 맡는다.
- AC-158(글): 건수는 「건」으로 통일(check 결과 포함). `/pro`의 AI 표시 줄은 이득 문장. /check 결과의 「다시 고르기」와 「이전」은 하나(「이전」)만.
**비목표**: 새 디자인 · 구조 변경 · 데이터 재수집 · 제목 태그 변경 · 배포.
**되돌리는 법**: `git revert`(커밋 단위).
**변경 이력**: v1.18 2026-11-24 §36 추가.

## 37. 문 5회차 — 최소 화면 (v1.19, 2026-11-24 — 4회차 검수 82·83·83, 막힘 0 · 더하지 않고 뺀다)
**목적**: 85 미달의 3/3 겹침은 ① 건수가 화면마다 다름(홈 1,727·1,707, 716↔697 …) ② 자격 없는 상세 42%가 빈 문장 ③ 홈·/pro 과업 과다 ④ 바닥글 GitHub 링크. 새 부품 0, 빼기 우선.
**숫자 성공 조건**: 홈 총수 = 분류 목록 건수의 합 = 자격 찾기 전체 수(빌드 직후, 오늘 +2일 주입 브라우저에서도 차이 0) · 시험 전부 · 사이트맵 소멸 0 · 열린 상세 링크 100% · 문 위치 전수 여유 ≥10px · PC 겹침 0 · 스크롤 밀림 0 · 가격 0 · walk 막힘 0.
- AC-159(건수 한 함수): 공개 목록 `listings` = 열린 공고(`isOpen`)에서 제목·마감이 같은 공고를 한 줄로 합친 것(`dedupeSameTitle`) 한 곳. 홈 총수·목록·자격 찾기(`/checker.json`)·색인이 모두 이것을 쓴다. 낡을 수 있는 숫자(분류 타일·대상 칩·이번 주 행·주별 칩·칩 건수)는 화면에서 뺀다. 홈 총수와 목록 건수는 `DAY_SCRIPT`가 오늘 기준으로 다시 센다. 0건 칩은 숨긴다.
- AC-160(자격): 자격 문장이 없고 칩도 없으면 「누가 낼 수 있나요?」 절 전체를 뺀다. 칩만 있으면 제목+칩만. 「원문에서 자격을 확인해 주세요」 문장은 없다.
- AC-161(홈): 총수 → 마감 임박 5행(+ 전체 보기) → 문 → 분류 → 대상. 캘린더 구독·주별 칩은 홈에서 빼고 `/week/`의 접힘으로 옮긴다(링크·사이트맵 유지).
- AC-162(/pro): 제목 + 한 문장 + PC 안내 한 줄(제목 아래) + 「접수 중인 공고 보기」 행 하나 + 하단 CTA. 앱 설명 3행은 뺀다.
- AC-163(바닥글): 「정정 요청」은 GitHub이 아니라 바닥글에 있는 문의 메일(`mailto:`, 제목에 이 페이지 경로), 터치 높이 44px.
- AC-164(check): 「이전」은 보조 글자 버튼, 건수는 쉼표(「1,260건」), 「N건은 숨겼어요」 문장 없음, 선택 모양은 목록 칩(`.chip.on`)과 같은 채움.
- AC-165(read): 돌아가기에 왼쪽 화살표, 「·」로 이은 줄은 줄마다 나눈다(위치 유지는 `history.back`).
- AC-166(표시): 제목 꼬리 「 분야 : …」·머리 「(은혜준비)」류는 표시할 때만 뗀다(`displayTitle`; title 태그·구조화 데이터·URL 그대로). 목록 행에 마감 시각이 있으면 시각. 상세 D-day 글자는 20px. 「마감 시각은 원문에서 확인」 문구는 뺀다. 마감 상세 날짜에도 「마감」.
- AC-167(비슷한 공고): 같은 분야(같은 분류, 주제어가 있으면 겹치는 것)만, 마감 가까운 순. 분야가 안 맞으면 줄이지 않고 비운다(절 숨김).
**비목표**: 새 디자인 · 약관·환불·개인정보 글 · 딥링크 · 데이터 재수집 · 배포.
**되돌리는 법**: `git revert`(커밋 단위).
**변경 이력**: v1.19 2026-11-24 §37 추가.

## 38. 데이터 재배포에서 날짜 주소 소멸 0 (v1.20, 2026-11-25 — 볼트 `projects/공고콕-앱인토스-2026/운영루프` 11/25 회차)
**목적**: 데이터를 다시 만들 때마다 `/digest/` `/ai-ok/` `/solo/`의 전 회차 날짜 주소가 404가 되던 결함을 없앤다. 화면 변경 0.
**숫자 성공 조건**: 라이브 사이트맵 주소 중 배포 뒤 404 = 0 · 시험 전부.
- AC-168: `publishedDates(지난 날짜들, 전 정리 기준일, 새 정리 기준일)`은 중복 없이 새 날짜를 뺀 목록을 낸다(`data/digest-dates.json`, `npm run export`가 갱신). 세 경로는 새 날짜와 지난 날짜 모두 200이고, 지난 날짜 쪽의 canonical은 새 날짜 주소다. 사이트맵은 새 날짜만 싣는다.
- AC-169: 시각이 지난 오늘 마감 시험은 `00:00`(시각 없음, §36 AC-150)을 표본에서 뺀다 — `deadlineTimeOf()` 사용.
**되돌리는 법**: `git revert`.

## 39. 보강 인용 관문 — 답이 아닌 줄·덧붙은 조건을 버린다 (v1.21, 2026-11-25)
**목적**: §27 원문 받기 재실행(225건 대상 · 184건 채움)에서 나온 「답이 아닌 인용」과 「거짓 누구나」를 공개 전에 버린다. 화면 변경 0, 인용은 줄기만 한다.
**숫자 성공 조건**: 버림 규칙에 걸린 인용의 공개 0 · 공개 상세 소멸 0 · 시험 전부.
- AC-170: Given 보강 인용이 다른 곳을 가리키기만 하거나(「공모요강 확인」「아래 사항에 모두 해당」「다음에 해당하는 자」) 값이 없다고 말하면(「명시되어 있지 않음」) When `isFillAnswer` Then false.
- AC-171: Given thinkcontest 인용이 정해진 대상 낱말(어린이·초등학생·…·일반인·제한 없음) 밖의 글자를 덧붙이면(예: 「제한 없음 부산시민대상」) Then false — 자격 해석이 덧붙은 조건을 놓쳐 `open=true`가 되기 때문. 낱말만이면 true.
- AC-172: 거름은 `readFill` 한 곳(옛 줄·새 줄 모두). 원본 `data/fill.jsonl`은 지우지 않는다.
**비목표**: 새 사이트 · 자격 해석기(eligibility.ts) 변경 · 배포.
**되돌리는 법**: `git revert`.

## 40. 보강 인용 unstop 추가 — 공개 API의 자격 칸 (v1.22, 2026-11-27)
**목적**: 열린 공고 자격 빈칸 1위가 unstop(11/27 열린 빈칸 205건)인데 §27은 「앱 셸·자유 본문」이라 비목표로 뺐다. 11/27 실측: 상세 화면이 읽는 공개 API `https://unstop.com/api/public/competition/<id>`가 JSON으로 자격 칸(`data.competition.filters[]` 중 `type:"eligible"`의 `name`, 예 「Undergraduate」「School Students」「All」)을 준다 — 자유 본문 대신 이 정해진 칸만 쓴다. 표본 10/10에 칸 있음. 화면 변경 0.
**용어**: 받기 주소 `fillFetchUrl(site, url)`(unstop은 url 끝 숫자 id → API 주소, 나머지 4곳은 url 그대로) · unstop 자격 칸 = eligible filter.
**숫자 성공 조건**: 열린 unstop 빈칸 205건 중 채움 ≥ 150 · 인용은 받은 JSON의 칸 값만(표본 20/20 칸 값과 같음) · 공개 상세 소멸 0 · 시험 전부.
- AC-173: Given unstop url(`…-1793392`) When `fillSiteOf`·`fillFetchUrl` Then `unstop`·`https://unstop.com/api/public/competition/1793392`. 끝 숫자가 없으면 `fillFetchUrl`은 null. 4곳은 url 그대로.
- AC-174: Given API JSON 글자 When `extractFillQuote('unstop', json)` Then eligible 칸 이름을 원래 순서로 「, 」로 이은 앞에 `Eligibility: `를 붙인다(중복 이름 1번). 칸이 없거나 JSON이 깨지면 null. 자유 본문(`details`)은 읽지 않는다.
- AC-175: 도메인 추출기는 글자 → 문자열|null(I/O 모름, §27 AC-96 그대로). 거름은 `readFill` 한 곳(§39 AC-172 그대로).
**비목표**: unstop 자유 본문 · allforyoung · 자격 해석기(eligibility.ts) 변경 · 화면 변경 · 배포(검수 3인 또는 사용자 허락이 열쇠, §39와 같음).
**되돌리는 법**: `git revert` · `data/fill.jsonl`에서 `site:"unstop"` 줄 제거.

## 41. 보강 인용 wevity 추가 — 상세의 「응모대상」 칸 (v1.23, 2026-11-27)
**목적**: unstop 보강(§40) 뒤 열린 공고 자격 빈칸 1위가 wevity(11/27 사본 열린 빈칸 66/413)인데 §27 대상 4곳에 없었다. 11/27 실측: 상세 서버 렌더에 `<li><span class="tit">응모대상</span> 값 </li>` 칸이 있고, 값은 사이트의 정해진 낱말(제한없음·일반인·대학생·청소년·어린이·기타)을 「, 」로 이은 것 — 표본 10/10(시드 20261127)에 칸 있음, robots.txt `Allow:/`. 화면 변경 0.
**용어**: wevity 응모대상 칸 = 상세 `.tit` 「응모대상」 li의 값.
**숫자 성공 조건**: 열린 wevity 빈칸 66건 중 채움 ≥ 50 · 인용은 받은 원문 칸 값 그대로(표본 20/20) · 정해진 낱말 밖 글자가 섞인 인용 공개 0 · 공개 상세 소멸 0 · 시험 전부.
- AC-176: Given wevity url(`https://www.wevity.com/?c=find&…&ix=111756`) When `fillSiteOf`·`fillFetchUrl` Then `wevity`·url 그대로.
- AC-177: Given 상세 마크업 When `extractFillQuote('wevity', html)` Then 「응모대상」 칸의 글자(태그 뺀 한 줄). 칸이 없으면 null. 같은 낱말이 페이지 왼쪽 분류 메뉴(`<h4 class="cat-tit">응모대상</h4>`, 이벤트 분류)에도 있으므로 `.tit` span 칸만 읽는다.
- AC-178: Given wevity 인용 When `isFillAnswer('wevity', q)` Then 정해진 낱말 6개와 쉼표·공백만으로 되어 있고 「기타」 하나만이 아닐 때만 true. 「기타」는 대상 그룹을 더하는 분류라(제한을 걸지 않음) 다른 낱말과 함께면 통과.
**비목표**: wevity 본문(상세 요강 글) · allforyoung · 자격 해석기(eligibility.ts) 변경 · 화면 변경 · 배포(검수 3인 또는 사용자 허락이 열쇠, §39와 같음).
**되돌리는 법**: `git revert` · `data/fill.jsonl`에서 `site:"wevity"` 줄 제거.
**변경 이력**: v1.23 2026-11-27 §41 추가.

## 42. 웹 입구 UX 검수 반영 — 포트폴리오 화면 TDS 정렬·홈 순서·상세 자격 중복 (v1.24, 2026-12-01)
**목적**: 11/29 c99d477(포트폴리오 화면 3종·홈 진입 블록)이 검수 없이 들어가 12/01 독립 검수 3인 51·55·48점(막힘 0)이 났다. 공통 지적 — 홈 포트폴리오 회색 카드 3장이 「마감 임박」을 첫 화면 58~60% 지점으로 밀어냄 · 포트폴리오 화면이 메인 부품(.row·.chip·.btn)을 안 쓰고 상자 3겹·호버/눌림 0·하단 고정 CTA 없음 · 복사 대체 칸이 페이지 맨 아래에 열려 1,600~1,870px 튐 · 「아래는 가상 예시예요」 방향 오류 · 상세 자격 칩과 인용이 같은 낱말로 겹침.
**용어**: 진입 행 = 홈 `.rows` 안 `.row` 한 줄 · 이어갈 공고 행 = 트랙 화면 `.rows > .row`(제목·주최·마감).
**숫자 성공 조건**: 390×844 홈 첫 화면에 마감 임박 결과 ≥4건 · 포트폴리오 화면 상자 겹 ≤1 · 트랙 화면 하단 고정 CTA 1개 · 독립 검수 3인 각 ≥80·평균 ≥85·막힘 0 · 시험 전부.
- AC-179(홈): `pf-home`·`.pf-entries` 카드 블록 없음. 포트폴리오 진입은 「마감 임박」 절 뒤 `.rows` 안 `.row` 1줄(`href="/portfolio/"`). 홈은 portfolio.css를 싣지 않는다.
- AC-180(허브): `renderPortfolio('web')`는 트랙 3개를 `.rows > a.row`로 그린다(`/portfolio/<track>/`, 제목=label, 부제=audience). 위치 줄 `nav.crumb`(홈) 1개.
- AC-181(트랙): 위치 줄 `홈 › 포트폴리오 준비`. 역할 선택은 메인 `.chip`(선택 `.on`+`aria-current`). 예시 바깥 테두리 상자·`pf-sample` 회색 상자 없음(작성 예시는 왼쪽 줄 인용). 이어갈 공고는 `.rows > a.row`(상세가 있으면 `/g/<slug>/`, 없으면 원문 새 창) — 카드 안 밑줄 링크·공고별 보내기 버튼 없음. 안내 문구는 「위 예시는 가상이에요」로 시작. 토스 링크 문구는 메인 문(`appDoor().label`)과 같다.
- AC-182(트랙 CTA): 하단 고정 CTA 「작성 양식 복사하기」 1개(`data-pf-template`), 예시 안 양식 복사 버튼 없음. JS 없을 때 CTA는 첫 예시로 이동. 직접 복사 칸은 각 예시 안 행동 줄 바로 아래(`[data-pf-copy-fallback]`가 예시 안).
- AC-183(트랙 선택): 해시가 없으면 첫 예시를 선택한 것으로 본다(`selectedExampleId(track, hash)` — 해시가 그 트랙 예시 id면 그 id, 아니면 첫 id).
- AC-184(상세 자격): `quoteAddsInfo(quote, tags)` — 인용을 쉼표·가운뎃점·공백으로 쪼갠 낱말이 모두 태그에 있으면 false(인용 숨김). 자격 인용·태그가 모두 없을 때 절 전체를 빼는 §37 AC-160은 그대로(12/01 대안 「자격 못 찾음 줄」은 AC-160과 충돌해 버림).
- AC-185(그래픽): 웹은 토스 밖 사이트라 static.toss.im 3D 이모지를 쓰지 않는다(AC-146·11/24 사용자 지시 유지). 허브·트랙 머리와 빈 상태에 시스템 이모지 글리프 1개(40px, `aria-hidden`).
**비목표**: 목록 전체 화면 필터 페이지 · 앱(R2) 화면 · 포트폴리오 문안 내용 변경(안내 문구 방향만) · 계측 경로 변경.
**되돌리는 법**: `git revert`.
**변경 이력**: v1.24 2026-12-01 §42 추가.

## 43. 목록 전체 화면 필터·같은 입구 1개·홈 분류 행 (v1.25, 2026-12-01)
**목적**: §42 반영 뒤 검수 2회차(73·69·73, 막힘 0) 공통 지적 — 581건 분류 목록에 필터 페이지 없음(칩 ≤5뿐) · 상단 「내가 낼 수 있나요?」와 하단 CTA가 같은 /check/ · 홈 분류 회색 타일 6칸 · 캘린더 구독 상자 겹 · 1인 목록이 11월에 묶여 12월 빌드에서 0건.
**용어**: 필터 상태 = 대상 slug 여러 개(OR)·마감 기간(7·30일) · 주소 `?t=a,b&d=7` · 필터 페이지 `/c/<분류>/filter/`.
**숫자 성공 조건**: 분류 목록 → 필터 페이지 → 「N건 보기」 → 같은 조건 목록 왕복 막힘 0 · 독립 검수 3인 각 ≥80·평균 ≥85·막힘 0 · 시험 전부.
- AC-186: `parseFilter`·`filterQuery` 왕복, 모르는 값은 버림, `activeCount` = 대상 수 + 기간 1.
- AC-187: `matches` — 대상은 하나라도 맞으면(OR), 기간은 오늘~N일(마감일 없음은 기간 필터에서 제외).
- AC-188: `toggleTag` — 칩은 그 대상을 켜고 끈다(여러 개).
- AC-189: 칩 스크립트(`CHIP_SCRIPT`)는 AC-186~188과 같은 규칙으로 행을 거르고, `[data-filter-link]` href에 같은 조건, `[data-filter-badge]`에 적용 수(0이면 숨김).
- AC-190: 칩이 있는 분류 목록 머리에 「필터」 아이콘 링크 1개 → `/c/<분류>/filter/`(noindex). 필터 페이지 = 대상 칩(여러 개)·마감 라디오·초기화·하단 고정 「N건 보기」(목록 주소+조건, 0건이면 「맞는 공고가 없어요」 비활성).
- AC-191: 하단 CTA가 /check/인 화면과 /check/ 자신에서는 상단 「내가 낼 수 있나요?」를 숨긴다(상세 등 다른 CTA 화면은 유지).
- AC-192: 홈 「분류별로 보기」는 `.rows > a.row`(타일 없음). 캘린더 구독은 회색 상자 대신 구분선 절(`.cal-sub`).
- AC-193: 1인 목록 달은 빌드 날의 달이다(§128 AC-128-4), 화면 글자는 `soloMonthLabel(today)`.
**비목표**: 정렬 바꾸기 · 분류 재판정(서포터즈가 공모전으로 들어간 데이터) · 상금 필터(상금 문구 302/3,614건뿐) · 앱(R2).
**되돌리는 법**: `git revert`.
**변경 이력**: v1.25 2026-12-01 §43 추가.

## 44. 검수 3회차 반영 — 목록 머리 정리·필터 상태 유지·상세 보강 (v1.26, 2026-12-01)
**목적**: 3회차(68·76·83, 막힘 0) 공통 지적 — 캘린더 구독이 716행 뒤(약 80화면)에 묻힘 · 목록 끝에 소속 없는 설명 문장 · 목록 하단 CTA(/check/)가 목록 과업과 무관하고 상단 링크가 화면마다 있다 없다 함 · 필터 적용 뒤 뒤로 가면 필터 화면이 처음 상태 · 적용 조건이 배지 숫자로만 보임 · 필터 칩과 CTA 사이 면책 글 · 칩 높이 37px · 상세가 포트폴리오 행보다 얇음 · 「누구나」 칩과 「제한없음」 인용 겹침.
**숫자 성공 조건**: 독립 검수 3인 각 ≥80·평균 ≥85·막힘 0 · 시험 전부.
- AC-194: 필터 화면은 고를 때마다 고른 값을 세션 저장소(`gk-filter:<경로>`)에 둔다 — 「N건 보기」 뒤 뒤로 오면 고른 값 그대로(주소를 바꾸면 칩 누름이 화면 이동으로 잡혀 replaceState는 버림). 주소에 조건이 오면 주소가 우선.
- AC-195: 분류 목록은 하단 CTA 없음(주 행동 = 좁혀 보기, /check/는 상단 링크) · 설명 문장은 제목 아래 · 캘린더 구독은 머리 「구독」 아이콘 → `/c/<분류>/cal/`(noindex), 목록 끝 구독 절 없음. 다른 목록(/t/·/w/ 등)은 그대로.
- AC-196: 적용한 조건을 목록 머리에 글자로(「적용한 조건 · 대학생 · 7일 안에 마감」) + 초기화.
- AC-197: 필터 화면은 꼬리말 없음(`bare`).
- AC-198: `.chip` 최소 높이 44px(목록·필터·상세 같은 칩).
- AC-199: `quoteAddsInfo` — 태그 「누구나」가 있으면 「제한없음」·「제한 없음」·「일반인」·「전국민」은 같은 뜻으로 본다.
- AC-200: 포트폴리오 화면이 정리한 공고(`OPPORTUNITIES`)의 상세에는 「원문에서 정리한 내용」(참가 대상·만들 결과물·제출 전 확인)을 싣는다(열린 공고만).
**비목표**: 상세 순서(§33·AC-134) 변경 · 데이터 분류 재판정 · 마감 임박 목록 분류 거르기.
**되돌리는 법**: `git revert`.
**변경 이력**: v1.26 2026-12-01 §44 추가.

## 45. 검수 4회차 반영 — 상세 순서·비슷한 공고·구독 화면 (v1.27, 2026-12-01)
**목적**: 4회차(81·73·70, 막힘 0) 공통 지적 — 상세 핵심 정보 바로 아래 토스 홍보 행(3인) · 「비슷한 공고」가 대상과 무관한 마감순(KPR PR 상세에 동화 공모전) · 구독 화면 제목 중복·그래픽 없음·주 버튼 없음·돌아가는 길 없음 · 하단 고정 버튼 뒤로 본문 비침 · 복사 대체 칸이 하단 버튼에 가림 · 목록 머리 아이콘 2개 나란히.
**숫자 성공 조건**: 독립 검수 3인 각 ≥80·평균 ≥85·막힘 0 · 시험 전부.
- AC-201: `related` — 같은 분류(주제어가 있으면 겹치는 것) 안에서 대상 태그가 하나라도 겹치는 공고를 먼저, 그다음 마감순.
- AC-202: 열린 상세 순서 = 제목 → 마감 → 누가 낼 수 있나요 → (원문에서 정리한 내용) → 조항 → 비슷한 공고 → 문(토스)+읽는 법. §33·§35의 「문이 비슷한 공고보다 위」를 바꾼다(마감 상세는 원래도 비슷한 공고가 위).
- AC-203: 구독 화면 = 그래픽 글리프 1개 · 제목 1번(구독 절 소제목 생략) · 주 행동은 하단 고정 CTA 「구글 캘린더로 구독하기」(본문 btn primary 0 — §18 AC-62 유지), 애플·아웃룩은 보조 버튼 · 「목록으로 돌아가기」 행.
- AC-204: 복사 대체 칸은 화면 가운데로 스크롤(하단 CTA에 가리지 않게) · 하단 CTA 배경 불투명 구간 82%.
- AC-205: 목록 머리 구독은 아이콘 없는 글자 버튼(아이콘 두 개 나란히 금지).
**비목표**: D-day 배지 색 단계(DAY_SCRIPT와 도메인 badgeState를 같이 바꿔야 함 — 다음 SPEC) · 데이터 분류 재판정 · 읽는 법 행 대상 좁히기.
**되돌리는 법**: `git revert`.
**변경 이력**: v1.27 2026-12-01 §45 추가.

## 46. 검수 5회차 반영 — 필터 뒤로 한 번·SVG 그래픽·상단 링크 통일 (v1.28, 2026-12-01)
**목적**: 5회차(85·83·82, 막힘 0 · 평균 83.3) 공통 지적 — 필터 결과에서 뒤로 두 번 · OS 이모지가 기기마다 달라 달력에 「JUL 17」 · 「구독 주소 직접 복사」가 복사가 아니라 펼치기 · 상세 정리 표 이름표 정렬 · 상단 링크가 홈에만 없음 · 포트폴리오 칩 색이 목록과 다름 · 위치 줄·로고 터치 영역 16·29px.
**숫자 성공 조건**: 독립 검수 3인 각 ≥80·평균 ≥85·막힘 0 · 시험 전부.
- AC-206: 포트폴리오·구독 화면 그래픽은 레포 안 SVG(글자 없음, 40px, 파란 선).
- AC-207: 필터 화면에 목록에서 들어왔으면(같은 출처 referrer 경로 = 목록) 「N건 보기」는 조건을 `sessionStorage gk-apply:<목록 경로>`에 두고 `history.back()` — 목록은 pageshow·처음 실행 때 받아 주소를 replaceState로 바꾸고 적용·지운다. 바로 연 필터는 보통 링크(walk의 「뒤로 = 앞 화면」 유지).
- AC-208: 상단 「내가 낼 수 있나요?」는 /check/ 자신 말고 모든 화면(§43 AC-191 대체 — 4·5회차 「화면마다 있다 없다」 지적이 2회차 「중복」 지적보다 뒤의 실측).
- AC-209: 위치 줄 링크·로고 최소 높이 44px.
- AC-210: 구독 주소 펼침은 「구독 주소 보기」. 상세 정리 표는 이름표 위·내용 아래(`.sum-facts`). 포트폴리오 역할 칩은 목록과 같은 `.chip.gray`.
**비목표**: D-day 배지 색 단계 · 데이터 분류 재판정 · 영어 공고 한국어 요약.
**되돌리는 법**: `git revert`.
**변경 이력**: v1.28 2026-12-01 §46 추가.

## 47. 검수 6회차 반영 — 목록 머리 압축·주소 복사·행 호버·배지 3단·데이터 정합 (v1.29, 2026-12-01)
**목적**: 6회차(84·82·80, 막힘 0 · 평균 82.0) 공통 지적 — 조건 적용 시 첫 결과가 화면 47% 지점(위치 줄 「홈」 한 단어·설명·조건 줄이 따로 쌓임) · 「캘린더 구독」 글자만·「필터」 아이콘+글자로 짝이 안 맞음 · 구독 주소가 문장 속 평문(복사 버튼 없음) · 양식 복사 성공 피드백 없음 · PC 행 호버에 배경 반응 없음 · 「저장 해제」 테두리형과 「팀원에게 보내기」 채움형 짝 깨짐 · 복사 대체 상자 주황 포커스 테두리 · 상세 조항 접힘 행이 회색 글자이고 제목(「조항 판독 — AI 사용·중복 수혜·팀 구성」)과 펼친 내용이 다름 · 필터 제목 물음표 불일치 · D-day 배지 2단(빨강/파랑) · 필터 결과에서 뒤로 = 필터 화면(검수자는 `…/index.html` 주소로 들어와 referrer 경로가 목록 경로와 달랐다) · 필터 화면에 뒤로 수단 없음 · 홈·대상 목록의 하단 CTA(/check/)와 상단 링크가 같은 곳 두 입구 · 데이터 — 공모전 분류에 서포터즈·기자단·이벤트 74건, 홈 마감 임박 상위가 자격 태그 없는 농업 지원사업, 제목 「(~11/30)」인데 마감 12/1.
**용어**: 머리 설명 칸 = 목록 제목 아래 한 줄(조건이 없으면 분류 설명, 조건이 있으면 적용한 조건 + 초기화) · 일반 대상 = 자격 태그 대학생·청년·누구나 중 하나 이상 · 제목 마감 = 제목 안 「(~M/D…)」 괄호의 날짜.
**숫자 성공 조건**: 390×844에서 분류 목록 첫 결과 시작 ≤40%(조건 2개 적용 상태) · 홈 마감 임박 첫 5건 모두 일반 대상 · 공개 공모전 분류에 서포터즈·기자단·홍보대사·앰배서더·체험단 제목 0건 · 독립 검수 3인 각 ≥80·평균 ≥85·막힘 0 · 시험 전부.
- AC-211(목록 머리): 위치 줄은 `홈 › <목록 이름>`(현재 화면은 링크 아닌 글자, `aria-current="page"`) — 분류·대상·주 목록 모두. 머리 설명 칸 하나(`[data-head-lead]` 분류 설명 ↔ `[data-filter-applied]` 적용 조건, 조건이 있으면 설명을 숨기고 같은 자리에 조건). 목록 시작 여백 8px.
- AC-212(머리 버튼): 「캘린더 구독」·「필터」는 같은 모양 버튼(`.flt-btn`, 24px 선 아이콘 + 글자). §45 AC-205의 「아이콘 두 개 나란히 금지」는 **글자 없는 아이콘 버튼**에만 적용한다.
- AC-213(구독 주소): 구독 주소는 펼침이 아니라 따로 한 줄(`[data-cal-addr]`, 말줄임 없이 전체 선택 가능한 읽기 전용 칸) + 「주소 복사」 버튼(`[data-copy-addr]`) — 성공하면 버튼 글자 「복사했어요」(1.5초)와 상태 줄 「주소를 복사했어요…」, 막히면 칸을 선택하고 「자동 복사가 막혔어요…」. 구독 화면의 애플·아웃룩은 버튼이 아니라 행(`.row`, 주 행동 하단 CTA와 굵기 경쟁 없음).
- AC-214(양식 복사 피드백): 「작성 양식 복사하기」가 성공하면 CTA 글자가 1.5초 「복사했어요」로 바뀐다(상태 줄 문장은 그대로).
- AC-215(행 호버): `(hover:hover)`에서 `.row:hover`는 행 배경이 바뀐다 — 음수 margin·box-shadow 없이 `outline`(행 둘레 8px, 둥근 모서리)으로 칠한다. 눌림도 같은 색.
- AC-216(트랙 버튼): 저장 버튼은 저장 뒤에도 「팀원에게 보내기」와 같은 `btn secondary` 모양(테두리형 금지), 글자 「저장했어요」 + 체크 아이콘, `aria-pressed="true"`. 복사 대체 칸 포커스 테두리는 브랜드 파랑. 트랙 본문 끝은 하단 CTA 높이만큼 비운다. 전역 `scroll-padding-top` = 상단바 높이.
- AC-217(필터 뒤로): 목록에서 들어왔는지 판단할 때 referrer 경로의 끝 `index.html`은 뗀다. 필터 화면 머리에 뒤로 버튼(`[data-back]`, 44px, 목록에서 들어왔으면 `history.back()`). 필터 대상 제목은 「누가 낼 수 있나요?」(상세와 같은 물음표).
- AC-218(조항 접힘): 상세 접힘 제목 = `clauseFoldTitle(clauses)` — 「지원 전에 확인할 규정 · 」 + 펼쳤을 때 실제로 나오는 항목 이름(AI 사용 + 인용된 조항 이름, 중복·자격 빼고 최대 3개). 「판독」 없음. 접힘 제목 글자색 = 본문색. AI 사용 줄에도 이름표(`.ck` 「AI 사용」).
- AC-219(배지 3단): `badgeState` → `tone` = 'closed'(지남)·'urgent'(D-day·D-1, 빨강)·'warn'(D-2~D-7, 주황)·'normal'(그 뒤, 파랑). `soon` = urgent. DAY_SCRIPT도 같은 경계로 `.soon`·`.warn` 클래스를 단다. 상세 큰 배지도 같은 규칙.
- AC-220(데이터 정합 — 내보내기에서 데이터 파일에 쓰기 전 한 곳 `refineListing`, 화면·피드·시험이 같은 값): ① 분류가 공모전인데 제목에 서포터즈·기자단·홍보단·홍보대사·앰배서더·체험단·멘티 모집이 있으면 대외활동, 이벤트·EVENT·댓글·구독·팔로우·인증·설문이 있고 공모·경진·대회·경연·어워드·챌린지·해커톤이 없으면 대외활동. ② 제목 마감이 마감일보다 1~7일 이르면 마감일을 제목 마감으로 당긴다(이른 쪽 = 놓치지 않는 쪽). 표시 제목에서 「(~M/D…)」 괄호는 뗀다(`displayTitle`). ③ 홈 마감 임박은 일반 대상 공고만(`isGeneralAudience`), 「마감 임박 전체 보기」 목록은 전부.
- AC-221(같은 곳 두 입구): 홈 하단 CTA = 「마감 임박 공고 모두 보기」(이번 주 목록), 홈 본문 「마감 임박 전체 보기」 행은 없앤다. 목록 화면(IndexPage)은 하단 /check/ CTA 없음(상단 링크가 맡음).
**비목표**: 영어 공고 한국어 요약 · 목록 나눠 싣기(더 보기) · 면책 접기 · 원문 인용 띄어쓰기 정규화 · 앱(R2).
**되돌리는 법**: `git revert`.
**변경 이력**: v1.29 2026-12-01 §47 추가.

## 48. 검수 7회차 반영 — 규정 줄 라벨·필터 머리 한 겹·홈 CTA 도착 일치·짧은 화면 꼬리말 (v1.30, 2026-12-01)
**목적**: 7회차(83·80·82, 막힘 0 · 평균 81.7, 직전 82.0보다 −0.3) — 깎인 곳은 §47이 새로 넣은 두 곳: 상세 규정 줄 「AI 사용AI(챗GPT)로…」 라벨 붙음(3인 1순위) · 필터 머리 위치 줄+뒤로+제목 세 겹(3인). 그 밖 — 홈 「마감 임박 공고 모두 보기」 도착 목록 첫 행이 농업 지원사업(홈 5건과 다른 목록) · 짧은 화면(구독·허브)에서 면책 꼬리말이 하단 CTA 뒤로 반쯤 비침 · PC 상단바·푸터 링크 호버 반응 없음 · 자격 인용에 원문 글머리 「■」 · 「공고 읽는 법 4칸 — 니즈·평가 전략…」 내부 용어 · 원문에서 AI 규정을 못 찾았다는 문장을 앞세움.
**숫자 성공 조건**: 홈 마감 임박 5건과 하단 CTA 도착 목록 첫 5건이 같은 조건(공모전·7일 안) · 390×844 구독 화면 첫 화면에 꼬리말 글자 0 · 독립 검수 3인 각 ≥80·평균 ≥85·막힘 0 · 시험 전부.
- AC-222(규정 줄): AI 사용 줄은 `ul.clauses`의 첫 `li`(이름표 `.ck` 「AI 사용」 한 줄 + 질문 + 답) — 다른 조항 줄과 같은 모양. `aiUse`가 `UNSTATED`면 AI 줄을 그리지 않고 접힘 제목에도 넣지 않는다(`clauseFoldTitle(clauses, aiStated)`, 이름이 하나도 없으면 「지원 전에 확인할 규정」만).
- AC-223(필터 머리): 필터 화면은 위치 줄 없음(머리 = 뒤로 + 제목 「필터」 + 초기화 한 줄). 뒤로 아이콘은 본문 왼쪽 선에 맞춘다(터치 영역 44px 유지, 아이콘 왼쪽 정렬).
- AC-224(홈 마감 임박): 홈 마감 임박 = 공모전 분류 + 일반 대상(§47 AC-220 ③에 분류 조건 추가), 제목 「마감 임박 공모전」. 하단 CTA 「마감 임박 공모전 모두 보기」 → `/c/contest/?d=7`(같은 조건 목록, 칩 스크립트가 적용 조건 줄을 보인다).
- AC-225(짧은 화면 꼬리말): `main` 최소 높이 = 화면 높이 − 상단바(꼬리말은 늘 첫 화면 아래에서 시작).
- AC-226(PC 호버): 상단바 로고·링크와 꼬리말 링크는 `(hover:hover)`에서 밑줄 또는 색 변화.
- AC-227(인용 글머리): `quoteLines`는 줄 머리의 장식 글머리(■□●○◆◇▶▪•※*)를 뗀다(번호 `1)`·`①`은 남긴다).
- AC-228(읽는 법 행): 상세 맨 아래 행 제목 「심사에서 보는 4가지 먼저 보기」, 부제 「공고가 원하는 것·평가 기준·아이디어·완성도 순서로 정리했어요」.
**비목표**: 주최·상금 없는 공고에 줄 만들기(원문에 없는 값은 만들지 않는다) · 「토스에서 공고콕 써보기」 행 반복 줄이기 · 오늘 마감 배지에 시각 넣기 · 앱(R2).
**되돌리는 법**: `git revert`.
**변경 이력**: v1.30 2026-12-01 §48 추가.

## 49. 검수 8회차 반영 — 자격 오판 규칙·목록 행 분류 반복·칩 한 꼴·필터 머리 (v1.31, 2026-12-01)
**목적**: 8회차(84·79·82, 막힘 0 · 평균 81.7) 공통 지적 — AI Builder 상세 「누가 낼 수 있나요?」 아래 자격이 아닌 제작 규정(「the product must be built from scratch…」, 2인) · 분류 목록 모든 행 보조 줄이 「공모전 ·」로 시작(672번 반복, 2인) · 칩 색이 화면마다 다름(홈·상세 파랑, 목록 회색, 2인) · 필터 화면에서 상단 「내가 낼 수 있나요?」가 보임·뒤로 화살표와 제목 간격 약 35px(2인).
**숫자 성공 조건**: 자격 조항으로 잡힌 영어 「must be」 문장 중 사람 조건 없는 것 0 · 공모전 목록 행 보조 줄 「공모전 ·」 0 · 독립 검수 3인 각 ≥80·평균 ≥85·막힘 0 · 시험 전부.
- AC-229(자격 규칙): `ELIGIBILITY`의 영어 `must be`는 사람 조건이 이어질 때만(aged·at least·over·under·between·a student/resident/citizen/member·enrolled·registered·currently·\d) — 「the product must be built」는 자격 아님. 데이터 파일은 내보내기에서 다시 만든다.
- AC-230(목록 행): `RelatedRows`에 `hideCategory` — 분류 목록(IndexPage에서 모든 행이 같은 분류)은 보조 줄에서 분류를 빼고 주최가 있으면 앞에 둔다.
- AC-231(칩 한 꼴): 홈 「누구를 위한 공고인가요」·상세 「누가 낼 수 있나요?」 칩도 목록과 같은 `.chip gray`.
- AC-232(필터 머리): `bare` 화면(필터)은 상단 「내가 낼 수 있나요?」를 싣지 않는다(고르는 중 나가는 링크 0). 뒤로 버튼 폭 36px·제목과 간격 0(높이 44 유지). §46 AC-208의 「모든 화면」에서 필터만 뺀다.
**비목표**: 목록 날짜 머리(오늘 마감 묶음) · 캘린더 구독 버튼 위치 · 상세 주최·상금 없는 공고 · 앱(R2).
**되돌리는 법**: `git revert`.
**변경 이력**: v1.31 2026-12-01 §49 추가.
- AC-233(주최 정리 — 9회차 r25 1순위): `cleanOrganizer` — 「 — 」 뒤(내부 메모)는 버리고, 미열람·미확정·확인 필요·열람 필요·판독이 남으면 주최 없음(null), 짝 없는 여는 괄호부터 끝까지(말줄임 포함)는 뗀다, 짝 없는 닫는 괄호는 「사)」「재)」「(주)」 같은 법인 약칭이 아니면 뗀다. `refineListing`에서 데이터 파일에 쓰기 전 적용(목록 행·상세 머리 같은 값).

## 50. 실서비스 1단계 — 내 조건 → 추천 3개 → 준비 틀 (v1.32, 2026-12-02)
정본: 볼트 `projects/공고콕-앱인토스-2026/SPEC-v1.0-실서비스.md`(AC-1~43). 판단은 공용 core `@gonggokok/core`(`~/dev/gonggokok/packages/core`, 앱·미니앱과 같은 코드) — 이 레포는 공개 공고 → core 공고 옮기기(`application/startFlow.ts`)·준비 틀 재료(`application/prepSources.ts`, 원천 brief의 judging·deliverable 두 칸만, 내부 메모 정제)·화면.
- AC-240: `/start/` 질문 5단계(한 화면 한 질문, 하단 고정 「다음」, 히스토리로 뒤로, 답은 localStorage `gk_start`에만). `bare`.
- AC-241: `/start/picks/`(noindex) 추천 3개 카드 — D-n·맞는 이유·자격 근거 인용·준비 부담·「준비 틀 보기」(보조)·「원문 보기」. 주 색 버튼 0(§18 AC-62 유지), 빈 상태 주 행동은 하단 고정 CTA.
- AC-242: `/start/frame/?g=`(noindex) 준비 틀 — 출처 배지(공고 원문 평가항목 / 보통 보는 기준·공식 아님), 평가항목·증거·목차·점검표, 하단 고정 바에 대필 금지 문장(화면은 해요체 한 줄, §52) + 「AI용으로 복사하기」·「틀만 복사」. 무료 1개 넘으면 잠김(가격 표시 0 — 11/24 「가격 숨겨」), 잠김 주 행동 = 토스 앱 문.
- AC-243: 홈·상세 문 「나한테 맞는 공고 3개 받기」 → `/start/`. 사이트맵엔 `/start/`만.
- AC-244: `/start/pool.json` = 열린 공고 압축 배열(core encodePool), UTF-8 650KB 이하·금지 토큰 0(실측 613KB·gzip 161KB).
**비목표**: 결제·로그인·서버 저장·팀 매칭 화면. **되돌리는 법**: `git revert`. **변경 이력**: v1.32 2026-12-02 §50 추가.

## 51. 팀원 찾기 — 필요 분야 → 후보 → 요청·수락 → 수락 뒤 오픈채팅 (v1.33, 2026-12-02)
정본: 볼트 `projects/공고콕-앱인토스-2026/SPEC-v1.0-실서비스.md` AC-30(후보 순위)·기획안 v5. **변경: 팀 매칭 API 1개 (사용자 v5 지시 12/02 02:06 「웹사이트는 배포까지」)** — §0·§50의 비목표 「서버 API 없음」은 이 1개에 한해 풀린다. 로그인·결제 없음은 유지(기기 토큰 localStorage, 서버엔 sha256 해시만). 순위는 공용 core `rankCandidates`만(`deploy/api/vendor/team.ts` = core 원본 사본, 시험이 같은 글자인지 대조 — 웹 재구현 금지).
**받는 정보**: 닉네임(2~12)·팀 분야(기획·디자인·개발·영상·마케팅·발표·데이터·글쓰기)·수상(제목 ≤40·분야·최대 3, 전부 「직접 적음」 표시, 증빙 확인 없음)·한 줄 소개(≤60)·오픈채팅 링크(`https://open.kakao.com/o|me/<id>`만, 수락 전 비공개). 성별·학교·연락처·실명 칸 없음(서버가 알 수 없는 키를 400으로 거절).
- AC-250 `/team/me/`(noindex): 프로필 등록·고치기·삭제. 동의 체크(수집 항목·목적·삭제 요청 즉시 삭제)가 없으면 저장 비활성·서버 400. 삭제는 한 번 더 확인 뒤 즉시(프로필·모집·주고받은 요청·내가 건 차단 삭제, 내가 한 신고는 신고자 칸만 비움).
- AC-251 `/team/`(사이트맵에 이것만): 한 주소 3단계(해시) — ① 필요 분야 고르기(≤4, 하단 고정 「후보 보기」) ② 후보 목록(수상·분야 순, 「요청 보내기」, 「분야 바꾸기」) ③ 요청함 탭(받은 요청 수락·거절 + 보낸 요청 상태, 탭 배지에 받은 대기 수). 모집이 없어도 요청함은 열린다(받는 사람 막다른 길 방지). 프로필이 없으면 3D 빈 상태 + 하단 「프로필 만들고 시작하기」.
- AC-252 링크 공개는 **수락 응답·수락된 요청 행에만**(양쪽 서로). 후보 목록·수락 전 요청함·거절된 요청 응답에 `open.kakao.com` 0. 외부 링크는 `target=_blank rel="noopener noreferrer"`.
- AC-253 차단(서로 숨김 — 후보에서 양쪽 다 사라지고 요청 불가, 오간 요청·열린 링크도 지움, 해제 가능)·신고(사유 4종 + ≤100자 저장, 같은 사람 중복 1건, 신고하면 나에게서도 바로 숨김, **서로 다른 신고자 3명이면 모두의 후보 목록에서 숨김**).
- AC-254 남용 방지: 토큰당 하루 요청 20(KST 자정 리셋, 21번째 429) · 같은 상대 중복 요청 409(역방향 포함) · 본문 4KB(413)·닉네임 등 길이 상한·`< >` 문자 거절 + 화면은 `textContent`로만 그림(innerHTML 0) · nginx IP당 분당 60회(burst 20).
- AC-255 `/api/team/*`(health·profile·recruit·candidates·requests·blocks·reports)는 Node 24 내장 http + JSON 파일 1개(`/data/team.json`, 원자적 교체·0600), 의존성 0, 컨테이너 `gonggo-team`(edge 네트워크, 96MB·0.25CPU — 64MB는 시작 정점 63.6MB로 여유 없음(12/02 실측), 데이터 볼륨 `$R/team-data`). nginx는 변수 `proxy_pass`라 API 컨테이너가 없어도 웹은 뜬다(그때 `/api/team/`만 502).
- AC-256 토스 UX: 한 화면 한 과업(단계·탭), 하단 고정 CTA 1개(주 색 버튼 `btn primary` 0), 빈 상태 3D 그래픽+한 줄, 로딩 스켈레톤, 오류=원인+「다시 불러오기」, 해요체, 터치 ≥44, 음수 margin·자체 그림자 0. 차단·신고는 바텀시트(옵션 ≤5, 왼쪽 「닫기」).
- AC-257 홈 문 1행 「팀원 찾기」(`start-door` 묶음). 공고 상세마다 앱 문(`TossMiniappLink`)은 그대로(산출물 시험이 상세 표본으로 점검).
**시험**: API `deploy/api/test/team.test.mjs` 21(`cd deploy/api && node --test test/*.test.mjs`) · 웹 단위 `tests/teamClient.test.ts` 10 + `tests/teamUi.test.ts` 14(서버·화면 한도 일치·소스 규칙·배포 설정 계약) · 산출물 `tests/dist/team.test.ts` 7 · 기존 `tests/dist/build.test.ts` `sitePages` 제외식에 `/team/me/` 추가.
**로컬 실측(12/02)**: ① `node deploy/api/smoke-local.mjs`(API 루프백 임의 포트 + `smoke.sh` curl) 프로필 3 → 모집 → 후보 → 요청 → 수락 → 링크 공개 → 차단·신고·삭제 **23/23 통과**(수락 전 링크 0·수락 뒤 양쪽 링크 1씩·삭제 뒤 받은함 0) ② `node scripts/team-e2e.ts`(실제 API + dist + 프록시, 390×844 터치 브라우저 2명) 등록 → 분야 → 후보 → 요청 → 수락 → 링크 → 차단 → 삭제 **21/21 통과**, 가로 넘침 0 ③ `ux_interact.py walk /team/ /team/me/`(가짜 API `tests/fixtures/teamMock.js`) 막힘 0.
**배포(메인)**: 순서 = `bash deploy/aws/deploy-team-api.sh`(API 시험 → rsync → 이미지 빌드 → 컨테이너 교체 → health) → `npm run deploy:aws`(nginx 설정이 바뀌어 컨테이너 교체됨) → `bash deploy/api/smoke.sh https://gonggo.oaksoo.com`. 배포 전 UX 검수 3 통과(§18 관문) 필요.
**비목표**: 로그인·결제·알림 발송·실시간 채팅·증빙 수상 확인(`verified`는 항상 false, 증빙 흐름은 다음 단계)·성별·학교·연락처 수집. **되돌리는 법**: `git revert`, 서버는 `docker rm -f gonggo-team`(웹은 영향 없음), 데이터 삭제는 `$R/team-data/team.json` 제거. **변경 이력**: v1.33 2026-12-02 §51 추가.

## 52. v5 빈칸 — 오민성 인터뷰 (v1.34, 2026-12-02)
정본: 볼트 `projects/공고콕-앱인토스-2026/기획안-v5-실서비스-2026-12-02.md`·`raw/sessions/2026-12-02-공고콕-오민성-회의-원문.md`. 판단·문장은 공용 core(`@gonggokok/core` a5da897) — 이 레포는 화면·kit 붙이기·팀 API 한도만. 흐름안: 볼트 `UX-흐름안-v5빈칸-웹입구-2026-12-02.md`. §0·§50의 비목표(계정·로그인·결제·런타임 스크래핑 없음)는 그대로, §51 팀 API 예외도 그대로(필드만 늘림).
- AC-260(빈칸 1 채점표 — 준비 틀 `/start/frame/`): 화면 위쪽부터 ① 공식 평가항목(인용이 있으면 「원문 인용」 배지+인용문+출처 링크 `#kit-src`, 없으면 「보통 보는 기준 · 공식 아님」) ② 주최가 왜 여나요(원문 인용 or 「원문에 없음」+주최 이름) ③ 심사위원(공개 원문 인용 or 「공개 안 됨」) ④ 채점표로 점검(체크, 기기에만 저장) → 항목별 증거 → 목차 → 제출 전 점검표. 대필 금지 문장은 하단 고정 바 그대로. 원문 없는 칸은 지어내지 않는다.
- AC-261(kit 재료): `data/kit.json`({slug: KitQuotes}, 메인 세션이 갱신)을 **빌드 때만** 읽어 공고별 `/app-data/g/<slug>.json`의 `raw.kit`(열린 공고 중 인용이 하나라도 있는 것만)로 내보내고, 화면이 그 공고 것만 받아 붙인다(`kitOfDetail`→`attachKit`, 12/21 — 전체 묶음 505KB를 한 장이 통째로 받던 `/start/kit.json` 폐지). 런타임 스크래핑 없음. 인용은 짧은 문장만(전문 복제 금지).
- AC-262(빈칸 6 수상 후기 `/start/review/?g=`, noindex·사이트맵 밖): 준비 틀 맨 아래 「수상했어요 — 후기 틀 만들기」 → 수상명 칩(대상·최우수상·우수상·장려상·입선·직접 입력 ≤20자) → 미리보기 → 하단 고정 「후기 틀 복사하기」. 이미 연 틀만(잠김이면 열지 않음, 횟수 추가 소모 없음). 문장은 이용자가 직접 쓰고 게시도 직접 — 공고콕은 대신 쓰거나 올리지 않는다.
- AC-263(빈칸 2 팀 조건): `/team/me/`에 접힌 「팀 조건 (선택)」 — 만나는 방식(대면·온라인·둘 다)·활동 지역(시·도 17)·학년·팀 성비 선호, 본인 성별은 **기본 꺼짐 토글**+GENDER_CONSENT(켜고 여·남 고를 때만 저장). 서버 `prefs{meet,region,grade,mix,gender,genderPublic}`: 모르는 키는 버리고 어긋난 값은 null, 성별은 genderPublic일 때만 저장(core `parseMatchPrefs`). 후보 정렬은 **수상 순위 먼저, 같은 점수 안에서만 조건 앞당김**(core `rankCandidates`), 후보·요청 카드에 `publicPrefs` 칩 — 성별 칩은 보는 사람이 성비 선호(같은 성별·섞어서)를 고른 경우에만, 원값(`gender`)은 응답에 싣지 않는다. 정확한 학교·연락처 칸 없음.
- AC-264(빈칸 3): `/team/` 필요 분야 단계에 `IDEA_LINE_LABEL` 선택 입력(≤60자, 서버 `recruit.ideaLine`·꺾쇠 거절). 후보 화면 머리·받은 요청 카드에 보인다.
- AC-265(빈칸 4): 수락한 요청 카드에 「지금까지 정한 것 정리」 → 시트(복사·공유, `navigator.share` 없으면 복사) — core `toTeamCard`(공고·역할·마감·준비 틀 링크, 연락처 없음). 공고는 주소 `?g=` > 저장값 > 최근에 연 틀 순.
- AC-266(빈칸 5): 홈 첫 화면 행과 `/start/` 첫 단계 행 「문과·상경」 → `/start/picks/?mode=liberal`(core `liberalArtsConditions`+`recommend{liberalArts:true}`), 카드 첫 이유 = `LIBERAL_ARTS.reason`.
- AC-267(서버 계약 — 독립 앱 작업자와 같은 이름): `prefs{meet,region,grade,mix,gender,genderPublic}` · `recruit.ideaLine` · 후보 `publicPrefs[]` · 요청 행 `ideaLine`·`peer.publicPrefs`. `deploy/api/vendor/{team,conditions,listing}.ts`는 core 원본 사본(시험이 같은 글자 확인).
**시험**: API `deploy/api/test` 37(prefs 16 포함) · 웹 `tests/frameBoard·awardFlow·teamPrefs·liberalQuick`.
**배포**: 독립 검수 3 통과를 메인이 알린 뒤에만. 서버 먼저(`deploy-team-api.sh`) → 웹(`deploy:aws`). **되돌리는 법**: `git revert`, 서버는 §51 그대로(이전 이미지로 교체).
**변경 이력**: v1.34 2026-12-02 §52 추가.

## §53 구글 색인 집중 — 마감 상세는 구글에만 noindex (2026-12-03)
**목적**: 12/3 실측 — 구글 `site:gonggo.oaksoo.com` 0건, Search Console 노출 10/21 854회·클릭 16 → 10/22 216 → 10/27 이후 0, 「크롤링됨-현재 색인 안 됨」 3,104 · 「발견됨-색인 안 됨」 2,236 · 직접 조치·보안 문제·삭제 요청 0, 홈 URL 검사도 「크롤링됨-색인 안 됨」(크롤링 허용·가져오기 성공·색인 허용). 기술 차단이 아니라 **사이트 단위 품질 재평가**: 3,614 상세 중 다수가 마감된 공고이고 본문은 제목·자격 한 줄·마감 + 공통 행. 네이버는 같은 쪽을 정상 색인 중. → 구글이 평가할 쪽을 **열린 공고 상세 + 허브**로 좁힌다. 네이버 노출은 건드리지 않는다.
**숫자 성공 조건**: (빌드) 마감 상세 100%에 `<meta name="googlebot" content="noindex, follow">`, 열린 상세 0% · `<meta name="robots" content="noindex">`는 마감 상세에 0(네이버 Yeti 유지) · sitemap에 마감 상세 0. (결과, 외부 대기) 2026-12-17 구글 `site:` ≥ 1·콘솔 gonggo 노출 7일 합 > 0, 2026-12-31 색인 gonggo ≥ 100. 미달이면 다음 수단 = 열린 상세 본문 보강(원문 요약·심사 기준·준비물).
- AC-268: Given 마감된 공고(`isOpen` 거짓) When `/g/<slug>/`를 빌드하면 Then head에 `googlebot` noindex,follow 1줄, `name="robots"` noindex 0. Given 열린 공고 Then googlebot 줄 0.
- AC-269: Given 빌드 결과 When sitemap.xml을 보면 Then `/g/<slug>/` 항목 = 빌드 시점 열린 공고만. 상세 HTML 파일은 전부 남는다(링크·네이버 착지 유지).
**비목표**: 상세 본문 보강(다음 수단), 네이버 쪽 변경, 410 처리.
**되돌리는 법**: `git revert` 후 `deploy:aws`.
**변경 이력**: v1.35 2026-12-03 §53 추가.

## §54 구독 메인 v4 — 잠김 화면이 구독을 말한다 (2026-12-04)
기획 ~/jarvis/projects/공고콕-앱인토스-2026/기획안-구독메인-v4-2026-12-04.md · 사용자 12/04 「일단 구독이 메인」.
- AC-54-1 잠김 화면 부제·혜택 3줄·CTA는 core `subscriptionOffer('web')`(앱 문 결제 블록과 같은 3줄). 머리줄 「토스 앱 공고콕 구독하면」, CTA 「토스 앱에서 구독하기」, 「공고 이름 복사하기」 유지, 부제는 「이 공고를 찾으면」(앱 문 링크는 앱 첫 화면).
- AC-54-2 가격 숫자 0(11/24 「가격 숨겨」 유지 — 결제·가격은 토스 앱 결제창).
- AC-54-3 계측: 잠김 화면 보기 `/intent/plan/lock` · CTA 누름 `/intent/plan/door`(메일 구독 `/intent/sub/`와 분리, 기존 nginx `/intent/` 204).
- 검수 v4 1회차(r1 63 막힘1·r2 74·r3 64 막힘1) 반영: AC-54-4 잠김 바 버튼 한 번에 공고 이름 복사 + 토스 앱 열기, 문구 「이름 복사하고 토스 앱 열기」(core) · AC-54-5 도착 안내 줄 휴대폰에서도 보임(「공고콕 첫 화면이 열려요 · 검색에 이름을 붙여 넣어 찾아요」, PC는 「휴대폰의 토스 앱에서 열려요」) · AC-54-6 약속 3줄 체크 표시(앱과 같은 모양) · AC-54-7 잠김 화면 복사 알림은 하단 버튼 바로 위. 앱 상세 쪽 도착점은 앱 단위 113 AC-1135.
- 검수 v4 2회차(r1 72·r2 77·r3 69, 막힘 0) 반영: AC-54-8 중복 「공고 이름 복사하기」 글자 버튼 삭제(하단 버튼이 복사+앱 열기) · AC-54-9 붙여 넣기 안내는 PASTE_HINT 한 문장(「공고콕 검색칸에 붙여 넣어 주세요.」) · AC-54-10 PC는 복사하지 않고 버튼 「휴대폰 토스 앱으로 열기」+찾을 공고 이름을 화면에.
- 검수 v4 3회차(r1 71·r2 73·r3 78, 막힘 0) 반영: AC-54-11 복사 실패 시 공고 이름 선택 칸(name-box) · 부제와 「연 틀 다시 보기」 중복 문장 삭제 · 버튼 아래 안내 「공고콕 첫 화면이 열려요 · 검색칸에 붙여 넣어 주세요.」
- 검수 v4 4회차 r3: AC-54-12 부제에 공고 이름+「을」 붙이던 줄 삭제(받침 없는 이름에서 조사 오류) — 부제는 core 문장 「이 공고를 찾으면」 그대로.
- 검수 v4 5회차(80·82·83, 막힘 0) 반영: AC-54-13 이름 칸 처음부터 보임(휴대폰) · 복사 알림 「공고 이름을 복사했어요」 한 문장 · 「무료로 연 틀 다시 보기」(앱과 같은 이름).
- 검수 v4 6회차(83·84·82, 막힘 0) 반영: AC-54-14 순서 부제→약속 3줄→이름표+이름 칸(누르면 복사)→다시 보기.

## §55 의도 설계 판 — 같은 뜻 같은 값·같은 말, 웹→앱 준비 틀 1탭 (2026-12-04)
정본: 볼트 projects/공고콕-앱인토스-2026/SPEC-의도설계-2026-12-04 · 감사 UX-의도감사-2026-12-04. §33 「공고별 딥링크 0」·§54 「이름 복사 → 앱 검색」을 대체한다(근거: 공식 단축 링크의 onelink 꼴 실측 + SDK getTossShareLinkV1의 deep_link_value 교체, 실기기 도착은 사람 몫 1회).
- G3 잠김 화면: 앱 번들 준비 틀 후보(`data/app-prep-slugs.json` ← `scripts/app-prep-slugs.ts`, `/start/app-prep.json`)에 있는 공고면 버튼 「토스 앱에서 이 공고 준비 틀 열기」 = core `tossOpenLink(prepFrameScheme(slug))`, 없으면 「토스 앱에서 공고콕 열기」 + 이름 칸(§54).
- G4 토큰: Layout `:root`는 core `cssVariables('light'|'dark')` 출력 · 옛 이름(--blue·--card-hover·--ok-fg·--no-fg·--warn-fg) 0 · 화면 소스 hex 0(theme-color 메타 제외).
- G8 홈: 하단 고정 CTA = `/start/` 「나한테 맞는 공고 3개 받기」(T1 이동 3) · 가격 암시 0 · 마감 임박 전체는 목록 아래 행.
- G9 D-day 색: 추천 카드도 `badgeClassOfDday`(domain/freshness, badgeTone 경계).
- 추천 풀 크기 컷: gzip ≤200KB·원본 ≤800KB(12/04 데이터 691KB).
- 시험: tests/intentDesign.test.ts.

## §56 게시 종료 목록 — 요청받은 공고는 어느 경로로도 다시 안 올라온다 (2026-12-08)
**목적**: §31 병합은 한 번 공개한 `/g/` 주소를 영구 보존한다. 그래서 주최·요청자의 「게시 종료」를 원천 장부에서 고쳐도 옛 목록이 다시 살린다(12/08 실측: opp-6274 HFL 4기 — 원천 `조건불가`·마감 지남인데 `/g/2027-hfl-4-ab9a9608/` 200). 게시 종료는 데이터 파일 한 곳(`data/takedown.json`)에 적고, 공개 목록을 쓰는 단 한 곳(`mergeListings`)에서 뺀다. 앱 문은 웹 `data/listings.json`을 옮겨 쓰므로(tools/sync-web-data.mjs) 같이 빠진다.
**숫자 성공 조건**: 게시 종료 목록에 있는 공고(원문 주소·slug·이름 중 하나 일치)가 병합 결과·`data/listings.json`·빌드 산출물(dist)에 0건. 목록 밖 공고는 하나도 안 빠진다.
- AC-56-1: Given 게시 종료 항목 {url} When 옛 목록·새 목록 어느 쪽에 같은 원문 주소(끝 `/`·`#` 무시)가 있으면 Then 병합 결과에 0건.
- AC-56-2: Given 항목 {slug} 또는 {name} Then 같은 slug·같은 이름(앞뒤 공백 무시) 공고도 0건 — 다른 주소로 다시 수집돼도 막는다.
- AC-56-3: Given 빈 목록 Then 병합 결과는 목록 없을 때와 같다.
- AC-56-4: Given 저장소의 `data/takedown.json` When `data/listings.json`을 보면 Then 목록에 걸리는 공고 0.
- AC-56-5: 제목이 비었거나 N/A인 공고 0. 주최가 제목과 소개를 N/A로 둔 글은 이름을 지어 붙이지 않고 게시 종료 목록에 이름 `N/A`로 적어, 다른 주소의 N/A 글도 싣지 않는다(12/29 #480f).
- AC-56-6: 부문 표(§70)의 신청 줄이 지났는데 주최의 신청 칸이 다시 열려 있으면 신청 칸을 따른다. 글에 적힌 제출 날이 아직 안 지났고 더 이르면 그날이 맨 위다. 검사: `tests/namelessTitle1229.test.ts`.
**비목표**: 410 응답·검색 엔진 삭제 요청 자동화·서버의 옛 백업(site.prev-*) 정리.
**되돌리는 법**: `data/takedown.json`에서 그 줄을 지우고 `npm run release:aws`.
**변경 이력**: v1.36 2026-12-08 §56 추가(한화생명금융서비스 서울금융지사 HFL 4기 게시 종료 요청).

## §57 운영자·시험 트래픽 분리 — 코드 이름 등록 + 전 집계 함수 일관 제외 (2026-12-12)
**목적**: 12/12 실측에서 `privacy.local.json`이 비어 `selfIps`가 0개였고, `gk_test=1` 제외도 문 클릭(`countAppCardClicks`)에만 걸려 무료 페이지 착지(`/start/`, `/g/`, `/`)·`/pro`·구독·포트폴리오 집계에 운영자·시험 트래픽이 혼입됐다. 운영자 IP에 코드 이름(예: `op-home-20261212`)을 붙여 로컬 파일(`privacy.local.json`, gitignore)에 등록하고, 시험 표식(`gk_test=1` 쿼리·쿠키·`X-Gk-Test: 1` 헤더)을 모든 웹 집계 함수에서 일관 분리한다.
**유비쿼터스 언어(`src/domain/traffic.ts`)**:
- `TrafficClass`: `'customer' | 'operator' | 'test' | 'bot'`
- `OperatorEntry`: `{ code: string; ip: string }` (단일 IPv4 또는 CIDR `a.b.c.d/n`)
- 시험 표식(`hasTestMark`): URI/Referer의 `gk_test=1`(또는 `true`), `Cookie` 헤더의 `gk_test=1`, `X-Gk-Test: 1`(또는 `true`, 대소문자 무시) 중 하나.
**숫자 성공 조건**:
- 단위 테스트(`tests/traffic.test.ts` + 기존 104개 파일) 100% 통과.
- 실환경(`node scripts/visits.ts --since 2026-12-08`)에서 `selfIps` 0개 → 등록된 운영자 IP 코드 이름 적용 전/후 고객 착지 수와 제외(운영자·시험) 수가 구분 출력되고, 출력·레포에 IP 평문이 0건 노출된다.
**인수 조건 (Given/When/Then)**:
- AC-57-1: Given `privacy.local.json`의 `operatorIps: [{ code, ip }]`·레거시 `selfIps: string[]`·환경변수 `GONGGO_SELF_IPS`(`ip` 또는 `code=ip` 쉼표 구분) When `parseOperatorRegistry` Then 중복 IP는 제거되고 모든 항목이 유효한 `code`를 가진다(레거시 `selfIps`는 `op-1`, `op-2`…).
- AC-57-2: Given 운영자 IP(단일 또는 IPv4 CIDR) When `matchOperatorCode` Then 일치하면 해당 `code`, 아니면 `null`.
- AC-57-3: Given URI `?gk_test=1` · Referer `?gk_test=1` · `Cookie: a=1; gk_test=1; b=2` · `X-Gk-Test: 1` 중 하나 When `hasTestMark` Then `true`. 부분 문자열(`my_gk_test=1`, `gk_test=10`)은 `false`.
- AC-57-4: Given 엣지 로그에서 같은 `(IP, UA, KST날짜)`에 시험 표식 요청이 1건이라도 있을 때 When `countLandings` Then 그 사람·날의 일반 페이지뷰까지 전부 `excluded.test`로 분리되고 `visitors`·`pageviews`에서 제외된다. 운영자 IP는 `excluded.operator` 및 `excluded.operatorByCode[code]`에 집계된다.
- AC-57-5: Given `intent.log`에서 `gk_test=1` Referer 또는 운영자 IP가 섞인 `/pro`·구독·문 클릭·포트폴리오 로그 When `countProVisits`·`countSubSteps`·`countAppCardClicks`·`countPortfolioSteps` Then 같은 `(IP, UA, KST날짜)` 시험 세션과 운영자 IP가 모두 고객 수에서 제외된다.
- AC-57-6: Given `scripts/visits.ts` 실행 When 출력 로그를 검사 Then 등록된 운영자 코드 이름과 제외 수(운영자·시험)만 출력하고 IP 평문은 출력하지 않는다.
**비목표**: nginx `intent.log` 포맷 변경(서버 재배포 없이 기존 로그와 100% 호환), 과거 미등록 카페/모바일 IP 소급 추정.
**되돌리는 법**: `git revert` 및 `privacy.local.json` 삭제.
**변경 이력**: v1.37 2026-12-12 §57 추가.

## §58 웹→토스 전환 브리지 — 상세 첫 화면 미끼 카드 + 모바일/PC 분기 + 계측 (2026-12-12)
**목적**: 12/12 현황 진단 기준 웹 대회 상세(`/g/<slug>/`) 착지 59명(전체의 54%) 중 준비 흐름 진입 0명, 최근 5일 웹→앱 클릭 0건(누적 0.3%)으로 유입 문(웹)과 결제 문(토스 미니앱)이 단절되어 있다. 상세 첫 화면(공고 제목·마감·정보 행 바로 아래)에 「핵심 평가/준비 포인트 요약 + AI 기획서 초안 미리보기(일부 잠금)」 미끼 카드와 주 CTA 버튼을 두고, 모바일은 토스 앱 원클릭 이동(이어받기 경로 우선), PC는 로컬 SVG QR코드 모달로 분기해 이탈을 막는다. 12/27 피벗 시 웹 직접 결제로 즉시 교체할 수 있게 목적지 설정을 도메인/어댑터 한 곳으로 분리한다.
**유비쿼터스 언어(`src/domain/bridge.ts`)**:
- `BridgeTargetMode`: `'toss_app' | 'web_checkout'` (단일 전환 설정: `src/adapters/site/bridgeConfig.ts` `BRIDGE_TARGET_MODE`)
- `BridgeDevice`: `'mobile' | 'pc'`
- `BridgePage`: `'detail' | 'home' | 'read' | 'pro' | 'other'`
- `BridgeAction`: `'cta_click' | 'qr_open'`
- `BridgePreview`: 상세 첫 화면 미끼 카드 모델(`headline`, `points`, `draftHeading`, `unlockedOutline`, `lockedOutlines`, `lockHint`)
- `BridgeDestination`: 목적지 어댑터 결과(`mode`, `mobileUrl`, `pcQrUrl`, `ctaLabelMobile`, `ctaLabelPc`, `qrTitle`, `qrDesc`, `qrCloseLabel`)
**숫자 성공 조건**:
- (빌드·시험) 열린 상세(`/g/<slug>/`) 100%에 미끼 카드·잠금 미리보기·CTA 버튼·로컬 SVG QR 모달 존재, 가격 숫자 0건, 외부 CDN 의존 0건, 기존 `npm test` 및 `npm run test:dist` 회귀 0건.
- (계측) 모바일 CTA 클릭(`action=cta_click&device=mobile&page=detail|home`) 및 PC QR 열림(`action=qr_open&device=pc&page=detail`)이 `/intent/app-card`로 기록되고 `scripts/visits.ts` 집계에 `device`·`page`·`action`별로 출력된다(§57 운영자 IP·`gk_test=1` 제외 규칙 일관 적용, 고객 집계 오염 0건).
- (결과, 외부 대기) 배포 후 7일간 웹→앱 클릭률(CTR) ≥ 3%.
**인수 조건 (Given/When/Then)**:
- AC-58-1: Given 열린 공고 상세(`/g/<slug>/`) When 페이지를 렌더링하면 Then 제목·마감 정보 행 바로 아래(첫 화면)에 미끼 카드(`data-bridge-card`)가 보이고, 핵심 평가/준비 포인트 2~3줄·AI 기획서 초안 미리보기(1번 항목 공개 + 2~3번 항목 잠금/블러)·CTA 버튼(「토스에서 전체 초안 무료 1회 받기」)이 존재하며 가격 숫자(원·4,895·9,900 등)는 0건이다.
- AC-58-2: Given 마감된 공고 상세 When 페이지를 렌더링하면 Then 미끼 카드는 표시하지 않는다(기존 「지금 낼 수 있는 비슷한 대회」 유지).
- AC-58-3: Given 모바일 UA(`iPhone`/`Android`) When 미끼 카드 CTA를 클릭하면 Then `/intent/app-card?action=cta_click&device=mobile&page=detail&slug=<slug>` 비콘을 보내고 토스 링크(앱 준비 틀/상세 이어받기 링크 우선, 없으면 `https://minion.toss.im/L5iKJAEk`)로 이동한다.
- AC-58-4: Given PC UA When 미끼 카드 CTA를 클릭하면 Then 깨지는 딥링크 이동 대신 로컬 생성 SVG가 담긴 QR코드 모달(`#bridge-qr-modal`, 안내 「폰 카메라로 찍으면 토스 앱에서 이 공고 AI 초안 1회 무료 생성」, 왼쪽 「닫기」 버튼)이 열리고 `/intent/app-card?action=qr_open&device=pc&page=detail&slug=<slug>` 비콘을 보낸다.
- AC-58-5: Given `BRIDGE_TARGET_MODE`를 `'web_checkout'`으로 바꿀 때 When `resolveBridgeDestination`을 호출하면 Then 토스 링크 대신 웹 결제 경로로 목적지가 전환된다(12/27 피벗 대비 1곳 교체).
- AC-58-6: Given `/intent/app-card` 로그에 `device=mobile|pc`, `page=detail|home`, `action=cta_click|qr_open`과 운영자 IP·`gk_test=1` 표식이 섞여 있을 때 When `countBridgeIntents`와 `scripts/visits.ts`를 실행하면 Then 운영자 IP와 `gk_test=1` 세션은 고객 집계에서 제외되고 `device`·`page`·`action`별 고객 건수만 집계된다.
**UI 수용기준 (토스 디자인 원칙)**:
- 색은 core `cssVariables` 토큰만 사용(소스 hex 0), 간격은 4/8배수, 글자 ≥13px, 버튼·닫기 터치 목표 ≥44px(CTA 52px), 대화상자 왼쪽 「닫기」, 외부 폰트·CDN 0.
**비목표**: 웹 직접 결제(PG) 구현(12/27 피벗 판정 후), 가격 숫자 노출(11/24 결정 유지), SEO 사이트맵·메타 구조 변경.
**되돌리는 법**: `git revert` 후 `npm run deploy:aws`.
**변경 이력**: v1.38 2026-12-12 §58 추가.

## §59 구글 색인 품질 집중 2차 — 빈 주간·빈약 상세 사이트맵 및 구글 색인 제외 (2026-12-12)
**목적**: 12/12 실측(GSC `sc-domain:oaksoo.com`·`https://gonggo.oaksoo.com/` 및 라이브 HTTP·Caddy 로그) 결과 직접 조치 0·보안 문제 0·실제 URL 테스트 가능 상태이나, 대표 URL(`/`, `/c/contest/`, `/week/`, `/g/logical-5f6c81ae/`)이 「크롤링됨 - 현재 색인이 생성되지 않음」(마지막 크롤링 12/03), 사이트맵 필터 미생성 2,988건(발견됨 2,217 · 크롤링됨 771), `site:gonggo.oaksoo.com` 0건, 최근 20시간 실제 Googlebot 검색 크롤링 0건이다. 라이브 `sitemap.xml`(1,994 URL, `lastmod 2026-12-08`)에 ① 0건 빈 `/w/` 주간 페이지 10건(Soft 404 후보) ② 12/08~12/11 기마감 공고 258건 ③ 고유 본문이 없는 빈약 열린 상세(`/g/`) 534건(자격 인용·조항·상금·준비 틀 모두 없음)이 섞여 구글 크롤링 예산과 사이트 품질 신호를 희석한다. 네이버 노출은 유지하면서 구글 색인 대상을 **비어 있지 않은 허브 + 고유 본문이 있는 열린 상세**로 좁힌다.
**유비쿼터스 언어(`src/domain/googleIndex.ts`)**:
- `isGoogleIndexableListing(l, today, nowHM?, prepSlugs?)`: 열려 있고 고유 본문(`eligibilityQuote`·`clauses`·`prize`·`prepSlugs` 중 하나 이상)이 있는 공고인지 판정하는 순수 함수.
- `isGoogleIndexableWeek(itemCount)`: 열린 공고가 1건 이상인 주간 목록인지 판정하는 순수 함수.
**숫자 성공 조건**:
- (빌드·시험) `sitemap.xml`에 0건 빈 `/w/`·`/c/`·`/t/` 0건, 마감 상세 0건, 빈약 열린 상세 0건 · 제외된 `/w/`·`/g/` HTML 파일은 404 방지 및 네이버 유지를 위해 그대로 생성하되 `<meta name="googlebot" content="noindex, follow">`만 부여(`<meta name="robots" content="noindex">` 0).
- (배포·GSC) 라이브 `sitemap.xml` 갱신 및 GSC 사이트맵 재제출·핵심 URL 색인 생성 요청 완료.
- (결과, 외부 대기) 2026-12-17 재측 시 `site:gonggo.oaksoo.com` ≥ 1 또는 GSC `gonggo.oaksoo.com` 노출 > 0.
**인수 조건 (Given/When/Then)**:
- AC-59-1: Given `isGoogleIndexableListing(l, today, nowHM, prepSlugs)` When 공고가 열려 있고 `eligibilityQuote`·`clauses`·`prize`·`prepSlugs` 중 하나 이상을 가지면 Then `true`, 마감됐거나 네 항목이 모두 비어 있으면 Then `false`.
- AC-59-2: Given `sitePaths()` When 사이트맵 경로를 생성하면 Then `/w/`·`/c/`·`/t/`는 열린 공고가 1건 이상인 경로만 포함하고, `/g/<slug>/`는 `isGoogleIndexableListing`이 `true`인 공고만 포함한다.
- AC-59-3: Given 0건 `/w/<week>/` 또는 `isGoogleIndexableListing === false`인 `/g/<slug>/` When HTML을 빌드하면 Then `<meta name="googlebot" content="noindex, follow">` 1줄을 포함하고 `<meta name="robots" content="noindex">`는 0줄이다. HTML 파일은 그대로 생성한다.
**비목표**: 화면 UI·레이아웃 변경(0), 네이버 검색 메타 변경(0), 410 처리.
**되돌리는 법**: `git revert` 후 재배포.
**변경 이력**: v1.39 2026-12-12 §59 추가.

## §60 매일 자동 공급 루프 — 맥이 꺼져도 새 공고가 웹·앱에 들어간다 (2026-12-15)
**목적**: 12/15 실측 — 웹 데이터 정리 기준일이 12/12에 멈춰 마감 상세의 「지금 낼 수 있는 비슷한 대회」 3건이 이미 마감(12/12·12/13), 앱 번들 목록은 12/08 자료 1,922건 고정. 원천(`opportunities.jsonl`)과 배포(`release:aws`)가 운영자 맥에만 있어 맥이 꺼지면 서비스가 늙는다. GitHub Actions(공개 레포 무료)가 매일 공개 공고를 모아 → 병합(옛 URL 보존 §31) → 빌드·시험 → 서버 사이트 폴더만 동기화 → 색인 알림까지 사람 손 0으로 돈다. 앱은 같은 빌드가 내는 `app-data/`를 원격으로 읽는다(앱 SPEC 원격 목록 절).
**유비쿼터스 언어**: `공급 회차`(하루 1회 수집→배포 한 바퀴) · `수집기`(collector/collect.py, 표준 라이브러리만, 채널별 parse 함수) · `원천 행`(SourceRow jsonl, state 「후보」) · `앱 자료`(dist/app-data/ — catalog.json·g/<slug>.json) · `상태 파일`(dist/status.json — generatedAt·open·total·newSlugs) · `화면 잠금 태그`(git 태그 `ux-passed` — UX 관문을 통과해 맥에서 배포한 마지막 커밋).
**숫자 성공 조건**:
- (구조) 워크플로 1개(`.github/workflows/daily.yml`, cron 매일 06:10 KST + 수동 실행)가 사람 손 0으로 끝까지 돈다 — 실행 1회 성공 영수증(Actions run URL).
- (손 0 실측) 공급 회차 1회 뒤 그 회차에 새로 들어온 열린 공고 ≥1건의 `/g/<slug>/`가 라이브 HTTP 200, `status.json.newSlugs`에 그 slug, 사이트맵에 그 URL, `app-data/catalog.json`에 그 행.
- (신선도) 라이브 `status.json.generatedAt`이 오늘(KST) — 매일. 이틀 이상 늙으면 판정표가 잡는다.
- (안전) 화면 파일(`src/`·`public/`·`astro.config.mjs`)이 `ux-passed` 뒤 바뀌었으면 배포를 건너뛰고 자료 커밋만 남긴다(화면은 맥 배포의 UX 관문만 통과). 배포 키는 서버에서 `rrsync`로 `/home/ubuntu/gonggo/site`에만 쓸 수 있다.
**인수 조건 (Given/When/Then)**:
- AC-60-1: Given 채널별 저장된 목록 표본(fixture) When `collect.py`의 parse를 돌리면 Then 이름·URL·마감(YYYY-MM-DD 또는 상시)·kind가 든 원천 행이 나오고, 마감 지난 행·URL 없는 행은 0건이다.
- AC-60-2: Given 원천 행 + 이전 `data/listings.json` When `npm run export`(OPPS_PATH=수집 결과)를 돌리면 Then 옛 /g/ URL은 하나도 사라지지 않고 새 열린 공고가 더해진다(§31 그대로).
- AC-60-3: Given 빌드 When dist를 보면 Then `app-data/catalog.json`(열린 공고만, 앱 CatalogRow 꼴: slug·name·organizer·category·deadline·rolling·aiUse)·`app-data/g/<slug>.json`(열린 공고 상세)·`status.json`이 있고 가격 숫자 0건.
- AC-60-4: Given nginx 설정 When `/app-data/` 요청 Then `Access-Control-Allow-Origin: *`·`Cache-Control: public, max-age=600`.
- AC-60-5: Given `ux-passed` 뒤 화면 파일 변경 When 워크플로가 돌면 Then 배포 단계 건너뜀(로그 「화면 변경 — 맥 배포 대기」) · 변경 없으면 배포.
- AC-60-6: Given 수집 채널 하나가 실패(HTTP 오류·구조 바뀜 0건) When 회차가 돌면 Then 나머지 채널로 계속하고 `status.json.channels`에 채널별 건수·오류를 남긴다(0건 채널은 오류로 센다).
**비목표**: 서버에 node·빌드 설치(메모리 908MB) · 운영자 맥 데몬·cron · 유료 도구·도메인 · LLM 호출(요약·초안 생성은 이 회로 밖) · 원문 전문 복제 · 화면 변경 자동 배포.
**되돌리는 법**: 워크플로 비활성(`gh workflow disable daily.yml`) · 서버 authorized_keys에서 `gonggo-ci` 줄 삭제.
- AC-60-7(12/22): Given 새로 모은 공고와 이미 공개한 열린 공고의 자격 칸이 비었을 때 When 회차가 돌면 Then 원문 6곳에서 자격 칸을 받아(사이트마다 1초 1건, 회차당 10분까지) 채우고, 받은 값은 자료와 함께 저장한다. 칸이 없다고 확인한 주소는 14일 뒤에 다시 본다.
- AC-60-8(12/29): Given 06:10 예약이 아예 안 뜨거나(12/29) 실패한 날 When 08:40 둘째 예약이 뜨면 Then 오늘(KST) 성공한 회차가 없을 때만 돈다. 성공한 회차가 있으면 쉬고, 손으로 돌린 것은 언제나 돈다.
- AC-60-8(12/22): Given 자료의 양이 기준보다 적을 때 When 회차가 돌면 Then 기준 숫자는 그대로 두고 실행 요약에 경고를 남긴 채 배포한다. 틀린 표시·개인정보·URL 보존·자료 대량 유실은 계속 배포를 막는다.
- AC-60-9(12/22): Given 맥에서 화면을 배포했을 때 Then 새 표시 `ux-passed-<날짜시각>`이 남고, 회차는 가장 최근 표시와 견준다.
- AC-60-10(12/22): 자격 칸은 문장 전체다 — 안쪽 「」에서 잘린 글·「공고문 참조」뿐인 글은 싣지 않고(null → 다음 회차가 원문에서 채움), 「소개 ☞ 자격」은 뒤, 「자격 ☞ 지원 내용」은 앞만. 옛 값 유지 때도 새로 읽은 온전한 자격으로 바꾼다. 상세 제목·자격 되풀이 산출물 시험은 표본이 아니라 전수.
**변경 이력**: v1.40 2026-12-15 §60 추가. v1.41 2026-12-22 AC-60-7~9 — 12/16~22 회차 7번 연속 실패(12/16~19 추천 자료 크기, 12/20 조항 0건인 날의 시험, 12/21~22 자격 인용 비율·공식 표시·이달 혼자 공고 수, 12/22 영문 메모 제목 1건).

## §61 마감 상세 앱 문 + 유입원 이어 세기 (2026-12-15)
**목적**: 12/12 19:15 브리지 배포 뒤 12/15 03:30까지 실제 브라우저 세션(네이버 검색 착지) 13건 중 10건이 마감된 상세에 착지 — 마감 상세엔 브리지 카드가 없어(AC-58-2) 앱 문 클릭 0의 1차 원인. 마감 상세 첫 화면에 「지금 낼 수 있는 비슷한 대회를 토스 공고콕에서 보기」 카드를 두고, 모든 앱 문 링크에 유입원(`src`)을 실어 앱이 받은 쪽에서 이어 센다. 카드가 실제로 보였는지(`card_view`)도 세어 「안 보여서 0」과 「보고도 안 눌러서 0」을 가른다.
**숫자 성공 조건**:
- (빌드) 마감 상세 100%에 마감 카드(`data-bridge-card="closed"`) 1개, 열린 상세 100%에 기존 카드 유지, 가격 숫자 0, 앱→웹 링크 0(웹 쪽 변경이라 해당 없음 확인).
- (계측) `/intent/app-card?action=card_view|cta_click|qr_open&page=detail|closed|home&src=<유입원>` — 유입원 = 착지 referrer 분류(naver·google·chatgpt·direct·blog·other, `src/domain/visitor.ts` 같은 규칙). `visits.ts`가 유입원별 착지 → 카드 노출 → 클릭을 한 줄로 출력.
- (앱으로 넘김) 앱 문 링크에 `src=web_<page>`(+`ch=<유입원>`)가 붙어 앱 쪽 `enter_src_*` 이벤트로 이어진다.
- (결과, 외부 대기) 배포 뒤 7일 카드 노출 대비 클릭 ≥3%, 웹→앱 클릭 ≥1건/주.
**인수 조건**:
- AC-61-1(12/15 검수 개정): Given 마감 상세 When 렌더 Then 정보 행 → 「지금 낼 수 있는 비슷한 대회」(오늘 마감 제외 우선) → 마감 카드 한 줄(ListRow: 3D 아이콘·「조건에 맞는 대회만 골라 보기」·접수 중 N건·「토스에서 열기») → 끝난 원문 행 1개. PC QR 모달은 마감용 문구(「토스에서 공고콕 열기」, 초안·무료 약속 0).
- AC-61-2: Given 카드가 화면에 50% 이상 보임 When 처음 Then `action=card_view` 비콘 1회(한 페이지 한 번).
- AC-61-3: Given 착지 referrer가 m.search.naver.com When 카드 클릭 Then 비콘 `src=naver`, 이동 링크 쿼리에 `src=web_closed&ch=naver`.
- AC-61-4: Given intent 로그 When `visits.ts` Then 「유입원별: naver 착지 n · 노출 n · 클릭 n …」 한 줄, §57 운영자·시험 제외 그대로.
**UI 수용기준**: §58과 같다(토큰 색·4배수 간격·글자 ≥13px·터치 ≥44px·왼쪽 「닫기」) + 토스 UX 독립 검수 3(막힘 0·평균 ≥85).
**비목표**: 가격 표시 · 웹 결제 · 열린 상세 카드 문구 변경.
**변경 이력**: v1.40 2026-12-15 §61 추가.

## §63 신입생 입구 — 학년 제한 없는 공고 모음이 매일 손 없이 갱신된다 (2026-12-15)
**목적**: 오민성 회의(12/02) 「신입생은 링커리어 모름」 — 신입생이 검색에서 처음 만나는 페이지가 없었다. 대학생·누구나 공고 중 학년 제한(2~4학년·졸업예정·학기 이상·대학원생만)·초중고 대상이 아닌 공고에 대상 태그 「신입생」을 붙여 `/t/freshman/`을 만든다. 매일 공급 회차(§60)가 다시 빌드하므로 사람 손 0.
**인수 조건**: AC-63-1 학년 제한 없으면 태그 · AC-63-2 제한·초중고·창업자 전용은 아님 · AC-63-3 목록 필터 칩은 대상 4 + 해외 ≤5 그대로(chip:false).
**비목표**: 신입생 전용 문구·화면 새로 만들기(기존 대상 페이지 틀 그대로).
**변경 이력**: v1.40 2026-12-15 §63 추가.
## §62 주간 판정표 — 숫자가 기준 아래면 다음 조치가 이미 정해져 있다 (2026-12-15)
**목적**: 지난 실험 34건(볼트 실험대장-1214) 중 판정이 「사람이 다시 생각해야 함」으로 끝나 다음 조치가 밀린 일이 반복됐다. 주간 숫자 한 줄(볼트 `gonggo-metrics.jsonl` 주간 행)을 넣으면 지표별로 기준 통과·미달과 미리 적힌 다음 조치 1개를 사람 답 없이 고른다. 12/21(대안 A 판정)·12/27(kill 판정)도 같은 함수로 낸다.
**유비쿼터스 언어**: `주간 행`(WeeklyMetrics) · `판정 줄`(지표·기준·실측·통과 여부·다음 조치 id·조치 문장) · `조치 id`(A1~) · `kill 판정`(12/27: 모르는 사람 결제 0 → 피벗 P1).
**숫자 성공 조건**: 판정 줄의 조치 문장 중 사용자 답을 요구하는 낱말(「물어」「확인 요청」「결정 필요」「사용자」) 0 — 시험이 잡는다. 실측 칸이 null이면 그 줄은 「잴 수 없음」+조치 「측정 경로 복구」로 낸다(판정 보류 대신 조치).
**인수 조건**: AC-62-1 기준 아래면 미달+정해진 조치 · AC-62-2 null이면 잴 수 없음+측정 복구 조치 · AC-62-3 12/27 이후 모르는 사람 결제 0이면 kill 줄 「피벗 P1」 · AC-62-4 출력 조치 문장에 사용자 답 요구 낱말 0.
**비목표**: 조치 자동 실행(조치는 Jarvis 🤖 칸이 실행) · 화면 변경.
**변경 이력**: v1.40 2026-12-15 §62 추가.

### 12/16 공고 탐색 일치 — 첫 화면과 세부 필터
- 같은 회차의 웹과 미니앱 홈은 웹이 정리한 공개 목록을 같은 순서로 연다. 전체·공모전·지원사업과 필터의 해커톤·대외활동을 지원한다. 기존 미니앱 대회 전용 경로는 별도로 유지한다. 원격 자료 실패 때 기존 번들 이용, 둘 다 실패하면 재시도.
- 분야는 공고명 주제어, 대상은 공개 태그와 일치하는 것만 사용한다. 자격 판정을 대신하지 않는다. 분류·기한·검색과 교집합, 적용 개수와 목록 개수 일치, 새로고침과 뒤로에서 보존, 취소와 초기화 구분. 불러오는 동안 입력한 검색어 유실 0.
- 마감·AI 규정·기존 원문 접근 유지. 같은 공개 목록의 순서와 개수, 모바일·PC에서 필터 후 상세 → 저장 → 복귀를 확인한다.

### 12/16 다시 찾는 공고
- 홈 검색어와 분류·분야·대상·기한·정렬 조합을 사용자가 선택했을 때만 이 기기에 저장한다. 다른 탭이나 다음 방문에 한 번에 불러오고, 필요 없으면 조건별로 해제한다. 같은 검색 중복 저장은 없다.
- 이전 확인 시 일치했던 공고 ID를 현재 일치한 공고와 비교해 새로 보이는 건수를 알린다. 집계 기준은 현재 자료다. 등록 시각이나 푸시 발송으로 표현하지 않는다. 오류나 기기 내 임시 목록일 때 이전 기록을 덮지 않는다. 저장 실패를 성공으로 표시하지 않는다.

### 12/16 마감 달력
- 두 홈에 저장·마감 달력·팀원 입구를 같은 순서로 제공한다. 달력에서 현재 검색 결과의 월별·날짜별 건수와 저장 공고만 골라 볼 수 있고 날짜를 누르면 해당 목록을 연다. 마감일 없는 공고는 일반 검색에서 찾는다. 상세 후 복귀하면 날짜를 유지한다.
- 일정은 사용자가 직접 받는다. 앱에 일정 파일을 내려받는 길을 추가한다. 구글 캘린더나 다른 서비스에 직접 일정을 쓰지 않는다.

### 12/16 공고별 팀원 모집 목록
- 홈에서 프로필 작성 전에 모집 중인 공고, 필요한 역할, 협업 방식·지역, 모집 인원과 기한을 읽고 찾을 수 있다. 공고 선택과 후보 추천은 기존 흐름을 보존한다.
- 게시하려면 프로필과 별도 공개 동의가 필요하다. 기존 후보 프로필이나 모집 기록을 공개로 바꾸지 않는다. 목록에는 공고와 구조화된 조건만 표시하고 개인 소개·연락처·아이디어는 싣지 않는다. 마감 시각은 서버가 검증하며 모집자는 조기 마감할 수 있다.
- 지원은 기존 요청함·수락·거절·취소·차단·신고 및 하루 한도와 연결한다. 중복 요청, 만료·마감 후 신청, 정원 초과 수락 금지. 연락처는 서로 수락한 경우만. 로컬 합성 기기만 사용한다.

### 12월 16일 후속 검수
- 팀 API를 정적 사이트와 따로 실행할 때도 공고별 모집을 확인할 수 있도록 API 입력 생성 때 공개 ID·이름·마감 날짜와 시각을 함께 내보낸다. 개인 자료와 원문을 넣지 않는다.
- 일정 파일은 웹과 앱에서 같은 공고 식별자·마감일·3일 전 알림으로 직접 받는다.

### 팀 모집 재방문 검증
- 내 지원·내 모집을 보고 있는 동안 모집이 마감돼도 새로고침이나 화면 복귀 후 탭, 역할, 활동 지역, 검색 조건을 유지한다. 같은 방문의 이력에만 조건을 기록하고 프로필과 연락처는 기록하지 않는다.
- 지원·마감 확정 전에는 복귀로 입력을 지우지 않는다. 현황을 받지 못하면 이전 결과임을 알린다. 조회와 재시도는 지원을 전송하지 않는다.
- 웹과 앱을 로컬 빌드한 뒤 `node scripts/team-return-e2e.ts`로 양쪽의 390·1360 폭을 검증한다. 로컬 Chromium 경로는 CHROME_PATH로 지정할 수 있다.
- 홈에서 공고별 모집 중인 팀의 수를 GET /api/team/board/counts로 한 번에 읽는다. 역할별 정원과 팀 수를 섞지 않는다. 공개 동의된 모집 중 남은 자리가 있는 팀만 세며 마감·숨김·차단을 반영한다. 기기 토큰은 있을 때만 사용한다. 응답에는 공고별 팀 수만 있다. 조회 실패 시 공고 탐색을 계속 제공한다.
- 모집 중인 팀 바로가기는 웹과 앱에서 동일한 공고 식별자를 유지한다. 공개 목록 조회만으로 프로필을 만들거나 지원을 전송하지 않는다.

### 12월 17일 팀원 모집 조건
- 모집자는 모임 시간과 경험 조건을 선택해 공개할 수 있다. 서버가 제공하는 선택지만 허용한다. 기존 모집과 선택하지 않은 항목은 빈 값 그대로 둔다. 기존 서버에 선택지가 없으면 이 두 입력을 숨긴다.
- 전체 모집과 공고별 모집에서 공고·역할·지역과 함께 모임 시간과 경험 조건을 적용한다. 선택하지 않은 조건은 제한하지 않으며, 조건을 지정하면 미기재 글을 제외한다. 초기화와 같은 방문 내 복귀에 두 조건을 포함한다.
- 웹과 앱을 빌드한 뒤 웹 저장소에서 `node scripts/team-return-e2e.ts`로 확인한다. 390px와 1360px에서 23개 팀 중 처음 20개를 표시하고 더 보기를 누르면 남은 3개도 보여야 한다. PC에서 목록이 길어도 왼쪽의 조건과 새로고침이 떨어지지 않아야 한다.

### 12월 17일 · 저장한 공고 준비 상태
- 열린 저장 공고를 관심·준비 중·제출 완료로 표시하고, 같은 상태끼리 마감순으로 찾는다. 상태는 이 기기에 공고별로 기록한다. 실제 제출, 원격 전송, 알림 예약은 하지 않는다.
- 홈에서 준비 중인 저장 공고를 먼저 보고 제출 기록은 뒤로 보낸다. 직접 적은 초안과 최근 열었던 준비 틀은 계속 접근할 수 있다.
- 저장 오류 때 변경을 취소하고 이전 표시를 유지한다. 목록에서 돌아올 때 필터와 저장 내용을 복원한다. 320·390·1360px에서 가로 넘침 없이 조작한다.

## §64 구글 색인 3차 — 열린 상세 본문 보강 (2026-12-17 착수)
**목적**: §53(12/03)·§59(12/12) 뒤 12/17 재측(볼트 `raw/2026-12-17-실측-공고콕-구글색인-재측.md`)에서 GSC `sc-domain:oaksoo.com` 페이지 `*gonggo` 노출 7일 0·28일 0, `site:gonggo.oaksoo.com` 0건, URL 접두어 속성 색인 335(12/11 업데이트, 12/15와 같음). §53 「다음 수단」대로 열린 상세 쪽마다 고유 내용을 늘린다 — 원문 요약·심사 기준·준비물(v5 준비 틀 재료 재사용).
**유비쿼터스 언어**: `고유 본문 블록`(그 공고에만 있는 문장 묶음: 원문 요약 · 심사 기준 · 준비물) · `공통 행`(비슷한 공고·추천 입구·토스 문 — 모든 상세가 같은 것).
**숫자 성공 조건**: (빌드·시험) 구글 색인 대상 열린 상세(`isGoogleIndexableListing === true`)의 고유 본문 글자 수 중앙값 ≥ 600자, 공통 행 대비 고유 본문 비율 중앙값 ≥ 0.5 · 원문에 없는 문장 0(요약은 원문 인용·추출만, 생성 문장 금지). (결과, 외부 대기) 배포 후 14일 GSC gonggo 노출 7일 합 > 0, 미달이면 상세를 허브(분류·주간)로 묶어 쪽 수를 줄인다.
**인수 조건**: AC-64-1 Given 원문 요약·심사 기준·준비물 중 하나 이상 추출된 열린 공고 When 상세 빌드 Then 해당 블록이 본문(공통 행보다 위)에 나온다 · AC-64-2 Given 추출 0인 공고 When 빌드 Then 블록 0·§59 noindex 유지 · AC-64-3 Given 블록 문장 When 원문과 대조 Then 모두 원문 부분 문자열(정규화 후).
**비목표**: 생성형 요약 · 네이버 메타 변경 · 레이아웃 재설계(블록 추가만) · 배포는 게시 보류 차례가 끝난 뒤.
**상태**: 스펙만(12/17 10:32). 구현은 TDD — `tests/googleIndexBody.test.ts` 실패 확인부터.
**변경 이력**: v1.41 2026-12-17 §64 추가.

### 12월 21일 · 홈 첫 화면 확정안과 마감 시각 판정
- 홈 목록·건수·달력·필터 건수·저장 목록·「이어서 하기」는 `openRowsNow`(서울 날짜 + 시각) 하나로 지금 열린 공고만 센다. 18:00 마감은 17:59에 보이고 18:00에 빠진다. 시각이 있으면 행에 시각까지 쓴다.
- 폰 홈의 앱 문은 바로가기 옆 44px 칩 「토스 앱 열기」, 저장하면 목록 위 줄 대신 「저장한 공고 N」만 바뀐다(목록 이동 0). 390×664에서 첫 공고 시작 40% 안.

## §65 마감 연도 대조 (2026-12-22)
- 같은 한글 공고명에 마감일이 다르면 해당 원문을 먼저 대조한다. 접수 시각까지 한 날짜로 확인된 경우만 반영하고 기존 확인 기록은 보존한다.
목적: 올린 사람이 원 사이트 마감 칸에 연도를 한 해 뒤로 적으면 끝난 공고가 「낼 수 있어요」로 보인다(12/22 웹 검수 3건). 본문과 대조해 확인한 날로 싣는다.
- AC-65-1: Given 원문이 접수 기간·마감을 같은 월·일의 한 해 앞으로 말할 때 When 대조하면 Then 그 날짜와 원문 문장을 `data/deadline-fix.jsonl`에 남기고 내보내기가 옛 목록·새 목록 둘 다에 넣는다. 끝난 공고는 열린 목록에서 빠지고 상세 주소는 남는다.
- AC-65-2: Given 고칠 날짜가 글이 올라온 날보다 앞서거나(모르면 90일보다 전), 본문 기간의 시작이 끝보다 늦을 때 Then 본문 연도가 틀린 것이라 고치지 않는다.
- AC-65-3: Given 원 사이트 값이 고칠 때와 달라졌을 때 Then 확인한 값을 쓰지 않는다.
- AC-65-4: 매일 회차는 마감이 150일 넘게 남은 열린 공고의 원문을 대조한다(회차당 5분까지, 본 주소는 14일 뒤 다시). 전수는 `FAR_DAYS=0 node scripts/check-deadlines.ts`.
- AC-65-5: Given 위비티 목록의 D-n이 하루 어긋났을 때(12/22 열린 158건 중 51건) When 수집하면 Then 첫 공고 상세의 접수 마감과 견줘 ±1일이면 모두 옮긴다. 대조 단계는 위비티 공고를 마감 거리와 무관하게 상세 접수기간과 맞춘다(3일 넘게 다르면 그대로).
- AC-65-6: unstop의 마감은 대회 끝나는 날이 아니라 참가 신청 마감이다(둘 중 이른 날). 이미 실은 공고는 대조 단계가 상세 API로 맞춘다.
- AC-65-7: devpost는 상세가 자동 접속을 막으므로 공개 목록 API의 제출 기간 끝 날과 맞춘다(마감 거리와 무관). 하루 늦은 값은 한국 시각으로 옮긴 마감이라 둔다(12/22: 47건 중 10건 바로잡음).
- AC-65-8: 원문이 404·410이면 막힌 사이트와 구분해 따로 알린다. 사람이나 에이전트가 원문 삭제를 확인하면 `data/takedown.json`에 적어 내린다(12/22: 올포영 21건·devpost 2건, 주소만 바뀐 devpost 2건은 새 주소로).

## §66 구글 색인 4차 — 원문 공고 내용 싣기 · 팀·초안 목록 매일 갱신 (2026-12-22)
**왜**: 콘솔 실측(12/22) — 노출은 10/21까지 하루 최대 805회였다가 10/22 196, 10/27 뒤 0. 색인 보고서의 「색인 335」는 모두 10/7~10/23에 읽은 옛 기록이고 URL 검사 표본 8쪽은 전부 「크롤링됨 - 색인 안 됨」. 노출되던 922쪽 중 595쪽이 404(10/13~11/02 재생성이 옛 공고를 지움, 11/22부터 보존). 구글은 10/20~23에 404를 368번 만났다. 상세 200쪽 표본의 그 공고만의 글은 중앙값 166자(전체의 17%). 바깥 링크 0.
**성공 조건**: (빌드) 구글 대상 상세의 고유 글 중앙값 ≥ 350자 · 사이트맵이 늘지 않는다 · 상세 ≤ 40KB. (외부) 배포 14일 뒤 2027-01-05 노출 7일 합 > 0, 아니면 상세를 허브로 묶는다(§64).
- AC-66-1: Given 7개 사이트의 원문 When 옮기면 Then 본문 칸의 줄만 고르고 만들지 않는다. 연락처·링크·접수 날짜·포털이 붙인 요약은 뺀다. 마감은 마감 칸 하나만 말한다(§65).
- AC-66-2: 상세는 여섯 줄 높이만 보이고 나머지는 접는다. 40KB를 넘는 쪽은 빌드 뒤 그 쪽에 없는 부품의 스타일 규칙부터 던다(pageCss). 그래도 넘치면 접은 칸의 뒤 묶음을 통째로 — 이름표 묶음 가운데는 자르지 않는다(12/22 채점 r1: 5개 분야 중 뒤 둘이 잘림).
- AC-66-2b: 내용이 실린 열린 상세는 4화면을 넘을 수 있어 「맨 위로」를 켠다(12/08 공통 결정 A에서 상세만 바뀜).
- AC-66-3: 옮긴 내용이 없고 그 공고만의 글이 120자 미만이면 구글에는 내지 않는다(네이버 유지). 내용이 생겼다는 까닭으로 대상을 늘리지 않는다.
- AC-66-4: 매일 회차가 새 공고의 내용을 옮기고(회차당 5분) data/body.jsonl을 저장한다. 끝난 공고의 글은 지운다.
- AC-66-5: 빌드가 팀 모집·AI 초안 목록을 dist/app-data에 싣고, 서버는 5분마다 확인해 재시작 없이 바꾼다. 깨졌거나 두 파일의 공고가 다르면 앞 목록을 지킨다.
- AC-66-6: 이름표(「참가 대상」)는 제 답과 함께만 싣는다. 짧은 답(「제한 없음」)도 옮기고, 답이 빠지면 이름표도 뺀다. 날짜 줄은 원문의 이름(「결과 발표」)을 잃지 않는다. 저장은 `## ` 앞머리(12/22 채점: 이름표로 끝나는 미리보기 192~222쪽 → 0).
- AC-66-7: 순서는 무슨 공고인지 → 혜택 → 나머지. 이름표 없는 글은 법 조항·자격보다 지원 내용·한도액이 먼저. 글은 고치지 않는다.
- AC-66-8: 칸은 앱 초안 홍보 위. 펴는 줄은 아래 화살표·「접기」, 끝에도 접기. 펴 놓고 다녀오면(뒤로) 펼친 채다. 영어 원문뿐이면 한국어 안내 한 줄을 먼저 둔다.
- AC-66-9: 문장 중간에서 시작하거나 괄호 짝이 깨졌거나 포털 글·메일 주소가 섞인 심사 기준·개요 인용은 싣지 않는다.
- AC-66-10: PC(900px↑)는 오른쪽 두 상자가 20px 간격으로 붙고, 뒤로 화살표는 본문 왼쪽 끝에 맞춘다.
- AC-66-11: 이름표 묶음은 성할 때만 싣는다. 답을 한 줄이라도 못 옮기면(주소가 문장 가운데 든 줄·긴 줄·금지 낱말) 묶음째 뺀다. 접수 날짜·문의·계좌처럼 일부러 뺀 줄은 예외이고, 그 때문에 번호가 건너뛰면 번호를 뗀다. 길이 한도도 묶음 단위로 지킨다(12/22 재채점 막힘).
- AC-66-12: 이름표는 사전 낱말 말고도 원문의 표시(h 태그·줄 전체 굵게·■·끝의 「:」)로 알아본다.
- AC-66-13: 자격 칸과 일부만 겹치는 자격 묶음은 「누가 낼 수 있나요?」가 온전히 보인다. 칸 끝에는 「일부만 옮겼어요」를 둔다.
- AC-66-14: 영어 원문뿐이면 한국어 안내에 자격 칸과 원문의 총상금을 붙인다. 값이 없으면 그 문장이 없다.
- AC-66-15: 원문의 표는 한 행을 한 줄로 옮기고 칸 이름을 붙인다(「대상 · 인원 2 · 상금 200만원」). 머리글이 두 줄이면 합친다. 어느 칸의 값인지 모르는 표는 이름표 묶음째 뺀다(bodyTable).
- AC-66-16: 이름표 없는 글도 「마감」「주민등록」 같은 낱말만으로 줄을 빼지 않는다. 이어진 목록에서 한 줄을 못 옮기면 그 목록을 통째로 뺀다. 소수(1.3매·평점 3.5)는 날짜가 아니다.
- AC-66-17: 목록 칸의 굵은 한 줄은 이름표가 아니다. 접수 방법에서 주소를 뺐으면 내는 길(이메일·온라인·우편)이 남을 때만 싣는다. 발표 날짜만 남으면 칸을 싣지 않는다.
- AC-66-18: 자격 값이 없고 아래 내용에 자격이 실렸으면 자격 칸은 「아래 공고 내용에 있어요」. 영어 안내의 상금은 +·K·lakhs까지, 끊긴 값이면 문장이 없다.
- AC-66-19: 모음 사이트 분류는 「제한 없음·일반인」인데 공고 내용의 자격이 나이·성별·지역·신분을 가리면 「누구나」라 하지 않고 원문 자격을 쓴다. 나이만 판정에 쓰고, 여럿을 받는 글에서 하나만 골라 「안 맞음」이라 하지 않는다. 나이를 안 가린다고 적었거나 일반부가 있으면 그대로 둔다(bodyElig).
- AC-66-19a: 관할구역이 일부 시군구인 공고는 해당 시도 안과 미입력은 확인 필요, 밖은 안 맞음.
- AC-65-t: 접수 기간 줄에서 마감일 바로 뒤의 시각을 읽어 빈 마감 시각(또는 모음 사이트의 23:59)을 채운다. 서로 다르거나 활동·발표 날짜면 읽지 않는다. 자격 칸에 들어온 다른 공고 제목은 비운다.
- 잰 값(12/22): 이름표 바로 아래 답이 원문 다음 줄과 다른 곳 387 → 73(일정 묶음과 주소가 든 줄은 뺀 수, 남은 것은 접수 날짜를 일부러 뺀 곳과 되풀이된 이름표), 글 끝이 이름표 54쪽 → 0, 번호 건너뜀 73쪽 → 7.
- AC-66-20: 자격은 싣지 못한 묶음과 「모집대상: …」 한 줄까지 본 원문(whoSaid)으로 판정한다. 나이 위 끝·겪은 일·장애 등록으로 가리면 「누구나」가 아니다. 대학생 말고도 받으면 「대학생 등」이라 적고 누르면 자격이 적힌 자리로 간다(12/23 채점 r1~r3).
- AC-66-21: 영어 원문이 특정 학교·전공·나이만 받으면 한국어 안내와 자격 칸이 분류를 말하지 않는다. 학생 대회면 「누구나」라 하지 않는다. 「up to」는 「최대」(englishLimit).
- AC-66-22: 「연령 0~99999」「Unstop 필터」 같은 저장값은 화면·조항·자료 어디에도 없다(tidyElig, 전수 0).
- AC-66-23: 마감 날짜가 섞였어도 분량 조건은 남긴다. 접수 마감과 다른 날의 제출일(과제·최종 산출물)은 일정에 남긴다. 「오디션 일정」의 날짜 줄은 시각만 남기지 않는다. 이름만 남는 SNS 채널 칸은 싣지 않는다.
- AC-66-24: 마감 시각은 「18:00 - 1차 심사」의 줄표를 범위로 읽지 않는다. 모음 사이트의 23:59보다 본문 시각이 먼저, 「11:59:59pm」은 23:59(termTime).
- AC-66-26: 영어 공고는 모음 사이트 분류칸(「Eligibility: All」)보다 원문의 자격 문장이 먼저다. 자격 칸·한국어 안내·「누가 낼 수 있나요?」가 같은 줄에서 나온다. 원문이 다음 단계 이야기(shortlisted)만 하면 자격으로 읽지 않는다(englishWho, 12/23 실조작 검수).
- AC-66-27: 자격 칸은 이 공고의 자격이 아래에 있으면 언제나 그 자리로 간다. 목록(/t/…)으로는 아래에 자격이 없을 때만 나간다. 「대상 : 150만 원」 같은 상 이름은 자격이 아니다(whoLineOf). 스크립트가 옮긴 초점에는 테두리를 그리지 않는다.
- AC-66-28: 접수 마감보다 뒤에 내야 하는 날(「… 제출 …: 날짜」)은 이름·칸·길이 한도와 상관없이 남긴다. 과제에 따라 마감이 둘이면 이른 날을 마감 칸에, 두 날이 든 문장을 내용에 둔다.
- AC-66-25: 검색은 띄어 쓴 낱말이 모두 들면 찾는다. 한 타씩 치는 중간 글자(「산청 건족」)에서도 0건이 되지 않는다(core matchesQuery — 세 문 공통).

## §67 자격은 확인된 것만 (2026-12-23)
- AC-67-1: 「누구나」「대학생」은 원문의 자격 문장에서 아는 말을 모두 지웠을 때 남는 글자가 0일 때만 쓴다. 하나라도 남으면 자격 칸은 「아래에서 자격 확인」이고 누르면 원문 자격 문장으로 간다(eligConfirm).
- AC-67-2: 확인 못 한 공고(unsure)는 「질문 3개」에서 「맞음」이라 하지 않는다. 안 맞는 나이는 그대로 「안 맞음」. 태그는 목록 거르기에만 쓴다.
- AC-67-3: 다른 나라 사람만 받는 것이 확실하면 「인도에 있는 학교 학생만」으로 적고 「안 맞음」. 나라가 둘 이상이거나 세계 어디나 받는 말이 있으면 나라를 말하지 않는다.
- AC-67-4: 영어 안내 글은 분류로 대상을 넘겨짚지 않는다. 모음 사이트의 분류칸은 자격 인용으로 싣지 않는다.
- AC-67-5: 접수 뒤에 꼭 내야 하는 날을 규칙이 놓친 공고는 원문 줄을 그대로 옮긴다(data/body-late.jsonl). 확실하지 않은 쪽은 새 칸만 끈다(data/body-off.json, 까닭과 함께).
- AC-67-6: 추천은 같은 대회의 사본을 하나로 세고 3개를 채운다(core recommend). 추천 자료의 자격 인용은 영어 50·확인 못 함 80·확인됨 120자.
- AC-67-7: 목록 행의 「신입생」은 「대학생」이나 「대학생 등」이 같은 행에 보일 때만 적는다. 확인 못 한 공고와 다른 나라만 받는 공고에는 적지 않는다. 거르기 태그와 /t/freshman/은 그대로.
- AC-67-8: 필터의 「N건 보기」는 목록과 같은 거르기 대상(facets)으로 센다. 누른 뒤 나오는 건수와 같다.

## §68 모두 무료 (2026-12-23 사용자 결정)
이 절이 앞 절의 구독·잠김·무료 1개·토스 앱으로 보내는 문(§33 문 1개, §50·§54·§55 잠김 화면과 구독 결정, §58·§61 앱 연결 카드와 QR) 기준을 모두 대신한다. 옛 기준은 기록으로만 둔다.
- AC-68-1: 웹 어디에도 가격·구독 권유·잠금·횟수 무료 글자가 없다. 약관·환불 안내에는 옛 결제자를 위한 설명만 남는다.
- AC-68-2: 완성본의 모든 파일에 토스 앱 주소와 앱 문 기록이 0이다. 공유 글도 웹 주소를 쓴다.
- AC-68-3: 준비 틀은 처음 온 사람에게도 모든 항목이 열린다. 연 횟수를 세어 막지 않는다. 저장한 공고와 연 기록은 지우지 않는다.
- AC-68-4: AI 초안은 화면을 여는 것만으로 만들지 않는다. 저장된 초안은 바로 보이고, 없으면 사람이 「AI 초안 만들기」를 눌렀을 때만 POST로 만든다. 상세와 맞는 대회에서 누른 것도 한 번의 누름으로 친다.
- AC-68-5: 새로 만들기는 한 사람당 하루 3번(기기 번호 또는 주소의 해시), 같은 주소 하루 100번, 하루 전체 400번 가운데 끝 100번은 주소마다 3번까지. 저장된 초안을 보는 것은 세지 않는다. 다 쓰면 내일 다시 된다고 말하고 준비 틀은 그대로 쓴다.
- AC-68-6: AI를 금지한 대회와 글을 내지 않는 대회에는 초안 버튼을 보이지 않고 준비 틀만 연다.
- AC-68-7: 옛 구독 주소(/start/subscribe/)는 준비 화면으로 넘긴다. /pro/는 무료 안내로 남긴다.
- 검사: `tests/draftFlow.test.ts`, `tests/dist/oneDoor.test.ts`, `deploy/api/test/draftQuota.test.mjs`, `node scripts/free-e2e.ts <주소>`(폰 390·PC 1280에서 처음부터 초안까지).
- AC-68-8: 화면 모양은 볼트 「정한 모양 — 모두 무료」(12/23) 표를 따른다. 저장과 주 버튼은 상세에 한 번씩만 있고 폰은 하단 바, PC(900 이상)는 오른쪽 340 상자(위 80에 붙음)다. 원문은 정보 줄에 둔다. 3번을 다 쓰면 흐린 AI 버튼 없이 틀 복사하기 하나만, 실패하면 「다시 만들기」. 검사 `tests/freeShape1223.test.ts`.
- AC-68-10: 한도 안내 두 줄(`DRAFT_NOTE`)은 상세·맞는 대회·준비·편집에서 누르기 전에 보인다. 편집의 횟수·기다림·까닭 글은 만들기 버튼 바로 위, 복사 글은 하단 바 위 8의 알림(`showToast`, 3.2초)이다. PC 준비 화면은 상세와 같은 1060 틀이라 뒤로 화살표와 내 정보 자리가 같다. 원문 화살표는 그림(`.out`)이다. 검사 `tests/smallShape1223.test.ts`, `scripts/small-shape-e2e.mjs`.
- AC-68-9: AI로 다듬기만 되는 대회는 주황 「AI는 다듬기만 돼요」로 보이고 초안 버튼이 없다. AI를 써야 하는 대회와 AI 부문이 있는 대회는 금지로 보지 않는다.

## §69 같은 공고는 한 쪽 · 캘린더 알림 두 번 (2026-12-23)
용어: 같은 공고 열쇠 `noticeKey` · 합치기 `mergeSame` · 옛 주소 표 `data/moved.json`(`Moved`) · 저장한 것 옮기기 `moveStored` · 알림 날 `alarmDays`.
- AC-69-1: 이름·주최·마감이 모두 같으면(띄어쓰기·기호·대소문자 무시) 같은 공고다. 주최나 마감이 비면 합치지 않는다.
- AC-69-2: 글 안에서 주소로 부르는 쪽, 이미 남긴 쪽, 옮겨 둔 내용이 많은 쪽 차례로 남긴다. 없는 칸만 사라지는 쪽에서 채우고, AI 금지는 한 곳에만 있어도 금지다. 23:59와 이미 본문에 있는 자격 문장은 옮기지 않는다. 심사 기준·준비물 자료도 남은 쪽으로 옮긴다.
- AC-69-8: 장부에서 중복으로 확정한 두 공고가 모두 공개 중이면 주최와 접수처를 대조해 한 쪽만 남긴다. 옛 주소는 남은 공고로 이어지고 신청 주소와 문의처는 빠지지 않는다. 연도만으로 합치지 않는다.
- AC-69-7: 사라지는 쪽의 글에만 있던 줄은 종류를 가리지 않고 원문 그대로 `data/body-borrow.jsonl`에 두고, 공고 내용의 같은 제목 끝에(없으면 맨 끝에) 싣는다. 남는 글에 그런 대목이 없으면 대목째, 있으면 새 날짜·숫자나 조건이 든 줄만 옮긴다. 인사·홍보 글은 뺀다. 모음 사이트끼리 자격이 어긋나면 주최 원문에 맞는 쪽을 `movedFile.ts`의 RIGHT·WRONG에 까닭과 함께 적는다.
- AC-69-3: 합친 쪽은 다시 모아도 옛 주소로 되살아나지 않는다. 매일 회차는 새로 모은 사본만 버리고, 이미 나간 두 쪽을 합치는 것은 맥에서 `node scripts/merge-same.ts` 뒤 deploy.sh로 한다(회차는 서버의 옛 주소 표를 못 바꾼다).
- AC-69-4: 옛 주소의 상세·읽는 법·캘린더 파일은 남은 쪽으로 301, `?g=옛 공고`인 준비·초안·팀 화면도 301. 앱 자료는 남은 쪽 값을 그대로 준다.
- AC-69-5: 이 기기의 저장 목록·연 기록·준비 상태·체크·초안을 새 주소로 옮긴다. 새 주소에 이미 쓴 글이 있으면 둘 다 남긴다.
- AC-69-6: 단건 캘린더 파일의 알림은 7일 전과 1일 전 아침 9시다. 그 아침이 오늘이거나 지났으면 넣지 않는다(7일 남으면 1일 전만, 오늘·내일 마감은 일정만). 화면의 알림 글은 파일과 같은 함수로 만든다. 상세의 캘린더 줄도 `/intent/cal/add/<slug>`로 센다.
- 검사: `tests/mergeSame1223.test.ts`, `tests/calendar.test.ts`, `tests/dist/movedDist.test.ts`.
- AC-69 추가(12/24): 이름 토막만 닮은 다른 공고는 한 줄로 묶지 않는다. 낱말 앞머리는 남는 글자가 3자까지일 때만 같은 낱말이고(청소년 ↔ 청소년교육지원장학금은 다름), 주최를 아는 쪽 이름에 든 주최가 다른 쪽 이름에 없으면 다르며(기획사 오디션), 주최 괄호 뒤 글자도 견준다. 검사: core `sameContest1224.test.ts`.
- AC-69 추가(12/24): 서류로 신청하는 지원(생계지원금, 장려금, 바우처)의 준비 틀은 자격·서류·접수이고 사업계획 항목이 없다. 검사: core `benefitFrame1224.test.ts`.
- AC-69 추가(12/24 밤): 모음 사이트마다 이름이나 주최를 조금 달리 적은 같은 공고도 한 쪽이다. 저절로 묶는 것은 ① 이름·주최·마감 열쇠 ② 위비티의 같은 글 번호(ix) ③ 느슨한 이름(`looseName`: 지역 아닌 머리표, 그림 글자, (~12/31)·(내용수정)·(총상금 …) 꼬리, 「분야 : …」, 끝의 모집·공고·안내·개최를 뗀 것, 8자 이상) + 같은 마감 + 맞는 주최(한쪽만 비었거나 한쪽에 들어 있음, 둘 다 비면 안 묶음. 다만 기업마당과 K스타트업 한 짝은 이름이 12자 이상이면 묶음)다. 그 밖은 사람이 원문을 열어 `data/same-notice.json`에 적는다(same: 합칠 묶음과 keep, apart: 닮았지만 다른 짝 — ②③으로도 묶지 않는다). 매일 회차도 같은 규칙으로 새 사본을 버린다. 남는 쪽이 못 읽은 나이·지역·학생만 조건은 사라지는 쪽에서 채운다. 검사: `tests/sameNotice1224.test.ts`.
- AC-69 추가(12/27): 수정공고가 새 글로 따로 올라오면 수정공고 쪽을 남기고 공고 내용도 수정공고 붙임 글로 싣는다(모두의 창업 멘토기관 제2026-696호). 저절로 묶지 않는다: 매일 회차는 새 사본을 버리므로 수정공고가 사라진다. 케이스타트업에서 원문 접수기간이 실린 마감보다 일찍 끝난 공고는 `data/deadline-fix.jsonl`로 닫는다. 검사: `tests/sameNotice1227.test.ts`.

## §70 부문마다 마감이 다른 공고 (2026-12-23)
용어: 부문 마감 `DeadlineTrack` · 자료 `data/deadline-tracks.jsonl`(주최 원문 문장과 함께) · 지금 부문 `currentTrack` · 붙이기 `withTrack` · 남은 부문 `tracksLeft`.
- AC-70-1: 부문·회차·지역마다 접수 마감이 다르면, 아직 안 지난 가장 이른 마감을 그 공고의 마감으로 쓰고 상세의 마감 줄 앞에 부문 이름을 붙인다. 목록의 남은 날과 차례도 같은 날을 따른다. 모두 지나면 마지막 부문으로 마감 처리한다. 참가비만 달라지는 얼리버드, 신청 뒤에 내는 결과물 마감은 부문이 아니다.
- AC-70-2: 캘린더 파일과 구독 달력에는 안 지난 부문마다 일정을 하나씩 담는다. 알림은 일정마다 §69 규칙 그대로다. 마지막 부문은 전부터 쓰던 일정 번호를 이어 쓴다.
- AC-70-3: 화면을 만든 뒤 날이나 시각이 지나도 상세·목록·찾기가 다음 부문으로 바뀐다(DAY_SCRIPT `data-tracks`, pool.json 18번째 칸).
- AC-70-4: `listings.json`의 마감은 모은 값 그대로 둔다(같은 공고 열쇠와 마감 고침이 그 값을 쓴다). 초안과 팀 모집은 마지막 부문이 끝날 때까지 연다.
- 검사: `tests/tracks1223.test.ts`, `tests/dist/tracksDist.test.ts`.

## §71 부문 이름은 날짜 앞에 · 대회 없는 준비 화면 · 복사 알림 (2026-12-23)
모양은 볼트 「정한 모양 — 부문 마감과 남은 작은 것」(12/23)을 따른다. 용어: 목록 마감 글자 `dueText` · 부문 줄 `trackLine` · 상세 둘째 줄부터 `trackRest` · 알림 자리 `toastSpot`.
- AC-71-1: 목록·비슷한 공고는 「고등부 2027년 1월 8일(금), 중등부 1월 24일(일) 마감」. 둘째 날짜는 시각을 빼고, 첫 날짜와 해가 같으면 해도 뺀다. 셋째부터는 「외 N개」. 남은 날 표시는 가장 이른 부문 하나.
- AC-71-2: 찾기·맞는 대회·저장 목록·이어서 하기·자격 찾기도 같은 함수로 쓴다(pool.json 18번째 칸에 이름, checker.json `ts`). 한 줄로 잘리는 준비 화면 정보 줄, 미리보기, 점검표, 팀 카드는 첫 부문만.
- AC-71-3: 상세는 마감 줄 바로 밑에 남은 부문을 모두 한 줄씩(15/24) 적고 접지 않는다. 날이 지나면 첫 줄·둘째 줄·외 N개가 함께 당겨진다(DAY_SCRIPT `data-trk`).
- AC-71-4: PC(900 이상)에서 보여 줄 대회가 없는 준비 화면은 두 칸 틀을 쓰지 않고 그림·글·버튼을 가운데 한 줄로 둔다. 버튼은 글 아래 40, 340×56. 상세와 준비의 한도 글은 가운데 정렬.
- AC-71-5: 떠 있는 하단 바가 없는 화면의 복사 알림은 누른 버튼 아래 8(자리가 없으면 위 8)이고 스크롤하면 따라간다. 상자 버튼에는 같은 폭으로 앞마디만. 마우스를 쓰는 기기에는 길게 누르라고 하지 않는다.
- AC-71-6: 마감 시각이 지난 부문은 그날 바로 뺀다. 찾기·저장 목록·후기 고르기·맞는 대회도 지금 시각을 넘겨 배지와 글이 같은 부문을 말한다.
- AC-71-7: 화면에 그리는 마감 날짜 「1월 24일(일)」은 한 덩어리다(`keepDate`). 복사하는 글과 검색에 내는 글은 그대로.
- 검사: `tests/trackShape1223.test.ts`, `tests/dateKeep1223.test.ts`, `scripts/track-shape-e2e.mjs`.

## §72 공유 · 캘린더 자리 · 앞줄 접기 · 분야 묶음 (2026-12-23)
목적: 월 사용자 10만 명으로 가는 길 가운데 검색(분야 묶음)과 소개(공유)를 연다. 모양은 볼트 「정한 모양 — 묶음, 공유, 캘린더, 공유 그림」(12/23)을 따른다. 하지 않는 것: 달 묶음, 카카오 전용 단추, 토스 앱으로 가는 링크, 폰 준비 화면과 초안 글 바꾸기.
용어: 고르는 창 `openCalendarSheet` · 창의 글과 주소 `calendarChoice` · 날마다 다른 일정 파일 `calendarDays` · 공유 `shareListing` · 접기 `foldRows` · 분야 묶음 `BUNDLES` · 같은 대회 `sameNotice`.
- AC-72-1: 상세의 마감 줄 바로 밑에 캘린더에 담기. 할 일 묶음에는 캘린더 줄이 없다. 창의 글은 여는 날로 정하고 받는 파일의 알림과 늘 같다. 만든 날 뒤 사흘 안에 알림이 달라지는 공고는 그날부터 쓸 파일(`/cal/g/<slug>.<날짜>.ics`)을 함께 만든다. 상시·마감됨은 단추가 없다. 부문마다 마감이 다르면 파일에는 남은 부문이 모두, 구글에는 가장 이른 부문만 담기고 그렇게 적는다. 두 줄 가운데 하나를 누르면 `/intent/cal/add/<slug>`로 한 번 센다(창을 연 것은 세지 않는다).
- AC-72-2: 공유는 폰이면 폰의 공유 창, PC와 공유 창이 없는 폰이면 주소 복사. 보내는 것은 이름과 `?from=share`가 붙은 주소뿐이고 canonical은 원래 주소다. 방문 집계의 유입원에 `share`로 센다. 공유 창을 그냥 닫으면 아무 말도 없다.
- AC-72-3: 첫 화면과 찾기에서 아무것도 안 고른 첫 모습이나 분류 알약만 고른 때는 3일 안(오늘·내일·모레) 마감을 한 줄로 접고 D-3부터 보인다. 건수는 접힌 것까지 센 전체다. 줄을 누르면 그것만 마감 차례로 보이고 위 칸에 알약이 켜진다. 상세에 갔다 돌아와도 그대로다.
- AC-72-4: `/c/contest/{student,photo,video,design,idea}/`. 공모전만, 오디션 뺌. 확실히 같은 대회는 한 줄(주최 주소가 있고 내용이 많은 줄)이며 이 합치기는 이 쪽들과 `contest-*` 캘린더에만 쓴다. 3일 안 마감은 목록 끝 묶음으로 가고, 나머지가 5건보다 적으면 접지 않는다. 0건이면 쪽은 남기고 공모전 전체로 가는 줄만 둔다. 화면을 만든 뒤 날이 지나면 묶음과 건수를 여는 날로 다시 나눈다.
- AC-72-5: 캘린더로 받기 쪽(분류, 대상, 분야 묶음 모두)에 적는 건수는 목록이 아니라 파일에 든 공고 수다. 며칠 안의 마감만 들어가는지와 더 먼 마감은 나중에 저절로 들어온다는 말을 같이 적는다(`feedLead`).
- AC-72-6: `npm run visits`가 공유로 들어온 사람과 캘린더에 담기를 누른 사람, 담은 공고 수를 한 줄로 낸다. 우리 주소와 시험 표식은 뺀다.
- 검사: `tests/share1223.test.ts`, `tests/calAdds1224.test.ts`, `tests/dist/bundleDist.test.ts`, `scripts/share-e2e.mjs`.

## §73 공고별 공유 그림 (2026-12-24)
목적: 공유한 링크가 대화방에서 어떤 공고인지, 언제까지인지 바로 읽히게 한다. 모양은 볼트 「정한 모양 — 묶음, 공유, 캘린더, 공유 그림」 4번(12/23)을 따른다. 하지 않는 것: 남은 날(D-n)과 건수 적기, 검은 그림, 마감된 공고의 그림.
용어: 그림에 적는 글 `OgCard` · 파일 이름 `ogImagePath` · 자리 셈 `layoutOg` · 공통 그림 `OG_COMMON`.
- AC-73-1: 접수 중인 공고 상세의 og:image는 분류, 이름(상세 제목과 같은 이름), 주최, 마감 날짜와 시각이 적힌 1200×630 그림이다. 상시는 상시 모집, 주최를 모르거나 이름에 이미 있으면 그 줄을 뺀다. 부문마다 마감이 다르면 상세 첫 줄과 같은 부문 이름을 앞에 붙이고, 자리가 모자라면 부문 이름만 줄인다. 반년 넘게 남은 마감에는 해를 적는다.
- AC-73-2: 묶음 다섯 쪽은 공고 모음 그림. 마감된 공고와 다른 화면은 공통 그림.
- AC-73-3: 적는 글이 바뀌면 파일 이름이 바뀐다. 날만 지나서는 안 바뀐다.
- AC-73-4: 글꼴은 `assets/fonts`의 Pretendard를 글자 모양 그대로 그려, 맥과 매일 회차가 같은 그림을 만든다. 글꼴에 없는 그림 글자는 빼고, 없는 글자(일본어 등)가 이름에 있으면 공통 그림을 쓴다.
- AC-73-5: 그림을 못 만들면 그 쪽의 og:image만 공통 그림으로 바꾸고 배포는 이어 간다. 없는 그림을 가리키는 쪽은 0이다.
- 검사: `tests/ogImage1224.test.ts`, `tests/dist/ogImageDist.test.ts`.

## §74 되돌릴 웹 사본은 최근 3개만 (2026-12-24)
목적: 올릴 때마다 손으로 뜬 사본(하나에 약 0.5GB)이 27개 쌓여 서버 디스크가 94% 찼다. 차면 웹과 방문 기록이 멈춘다. 하지 않는 것: 접속 기록, 팀 자료, 초안 저장분, 설정 사본, 다른 서비스 폴더 지우기.
용어: 되돌릴 사본 `site.prev-<이름>` · 뜨고 지우는 곳 `deploy/aws/site-backup.sh` · 지운 기록 `site-backup.log`(서버 공고콕 폴더).
- AC-74-1: 맥에서 올리면 웹 폴더를 바꾸기 전에 사본을 저절로 뜨고, 만든 때로 최근 3개만 남긴다. 지우기 전에 이름과 크기를 기록에 적는다. 매일 회차는 사본을 안 만들어 수가 늘지 않는다.
- AC-74-2: 3개 이하면 안 지운다. 링크는 건드리지 않는다.
- AC-74-3: 컨테이너가 쓰는 사본은 남긴다. 쓰는지 모르거나 기록을 못 적으면 하나도 안 지우고 배포를 멈춘다.
- AC-74-4: 사본을 못 뜨면 웹 폴더를 바꾸지 않는다.
- 검사: `tests/siteBackup1224.test.ts`.

## §75 팀이 필요 없는 공고의 할 일 줄 (2026-12-24)
목적: 혼자만 내거나 서류로 신청하는 공고에 맞지 않는 팀원 찾기와 심사 4가지를 뺀다. 모양은 볼트 「정한 모양 — 상세의 할 일 줄」(12/24)을 따른다. 하지 않는 것: 주 버튼(초안을 만들 수 있는지)과 그 글자 바꾸기, 심사 4가지 쪽 주소 지우기, 저장한 공고 비교와 목록의 모집 수.
용어: 팀이 필요 없는 종류 `Teamless`(`teamlessKind`, 자료를 붙인 것은 `teamlessOf`) · 할 일 줄 `actionRows` · 줄이 없는 묶음 `data-none`.
- AC-75-1: 장학, 서류로만 받는 지원금, 오디션, 원문에 개인만 된다고 적힌 공고만 가른다. 원문에 팀도 된다는 말이 있거나 아무 말이 없으면 지금처럼 둔다. 이름으로 보탠 지원금은 이 줄들에만 쓰고 core draftGate는 안 건드린다. 단체, 듀엣, 밴드도 받는 오디션은 둔다(걸그룹처럼 뽑아서 만드는 그룹은 뺀다). Team Size가 Individual이나 1이면 개인만이고, Individual participation 한마디나 1 member에 연합팀이 되는 것은 둔다.
- AC-75-2: 네 종류 모두 팀원 찾기와 후보 보기를 뺀다. 심사 4가지는 서류로만 받는 지원금에서만 뺀다. 요건 검토는 그대로다.
- AC-75-3: 줄이 하나도 없으면 제목과 자리를 함께 없앤다(폰은 앞 칸 끝에서 비슷한 대회까지 32, PC 상자는 저장과 공유에서 끝). 쓰던 초안이 있으면 그 줄 하나와 제목이 나온다. 만든 뒤 마감된 화면에서는 펼치지 않는다.
- AC-75-4: PC 첫 화면 미리보기의 팀원 찾기도 같은 판정으로 뺀다.
- 검사: `tests/teamless1224.test.ts`, `tests/dist/teamlessDist.test.ts`, `scripts/teamless-e2e.mjs`.

## §76 쪽마다 정말 바뀐 날 (2026-12-24)
목적: 사이트맵 1,640쪽의 고친 날이 날마다 모두 오늘이라 네이버 로봇이 새 공고를 구별하지 못했다(이틀 동안 읽은 상세 114쪽 가운데 열린 것 23쪽). 성공 조건: 자료가 안 바뀐 쪽은 다음 날에도 날짜가 그대로이고, 2027-01-07에 같은 방법으로 이틀을 재서 열린 상세 23쪽보다 늘었는지 본다. 하지 않는 것: 마감 지난 쪽 지우기나 검색에서 빼기, 화면 바꾸기.
용어: 고친 날 표 `PageDates`(`dist/page-dates.json`, 나가 있는 판의 것이 기준) · 내용 지문 `detailContent` `listContent` · 날짜 적기 `stampPages` · 알릴 주소 `changedPaths`.
- AC-76-1: 상세는 그 공고의 자료(마감, 상금, 자격, 옮긴 내용, 심사 기준, 부문 마감, 마감됨)가 바뀐 때만 날짜가 바뀐다. 남은 날, 비슷한 대회, 단추나 모양이 바뀐 것은 아니다.
- AC-76-2: 목록 쪽은 실린 공고가 들고 나거나 그 공고의 자료가 바뀐 때, 공고가 없는 쪽은 본문 글이 바뀐 때.
- AC-76-3: 사이트맵 `lastmod`와 쪽 안의 `dateModified`가 같은 날이다.
- AC-76-4: 색인 알림(IndexNow)은 앞 판보다 새로 생기거나 바뀐 주소만 보낸다. 매일 회차와 맥 배포가 모두 보낸다. §15 Q4의 「전부」를 대체.
- AC-76-5: 앞 판의 표를 못 읽고 받아 둔 것도 없으면 만들기를 멈춘다(모두 오늘로 적히는 것을 막음). 표가 없는 첫 판(404)만 모두 지금으로 적는다.
- 검사: `tests/pageDates1224.test.ts`, `tests/dist/pageDatesDist.test.ts`.

## §77 글을 받는 장학금에서만 초안 (2026-12-24)
목적: 신청서와 증명서만 내는 장학금(국가장학금 1차 등)에서 초안을 누르면 재단 공지에 없는 학업 계획과 성장 사례를 써 줬다. 생계지원금에 쓰는 요건 검토로 바꾼다. 하지 않는 것: 새 모양, 공모전과 대외활동의 초안, 팀원 찾기 줄(§75).
용어: 제출물 `deliverable`(data/prep.json) · 글을 안 받는 공고 core `notWritingSupport` · 판정 `draftGate` = `not_writing`.
- AC-77-1: 장학은 제출물에 자기소개서, 에세이, 계획서, 지원 동기, 글로 답하는 질문이 있을 때만 초안을 만든다. 제출물을 모르면 요건 검토다. 자기소개 영상은 글이 아니다. 새 장학금을 넣을 때는 신청서 양식까지 열고 제출물을 채운다.
- AC-77-2: 요건 검토인 장학은 초안 단추 대신 준비 시작하기와 요건 검토 줄이 나오고, 준비 틀은 자격, 서류, 접수다. 초안 서버도 같은 판정으로 만들지 않는다.
- AC-77-3: 팀 프로그램 계획서를 받는 장학(재능봉사 캠프)의 목차는 재단 양식의 칸(주제와 목적, 프로그램 구성, 안전 관리 계획)이다.
- AC-77-4: 원천이 제출물을 못 읽었어도 원문에서 채운 제출물은 다음 내보내기에 남는다.
- 검사: core `test/scholarshipGate1224.test.ts`, `tests/dist/scholarshipGateDist.test.ts`, `scripts/scholarship-e2e.mjs`.


## §78 PC에서 어긋나던 작은 모양 셋 (2026-12-24)
목적: 낮은 PC 창에서 캘린더 창 둘째 줄이 잘리고, 사파리에서 닫은 뒤 테두리가 마감 글에 닿고, 준비 상자의 복사 실패 알림이 상자 밖으로 나가던 것을 고친다. 모양은 볼트 「정한 모양 — 부문 마감과 남은 작은 것」 7번. 하지 않는 것: 폰 화면, 편집·후기·팀 카드의 복사 실패 글.
용어: 창 자리 `sheetSpot` · 짧은 복사 실패 글 `copyFailShort` · 마우스로 닫은 단추 `.quiet`.
- AC-78-1: PC(900 이상) 캘린더 창은 단추 밑 4. 아래로 16이 안 남으면 단추 오른쪽 16, 창 아래에서 16 위. 창보다 크면 위아래 16을 남기고 안쪽만 굴린다. 연 채 굴리거나 창 크기를 바꾸면 다시 잡고, 단추가 머리줄 뒤나 화면 밖으로 나가면 닫는다. 여는 동안 화면은 안 움직인다.
- AC-78-2: 바깥을 한 번 누르면 닫힌다. 스크롤 막대를 누르는 것은 바깥 누름이 아니라 굴리기다. 안에서 눌러 밖에서 떼면 안 닫힌다. 초점은 단추로 돌아오고, 테두리는 마지막으로 쓴 것이 키보드일 때만 보인다.
- AC-78-3: 준비 상자의 복사 실패 알림은 한 줄, 높이 36, 버튼 아래 8로 성공 알림과 같은 자리이고 상자 안에 든다.
- 검사: `tests/calPlace1224.test.ts`, `scripts/cal-place-e2e.mjs`.

## §79 글자가 겹치거나 잘리는 곳 (2026-12-24)
용어: 일정 이름의 부문 `trackTail`.
- AC-79-1: 이름이 신청이나 참가로 끝나는 공고의 브라우저 제목에 그 낱말을 또 붙이지 않는다(「1차 신청 신청 자격」 금지).
- AC-79-2: 부문이 있는 캘린더 일정 이름은 공고 이름 · 부문 시각으로 가른다. 부문이 이름 끝말과 같으면 부문을 빼고 시각만 둔다. 긴 줄은 띄어쓰기에서 접어(공용 코드 foldLine) 접힌 채 읽어도 낱말이 안 끊긴다.
- AC-79-3: 폭 320과 360, 크롬과 사파리 엔진에서 장학 목록과 열린 장학 쪽, 그 캘린더 창 안의 시각(18:00)이 두 줄로 갈라지지 않는다.
- AC-79-4: 사파리 26.4는 한글 줄에서 붙임 글자를 무시한다. 상세의 마감 칸, 정보 줄, 공고 내용, 목록 줄, 캘린더 창에서(서버는 `Keep.astro`, 화면이 그리는 줄은 `setKept`) 날짜와 요일, 시각, 비율, 쉼표 든 수(domain/format.ts `keepParts`)를 줄바꿈 금지로 감싸 26.4, 26.6, 27.2와 크롬의 폭 320에서 안 갈라진다. 날이 지나 다음 부문으로 바뀌어도 같다. 글자와 칸 높이는 그대로다.
- AC-79-5(12/24 r1 남은 것): 목록 줄 부문 마감은 `When.astro`가 이름과 날짜 칸으로 가르고, 날짜 칸은 쉼표마다 줄바꿈 금지 묶음(쉼표는 앞 묶음 안, 묶음 앞에 폭 없는 끊는 자리)으로 둔다. 날이 지나 dayScript가 바꿀 때도 같은 자리에서 다시 묶는다. 26.4 폭 320~390에서 단계가 바뀐 직후 목록 줄 갈라짐 0, 줄 끝 삐져나옴 0.
- AC-79-6: 본문 날짜 세 꼴(요일 없는 1월 10일, 2027. 2. 28., 띄어 쓴 1월 30일 (토))도 한 덩어리다. 화면이 그리는 공고 이름(찾기, 첫 화면, 저장, 확인, 고르기)도 `setKept`로 묶는다.
- AC-79-7: 40KB 한도를 넘는 상세는 글을 덜기 전에 공고 내용의 묶음 → 비슷한 대회 끝 줄(셋 남김) → 쪽 전체 묶음 순서로 푼다(`trimPage`).
- AC-79-8: 모음 사이트가 한글을 영어 자판 그대로 실은 주최(낱말 둘 이상이 모두 한글 글자로 맞을 때만)는 한글로 되돌린다(`undoTypedKorean`, BUSAN CONTENTS).
- 검사: `tests/keepParts1224.test.ts`, `scripts/keep-parts-e2e.mjs`, `tests/searchLanding.test.ts`, `tests/textFix1224.test.ts`, 공용 `test/calendarFold1224.test.ts`, `scripts/time-wrap-e2e.mjs`.

## §80 새로 뽑아도 사람이 고친 값은 그대로 (2026-12-25)
**까닭**: 매일 회차는 옛 값을 지켰지만(§60 AC-60-2) 맥에서 `npm run export`로 뽑으면 그 표시가 없어, 실린 1,215쪽(그중 사람이 고친 973쪽)이 장부의 날것으로 덮였다. 자격이 누구나로 바뀐 116개, 평가항목이 어긋난 18개, 중국어 원문으로 돌아간 대만 관광 영상이 모두 이 길이었다.
- AC-80-1: 어느 길로 뽑든(맥, 아침 회차) 이미 실린 공고의 채워진 칸은 장부가 다른 값을 줘도 바뀌지 않는다. 원문에서 확인한 고침(`deadline-fix.jsonl`)과 빈 칸 채우기만 들어온다. 통째로 새로 만드는 길은 `MERGE=0` 하나다.
- AC-80-2: 원문에서 확인한 마감은 이름이 같은 다른 사본의 날짜로 덮지 않고, 사본이 확인한 날로 맞춘다.
- AC-80-3: `npm run export`는 자료, 원문 자격 확인, 준비 자료, 평가항목 확인 대기 표시, 서버 입력을 한 번에 만든다. 준비 자료의 채워진 칸은 두고, 장부 값으로 다시 읽을 공고는 `REDO=주소,주소`로 적는다. 확인 안 된 평가 문장은 공식으로 내지 않고(`verify-criteria.ts --pending`), 이미 확인한 것은 지우지 않는다.
- AC-80-4: 자격 칸에 자격이 아닌 글(활동 고르기, 원문에 없음, 첨부 파일 이름)을 넣지 않는다. 전공만 안 가리는 학부생 공고는 누구나로 거르지 않는다.
- AC-80-5: 「만 14세 미만은 법정대리인 동의」는 나이 제한으로 읽지 않고, 「만 14세 미만은 참여 불가」는 아래 끝(14세 이상)으로 읽는다. 같은 공고의 다른 사본이 들어와도 실린 자격 문장, 나이, 대상은 바뀌지 않는다. 시험은 새로 뽑은 것끼리가 아니라 지금 실린 자료와 견준다.
- AC-80-6: 우리가 원문을 읽으며 적은 말(「미독」「배점 언급 없음」「본문에 없음」)은 심사 기준과 제출물 칸에 싣지 않는다. 새로 채우는 칸과 이미 실린 칸 모두 메모만 떼고, 남는 말이 없으면 비운다(`dropMemo`).
- AC-80-7: 목록의 「누구나」는 확인 못 한 공고라도 사람을 가리는 말이 있으면 뺀다. 학력과 취업(또는 연령 하나)만 안 가린다는 청년정책 칸, 이수자, 태어난 해, 사는 곳, 스타트업, 학습자, 아마추어 한정이 그렇다.
- 검사: `tests/regenLive1225.test.ts`, `tests/keepHand1225.test.ts`(실린 자료 전체에 엉뚱한 장부를 먹여 두 길을 진짜 명령으로 돌린다).

## §81 기업마당은 서울 서버를 거쳐 천천히 (2026-12-25)
**까닭**: 12/14~12/25 회차 25번 가운데 6번이 기업마당 0건이었다. 모두 연결 시간이 넘어서였고, 12/25 오후 서울 서버와 맥에서는 같은 목록이 0.4초 안에 열렸다. 받던 도중에 끊긴 회차도 있다(12/22 세 번은 1초 1건으로 70건 남짓 받은 뒤, 12/23과 12/24에도). 깃허브 서버의 해외 주소를 안 받을 때가 있고, 빨리 많이 물어도 끊는 것으로 본다.
- AC-81-1: 회차는 수집 앞에서 `collector/bizinfo-road.sh`로 기업마당 연결만 서울 서버를 거치게 한다. 서버에서 명령을 돌리지 않고, 서버 쪽 열쇠도 `permitopen`에 적은 곳(기업마당과 `collector/road-hosts.txt`)만 지나가게 한다. 세 번 해도 안 열리면 원래대로 바로 열고 경고를 남긴다.
- AC-81-2: 목록 한 쪽이 안 열리면 10초, 30초 쉬고 다시 묻는다. 끝내 안 열리면 그 쪽만 건너뛰고, 잇따라 두 쪽이 안 열리면 받은 데까지 쓰고 경고를 남긴다. 첫 쪽부터 안 열리면 전처럼 오류로 센다.
- AC-81-3: 기업마당에는 목록이든 상세든 4초에 한 건만 묻는다(`scripts/site-gap.ts`). 다른 사이트는 그대로다.
- AC-81-4: 신청 기간이 「모집 완료시까지」인 기업마당 공고는 상시로 싣는다. 「추후 공지」「차수별 상이」「세부사업별 상이」는 마감을 몰라 전처럼 안 싣는다.
- AC-81-5: 같은 날 회차를 다시 돌려도 앞 회차가 찾은 오늘 새 공고(`status.json.newSlugs`)를 이어받는다(`scripts/keep-new-slugs.ts`).
- AC-81-6: 기업마당은 열린 목록을 빈 쪽이 나올 때까지 읽는다. 앞 10쪽(150건)만 읽던 때는 12/25에 열린 1,049건 가운데 746건이 우리에게 없었다. 하루에 약 70쪽, 5분쯤 걸린다.
**되돌리는 법**: daily.yml에서 「기업마당 길」 단계 삭제 · 서버 authorized_keys의 gonggo-ci 줄에서 port-forwarding, permitopen, permitlisten 삭제.

## §82 원문이 일찍 닫힌 공고 (2026-12-25)
**까닭**: 기업마당은 예산이 떨어지거나 바뀐 공고가 새로 올라오면 글을 「조기마감 사유」 칸과 함께 닫는다. 우리는 처음 실은 값을 지키므로(§80) 그 공고가 상시로 계속 열려 있었다(12/24 저장해 둔 원문에서 38건).
- AC-82-1: 원문에 「조기마감 사유」 칸이 있으면 끝난 공고다. 상시로 실린 것도, 날짜가 남은 것도 같다. 글 속의 「조기마감될 수 있음」으로는 닫지 않는다.
- AC-82-2: 원문에 끝난 날이 없으므로 날짜를 지어내지 않는다. 자료는 `deadline: null, rolling: false`, 화면은 원래 있던 끝난 공고 모양 그대로이고 마감 줄만 「접수가 끝났어요」다.
- AC-82-3: 확인한 것은 `data/deadline-fix.jsonl`에 `closed: true`로 원문 문장과 함께 남는다. 다음 수집이 같은 공고를 다시 상시로 가져와도 열리지 않는다.
- AC-82-4: 매일 회차는 `scripts/check-closed.ts`로 기업마당 열린 목록(수집기가 오늘 끝까지 읽어 둔 `.cache/bizinfo-open.json`, 없으면 직접 읽음)을 보고, 거기 없는 우리 열린 공고만 상세를 열어 칸을 확인한다. 목록을 끝까지 못 읽으면 아무것도 닫지 않고 알린다. 이 단계가 실패해도 나머지 수집은 계속한다.
- 검사: `tests/closedEarly1225.test.ts`.

## §83 기업마당을 끝까지 읽어 들어온 공고 (2026-12-25)
**까닭**: 앞 10쪽만 읽던 때 빠진 열린 공고 648건(날짜 있거나 상시)을 한꺼번에 넣으며, 많이 들어와서 드러난 틀린 값을 같이 고쳤다.
- AC-83-1: 회차는 기업마당 열린 목록 끝까지 읽는다(AC-81-6). 마감을 모르는 글(추후 공지, 차수별 상이)은 전처럼 안 싣는다.
- AC-83-2: 같은 사업의 옛 글과 수정·변경 글, 기업마당과 K스타트업에 같이 올라온 글은 한 쪽만 싣는다. 원문의 수행기관, 대상, 접수처를 보고 `data/same-notice.json`에 13묶음을 적었다. 시군, 수행기관, 대상이 다르면 이름이 같아도 따로 싣는다.
- AC-83-3: 회사가 뽑을 사람의 나이(「만 60세 이상 근로자를 고용할 사업장」)는 신청 조건의 나이로 읽지 않는다.
- AC-83-4: 이름 앞 [지역]이 다른 쪽에 없으면 같은 대회로 묶지 않는다(공용 `sameContest`). 빌려 주는 자금과 쓴 돈을 돌려주는 지원은 글 안 받는 공고다(공용 `notWritingSupport`).
- 검사: `tests/collector_test.py`, `tests/hireAge1225.test.ts`, 공용 `aiBan.test.ts`, `aiDraft.test.ts`.

## §84 날짜 대신 선착순, 모집 완료시로 적힌 기업마당 공고 (2026-12-26)
**까닭**: 열린 목록 1,044건과 견주니 「선착순 접수」「모집 완료시」「모집 마감시」「모집규모 충족시」「선순 마감」으로 적힌 56건이 빠져 있었다. 읽는 말이 상시, 소진, 수시, 모집 완료시까지뿐이었다.
- AC-84-1: 신청 기간 칸의 이런 말은 상시로 싣는다. 공고 이름에 든 선착순은 보지 않는다. 「추후 공지」「차수별 상이」「세부사업별 상이」는 전처럼 안 싣는다.
- AC-84-2: 목록에는 열려 있어도 첨부 공고문의 전시 기간이나 지원 기간이 지난 것은 끝난 공고다(12/26, 9건). `data/deadline-fix.jsonl`에 `closed: true`와 원문 문장으로 적고, 한 번도 실은 적 없으면 쪽을 만들지 않는다(`dropShutNew`).
- AC-84-3: 여러 시도를 묶은 공고(「서울ㆍ인천ㆍ경기ㆍ강원」)는 지역 하나로 싣지 않는다. 읽는 규칙(`parseRegion`)이 여러 시도 묶음은 비우고, 「○○ 소재 기업은 신청 제외」는 조건으로 안 읽는다. 「업종제한 없음」은 누구나가 아니다. 12/26 자료 아홉 쪽을 바로잡았다.
- AC-84-3-1: 여러 시도를 묶은 자격은 비우지 않고 `constraints.regions`에 모두 담는다(12/27). 자격 체커와 상세의 내 조건 판정은 그 밖의 지역이면 안 맞음, 지역을 모르면 확인 필요다. 「○○지역에 소재한 고등학교 출신」은 지금 사는 곳이 아니라 안 읽는다. 자료 열 쪽에 담았다.
- AC-84-4: 40KB를 넘는 상세는 글이나 한 줄 묶음을 덜기 전에, 모든 쪽에 똑같이 박힌 가장 긴 스크립트를 파일로 빼 같은 자리에서 부른다(`hoistScript`). 공고 읽는 법 쪽(/g/*/read/)의 공고 이름, 마감, 이 공고 한 줄도 한 줄 묶음(Keep)을 거치고, 줄 갈림 재기 `--all`은 dist의 모든 화면을 본다.
- 검사: `tests/collector_test.py`, `tests/closedEarly1225.test.ts`, `tests/heavyPage1226.test.ts`, `tests/multiRegion1227.test.ts`, `scripts/multi-region-e2e.mjs`.

## §85 기업마당 밖 상시 공고도 원문이 끝났으면 닫기 (2026-12-26)
**까닭**: 상시로 실린 공고는 마감 날짜가 없어 한 번 실리면 계속 열려 있었다. 12/26 기업마당 밖 상시 공고 203개를 모두 열어 보니 42개가 이미 끝나 있었다(슈퍼팀 지원 멈춤 24, 요즘것들 지운 글 10, 슈퍼루키 지난 공고 5, 신청 기간 지남 2, 씽굿 지운 글 1). 표는 Jarvis 볼트 projects/공고콕-앱인토스-2026/상시공고-원문대조-2026-12-26.
- AC-85-1: 끝난 것은 §82와 같이 `data/deadline-fix.jsonl`에 `closed: true`, `reported: null`로 원문 문장과 함께 남는다. 날짜를 지어내지 않는다.
- AC-85-2: 매일 회차(`scripts/check-closed.ts` 뒷단계, 따로 300초)가 열린 상시 공고 중 기계로 읽히는 곳을 다시 본다. 온통청년은 찾기 목록(pubot/search/portalPolicySearch) 한 번으로 정책마다 신청 상태를 읽고 「마감」만 닫는다. 목록에 없다는 것만으로는 닫지 않는다. 슈퍼팀은 쪽에 실린 그 지원금 자기 칸의 `isPaused`가 true면 닫고, 닫은 뒤 false로 돌아오면 다시 연다. 요즘것들은 404이고 쪽 제목도 404일 때만 닫는다.
- AC-85-3: 모음 사이트 칸에 날짜가 있어도 주최 쪽 글이나 신청 폼이 상시라고 하면 상시로 둔다(아름다운가게, 생성형 AI 교육 연수생).
- AC-85-4: 슈퍼루키는 기계 접속을 막아(403) 회차가 못 본다. 사람이 브라우저로 연다.
- AC-85-5: 온통청년 신청기간 칸이 상시여도 끝난 것이 있다(12/26 92개 가운데 19개). 회차가 온통청년 글의 「일시」 날짜와, 걸린 주관 기관 쪽(첫 화면은 뺌)의 접수·신청·모집 기간, 충북 청년포털의 신청시기(달까지만 적힌 것 포함)를 읽어 끝날이 모두 지났을 때만 닫는다. 상시·연중·예산소진·끝날 없음이 하나라도 있으면 둔다. 위원 임기, 선정 결과, 포스터 속 행사 날처럼 기계가 못 읽는 것은 사람이 원문을 열어 닫는다.
- AC-85-6: 모음 사이트(링커리어·올콘·씽굿·위비티·콘테스트코리아·요즘것들) 상시 공고는 접수 칸 끝날이 지나면 신청 폼을 열어 보고, 폼이 아직 받으면 두고 아니면 닫는다. 주최 쪽이나 폼을 보고 상시로 둔 줄이 있으면 닫지 않는다.
- AC-85-7: 충북도청·정부24·익산청년시청·보건복지부는 깃허브 서버(해외 주소)의 연결을 안 받는다(12/26 회차에서 31개 못 읽음, 서울 서버에서는 0.4초 안에 열림). `collector/bizinfo-road.sh`가 기업마당과 같은 연결로 서울 서버를 거치게 하고, 안 열리는 곳은 바로 연다.
- AC-85-8: 걸린 주소가 기관 첫 화면이나 공지 목록뿐이면 열어 두기 전에 사업 이름으로 찾아본다. 그 해 마지막 기수나 채용 글이 모두 끝났고 뒤 공고가 없으면 닫는다(12/26 IP 디딤돌 경남 34기 7/8 끝, 프로스포츠 인턴십 45건 모두 마감). 연중 제도(국가기술자격 응시료, 유연근무 장려금)는 이름으로 찾아 올해 끝날이 12/31 이후이거나 예산소진까지면 둔다.
- AC-85-10: 온통청년에서 처음 들어오는 상시 정책은 신청 근거가 있을 때만 싣는다(12/27). 신청기간 칸의 상시는 근거가 아니다. `scripts/export.ts`가 새 정책만 골라 온통청년 목록의 신청 방법 칸, 걸린 주관 기관 쪽(첫 화면은 뺌)의 신청방법·접수방법·지원절차 칸, 상담 사업의 상담 전화를 차례로 읽는다. 대학이나 지자체가 내는 것, 건립·조성·실태조사·통계·홍보·소식지, 추후 공고, 끝난 것, 근거를 못 찾은 것은 안 싣고 까닭을 회차 기록에 남긴다. 다음 회차에 다시 보므로 신청 방법이 적히면 그때 실린다. 목록을 못 읽으면 새 정책은 모두 다음 회차로 미룬다. 이미 실린 쪽은 건드리지 않는다.
- AC-85-11: 걸린 주소에 근거가 없지만 사람이 신청하는 곳을 연 정책은 `data/youth-apply.jsonl`에 번호, 원문 문장, 주소, 확인한 날(끝날이 있으면 until)을 한 줄로 적으면 실린다. 12/27에 사람이 가른 73개와 규칙이 같다: 뺀 35개는 규칙만으로 모두 빠지고, 둔 38개는 규칙 32개와 확인한 줄 6개다.
- 검사: `tests/rollingClosed1226.test.ts`, `tests/youthApply1227.test.ts`.

## §86 상세 아래 비슷한 공고의 이름 줄 수 (2026-12-26)
**까닭**: 원래 이름이 길면 좁은 폰에서 다섯 줄까지 늘어났다. 정한 글은 Jarvis 볼트 projects/공고콕-앱인토스-2026/정한모양-비슷한공고제목-2026-12-26.
- AC-86-1: 이름은 줄인 제목이 아니라 원래 이름이다(지원사업 목록, 찾기와 같은 이름).
- AC-86-2: 폭 360 이상은 두 줄, 359 이하는 세 줄까지 보이고 말줄임. 열린 쪽과 마감 쪽 모두. HTML에는 이름 전체가 있다.
- AC-86-3: 모양은 쪽 HTML에 싣지 않고 상세 스크립트가 단다. 고치기 전 빌드와 견줘 쪽 글이 달라진 곳은 0이다.
- 검사: `tests/relClamp1226.test.ts`.

## §87 첫 화면과 찾기가 열린 뒤 밀리지 않기 (2026-12-26)
**까닭**: 목록 자료(pool.json)를 받는 동안 서버가 그린 목록을 접어서, 아래 「분류별로 보기」가 화면 위로 올라왔다가 목록이 뜨면 다시 내려갔다. 크롬으로 잰 화면 밀림 값이 첫 화면 폰 390 1.20, PC 1280 0.54, 찾기 1.20, 0.68이었다.
- AC-87-1: 화면 밀림 값은 첫 화면과 찾기, 폭 390과 1280, 저장한 공고가 있을 때와 없을 때 모두 0.1 아래다. 목록 자료가 0.7초 늦어도 같다.
- AC-87-2: 받는 동안 목록, 건수 줄, 접힌 줄은 안 보이고 누를 수 없지만 자리는 남는다. 「공고를 불러오고 있어요」는 건수 자리에 겹쳐 나온다.
- AC-87-3: 못 받으면 자리를 접고 오류 글과 「다시 불러오기」가 나온다.
- AC-87-4: 접힌 줄(3일 안 마감)과 목록 위 AI 안내 줄은 서버가 그린 쪽에 처음부터 자리가 있다(빌드 때 수로 같은 글). 스크립트가 늦게 돌아도 목록이 내려가지 않는다(12/26 검수 작은 것: 88px, 24px).
- 검사: `tests/dist/pageShift1226.test.ts`.

## §88 돈을 빌려 주는 자금지원, 융자, 보증 공고의 주 버튼 (2026-12-26)
**까닭**: 부산 10차 자금지원처럼 은행 대출 이자를 대신 내 주거나 보증료를 주는 공고에 이 대회로 초안 만들기가 나왔다. 글을 내는 공고가 아니다. 정한 글은 projects/공고콕-앱인토스-2026/정한모양-자금지원단추-2026-12-26.md.
- AC-88-1: 지원사업이고, 이름에 자금이나 금융이 있고, 원문(공고 내용, 자격, 조항, 심사)에 융자, 대출, 이차보전, 이자 차액, 이자 지원, 보증료, 보증수수료, 보증기금, 시설·운전·생산자금이 있으면 글 안 받는 공고(core notWritingSupport)다. 이름에 학자금 이자가 있으면 분류와 상관없이 글 안 받는 공고다. 공식 평가항목이나 계획서 심사가 있으면 그대로다.
- AC-88-2: 원문 낱말은 웹 빌드가 읽어 core Listing.lending으로 넘긴다(adapters/lendingStore 한 곳). 상세 주 버튼, 할 일 줄, 준비 화면(pool.json 18칸, 상세 JSON raw.lending), 초안 서버 입력(draft-input l.lending)이 같은 값을 본다.
- AC-88-3: 12/26 자료에서 바뀐 공고는 정한 글 1번 표의 10쪽뿐이고(함양 초기 창업자금 보조금은 그대로), 다른 공고의 판정은 0개 바뀐다.
- 검사: `tests/lending1226.test.ts`, core `aiDraft.test.ts`.

## §89 목록에서 이름이 같은 공고 구별하기 (2026-12-26)
**까닭**: 기업마당 글은 주최 칸이 비고 제목 앞 [서울] 머리표는 떼고 보여서, 2026년 청년일자리도약장려금 참여기업 모집 공고 4줄이 지원사업 목록과 찾기에서 똑같이 보였다. 신청받는 곳이 다른 공고다. 정한 글은 projects/공고콕-앱인토스-2026/정한모양-같은이름줄-2026-12-26.md.
- AC-89-1: 분류 목록 둘째 줄은 누가 · 마감 · 상금이다. 누가는 core whoLine 하나가 정한다: 주최, 없으면 기업마당 사업수행기관(직접수행·기초자치단체 같은 말과 회사 꼴 말 뗌), 그리고 제목 머리표가 장소면 앞에(서울 · 아이피시, 기관 이름에 그 지역이 들었으면 기관만), 아무것도 없으면 지역 칩. 장소가 아닌 머리표는 쓰지 않는다. 16자를 넘으면 16자에서 자르고 …. 없으면 마감만.
- AC-89-2: 같은 목록에서 띄어쓰기 뺀 이름과 둘째 줄까지 같은 줄이 둘 이상이면 그 줄 끝에 기업마당 등록일(12월 3일 올림). 등록일이 없으면 붙이지 않는다.
- AC-89-3: 찾기 셋째 줄 주최 자리, 독립 앱 목록이 같은 누가를 쓴다. 수행기관은 추천 자료(pool.json) 19칸으로 간다(core Listing.agency). 상세 쪽 HTML과 상세 JSON은 바뀌지 않는다.
- AC-89-4: 수집기(collect.py bizinfo_who)가 기업마당 목록 표의 사업수행기관과 등록일 칸을 읽어 data/bizinfo-who.json에 합친다. 목록을 끝까지 읽은 날만 닫힌 글을 뺀다. 소관부처는 읽지 않는다.
- 검사: `tests/sameNameRows1226.test.ts`, `tests/collector_test.py` test_bizinfo_who·test_merge_who, core `whoLine.test.ts`·`poolCodec.test.ts`.

## §90 K-Startup은 공공데이터포털 조회 서비스로 받기 (2026-12-27)
- 왜: 누리집 진행 공고 목록은 79건만 보였는데 창업진흥원 K-Startup 조회 서비스(공공데이터포털 15125364, 사업공고 조회)는 모집 중 112건을 준다. 누리집 79건은 이름과 마감까지 다 같게 들어 있다.
- AC-90-1: 열쇠(DATA_GO_KR_KEY)가 있으면 조회 서비스에서 rcrt_prgs_yn=Y를 100건씩 matchCount까지 받는다. 주소는 누리집에서 받던 꼴(bizpbanc-ongoing.do?schM=view&pbancSn=번호) 그대로라 쪽 주소가 안 바뀐다.
- AC-90-2: 열쇠가 없거나, 조회 서비스가 안 열리거나, 0건이면 누리집 목록으로 받는다. 어느 길로 받았는지 collect-report.json과 status.json channels의 via("api"|"site")에 남는다. 열쇠는 기록에 찍지 않는다.
- AC-90-3: 깃허브 서버(해외)에서는 apis.data.go.kr이 안 열린다(12/27 회차 URLError). 「기업마당 길」(§81)의 road-hosts.txt에 apis.data.go.kr을 두어 서울 서버를 거치고, 서버 gonggo-ci 줄 permitopen에도 그 주소만 더했다. 되돌리는 법: road-hosts.txt와 permitopen에서 apis.data.go.kr 삭제(서버 사본 authorized_keys.bak-20261227).
- AC-90-4(12/28): 창업진흥원이 11/24에 주소를 kisedKstartupService02로 바꿨고 옛 01은 90일 뒤 꺼진다. 02로 받는다. 12/28에 두 주소를 견줘 110건 모두 같았다. 검사: `tests/collector_test.py` test_kstartup_api_uses_current_address.

## §91 대회가 아닌 종류의 상세에는 대회라고 쓰지 않는다 (2026-12-27)
**까닭**: 지원사업 상세에 이 대회로 초안 만들기, 비슷한 대회가 나왔다.
- AC-91-1: 공모전과 해커톤은 대회, 지원사업과 대외활동과 장학은 공고라고 쓴다. 정하는 곳은 core kindLine 하나다.
- AC-91-2: 상세(주 버튼, 만든 초안 보기, 비슷한 공고 제목과 없어요 글, 심사 4가지 줄, 정보 줄 이름표, 마감 뒤 버튼), 읽는 법 쪽 버튼, 맞는 대회 카드의 주 버튼, 준비와 초안 화면의 AI 금지 줄이 같은 함수를 쓴다.
- AC-91-3: 공고 이름과 원문, 조항 질문(다른 대회에서 상 받은 작품도 낼 수 있나요?)은 바꾸지 않는다. 여러 공고를 함께 부르는 말(맞는 대회)도 그대로다. 두 말의 글자 수와 바이트가 같아 쪽 크기는 바뀌지 않는다.
- 검사: `tests/kindWord1227.test.ts`, `tests/dist/kindWordDist.test.ts`, core `kindLine.test.ts`.

## §92 곧 열릴 지원사업의 예산 (2026-12-27)
**까닭**: 통합공고 표의 예산 칸은 공고예산(새로 모집하는 몫)과 괄호 속 사업예산(사업 전체) 둘인데, 공고예산만 싣고 2027년 전체라고 불렀다. 공고예산이 0인 43줄은 0억 원으로 나왔다.
- AC-92-1: 0은 금액으로 쓰지 않는다. 목록 줄에는 공고예산이 있을 때만 쓴다.
- AC-92-2: 펼친 곳은 공고예산과 사업 전체가 다르면 두 줄(`새로 모집 4,221억 원` / `사업 전체 4,411억 원`), 같으면 하나만, 공고예산이 없으면 `사업 전체 1.8억 원`, 비예산이면 칸을 뺀다. 글은 moneyText 하나가 줄바꿈으로 이어 만들고 soon.json의 money로 독립 앱도 같이 쓴다.
- 검사: `tests/soonPage.test.ts`.

## §93 찾기 주소에 옛 조건을 남기지 않기 (2026-12-27)
**까닭**: /find/?q=없는말에서 검색어와 필터 초기화를 눌러도 주소에 q가 남아, 새로 고치면 다시 결과 0이었다. 칩이나 검색어를 바꾼 뒤 새로 고치거나 상세에서 돌아올 때도 주소의 옛 조건이 바꾼 조건을 덮었다.
- AC-93-1: 첫 화면과 찾기에서 사람이 조건(검색어, 칩, 순서, 필터, 초기화)을 바꾸면 주소의 q·c·s를 뺀다. 유입 표시 같은 다른 값은 남고, 뒤로 가기 기록은 늘지 않는다. 바꾸지 않으면 받은 주소 그대로다.
- AC-93-2: 초기화는 순서까지 기본(마감 가까운 순)으로 돌린다. 새로 고쳐도 기본 목록이다.
- AC-93-3: 필터 화면에서 보기(초기화 뒤 보기 포함)를 눌러 돌아오면 저장한 조건을 쓰고 주소의 q·c·s를 뺀다. 뒤로 가기 캐시로 돌아와도 같다. 필터에서 뒤로만 누르면 받은 주소 그대로다. 표시는 한 번 쓰면 지우고 30초 지나면 버린다.
- 검사: `tests/findReset1227.test.ts`, 눌러 보기 `scripts/find-reset-e2e.mjs`.

## §94 곧 열릴 쪽에 새로 들어오기와 찾기의 곧 열림 줄 (2026-12-27)
**까닭**: 곧 열릴 쪽을 3월까지 보고 나갔다가 첫 화면 칩이나 지원사업 줄로 새로 들어가도 보던 3월 자리로 열렸다. 찾은 말이 있을 때 곧 열릴 자료가 막히면 목록이 와 있어도 회색 틀이 8초 남았다.
- AC-94-1: /soon/은 링크로 새로 들어오면 맨 위에서 접힌 채 열고, 뒤로 오거나 새로 고치면 굴린 자리와 펼친 줄(PC는 고른 줄)이 그대로다. 표는 방문 기록 칸마다 하나다.
- AC-94-2: 찾은 말이 있을 때 목록 자료가 온 뒤 곧 열릴 자료는 0.3초까지만 기다린다. 늦게 오면 곧 열림 줄이 그때 나오고 밀림은 0.1 아래다. 이미 목록을 내려 보는 중이면 보던 줄을 밀지 않고 다음에 그릴 때 넣는다.
- AC-94-3: 곧 열림 줄 둘이 붙으면 사이는 4px다(곧 마감 줄과 같음).
- AC-94-4: 펼친 줄에 마우스를 올려도 올림 바탕이 요약 글자를 덮지 않는다.
- 검사: 눌러 보기 `scripts/soon-back-e2e.mjs`.

## §95 이름 뒤 조사 (2026-12-27)
**까닭**: 읽는 법 쪽의 공유 설명이 이름 뒤에 를을 고정으로 붙여 사업를, 모집를처럼 나왔다. 정리 기준 쪽 설명도 공고콕가였다.
- AC-95-1: 바뀌는 이름 바로 뒤에 조사를 글자로 고정하지 않는다. 조사가 없는 말로 쓰거나 `josa()`를 거친다. 읽는 법 쪽 설명은 이 공고를 읽을 때 볼 4칸으로 시작하고 이름은 제목 줄에 둔다.
- 검사: `tests/josaFixed1227.test.ts`, `tests/dist/readCard.test.ts`.

## §96 쉼표와 마침표만 다음 줄로 떨어지지 않게 (2026-12-27)
**까닭**: 옛 사파리 26.4 폭 320에서 9:16⏎, 만생종)⏎, creativity”⏎, 처럼 쉼표나 마침표만 줄 첫머리에 남았다. 전 도구는 덩어리 칸 뒤만 세어 1쪽으로 보였다.
- AC-96-1: 덩어리(날짜, 시각, 수, 괄호) 바로 뒤 쉼표와 마침표는 그 덩어리에 넣는다. 닫는 괄호나 따옴표 뒤 쉼표와 마침표는 그 낱말부터 통째로 묶는다. 글자는 그대로다.
- AC-96-2: 옛 사파리 26.4 폭 320 모든 화면에서 마침 0, 괄호 0, 닫는 0. 크롬에서 줄 모양이 나빠진 쪽 0, 공고 내용 글이 준 쪽 0.
- 검사: `tests/keepStop1227.test.ts`, `scripts/keep-parts-e2e.mjs --all`(SHARD=1/3처럼 나눠 한꺼번에 띄움).

## §97 K-Startup 마감 시각 (2026-12-27)
**까닭**: 열린 105건 가운데 36건이 날짜만 나왔다. 목록과 조회 서비스(§90)에는 날짜만 있고 시각은 상세의 신청기간 칸에 있는데, 마감 대조(§65)는 마감이 150일 넘게 남은 공고만 열어 가까운 공고의 시각을 못 읽었다.
- AC-97-1: 매일 회차의 마감 대조가 시각을 모르는 열린 K-Startup 공고를 마감이 가까워도, 최근 14일 안에 봤어도 연다. 같은 주소가 같은 날짜와 시각으로 실려 있으면 다시 열지 않고, 날짜가 바뀌었으면 다시 연다.
- AC-97-2: 신청기간 끝이 00:00이면 시각을 싣지 않는다. 시작도 00:00인 기본값이고, 12/27에 본문과 첨부를 읽은 12건 가운데 0시 마감이라고 적은 글은 없었다(상시, 모집 완료 시까지, ~12/31(목)). 날짜만 싣고 그날까지 열린 것으로 둔다.
- 검사: `tests/kstartupTime1227.test.ts`.

## §98 기업마당 상시 공고를 주최 쪽에서 다시 보기 (2026-12-27)
**까닭**: 매일 회차는 기업마당의 조기마감 사유 칸(§82)만 봤다. 주최가 끝내도 기업마당은 예산 소진시까지로 열어 두는 글이 많다(12/26 뒤 글 7개 가운데 4개). 12/27에 상시로 열린 717개를 주최 쪽까지 모두 열었다. 표는 Jarvis 볼트 projects/공고콕-앱인토스-2026/상시공고-주최원문-2026-12-27.
- AC-98-1: 매일 회차가 `scripts/check-closed.ts` 다음에 `scripts/check-host.ts`(따로 400초)로 열린 기업마당 상시 공고의 주최 쪽을 연다. 주최 주소는 기업마당 상세의 「출처 바로가기」이고 `data/host-source.json`에 모아 회차가 저장한다. 기업마당에는 새로 들어온 것만 4초에 한 건 묻는다. 주최끼리는 동시에, 한 곳에는 한 줄로 묻고 두 번 못 연 곳은 그 회차에 더 묻지 않는다. 새 주소 모으기는 시간의 3분의 1까지만 쓴다. 인증서 사슬이 빠진 주최는 공개 글을 읽기만 하는 것이라 인증서 확인 없이 읽는다. 깃허브 서버(해외)에서는 막는 곳이 있어 12/27에 717개 가운데 497개를 읽었다(맥은 656개).
- AC-98-2: 끝남 근거는 넷이다. 주최가 스스로 낸 상태 칸(정해 둔 누리집만), 접수·신청·모집 기간 칸의 끝날이 모두 지남, 글 제목에 바로 붙은 마감·종료·완료 표시, 마감되었다고 알린 문장. 될 수 있음, 소진 시 마감, 마감일은 근거가 아니다. 달마다 새로 받는 사업의 지난달 글로는 닫지 않는다. 이름에 상시가 있거나 본문에 수시·소진시까지·상시모집이라고 적힌 글은 기간 칸만으로 닫지 않는다(12/27 네 건이 칸은 지났는데 공고문은 모집 완료시까지·수시였다). 제목이 조금 다르면 두 글자씩 7할 넘게 겹치고 차수·반기가 같을 때만 같은 글로 본다.
- AC-98-3: 글 하나를 여는 주소만 읽는다. 첫 화면이나 목록에는 다른 사업과 다른 지역의 말이 섞여 있다. 글이 안 열리거나(404 포함) 막힌 곳은 닫지 않고 못 읽음으로 센다.
- AC-98-4: 닫는 방법과 남기는 줄은 §82와 같고, 근거 문장 뒤에 주최 주소를 적는다. 목록에만 끝남 표시가 있거나 지역 센터마다 마감이 다른 것은 사람이 열어 닫는다.
- AC-98-5: 주최 한 곳을 못 읽어도 던지지 않고 못 읽음으로 센다. 12/27 21:04 회차에서 http로 시작해 인증서가 빠진 https로 넘어가는 한 곳이 던져 단계가 8초 만에 멈췄고, 실패해도 이어 가는 단계라 성공으로 보였다. 회차 기록의 읽음 수로 확인한다.
- AC-98-6: 그냥 받은 글에 접수 기간도 상시·소진시까지도 없으면(날짜를 스크립트가 그리는 울산TP·제주TP·소상공인24 같은 곳) 브라우저로 다시 연다. 끝남 표시를 목록에만 다는 주최(`LIST_ONLY`: 강원TP, 김해의생명 등)는 브라우저에서 목록 단추를 눌러 여덟 쪽까지 우리 글 줄을 찾고, 그 줄의 상태가 마감·종료·완료면 닫는다. 이름이 두 글자씩 7할 넘게 겹치고 차수·반기·해와 고장 이름이 같은 줄만 우리 글이다. 같은 이름의 줄이 여럿이고 하나라도 받는 중이면 닫지 않는다. 따로 300초(`BROWSER_S`)이고 크롬이 없으면 건너뛰고 그렇게 적는다. 12/27 검수에서 놓친 10개가 모두 이런 곳이었다.
- AC-98-7: 주최가 상태 칸이나 목록에 마감이라고 적었으면 본문이 모집 완료시까지여도 끝남이다. 기간 칸의 날짜만 지난 것은 AC-98-2대로 둔다. 근거를 못 읽은 것은 받는 중으로 세지 않고 모름으로 적는다.
- AC-98-8: 깃허브(해외)에서 안 열리는 주최 가운데 서울 서버에서는 열리는 일곱 곳(전북TP, 진주시, 대구시 고시, sinbo.or.kr, iact.or.kr, 순천시, 영도구)은 「기업마당 길」(§81)의 road-hosts.txt로 지나가고, 서버 gonggo-ci 줄 permitopen에도 그 주소만 더했다(되돌릴 사본 authorized_keys.bak-20261227-host). 김해의생명, 김해시, 경남도, 부산시, 산청·하동·창녕·함안, 서울신보, 전남중기일자리(jepa)는 서울 서버도 막아 맥에서만 열린다. 이곳은 맥에서 `ONLY=주소이름,…`으로 따로 본다.
- AC-98-12: 깃허브 서버는 회차마다 나가는 주소가 달라 막는 곳도 달라진다(12/27 21:13 회차는 24곳, 22:32 회차는 61곳을 못 열어 618개 가운데 297개를 못 읽음). 그래서 한 번이라도 막은 곳, 관공서 누리집, 공고가 둘 넘게 걸린 주최 가운데 서울 서버에서 열리는 곳을 모두 `collector/road-hosts.txt`에 적어 늘 서울 서버를 거친다. 서버 permitopen도 같은 목록이다(되돌릴 사본 authorized_keys.bak-20261228-host). 한꺼번에 열어 보고 안 열리는 곳은 바로 연다. 서울 서버도 막는 곳은 AC-98-8대로 맥에서 본다.
- AC-98-9: 신청·접수·모집·지원 기간의 끝날이 달까지만 적혀 있거나(2026. 1월 ~ 9월, 3.~11.) 「~ 26.11.15 : 수시모집」처럼 적혀 있으면 그 달 끝날(또는 그 날)이 지났을 때 닫는다. 뒤에 소진 시까지가 붙어도 같다. 같은 글에 끝날 없이 소진시까지·상시라고 적힌 칸이나 아직 안 지난 끝날이 하나라도 있으면 두고, 지난해부터 이어지거나 끝날이 한 해 넘게 지난 것도 둔다. 12/27 두 번째 검수에서 놓친 넷이 이 꼴이었다. 첨부 공고문에만 적힌 것은 회차가 못 읽어 맥에서 본다.
- AC-98-10: 원래 글은 그대로 두고 종료 공고를 따로 올리는 시군이 있다(속초, 공주, 산청, 세종, 양산, 강릉). 목록에서 이름과 차수가 같은 종료·마감 공고 줄을 보면 원래 글 줄에 표시가 없어도 닫는다. 목록 찾기 칸에 이름을 넣어 보는 일은 맥에서 한다.
- AC-98-11: 신청이 소진시까지여도 지원 완료 시점이나 지원·사업·협약·수행 기간의 끝날을 해까지 적어 「~까지」로 못 박았고 그 날이 지났으면 닫는다. 여러 날이면 가장 늦은 것으로 보고, 아직 안 지난 끝날이 글에 하나라도 있으면 둔다. 목록 줄의 「마감되었습니다」도 끝남 표시로 읽는다(서울시50플러스). 첨부에만 적힌 것은 회차가 못 읽으니 맥에서 본다. 12/27 세 번째 검수에서 넷을 놓쳤고, 받는 중으로 센 공고 276개의 첨부를 안 열어 본 것이 까닭이었다.
- AC-98-13: 처음에 못 연 글(연결 안 됨, 200이 아닌 답)은 다른 다시 보기가 끝난 뒤 브라우저로 한 번 더 연다. 열리면 읽음으로 세고 같은 끝남 규칙으로 본다. 한 곳에서 두 번 연결이 안 되면 그 회차에는 더 묻지 않는다. 그래도 못 읽은 것은 「못 읽은 까닭」 줄에 주최와 답 번호(0은 연결 안 됨)로 센다. 404는 주최가 글을 지운 것이라 어디서 열어도 못 읽는다.
- AC-98-14: 해외와 서울 서버를 모두 막는 주최(경남도, 김해, 산청 같은 곳)는 맥에서만 열린다. 맥에서 `SEEN=1 node scripts/check-host.ts`로 돌리면 읽은 글마다 날짜를 `data/host-seen.json`에 남긴다. 회차는 그래도 직접 먼저 열어 보고, 못 연 글 가운데 맥이 닷새 안에 읽은 것은 「맥에서 닷새 안에 읽음」으로, 나머지만 「못 읽음」으로 센다. 맥이 닷새 넘게 안 읽으면 다시 못 읽음으로 돌아온다.
- 검사: `tests/hostClosed1227.test.ts`, `tests/hostPage1227.test.ts`, `tests/hostSeen1228.test.ts`.

## §99 개인 접수 안내는 한 번, 원문은 바로 밑에 (2026-12-27)
**까닭**: 온통청년에서 온 닫힌 쪽(policyNotice가 값을 주는 쪽)에서 같은 안내가 제목 아래와 마감 줄에 두 번 나오고, 원문 링크는 상관없는 공고 세 줄 밑에 있었다. 읽는 법 25쪽은 큰 한 줄 표시 때문에 폭 320에서 58px 넘쳤다. 정한 모양은 Jarvis 볼트 projects/공고콕-앱인토스-2026/정한모양-개인접수안내-2026-12-27.md.
- AC-99-1: 상세는 안내를 제목 아래 표시에만 쓴다. 마감 줄은 없고, 정보 줄 끝에 원문 | 사업 원문 보기가 있다(누르는 높이 44, 새 창). 원문 링크는 한 쪽에 하나다.
- AC-99-2: 읽는 법은 상세와 같은 작은 표시(글자 13)로 안내를 한 번만 쓰고, 폭 320에서 옆으로 넘치지 않는다. 이미 끝난 공고라는 줄은 없다.
- AC-99-3: 공유 설명은 접수 끝남 대신 같은 안내를 쓴다.
- AC-99-4: 안내가 없는 쪽은 한 글자도 안 바뀐다.
- 검사: `tests/policyNotice1227.test.ts`, `tests/dist/policyNoticeDist.test.ts`, 눌러 보기 `scripts/policy-notice-e2e.mjs`.

## §100 필터 단추는 센 뒤에만 숫자를 쓴다 (2026-12-27)
**까닭**: /find/filter/ 맨 아래 단추가 자료를 받기 전에는 고른 조건과 상관없이 전체 수로 보였다. 느린 인터넷에서는 틀린 수가 최대 8초 보인다. 정한 모양은 Jarvis 볼트 projects/공고콕-앱인토스-2026/정한모양-필터건수단추-2026-12-27.md.
- AC-100-1: 서버가 그린 첫 글과 자료를 받는 동안의 글은 고른 조건으로 보기다. 조건을 바꾸거나 초기화해도 같고, 그때도 눌러서 고른 조건을 들고 찾기로 간다.
- AC-100-2: 못 받거나 8초를 넘겨도 같은 글이다. 누르면 찾기 화면이 오류를 말한다.
- AC-100-3: 자료가 온 뒤는 전과 같다. 1건 이상이면 N건 보기, 0건이면 맞는 공고가 없어요(안 눌림).
- 검사: `tests/filterCount1227.test.ts`, 눌러 보기 `scripts/filter-count-e2e.mjs`.

## §101 마감 시각 00:00은 어떤 글에도 쓰지 않는다 (2026-12-28)
**까닭**: 00:00은 원문에 날짜만 적힌 칸이다. 화면은 날짜만 보이는데(§35 AC-142, §36 AC-150) 공유 설명과 일정 파일에는 「마감 2026-12-31 00:00」이 나와 하루 일찍 끝나는 것처럼 읽혔다.
- AC-101-1: 공유 설명, 일정 파일 제목과 설명, 구글 캘린더 주소, 읽는 법의 마감 한 줄, 첫 요약, 구독 메일, 점검표, 저장 비교의 마감 뒤에 00:00이 없다. 00:00이 아닌 시각은 전과 같다.
- AC-101-2: 시각을 글로 쓰는 자리는 공용 core의 `timeTail`(또는 `deadlineTimeOf`)만 쓴다. 자료 칸(deadlineTime)의 값은 바꾸지 않는다.
- 검사: `tests/midnightTime1228.test.ts`, `tests/dist/midnightTime1228.test.ts`, core `test/midnightTime1228.test.ts`.

## §102 온통청년 자격 칸의 쉼표 뒤 한 칸 (2026-12-28)
**까닭**: 온통청년은 학력과 취업 값 여럿을 쉼표로만 이어 준다. 상세 누가 낼 수 있나요에 「대학 재학,대졸 예정,대학 졸업」처럼 붙어 나왔다(19공고, 접수가 닫힌 안내 포함).
- AC-102-1: 「학력 …」 칸이 든 자격 인용과 조항은 쉼표 뒤를 한 칸 띄운다. 천 단위 쉼표와 말줄임(,…) 앞은 그대로다. 다른 곳에서 온 공고의 쉼표는 원문대로 둔다.
- AC-102-2: 매일 회차의 자격 단계(`scripts/body-elig.ts`)가 고치므로 새로 들어온 정책도 같다. 자격 조건과 칩은 바뀌지 않는다.
- AC-102-3: 쉼표로 이은 번호(①, ②, ③ 모두 충족)는 줄을 나누지 않는다. 항목 번호 앞은 전처럼 나눈다.
- 검사: `tests/policyComma1228.test.ts`, `tests/dist/policyComma1228.test.ts`.

## §103 고르는 칸은 모두 한 규칙 (2026-12-28)
**까닭**: 필터의 분야와 참가 대상이 사파리 엔진에서 높이 23으로 납작했다(기본 모양은 min-height를 안 따른다). 둥글기, 여백, 화살표도 세 곳 모두 엔진마다 달랐다. 정한 모양은 Jarvis 볼트 projects/공고콕-앱인토스-2026/정한모양-고르는칸-2026-12-28.md.
- AC-103-1: 웹의 모든 select는 class pick을 달고, 기본 모양 끄기, 여백(왼쪽 16, 오른쪽 40), 화살표(20, 오른쪽 12, 보조 글자색)는 `PickStyle.astro` 한 곳에만 있다. select를 쓰는 화면만 싣는다(Layout에 두면 상세 쪽이 40KB 한도에 걸린다).
- AC-103-2: 높이와 둥글기, 바탕색은 쓰는 폼의 글 넣는 칸을 따른다(필터와 메일 48에 12, 자격 체커 56에 16). 거기서 background 줄임 속성과 padding은 쓰지 않는다.
- AC-103-3: 설명 글은 칸 아래 8, 필터 설명 글 아래는 24. 키보드 초점은 2px 파란 선, 바깥 2.
- 검사: `tests/pick1228.test.ts`, 눌러 보기 `scripts/pick-e2e.mjs`.

## §104 목록을 못 받아도 고른 조건은 보인다 (2026-12-28)
**까닭**: 조건 표시를 목록 자료가 온 뒤에만 그려서, 못 받으면 공모전을 골랐는데 전체가 켜져 있고 칩을 눌러도 안 바뀌고 저장도 안 됐다. 정한 모양은 Jarvis 볼트 projects/공고콕-앱인토스-2026/정한모양-못받은찾기-2026-12-28.md.
- AC-104-1: 받는 중과 못 받음에도 칩, ✕ 칩, 분야와 대상 칩, 필터 숫자, 검색어가 자료가 온 때와 같은 모양, 같은 자리다. 표시는 `paintPicks` 한 곳에서만 그린다. 못 받았을 때 건수, 검색 저장, 순서, AI 안내는 안 보인다.
- AC-104-2: 그때 조건을 바꾸면 바로 바뀌고 맨 위 자리로 저장되며 주소의 옛 조건(q·c·s)이 빠진다. 새로 고치거나 필터로 가도 바꾼 조건 그대로다. 목록은 저절로 다시 받지 않는다. 스크롤 저장은 전처럼 되살린 뒤에만 한다.
- AC-104-3: 다시 불러오면 고른 조건의 결과가 나온다. 3일 안 마감 ✕를 목록 없이 풀면 초점은 전체 칩으로 간다.
- AC-104-4: 분야나 대상을 골라 둔 채 열면 그 칩 줄의 자리는 첫 그림 전에 비워 둔다. 화면 밀림(CLS)이 전보다 커지지 않는다.
- 검사: `tests/findErr1228.test.ts`, 눌러 보기 `scripts/find-err-e2e.mjs`.

## §105 온통청년을 매일 회차에서 받는다 (2026-12-28)
**까닭**: 온통청년은 손으로 받은 것만 실려 있어서, 지금 신청할 수 있는데 없는 정책이 1,384개였다. 그대로 다 실으면 위원회 구성, 자동 가입 보험, 건물 짓는 사업까지 섞인다.
- AC-105-1: 수집처 youth가 온통청년 찾기를 한 번 불러 마감이 아닌 정책을 받는다. 못 받거나 0개면 그 수집처만 실패로 적고 나머지는 전과 같다. 날짜가 있는 정책도 §85 AC-85-10과 같은 기준으로 거른다.
- AC-105-2: 보험 자동 가입, 위원회와 네트워크, 플랫폼 운영, 건물 짓기는 신청이라는 말이 있어도 싣지 않는다.
- AC-105-3: 사업 기간이나 신청 기간이 지난 것, 공고가 나야 받는 것, 날짜 없는 한 번짜리 행사, 나중에 다시 올린 줄이 마감인 것은 싣지 않는다. 이미 실린 상시 정책도 사업 기간이 지나면 닫는다(`check-closed.ts`).
- AC-105-4: 대학이나 지자체가 내는 것, 어디에 내는지 없는 것은 싣지 않는다.
- AC-105-5: 신청하는 곳과 길이 적힌 것만 싣는다. 회차 기록에 정책마다 근거 문장을 남긴다.
- AC-105-6: 정책 글에 없으면 주관 기관 쪽을 연다. 여러 정책이 같이 쓰는 쪽은 그 사업 이름 뒤의 글만 읽는다. 근거를 못 찾은 정책은 `data/youth-seen.json`에 적고, 고친 날이 그대로면 14일 동안 다시 묻지 않는다.
- AC-105-7: 나이, 사는 곳, 학력, 취업, 주최, 공고 내용은 온통청년 상세가 보여 주는 규칙대로 옮긴다. 나이 제한 칸이 Y면 제한없음이다. 지역 칸이 이름과 다르면 이름을 따른다(서산시 정책이 태안군으로 올라와 있다). 지역 정책은 이름 앞에 [경남]처럼 단다.
- AC-105-8: 같은 정책이 두 번 올라왔거나 다른 곳에서 이미 실었으면(이름과 사는 곳이 같을 때만) 하나만 둔다. 이미 실린 쪽의 값과 주소는 그대로다.
- 검사: `tests/youthDaily1228.test.ts`, `tests/collector_test.py`.
- AC-105-9: 신청 방법, 제출 서류, 심사 방법에 계획서나 자기소개서 같은 쓰는 글이 없는 새 정책은 `formOnly`를 단다. core `draftGate`가 초안과 팀원 찾기 대신 요건 검토로 연다(§26 not_writing과 같은 화면). 창작, 창업, 서포터즈처럼 글로 뽑는 모집은 달지 않는다.
- AC-105-10: 신청하는 곳이 적혀 있어도 걸린 기관 쪽을 모두 열어(첫 화면 포함) 신청기간이 지났거나, 그 사업 이름 뒤에 모집마감, 접수마감, 신청종료가 있거나, 신청 폼이 닫혔으면 싣지 않는다(`youth-shut-lib.ts` shutOn). 여러 정책이 같이 쓰는 쪽과 첫 화면은 사업 이름 뒤의 글만 읽고, 「또 다른 사업」 뒤는 읽지 않는다. 아직 받는 칸이나 날을 모르는 칸이 하나라도 있으면 끝났다고 하지 않는다.
- AC-105-11: 첫 화면이 아닌 기관 쪽을 하나도 못 읽었으면 싣지 않고 다음에 다시 본다. 사람이 열어 확인한 것은 `data/youth-apply.jsonl`에 적으면 실린다.
- AC-105-12: 사람이 열어 보고 뺀 것은 `data/youth-shut.jsonl`에 까닭, 본 곳, 다시 볼 날과 함께 적는다. 그날 전에는 싣지 않고, 그날부터 규칙으로 다시 읽는다. 끝난 것은 온통청년 글도 바뀌어야 다시 읽는다.
- AC-105-13: 신청 시작일이 오늘보다 뒤면 싣지 않고 그날 회차에 싣는다.
- AC-105-14: 청년이 아닌 사람도 받는 정책은 나이를 말하지 않는다. 「30세 미만」은 29세까지다. 한 시의 구를 모두 고른 것은 그 시로, 「거주지 무관」은 사는 곳 조건 없음으로 옮긴다.
- AC-105-15: 그곳에 안 살아도 되는 길(그곳 학교나 기업, 부모가 삶, 옮겨 옴)이 원문에 있으면 사는 곳으로 안 맞음을 내지 않는다. 자격 칸에 「아니어도 되는 경우 있음」을 붙이고 원문을 확인하게 한다.
- AC-105-16: 새 정책은 새것끼리만이 아니라 이미 실린 온통청년 정책과도 같은 규칙으로 견준다. 같으면 새것을 싣지 않는다.
- AC-105-17: 다른 사이트에서 먼저 실린 공고와 견줄 때 시군 정책은 공고 이름에 그 시군 이름이 있으면 시군 이름을 뗀 나머지로 견주고, 「지원계획 공고」, 「참여기업 모집 공고」, 「분야 : 기타」 같은 꼬리말은 뗀다. 시군 이름이 없거나, 다른 시군이거나, 해가 다르면 다른 공고다. 전국 정책은 수행기관마다 따로 모집해서 꼬리말을 떼지 않는다(12/28 청송, 광주, 당진).

## §106 지원사업 주제 묶음 네 쪽 (2026-12-28)
**까닭**: ChatGPT가 답을 만들려고 공모전 분야 묶음 넷은 엿새에 229번 읽었는데, 1,200건이 한 목록인 지원사업은 5번뿐이었다. 모양은 §72 묶음 쪽 그대로고 새 부품은 없다. 하지 않는 것: 지역별 쪽, 새 모양.
- AC-106-1: `/c/support/{housing,job,startup,small-business}/`(월세와 주거, 취업과 면접, 창업, 소상공인). 알약, 옆 칸, 캘린더(`support-*`), 공유 그림은 §72, §73과 같은 부품이고 같은 분류의 묶음끼리만 잇는다. 공모전 묶음과 그 캘린더는 글자 하나 바뀌지 않는다.
- AC-106-2: 고르는 규칙은 `supportTopic.ts` 한 곳. 이름 낱말로 찾고, 받는 사람이 다르면 뺀다: 월세와 취업에서 회사가 신청하는 것(직원 기숙사, 구인 기업, 도약장려금, 시니어 인턴십), 창업에서 주관기관, 멘토기관, 포상, 상가 분양, 안내 글, 소상공인에서 골목형상점가 지정.
- AC-106-3: 이름에 낱말이 없어도 자격 문장이 예비창업자나 창업 몇 년 이내를 말하면 창업에, 소상공인만 말하면 소상공인에 싣는다. 한 공고가 두 주제에 들 수 있다.
- AC-106-4: 지원사업 묶음은 같은 이름을 합치지 않는다. 지역이나 기관만 다른 같은 이름이 많다.
- AC-106-5: 사이트맵, llms.txt(공모전 묶음도 함께), 지원사업 전체 목록의 알약에서 이어진다. 빈 쪽은 사이트맵과 llms.txt에서 뺀다.
- 검사: `tests/supportTopic1228.test.ts`, `tests/dist/bundleDist.test.ts`.

## §107 제목 앞 시도가 틀린 공고 (2026-12-28)
**까닭**: 기업마당이 대전 유성구 공고를 [대구] 유성구로 올려 지역이 대구로 나왔다(주최 원문은 대전광역시 유성구 공고 제2026-1471호). 대구 사람에게 맞음, 대전 사람에게 안 맞음이 떴다.
- AC-107-1: 시도 하나짜리 꼬리표 바로 뒤가 다른 시도에만 있는 시군구면 꼬리표와 사는 곳 조건을 그 시도로 고친다(`regionTag.ts`). 새 공고와 이미 실린 쪽 모두, 매일 회차에서도 같다. 주소는 그대로다.
- AC-107-2: 동구, 중구, 서구, 남구, 북구, 강서구, 고성군, 광주시처럼 두 시도에 있는 이름과 [전남광주] 같은 묶음 꼬리표는 고치지 않는다.
- AC-107-3: 실린 자료에 어긋난 꼬리표가 0이다. 군위군은 대구다.
- 검사: `tests/regionTag1228.test.ts`.

## §108 자격 글은 끊긴 것만 자른다 (2026-12-28)
**까닭**: 인용 끝이 온점이 아니면 마지막 「. 」「다 」「요 」에서 잘랐다. 「단기 과정은 필요 없음」이 「필요」로 끝나 뜻이 거꾸로 읽혔고, 열린 공고 40여 건에서 뒤에 온 「졸업유예자 지원 불가」, 「지원 제외 대상」, 날짜 뒤 조건이 사라졌다.
- AC-108-1: 수집이 200자에서 끊은 글과 접속어, 쉼표로 끝난 글만 마지막 문장까지 자른다. 나머지는 원문 그대로 다 싣는다(`displayText.tidyQuote`).
- AC-108-2: 「필요」·「주요」의 요, 「다 구간」의 다, 날짜와 줄임말, 가나다 번호의 점은 문장 끝이 아니다. 문장 뒤에 다음 칸 제목만 딸려 온 꼬리(「응모 방법」)는 뗀다.
- AC-108-3: 「해외연수 예정자는 불가」처럼 못 낸다는 말 속 낱말로는 해외와 교환학생 표시를 붙이지 않는다(공용 `abroad.ts`).
- 검사: `tests/day2.test.ts`, 공용 `abroad.test.ts`.

## §109 오디션으로 뽑는 장학생 모집 (2026-12-28)
**까닭**: 빛의소리 영아티스트와 희망 Dream Next는 음악 장학생을 뽑는 장학금인데, 이름에 오디션이 있어 추천 자료에서 빠지고 분류도 공모전이라 첫 화면 찾기와 장학 목록에 없었다.
- AC-109-1: 이름이 「장학생 모집」이나 「장학생 선발」이면 오디션으로 보지 않는다(`topic.ts`, 공용 `listing.ts`, 초안 서버 사본이 같은 규칙). 다른 오디션 공고는 그대로다.
- AC-109-2: 같은 이름이 공모전으로 들어오면 분류를 장학으로 둔다(`listingQuality.refineCategory`, 매일 회차도 같은 규칙). 공모, 대회 이름과 서포터즈는 전과 같다.
- AC-109-3: 초안 단추는 신청서가 글을 받을 때만 나온다(§77). 두 장학금은 신청서에 쓰는 칸이 셋씩 있다.
- 검사: `tests/topic.test.ts`, `tests/qa1222Data.test.ts`, 공용 `recommend.test.ts`.

## §110 주제부터 고르는 새 틀 (2026-12-28)
**까닭**: 첫 쪽만 보고 나가는 사람이 많았고(12/28 104명 중 72명), 첫 화면이 마감순 한 줄 목록이라 처음 온 사람이 무엇이 있는지 알 수 없었다. 시안 셋 가운데 검수자가 고른 안이다. 모양 정본은 정한모양 12/28 글이고, 이 절과 어긋나는 옛 절(§64 PC 세 단과 미리보기, §72 340 상자, §89 줄 첫머리 점)은 이 절을 따른다.
- AC-110-1: 열린 공고는 모두 주제 19개 가운데 하나에만 든다(공용 `shelfTopic.ts`). 열린 공고가 없는 주제는 안 보인다.
- AC-110-2: 첫 화면은 `/start/all.json`(오디션 포함 열린 공고 모두, 주제와 자격 글)을 받는다. 추천은 전과 같이 `/start/pool.json`을 쓴다.
- AC-110-3: 첫 화면과 `/find/`는 같은 부품이다. PC는 왼쪽 주제와 고른 주제의 큰 칸 셋, 줄. 폰은 주제마다 큰 칸 하나와 줄 셋이고 주제나 조건을 고르면 목록이다. 주제는 주소(`?t=`), 나머지 조건은 저장소에 둔다. 찾는 칸은 머리줄에 하나다. 이어서 하기, 저장한 검색, 마감 달력(`/#cal`), 필터 화면, 질문 3개, 분류 링크는 그대로 있다. 기본 차례는 준비할 시간이 있는 순이고 3일 안 마감은 한 줄로 접는다.
- AC-110-4: 상세 첫머리는 주제 색 칸(주최, 이름, 마감과 남은 날, 상금)이고 마감되면 회색이다. 열린 공고에는 「나도 낼 수 있나요」 질문이 있고 고른 답은 기기에만 저장한다. PC 왼쪽에는 같은 주제 공고가 있다. 상세는 40KB를 넘지 않고 공고 내용을 덜지 않는다.
- AC-110-5: 공고 줄은 목록, 묶음, 내 공고, 이어서 하기에서 한 모양이다(`RowLink.astro`, `rowView.ts`).
- AC-110-6: 제목, 설명, 주소, 구조화 자료, 사이트맵은 바꾸지 않는다.
- 검사: `tests/topicShape1228.test.ts`, 공용 `shelfTopic1228.test.ts`, 완성본 시험.
- AC-110-8 Given 폰(760 이하) 상세 When 보면 Then 고정 단추 아래에 하루 횟수 글이 없고, 단추를 누른 준비 화면에는 있다. PC는 단추 아래에 있다. AC-68-10의 상세 칸은 이 줄을 따른다.
- AC-110-9 Given 열린 공고 상세 When 자격 원문(인용과 공고 내용의 자격 묶음)이 초중고(유치부까지)만이라고 말할 때 Then 「초중고 학생이 내는 공고예요」만 보인다. 이름만 청소년, 어린이이거나 어른도 되는 말이 하나라도 있거나 모르면 다섯 단추를 보이고, 고른 답에 「못 내요」라고 하지 않는다(`kidsOnly.ts`, 공용 `schoolOnly`).
- AC-110-10 Given PC에서 고르는 창이 열림 When 바깥을 누름 Then 창만 닫히고 그 누름은 아래 공고나 단추로 이어지지 않는다.
- AC-110-7 Given 새 틀의 상세 When 지으면 Then 40KB 안이고 공고 내용을 던 쪽이 0이다. 줄 스타일은 shelfRow.css만 싣고, PC 두 칸과 세 칸은 `/detail-wide.css`(761px부터)로 뺀다.
- AC-110-12 Given PC When `/find/`를 엶 Then 본문 폭, 주제 줄, 큰 칸 셋의 폭이 첫 화면과 같고 남은 날이 잘리지 않는다. 검사: `tests/findWide1229.test.ts`, 실제 폭은 브라우저로 잰다. 첫 화면과 찾기에서 저장한 두 공고를 비교하면 폰과 PC 모두 제목, 마감, 참가 대상이 같은 두 열에 정렬된다.
- AC-110-13 Given 폰 When 차례만 고른 주소(`/find/?s=late`)를 열거나 그 상태로 돌아옴 Then 주제별 첫 화면이 아니라 열린 공고 전체가 그 차례로 나온다(`nothingPicked`). PC는 첫 주제 목록이 그 차례를 따른다. 검사: `tests/findWide1229.test.ts`.
- AC-110-11 Given 열린 공고 상세나 독립 앱 When 「나도 낼 수 있나요」에서 답을 고름 Then 자격 글과 공고 내용의 자격 묶음이 모두 그 사람을 받는다는 말뿐이고 나이, 지역, 학년, 성적, 사업자 같은 다른 조건이 한 마디도 없을 때만 「낼 수 있어요」다. 잘린 글, 모음 사이트 분류 칸 값뿐인 글(대상 제한 없음), 겪은 일을 써야 하는 공고는 「공고문에서 확인해 주세요」다. 이 규칙은 「못 내요」를 만들거나 없애지 않는다(공용 `welcome.ts`, 웹 `welcomed.ts`가 지을 때 한 번 채움, `pool.json` 조건 칸 9번째).

## §111 앱이 받는 공고 내용 파일 (2026-12-28)
**까닭**: 독립 앱의 목록 자료에는 공고 내용이 없어 상세가 분류와 원문 줄에서 끝났다. 목록에 다 실으면 무거우니 공고마다 작은 파일로 나눠 상세를 열 때만 받는다. 웹 화면과 상세 HTML은 바꾸지 않는다.
- AC-111-1 Given 열린 공고 When 지으면 Then `/app-data/body/<slug>.json`이 공고마다 하나 있다. 글이 없는 공고도 빈 파일이 있다. 마감된 공고는 만들지 않는다.
- AC-111-2 칸은 intro(영어 원문의 한국어 안내), lead와 rest(공고 내용), who(자격 줄), summary, criteria, prep, facts(정리한 내용 셋), clauses(이름, 물음, 원문)다. 없는 칸은 키가 없다. 글은 고치지 않는다.
- AC-111-3 상세 쪽과 파일은 같은 셈(`noticeDoc.ts`)을 쓴다. 파일의 글은 상세 쪽에 모두 있다. 자격은 웹이 자격 줄에 이미 보여 뺀 첫 줄까지 싣는다.
- AC-111-4 하나가 40KB를 넘지 않는다.
- 검사: `tests/noticeDoc1228.test.ts`, `tests/dist/noticeDocDist.test.ts`.

## §112 웹 상세 새 모양 (2026-12-29)
**까닭**: 공고 내용이 두 줄 뒤에서 접혀 상금과 참가 방법이 안 보였다(#cc31). 디자이너가 정한 글은 볼트 정한모양-웹상세-2026-12-28이고 이 글이 맞다.
- AC-112-1 공고 내용은 서른 줄까지 접지 않는다. 넘으면 열두 줄 뒤 첫 소제목 앞, 멀면 스무 줄(core `foldAt`, 앱과 같은 셈). §66의 여섯 줄 규칙은 끝.
- AC-112-2 자료에 상금이 없으면 시상 묶음의 가장 큰 상 금액 하나를 첫머리에 보인다. 분명하지 않으면 안 보인다.
- AC-112-3 자격 글은 「나도 낼 수 있나요」 아래 한 번만 있다. 자격 칸이 비고 본문에 자격 묶음이 있으면 그 묶음을 옮긴다. 앱 내용 파일도 who로 옮긴다. 낼 수 있나요 답은 바뀌지 않는다.
- AC-112-4 낼 것, AI 사용, 조항, 주의는 「내기 전에 확인하세요」 한 묶음. 한 줄도 없으면 묶음이 없다.
- AC-112-5 내용이 없는 공고는 안내와 원문 단추를 보이고, PC 가운데에 왼쪽 목록과 겹치지 않는 이어 보기를 둔다.
- AC-112-6 마감된 공고와 접수 안내 쪽의 글은 전과 같다.
- AC-112-7 Given 상세를 1239 이하 폭으로 엶 When 창을 1240 이상으로 넓힘 Then 왼쪽 같은 주제 목록이 PC 폭에서 바로 연 것과 같다. 좁은 동안에는 목록을 받지 않고, 폭을 여러 번 바꿔도 한 번만 그린다. 검사: `tests/sideWide1229.test.ts`.
- AC-112-8 Given 열린 공고 상세 When 창 폭이 1101~1239 Then 왼쪽 목록 없이 본문과 할 일(288) 두 칸이고, 답 단추 다섯이 기본 크기로 한 줄이며, 같은 주제 공고는 본문 맨 아래 이어 보기로 나온다. 1240부터 왼쪽 목록이 나온다. 스크롤 막대가 17을 먹어도 한 줄이다. 검사: `tests/sideWide1229.test.ts`, 실제 폭은 브라우저로 잰다.

## §113 벌어진 이름표 붙이기 (2026-12-29)
**까닭**: KPR 공모전 현장 참석 줄이 「2차 심 사 : 1차 프리젠테이션 심사」로 나와 읽기 어려웠다(#4d9a).
- AC-113-1 줄 머리의 이름표가 한 글자씩 벌어져 있으면 붙인다(`spreadLabel.ts`). 이름표는 뒤에 쌍점이나 닫는 괄호가 오거나 줄 전체인 말이다.
- AC-113-2 낼 것, 할 일, 그 외처럼 낱말이 따로인 말과 문장 속은 바꾸지 않는다.
- AC-113-3 장부에서 옮긴 조항과 새로 옮기는 공고 내용에 같은 규칙을 쓴다. 이미 실린 자료도 한 번 고쳤다.

## §114 사람도 받는 공고에 못 내요라고 하지 않는다 (2026-12-29)
**까닭**: 부산 숙련기술자 고용안정 지원사업은 채용된 숙련기술자가 근속 인센티브 100만 원을 직접 신청하는데, 자격 글이 기업만 적어 네 답이 모두 「못 내요」였다(#2a51, #f02e). 규칙은 공용 `eligibility.ts` 한 곳이다.
- AC-114-1 이름이 기업과 참여자를 나란히 모으고 자격 글이 어떤 사람인지 안 적었으면 「공고문에서 확인해 주세요」다. 소상공인 참여자처럼 참여자가 곧 사업자인 공고, 참여기업만 모으는 공고는 그대로 「못 내요」다.
- AC-114-2 자격 글의 「개발사(자)」, 「(연구인력)」은 사람도 받는 말이다.
- AC-114-3 자격 글이 대학원생을 받으면 「취업 미취업자」 칸으로 직장인을 빼지 않는다. 대학생과 대학원생만 받는 공모전의 직장인 답은 그대로다.
- AC-114-4 18세까지인 공고는 만 18세가 있으니 확인이다. 초중고, 고교, 청소년이라고 적은 공고는 그대로다.
- AC-114-5 추천에서 빼는 것(`judgeEligibility`)은 바뀌지 않고, 새로 「못 내요」나 「낼 수 있어요」가 되는 답은 0이다.
- AC-114-6 다섯 답에서 묻지 않은 자격 조건이 남으면 확인이다. 전국민, 단순 중소기업, KPR 대학생은 유지한다. 추천 제외와 상세 모양은 그대로다.
- 검사: `tests/named1229.test.ts`, 공용 `named1229.test.ts`.

## §115 내용이 비던 공고 채우기 (2026-12-29)
**까닭**: 열린 공고 346개의 상세에 「공고 내용은 원문에서 확인해 주세요」 한 줄만 있었다(#35e8). 내용을 옮기는 단계가 일곱 사이트만 읽고 K-Startup, 온통청년, 캠퍼스픽은 부르지도 않았다.
- AC-115-1 K-Startup은 소개, 신청 대상, 제외 대상, 지원 내용, 기관이 이름을 붙인 칸(「교육안내」), 제출 서류, 선정 절차를 옮긴다. 포털이 모든 공고에 붙이는 안내와 신청기간, 문의처는 옮기지 않는다. 캠퍼스픽은 쪽에 든 자료의 소개 글을 줄대로 옮긴다. 두 곳 모두 매일 회차가 읽는다.
- AC-115-2 이미 실린 온통청년 정책의 내용이 비었으면 매일 회차가 정책 목록을 한 번 받아 채운다. 설명과 지원 내용이 같은 글이면 한 번만 보인다.
- AC-115-3 공고문을 보라는 말뿐인 칸은 이름표째 싣지 않는다.
- AC-115-4 사람이 원문을 보고 옮긴 글(`hand`)은 다시 읽기(REDO)가 덮지 않는다. 옮긴 줄은 모두 원문에 있는 글이다.
- AC-115-5 요즘것들은 robots.txt가 AI 수집을 막아 읽지 않는다. 주최가 낸 다른 쪽에서 찾은 글만 싣는다.
- AC-115-6 옮긴 글에 진짜 자격이 있으면 위비티 메뉴 글자(「응모대상 전체 누구나 참여」)를 자격으로 쓰지 않는다.
- AC-115-7 「원문에서 정리한 내용」에는 원문에 있는 사실만 적는다. 포트폴리오 화면에서 온 권하는 말(「팀플의 분석 구조를 활용해」)은 싣지 않는다.
- AC-115-8 다른 사이트 글로 채운 공고도 주최 쪽 원문에서 내는 돈(입학금, 자기 부담금, 참가비)과 돌려주는 조건을 찾아 싣는다. 금액이 원문에 없으면 돈을 낸다는 말만 싣는다(#9c23).
- 검사: `tests/fillSites1229.test.ts`, `tests/hiddenFee1229.test.ts`.

## §116 심사 기준은 원문 줄대로 (2026-12-29)
**까닭**: 상주시 대표축제 공모전의 심사 기준이 원문 표의 칸을 이어 붙인 한 덩어리였다(#287c). 인용을 모을 때 줄바꿈을 지워서, 목록이던 것도 한 줄로 붙어 있었다. 나눈 줄은 `data/criteria-lines.json`, 만드는 것은 `node scripts/criteria-lines.ts`(맥에서 export-kit 뒤).
- AC-116-1 표는 한 행이 한 줄이다. 칸은 가운뎃점으로 잇고, 숫자만 있는 칸은 그 표의 머리글(배점, Points)로 부른다. 표 머리글 줄은 싣지 않는다.
- AC-116-2 문단과 목록은 원문이 줄을 바꾼 자리에서만 나눈다. 글자는 원문 그대로이고 글머리표만 뗀다.
- AC-116-3 인용과 원문의 글자가 다르거나 나눌 자리가 없으면 인용을 그대로 쓴다.
- AC-116-4 맞출 원문이 없으면 한국어 인용 속 목록 표시(- , ①) 앞, 더해서 100인 비율 뒤에서만 나눈다.
- AC-116-5 상세와 앱이 받는 공고 내용 파일이 같은 줄을 쓴다. 인용이 바뀌면 옛 줄은 쓰지 않는다. 초안 서버가 읽는 인용은 그대로다.
- AC-116-6 기업마당 화면 글(바로보기 다운로드, 정보에 만족하셨나요)은 심사 기준으로 싣지 않는다.
- 검사: `tests/criteriaLines1229.test.ts`.

## §117 본문에 있는 자격을 자격 칸에도 (2026-12-29)
**까닭**: 공고 내용은 채웠는데 본문에 적힌 자격이 「누가 낼 수 있나요」에 없는 공고가 있었다(#8c7c, 서울YMCA 자원지도자 15기). 본문에 「모집 대상: …」 한 줄이 있으면 자격이 이미 보인다고 여겨 옮기지 않았고, 「Eligibility: …」 이름표가 붙은 문장은 모음 사이트 분류칸으로 읽혀 빠졌다.
- AC-117-1 본문에 자격 묶음 제목이 없으면 이름표가 붙은 한 줄의 답(「[1] 모집대상: …」 「Eligibility: …」)을 자격 칸에 싣는다. 팀 크기나 미정처럼 사람을 말하지 않는 줄은 싣지 않는다.
- AC-117-2 사람이 원문에서 옮긴 자격(`hand` 행의 `who`)은 줄마다 한 줄로 모두 싣는다. 글은 원문 그대로다.
- AC-117-3 자격 글을 옮겨도 목록 거르기의 대학생은 사라지지 않는다.
- AC-117-4 「모집대상」 한 줄 뒤의 모집인원, 활동기간, 참가비는 자격에 딸려 오지 않는다.
- AC-117-5 화면 자료에 자격 글을 줄여 실을 때 뒤쪽의 예비창업자는 남긴다. 자격을 옮겨 답이 바뀐 공고에서 받는 사람에게 「못 내요」, 안 받는 사람에게 「낼 수 있어요」가 0이다.
- 검사: `tests/eligCell1229.test.ts`.

## §118 준비 화면의 심사 기준도 항목마다 한 줄 (2026-12-29)
**까닭**: 상세는 §116으로 줄이 나뉘었는데 준비 화면(/start/frame/)의 평가항목 인용은 같은 글을 한 덩어리로 보였다(#4737). 모양은 디자이너가 정한 글 정한모양-준비인용-2026-12-29. 나누는 규칙은 공용 `criteriaParts.ts` 하나이고 독립 앱도 같이 쓴다.
- AC-118-1 이름은 왼쪽, 배점은 같은 줄 오른쪽 끝, 설명은 아래 줄이다. 이름과 배점 사이의 부호만 자리로 바꾼다.
- AC-118-2 배점이 한 줄에 둘 이상이면 떼지 않는다. 합계와 소제목은 보조 글씨다.
- AC-118-3 나눈 줄 전체에서 글자와 숫자가 더해지거나 빠진 줄이 0이다.
- AC-118-4 나눈 줄은 인용의 글자와 숫자가 그때와 같을 때만 쓴다. 없으면 상세와 같은 규칙으로 나누고, 그래도 한 줄이면 지금 모양(두 줄에서 접음)이다.
- AC-118-5 다 펼친 높이가 200을 넘으면 접는다. 설명은 숨기고 줄은 일곱까지 다, 여덟부터 여섯(여섯째가 소제목이면 다섯)만 보인다. 접어서 24도 안 줄면 접지 않는다. 높이는 본문이 보인 뒤에 한 번 잰다. 한 덩어리 인용도 두 줄에 다 들어오면 더 보기를 보이지 않는다.
- AC-118-6 공고 자료 `/app-data/g/<slug>.json`의 `raw.kit.criteriaLines`에 나눈 줄을 싣는다. 초안을 만드는 셈과 복사 글은 `criteriaQuote` 그대로다.
- AC-118-7 사이트 단추 글(바로보기 다운로드, 정보에 만족하셨나요)은 준비 화면에서도 심사 기준으로 보이지 않는다.
- 검사: `tests/quoteParts1229.test.ts`.

## §119 저장된 초안 위에도 원문 평가항목 (2026-12-29)
**까닭**: 누군가 초안을 만든 공고는 준비 화면을 열면 초안만 나와 심사 기준과 배점을 볼 길이 없었다(#8eeb, 상주시 대표축제). 모양은 디자이너가 정한 글 정한모양-초안기준-2026-12-29.
- AC-119-1 차례는 제목, 정보 한 줄, 평가항목, AI 초안 제목, 초안 항목이다. 준비 틀의 인용 칸을 그대로 옮겨 쓰고 두 벌 만들지 않는다. 저장된 초안을 열 때와 방금 만들었을 때가 같다.
- AC-119-2 초안 제목이 하나라도 인용 안에 없으면 「위 평가항목과 제목이 다르면 위쪽에 맞춰 고쳐 주세요」 한 줄이 나온다. 글자와 숫자만 견준다.
- AC-119-3 인용이 없거나 사이트 단추 글이면 칸, 제목, 한 줄이 모두 없고 전과 같다.
- AC-119-4 인용 칸의 원문 링크는 인용이 잘렸거나 출처가 공고 원문과 다른 주소일 때만 보인다.
- AC-119-5 접기는 칸이 보인 뒤에 잰다. 초안 복사 글과 초안을 만드는 셈은 바꾸지 않는다.
- 검사: `tests/draftCriteria1229.test.ts`.

## §120 자격 글은 원문 끝까지 (2026-12-29)
**까닭**: 상세의 자격 글이 「…」로 끝나는 열린 공고가 있었다(대학생 학자금 이자 지원의 「충청북도 단양군…」). 두 가지가 섞여 있었다. 100자가 넘으면 다 실린 글에도 「…」를 붙이던 것과, 장부에 옮길 때 앞 80자나 200자만 옮겨 뒤 조건이 사라진 것이다.
- AC-120-1 「…」는 정말 끊긴 글에만 붙인다. 괄호가 안 닫혔거나 뒤말이 와야 하는 말(「…있는」 「…을」 「the」)로 끝날 때다. 길이만으로는 붙이지 않는다.
- AC-120-2 자격 칸은 800자까지 그대로 싣는다. 넘으면 마지막 문장 끝에서 멈춘다.
- AC-120-3 원문과 맞춰 끊긴 것으로 확인한 공고는 원문 문장대로 끝까지 싣는다. 원문을 못 읽는 곳은 끊겼다고 드러낸 채 둔다.
- AC-120-4 목록에서 한 줄로 줄여 보이는 「…」는 그대로다.
- 검사: `tests/eligCut1229.test.ts`. 전후 표: 볼트 agents/coding/evidence/gonggokok-elig-cut-1229.

## §121 심사 기준에 딴 글을 섞지 않는다 (2026-12-29)
**까닭**: STARKK EXPO의 심사 기준을 펼치면 합계 100% 뒤에 대학교 주소가 기준처럼 나왔다(#ded2). 인용을 모을 때 심사 기준 다음 글까지 400자를 떠 와서다. 규칙은 공용 `criteriaStray.ts` 하나이고 상세, 준비 화면, 복사 글, 독립 앱이 같이 쓴다.
- AC-121-1 주소, 문의, 접수, 일정, 상금 안내처럼 기준이 아닌 글은 그 자리부터 뒤를 뺀다. 이름표만 보지 않고 뒤에 주소, 번호, 날짜, 금액이 올 때만 뺀다. 합계 100 뒤가 구호와 딴 글뿐이면 합계에서 끝난다.
- AC-121-2 진짜 기준과 배점은 한 글자도 빠지지 않는다. 뒤에 기준이 다시 나오거나 어느 쪽인지 모르면 그대로 둔다.
- AC-121-3 남는 기준이 없으면 심사 기준 칸을 보이지 않는다.
- AC-121-4 `data/kit.json`의 인용과 초안 서버가 읽는 글은 그대로다.
- AC-121-5 기업마당 화면 글(바로보기 다운로드, 만족하셨나요)이 든 인용은 화면마다 따로 가리지 않고 같은 규칙이 뺀다. 복사 글에도 나오지 않는다.
- AC-121-6 장부의 겹친 괄호 메모를 떼고 남은 「에 없음)」 토막을 심사 칸과 제출물 칸에 싣지 않는다(`prepSources.ts`).
- AC-121-7 심사위원 이름과 직함은 심사 기준이 아니다. 상세의 심사 기준 칸에 `judgesQuote`를 싣지 않고(준비 화면의 심사위원 칸에는 그대로 있다), 인용 끝에 붙은 심사위원장 이름은 공용 규칙이 뺀다(#82de, Syntax Summit 등).
- AC-121-8 홈페이지 안내만 있는 심사 기준은 확인한 주최 원문의 평가항목으로 교체하고 해당 항목에만 주최 출처를 쓴다. 다른 인용은 그대로 둔다.
- AC-121-9 문의 뒤 배점이 나오면 배포 전에 공고별 원문 확인을 요청하고 중단한다. 확인 전 상세, 준비와 복사 글에 연락처 및 오염된 저장 줄이 나오지 않는다.
- 검사: 공용 `criteriaStray1229.test.ts`, 웹 `tests/criteriaStray1229.test.ts`, `tests/prepMemo1229.test.ts`.

## §122 심사 기준은 원문 끝까지 (2026-12-29)
**까닭**: 인용을 모을 때 400자를 떠서 300자에서 잘라 뒤쪽 항목과 배점이 안 보였다(#29ef, Hack Uttar Pradesh 2026, Code for Humanity). 「…」 없이 문장 끝에서 조용히 끊긴 것(QuantFest, Build Beyond)과, 심사 기준이 아닌 자리를 짚은 것(Imagica Build, HackSmart 2.0, Hack'A'Day, INCURSION 1.0)도 있었다.
- AC-122-1 데브포스트는 심사 기준 묶음(`judging-criteria`)의 끝까지 싣는다. 나머지는 원문을 읽고 `data/criteria-span.json`에 적은 처음 말과 끝 말 사이를 원문에서 잘라 싣는다. 원문 글자를 유지하고 구간 사이에 공백 이외의 글자가 빠졌을 때만 다음 구간 첫 줄 앞에 …를 한 번 붙인다. 복사 글과 앱 자료에도 같은 위치에 붙인다.
- AC-122-2 짚은 말이 원문에 없으면 싣지 않는다. 옛 자리로 대신하지 않는다.
- AC-122-3 이은 글에 문의, 상금, 주소가 딸려 오면 만들기가 멈춘다.
- AC-122-4 상세, 준비 화면, 복사 글이 이은 글을 쓴다. 인용이 바뀌면 이은 글도 쓰지 않는다. `data/kit.json`과 초안 서버가 읽는 글은 그대로다.
- AC-122-6 본문에 심사 제목이 있어도 이름만 적힌 항목이 셋 이상 빠졌으면 심사 기준 칸을 숨기지 않는다.
- AC-122-7 진짜 기준 뒤에 사이트 안내 글(`-->` 등)이 붙은 인용은 통째로 버리지 않고 §121로 뒤를 뺀 앞부분을 싣는다. 뺀 뒤에도 안내 글이 남으면 버린다(공용 parseKit).
- AC-122-8 쌍점으로 끝나는 소개 문장 속 숫자(「withheld 20% …:」)는 배점 자리로 떼지 않는다(공용 quotePart).
- AC-122-5 아직 끝이 잘린 공고는 `scripts/criteria-lines.ts`가 이름을 찍는다.
- 검사: `tests/criteriaFull1229.test.ts`.

## §123 개최 목적에 딴 글을 섞지 않는다 (2026-12-29)
**까닭**: 준비 화면의 「주최가 왜 여나요」와 틀 복사하기 글에 담당부서, 연락처, 신청하기 같은 사이트 화면 글과 Join Whatsapp Community가 목적처럼 나왔다(#abbe). 규칙은 공용 `purposeStray.ts` 하나이고 `trimPurpose`를 거쳐 상세, 준비 화면, 복사 글, 초안 서버 자료, 독립 앱이 같이 쓴다.
- AC-123-1 목적 뒤에 붙은 연락처, 위치, 단추 이름, 마감 문장은 그 자리부터 뒤를 뺀다. 이름표만 보지 않고 번호나 단추 이름이 올 때만 뺀다.
- AC-123-2 인용이 통째로 목적이 아니면(문장 토막, 참가 조건, 심사 항목, 신청서 질문, 사이트 메뉴) 원문에 없음과 같게 다룬다. 우리 말로 채우지 않는다.
- AC-123-3 진짜 목적은 한 글자도 빠지지 않는다. 모르면 그대로 둔다. `data/kit.json`의 인용은 그대로다.
- 검사: 공용 `purposeStray.test.ts`, 웹 `tests/purposeStray1229.test.ts`.

## §124 인용마다 그 글이 있는 쪽을 출처로 연다 (2026-12-29)
**까닭**: 같은 공고를 한 줄로 합칠 때(§69) 다른 사이트의 인용을 채우면서 주소는 옮기지 않아, 「출처 원문 보기」가 그 글이 없는 쪽을 열었다(#eac1, 전국건축작품자랑 등).
- AC-124-1 합치며 다른 쪽에서 가져온 칸은 `kit.json`의 `from`에 그 쪽 주소를 적는다(`foldMoved`). `source`는 바꾸지 않는다. 공모내용 줄, `criteria-lines.json`, `criteria-span.json`이 `source`를 열쇠로 쓴다.
- AC-124-2 준비 화면의 평가항목, 목적, 심사위원 링크와 복사 글, 초안 편집기의 공모주제 링크는 그 칸의 `from`을 먼저 연다(공용 `quoteUrl`).
- AC-124-3 §122로 끝까지 이은 심사 기준은 `source` 원문에서 자른 글이라 `source`를 연다.
- AC-124-4 인용 글자, 화면 모양, 판정은 바뀌지 않는다.
- AC-124-5 다른 쪽이 여럿이면 스크립트 없이도 글이 다 읽히는 쪽을 적는다(아름다운가게는 캠퍼스픽 대신 올콘).
- 검사: 공용 `quoteFrom1229.test.ts`, 웹 `tests/quoteFrom1229.test.ts`.

## §125 팀원 찾기 한 화면 (2026-12-29)
**까닭**: PC 오른쪽 3분의 2가 비고, 모집이 0개인데 고르는 칸과 단추 열 개가 먼저 나오고, 공고를 고르기 전에 프로필부터 받고, `/team/`과 `/team/?board=1`이 다른 화면이었다(#95d8, 사용자 12/29). 디자이너의 세 안에서 검수자가 「가, 대회부터」를 골랐다. 정한 글은 볼트 팀원찾기-2026-12-29/정한모양.md와 고르기/고름.md이고, 어긋나면 고름.md를 따른다.
**비목표**: 서버 규칙, 저장된 자료, 연락처를 수락한 두 사람만 보는 규칙은 바꾸지 않는다. 공용 `teamBoard.ts`는 되돌릴 때를 위해 두되 웹은 더 쓰지 않는다.
용어: 모집 글(Post) · 대회(TeamEvent) · 색 칸(lead pick) · 모집 중인 팀(home) · 사람 찾기(people) · 내 팀(mine).
- AC-125-1 `/team/`과 `/team/?board=1`은 같은 화면이고 주소에서 `board`만 지운다. `?g=`는 그 대회, `?p=`는 모집 글, `#need`는 사람 찾기, `#reqs`는 내 팀, `#new`는 쓰기다.
- AC-125-2 모집이 0개면 찾는 칸과 고르는 칸이 없고 대회가 바로 나온다. 1~8개는 팀 칸만, 9개부터 역할 여덟과 조건 단추가 나온다.
- AC-125-3 색 칸은 첫 줄만(PC 넷, 1100 아래 둘), 주제가 서로 다르다. 나머지는 줄 목록이다. 우리말 공고 먼저, 7일 넘게 남은 것부터 마감 가까운 순이다.
- AC-125-4 색 칸과 목록에는 공모전과 해커톤 가운데 원문에 팀으로 낼 수 있다고 적힌 것만 싣는다. 인턴, 서포터즈, 오디션, 전시 작가 공모는 뺀다. 쓰기의 공고 찾기는 팀이 필요 없는 공고(§75)만 빼고 모두 찾는다.
- AC-125-5 쓰기는 공고와 역할이 먼저, 프로필은 처음 한 번만 맨 끝이다. 올리기는 늘 누를 수 있고 빠진 칸 바로 아래에 할 일이 나온다. 프로필은 됐는데 등록이 안 되면 쓴 것을 두고 다시 누르면 등록만 한다. 쓰던 것은 이 탭에만 남기고 오픈채팅 주소는 남기지 않는다.
- AC-125-6 지원은 작은 창 하나에서 끝난다. 프로필이 없으면 같은 창에서 넷을 쓴다. 연락처는 수락된 답에서만 읽는다.
- AC-125-7 뒤로 가기는 바로 앞 화면과 보던 자리로 온다. 창은 뒤로 가기, Esc, 바깥 누름으로 닫히고 초점은 누른 단추로 돌아온다. 화면이 바뀌면 초점은 새 제목이다.
- AC-125-8 화면 글은 노드로만 만든다. 서버가 미리 그리는 것과 브라우저가 그리는 것이 같은 함수다(`teamView.ts`).
- AC-125-9 받는 중에는 회색 칸, 못 받으면 까닭과 다시 불러오기. 정원이 찼거나 마감된 모집 글 주소는 모집이 끝났어요와 이 대회의 다른 팀을 보인다.
- AC-125-10 빨간 안내는 그 칸이 맞는 값이 된 순간 사라지고, 칸을 떠날 때는 화면이 밀리지 않는다. 안내를 고친 바로 다음 누름이 첫 번에 먹는다.
- AC-125-11 만나는 곳을 비우고 올리면 그 칸 아래에 할 일이 나온다.
- AC-125-12 내가 이미 모집 중인 대회는 모집하기를 누르거나 주소로 열 때 바로 알리고, 쓰기에 골라 두지 않는다.
- AC-125-13 지원 창을 연 사이 모집이 끝나면 창을 닫을 때 뒤 화면도 끝난 것으로 바뀐다.
- AC-125-14 모집 중인 팀 화면에는 공고 목록과 같은 「맨 위로」가 있다. 폰은 고정된 팀원 모집하기 띠 위로 16 띄우고, 다른 팀원 찾기 화면에는 안 보인다. 폰의 본문 아래 여백은 32 그대로다.
- UI 수용기준: 누를 것 44 이상, 큰 파란 단추 하나, 폭 320에서 옆 넘침 0, 검은 테마와 흰 테마, 움직임 줄이기.
- 옛 화면을 누르던 `team-e2e.ts`, `team-v5-e2e.ts`, `team-return-e2e.ts`는 지웠다(§51·§52·§65·§78의 그 명령은 아래 `team-hub-e2e.mjs`로 대신).
- 검사: `tests/teamPick1229.test.ts`, `tests/teamView1229.test.ts`, `scripts/team-hub-e2e.mjs`(진짜 서버 코드에 붙인 두 엔진).

## §126 준비 화면은 종이 한 장 (2026-12-29)
**까닭**: 준비 화면은 칸만 하나씩 정했고 화면 전체를 정한 적이 없었다. PC 오른쪽이 끝까지 비었고, 초안 첫 항목과 나머지의 모양이 달랐고, 만들기 전과 뒤의 짜임이 통째로 바뀌었다(#6ec9). 모양 정본은 볼트 `준비화면-세가지-2026-12-29`의 정한모양.md, 다른 데는 고른것.md가 먼저다. §118의 나누고 접는 규칙은 그대로고 §119의 자리와 모양은 이 절이 대신한다.
- AC-126-1 Given 폭 900 이상 Then 왼쪽 종이 708, 사이 32, 오른쪽 320(단추, 평가항목, 링크). 오른쪽은 위 24에서 따라오고, 창보다 길면 따라오지 않는다. 펼칠 때 자리가 튀지 않고 끝까지 굴려 볼 수 있다.
- AC-126-2 Given 폭 899 이하 Then 종이가 화면 끝까지, 평가항목 칸은 이름 아래, 단추는 아래 고정. 칸은 한 벌이고 폭이 899를 넘나들면 옮긴 뒤 접힌 높이를 다시 잰다.
- AC-126-3 초안 없음, 만드는 중, 못 만듦, 초안 있음이 같은 항목 자리다. 만드는 동안 항목이 움직이지 않는다. 못 만든 까닭만 빨강이고, 오늘 더 못 만들면 틀 복사하기 하나다.
- AC-126-4 모든 항목이 예시 문장, 쓸 것, 넣을 근거 차례다. 예시 문장이 없는 옛 초안은 쓸 것이 그 자리에 온다(공용 `paperItem`).
- AC-126-5 대괄호 빈칸은 형광으로 보이고 옆에 틈이 없다. 복사 글은 그대로다(공용 `holeParts`).
- AC-126-6 초안이에요, 준비 틀이에요는 눈에 안 보이고 화면 읽기에만 남는다.
- AC-126-7 출처 링크는 인용이 잘렸거나 출처가 공고 원문과 다를 때만 평가항목 칸 끝에 있다. 공고 원문 보기는 늘 있다.
- AC-126-8 검은 테마 바탕은 #08080a, 종이와 칸은 #151519. 폰은 종이도 #08080a.
- 검사: `tests/framePaper1229.test.ts`, 공용 `draftPaper1229.test.ts`, 눌러 보기 `scripts/frame-paper-e2e.mjs`(두 엔진).

## §127 상금을 고르면 상금 있는 대회부터 (2026-12-29)
**까닭**: 맞는 대회에서 대학생, 기획·글, 상금을 고르면 1번과 2번이 서포터즈였다(#8dba). 추천이 읽는 상금 칸은 열린 공모전과 해커톤 1,277개 가운데 29개만 차 있고 금액은 원문에만 있었다. 전북지역, 대학생이라는 이름 때문에 관광, 교육이 주제라고 나왔다.
- AC-127-1 빌드가 공모전과 해커톤의 원문 줄에서 상금을 읽어(`cashStore.ts`, 규칙은 공용 `cashFromLines`) pool.json 21칸에 싣는다. 목록과 상세의 상금 칸은 바꾸지 않는다.
- AC-127-2 상금을 고르면 1~3번은 상금이 있는 공모전이나 해커톤이다. 셋이 안 되면 다른 것으로 채우지 않고 「조건에 꼭 맞는 대회가 N개예요」가 나온다.
- AC-127-3 까닭 글의 금액은 원문 금액이다. 총액이면 총상금이라고 한다.
- AC-127-4 경력이나 창업 자금을 고른 사람의 공고와 차례는 전과 같다.
- 검사: 공용 `cash1229.test.ts`, 웹 `tests/cash1229.test.ts`.

## §128 조항 모음은 원문을 읽는다 (2026-12-29)
**까닭**: 네 모음(`/clauses/ai/`, `/clauses/duplicate/`, `/ai-ok/`, `/solo/`)이 모두 0건이었다. 모음은 운영자 메모의 인용에서 나온 조항 칸(`clauses`)만 읽는데 자동 수집 공고는 그 칸이 비어 있고, 목록의 「AI 사용 금지」는 원문에서 뽑은 `kit.aiBanQuote`를 읽었다. 모양은 그대로다. §19·§22·§23의 「새 판정 없이」는 이 절이 대신한다.
- AC-128-1 금지 모음 = 목록에 「AI 사용 금지」가 붙은 공고. 인용은 `kit.aiBanQuote`, 없으면 공고 내용의 그 문장. 「AI는 다듬기만 돼요」 공고는 넣지 않는다.
- AC-128-2 공고 내용에 AI를 써도 된다는 문장이 있으면 허용이다(`withBodyAi`). 목록, 상세, 모음, 앱 자료가 같은 판정을 읽는다. 같은 공고가 다른 문장에서 AI를 막으면 허용으로 적지 않는다.
- AC-128-3 중복 모음은 조항 칸이 없으면 공고 내용 문장에서 읽는다. 다른 대회 수상작을 받는지도 여기 들어간다. 같은 작품을 두 번 올리지 말라는 말, 중복 여부 확인, 끊긴 문장은 뺀다.
- AC-128-4 혼자 낼 수 있는 공고도 같다. 달은 빌드 날의 달이고 개수를 30에서 자르지 않는다. 제목의 건수가 실제 수다.
- AC-128-5 완성본에서 AI 모음의 공고와 분류 목록에 표시가 붙은 공고가 정확히 같다.
- AC-128-6 모음의 인용은 원문 그대로다. 사람이 줄여 옮긴 문장은 `data/clause-quote.jsonl`에 원래 문장과 찾은 곳을 적어 바꿔 읽고, 원문에서 못 찾은 것(`quote: null`)은 싣지 않는다. 사람이 글을 옮긴 공고를 더하면 같은 대조를 한다. 매일 회차가 옮기는 글은 원문에서 그대로 잘라 온 것이다.
- AC-128-7 스무 줄이 넘으면 다른 긴 목록과 같은 「맨 위로」를 켠다(12/08 공통 결정 A, 있는 부품 그대로).
- 검사: `tests/bodyClause1229.test.ts`, `tests/dist/clauses.test.ts`.

## 129. 한 글에서 역할별로 모집
개발 2명, 디자인 1명, 기획 1명을 한 글로 모집한다. 대회 우선 배치와 맨 위로, 지원 네 칸과 기존 기록은 유지한다.
용어: 역할별 모집 needs, 역할 role, 정원 slots, 남은 자리 remaining, 지원한 역할 applied.
- AC-129-1 등록 때 서로 다른 역할마다 양의 정수를 받아 합계 20명까지만 등록한다. 기존 글과 임시 글은 한 줄로 읽고 옛 지원은 첫 남은 역할로 받는다.
- AC-129-2 디자인 지원 두 건을 동시에 수락하면 하나만 성공하고 2,0,1이 된다. 만료된 지원자는 다른 역할에 지원할 수 있고 거절과 중복은 막는다.
- AC-129-3 같은 공고의 모집자가 남은 역할로 초대하면 수락 시 그 역할만 줄어든다. 모두 차야 닫힌다.
### UI 수용기준
- AC-129-4 320,390,1280 폭 넘침 0 / 두 테마 대비 유지 / 누름 폭과 높이 44 이상 / 선택 순서와 초점 유지 / 셋까지 표시하고 넷부터 앞 둘과 나머지 수 / 거른 역할 먼저, 찬 역할 제외 / 단일 역할은 추가 선택 없음 / 마감 경쟁 시 입력 보존 / 내 팀에 수락 역할과 괄호 이름 보존 / 두 주소와 바깥 누름, Esc 유지.

## 정리 기준과 오류 신고 (12월 29일)
- AC-ABOUT-1 상시 접수와 정책 대출 예외를 밝힌다. 상단과 하단에서 한 번에 약관 문의로 간다. 현재 네 조건과 브라우저 저장 안내는 자격 확인 결과와 일치한다.

## 마감 달력 (12월 29일)
- AC-CAL-1 날짜판(calendarRange)은 이번 주 일요일부터 세 달 끝까지다. 날짜 있는 열린 결과만 날짜별로 세고 저장, 상금, 일반, 기업 순으로 보인다. 이름 띠(ribbon)는 짝 기호를 함께 걷고 같은 제목은 한번만 쓴다. 원문과 저장 자료는 바꾸지 않는다.
- AC-CAL-2 UI 수용기준. #cal을 열면 제목 위, 날짜 7열, 월과 요일 고정, 넓은 칸 이름 둘, 1100 미만 색 점, 건수 잘림 0, 날짜 선택 시 PC 머리줄 이동 0, 폰 아래 창 58% 이하, 두 테마, 키보드와 움직임 줄이기. 저장만 해제와 뒤로 오면 고른 날 복원. 빈 날, 많은 날, 오류 재시도, 조건 해제 제공.
- AC-CAL-3 폰에서 처음 보이는 모든 날짜를 누르면 아래 목록이 남는 높이에 맞고 제목과 닫기 위치는 그대로이고 날짜 표 안에서만 움직여 선택 칸이 잘리지 않는다.
### §125 지원과 초대의 차례
목적은 잘못된 안내와 돌아온 뒤 예전 인원 표시 0건. 기존 배치, 네 칸과 기록은 유지. 글 번호와 요청 번호, 상대를 맞춰 invitation으로 초대를 판정하고 받은 사람만 답한다. 두 계정이 지원 또는 초대를 수락하면 다시 연 내 팀에서 개발 2, 디자인 마감, 기획 1과 합류 역할이 보인다. 거절하면 인원이 그대로이고 지난 요청으로 이동한다. 상세 3곳, 내 팀 5곳, 사람 찾기 2곳에 같은 규칙을 쓴다.
- AC-67-7: 추천 자료는 원문과 칸을 유지하고 미리 gzip으로 압축한다. 풀면 원본과 바이트 단위로 같고 전송 크기 250000바이트 미만, 압축을 받지 않는 기기에도 같은 자료를 보낸다.

## 분류와 대상, 주별과 상시 목록
목적은 공고를 한 번만 세고 긴 목록에서도 선택과 저장이 가능하게 하는 것이다. 주소, 검색 제목 틀, 첫 화면, 찾기, 상세, 팀원 찾기는 유지한다.
용어: 곧 마감(soon)은 오늘부터 모레까지, 나머지(main)는 접은 공고 외의 목록, 노출 한도(limit)는 큰 칸을 뺀 줄 수다.
### UI 수용기준
1. 공모전에서 대학생을 고르면 그 자리에서 거르고 주제 줄에는 같은 이름이 없다. 링크는 대학생 묶음으로 간다.
2. 조건을 고르면 설명과 단추 위치는 그대로이고 줄 밖 조건만 아래에 표시한다.
3. 가로로 넘치는 단추는 끝에서 흐림이 사라지고 선택과 키보드 초점이 보인다.
4. 761 이상에서 저장과 취소가 새로고침 뒤에도 맞고 폰에서는 상세에서 저장한다.
5. 열린 공고의 수는 큰 칸과 줄의 중복을 제외하고 세며 마감 시각부터 필터에서도 제외한다.
6. 첫 30줄에서 90줄까지 30씩 이어지고 이후 100씩 펼쳐진다. 새 줄 첫 링크에 초점이 간다.
7. 곧 마감은 분류와 대상에서 나머지 5개 이상일 때만 접는다. 펼치면 30줄 뒤로 100씩 더 본다.
8. 뒤로 오면 펼침과 위치가 복원되고 조건을 바꾸면 처음으로 돌아간다.
9. 상시는 가나다순, 나머지는 마감 가까운 순으로 표시한다. 창업과 소상공인 묶음에 제외 기준을 적는다.
10. 스크립트를 끈 상태에서도 공고 링크 누락 0, 두 테마에서 가로 넘침 0, 빈 목록에서 불필요한 더 보기 0.
11. 공모전에서 대학생을 누르거나 필터에서 고른 결과는 대학생 묶음의 대표 주소와 차이 0건이다. 전체 목록 링크는 보존한다. 창업 지원 대상에서 협업기관 등 공급자 모집을 제외하고 기관이 창업기업을 모집하는 글은 유지한다.

### AC-평가출처
같은 회차의 검증된 발췌만 원문 인용으로 표시한다. 메모는 공백 정리 뒤 연속 일치할 때만 인용하고 나머지는 공고콕 요약으로 표시한다. 화면과 복사 글의 오표시 0건, 자격 변경 0건. 두 글이 다르면 인용 먼저, 빈값은 생략한다.

## 공모전 추가 주제 (12월 29일)
목적은 글과 문학, AI, 음악과 콩쿠르 대회를 찾아 일정을 받는 것이다. 주제는 Bundle, 설명은 intro, 제목은 bundleTitle로 통일한다.
1. writing, ai, music 순으로 아이디어 뒤에 연결한다. 전시, 광고, 무용, 출연 모집 제외. 기존 다섯 목록과 일정의 공고 차이 0.
2. 새 묶음 3개에 제목, 안내, 일정, 공유 그림, 사이트맵과 llms 링크가 맞는다. 0건이면 안내와 이동만 남긴다.
3. 공모전 전체와 묶음에서 단추 한 줄, 선택과 초점 가림 0, 뒤로 가기 복원, 두 테마 320~1280 화면 넘침 0.

## 달력 구독 전 안내 (12월 30일, 기존 고정 단추와 건수 문구 대체)
1. feedSummary는 실제 달력 공고, 남은 회차별 일정, 적용 기간 초과 수를 구분한다. 끝날 포함, 이번 주는 주간 끝과 실제 상한 중 빠른 날까지. 파일 변화 0.
2. 22개 목록 달력에서 추가 전에 실제 선별 한국 시각과 선택 기준, 목록 마감과 달력 갱신 차이를 보인다. 고정 목록 수 노출 0건. 주간 두 달력은 유지한다. 여러 일정과 기간 밖 설명은 해당할 때만. 빈 달력은 구독 숨김, 생성 오류는 중단.
3. 주소는 직접 추가에서 펼친다. 애플 행, 복사 성공과 실패, 뒤로 복귀가 동작한다. 이번 주와 전체는 별도로 표시한다.

### AC-내공고 저장한 공고 한 줄 목록 (12월 30일)
AC-내공고-마감. 마감과 미확인 안내 및 재시도는 거르기, 재시도, 해제와 복구 뒤에도 첫 행 위에 둔다. 저장 수는 중복 제외 전체다. 정상 0건과 전부 마감, 일부 마감, 선택 결과 없음, 확인 실패를 구분한다. 미확인은 재시도하며 저장과 상태는 보존한다.
목적은 저장한 공고를 알아보고 마감을 견준 뒤 상태를 바꾸거나 빼는 것이다. 저장 키(gk_saved)와 상태 키(gonggo-progress-v1:)는 그대로 두고 옮기지 않는다. 용어: 저장 해제(dropSaved), 되돌리기(putBackSaved).
1. Given 0, 1, 여러 건 When /me/를 320~1920으로 염 Then 이름 잘림 0, 가로 넘침 0, 날짜와 상태와 저장 해제가 줄마다 같은 자리, 누르는 칸 44 이상. PC는 한 줄, 폰은 날짜, 이름, 상태와 해제 순. 한 건이면 좁히기와 순서 글을 숨긴다.
2. When 상태를 바꿈 Then 건수가 바로 바뀌고 목록이 밀리지 않는다. 저장이 막히면 앞 값으로 돌아가고 알린다. 좁힌 결과가 0건이면 전체 보기를 준다.
3. When 저장 해제 Then 그 공고만 빠지고 준비 상태는 남는다. 되돌리기는 원래 차례와 상태를 살리고 그사이 다른 화면의 저장을 덮지 않는다.
4. When 상세에 갔다 뒤로 옴 Then 좁히기와 보던 자리가 같다. 불러오기 실패를 0건으로 보이지 않는다. 받는 동안과 받은 뒤의 화면 밀림 0.1 미만.
- AC-244a 추천 자료를 보낼 때 자격 조건 여섯 칸 중 기존 앱에서 거짓으로 읽는 마지막 0만 생략하고 읽을 때 원래 여섯 칸으로 복원한다. 기존 자료도 읽으며 전체 공고 순서와 모든 값, 앱 목록, 달력은 같은 입력에서 동일해야 한다.
오디션 상세는 원문 하나와 저장·공유·일정을 유지한다. 준비와 초안은 상세로 안내한다. 산업용 캐스팅은 일반 공고다. 열린 공고에서 잘못된 마감 안내 0건. 자격과 평가 인용은 유지한다.

## §129 온통청년이 다시 받으면 저절로 다시 연다 (2027-01-01)
**까닭**: 온통청년은 1월 1일 0시에 상시 정책을 기계로 모두 마감으로 바꿨다(고친 사람 칸이 system). 그날 회차가 220개를 닫았는데 K-패스처럼 해마다 이어지는 사업이 섞여 있었다. 닫힌 공고를 다시 여는 길은 슈퍼팀(§85)에만 있었고, 날짜가 붙어 다시 열려도 매일 회차가 옛 값을 지켜 계속 끝난 것으로 나왔다.
- AC-129-1: 매일 회차(`scripts/check-closed.ts`)가 이미 받는 온통청년 목록에서 닫힌 것의 상태를 본다. 대상은 온통청년의 마감 표시만 보고 닫은 것과, 적힌 날짜가 지난 온통청년 공고다. 글 속 기간이나 주최 글로 닫은 것, 사람이 닫은 것은 대상이 아니다.
- AC-129-2: 상시로 바뀌었으면 상시로, 안 지난 날짜가 붙었으면 그 날짜로 연다. 신청 시작 전이면 그날까지 기다린다. 목록에 없다는 것만으로는 열지 않는다.
- AC-129-3: 상시로 바뀌었어도 사업 기간, 글 속 행사 날, 주관 기관 쪽의 신청 기간이 지났으면 그대로 두고 다음 회차에 다시 본다. 같은 정책이 새 번호나 다른 사이트로 이미 열려 있어도 그대로 둔다. 사람이 더 이른 날로 고친 공고는 온통청년 칸이 그때 그대로면 안 연다.
- AC-129-4: 닫을 때 온통청년 글의 지문(`text`)을 `data/deadline-fix.jsonl`에 남긴다. 다시 열 때 글이 바뀌었으면 이름, 자격, 공고 내용을 새 글로 옮기고, 그대로면 손대지 않는다. 주소(slug)는 늘 그대로다.
- 검사: `tests/youthReopen0101.test.ts`. 회차 기록의 「온통청년에서 닫힌 공고 N · 온통청년이 다시 받음 N · 그대로 둠 N」 줄로 본다.
