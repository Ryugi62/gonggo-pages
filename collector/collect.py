#!/usr/bin/env python3
"""공고콕 수집기 — SPEC §60. 공개 목록 페이지·공개 API만 읽어 원천 행(jsonl)을 낸다. 표준 라이브러리만.

원천 행: {"state":"후보","kind","name","url","due_date":"YYYY-MM-DD"|null,"due":"상시"|"YYYY-MM-DD","note":""}
사용: python3 collector/collect.py --out .cache/opps.jsonl   (옆에 collect-report.json — 채널별 건수·오류)
채널 하나가 실패해도 나머지는 계속한다(AC-60-6). 0건 채널도 오류로 센다.
"""
from __future__ import annotations

import argparse
import datetime as dt
import html as _html
import http.cookiejar
import json
import os
import re
import sys
import time
import urllib.request
from urllib.parse import quote, unquote, urlparse

UA = "Mozilla/5.0"
MIN_GAP = 1.5  # 초 — 같은 사이트 연속 요청 간 최소 간격
SLOW_GAP = {"www.bizinfo.go.kr": 4}  # 빨리 물으면 연결을 끊는 사이트(SPEC §81)
KST = dt.timezone(dt.timedelta(hours=9))
ISO = re.compile(r"^\d{4}-\d{2}-\d{2}$")
ROLLING = re.compile(r"상시|소진|수시")
UNTIL_FULL = re.compile(r"선착순|선순 ?마감|모집 ?(?:완료|마감) ?시|모집규모 ?충족 ?시")  # 기업마당 신청 기간 칸에 날짜 대신 적히는 말(SPEC §84)
CK_BASE = "https://www.contestkorea.com/sub/"
TC_BASE = "https://www.thinkcontest.com/thinkgood/user/"
MAX_PAGES = {"wevity": 12, "linkareer": 12, "bizinfo": 150, "k-startup": 12, "all-con": 15, "thinkcontest": 40, "contestkorea": 15, "unstop": 7}
KSTARTUP_API = "https://apis.data.go.kr/B552735/kisedKstartupService02/getAnnouncementInformation02"  # 창업진흥원 K-Startup 조회 서비스(공공데이터포털 15125364)
VIA = {}  # 채널 → 받은 길("api"|"site"). 보고와 status.json에 남는다
LISTED = {}  # 채널 → {"whole": 끝까지 읽었나, "ids": 열린 목록의 글 번호 전부}. 마감을 몰라 안 싣는 글도 든다(SPEC §82가 다시 안 묻게)


def cand(channel, name, url, due=None, kind="공모", host=None, eligibility=None):
    return {"channel": channel, "name": (name or "").strip(), "url": url, "due": due, "kind": kind, "host": host, "eligibility": eligibility}


def _txt(s):
    return re.sub(r"\s+", " ", _html.unescape(re.sub(r"<[^>]+>", " ", s or ""))).strip()


def _json(raw):
    return json.loads(raw) if (raw or "").strip().startswith(("{", "[")) else {}


# ---------------------------------------------------------------- 파서(순수)
def parse_wevity(page: str, today: str):
    """위비티 목록 — 마감은 「D-n」(오늘 기준)을 날짜로 바꾼다."""
    base = dt.date.fromisoformat(today)
    out = {}
    for body in re.split(r'(?=<div class="tit">\s*<a href="\?c=find&s=1&gub=1&gbn=view)', page or "")[1:]:
        m = re.match(r'<div class="tit">\s*<a href="\?c=find&s=1&gub=1&gbn=view&gp=\d+&ix=(\d+)">(.*?)</a>', body, re.S)
        if not m:
            continue
        name = _txt(re.sub(r"<span[^>]*>.*?</span>", "", m.group(2), flags=re.S))
        d = re.search(r'<div class="day">\s*D-(\d+|day)', body)
        due = None
        if d:
            due = (base + dt.timedelta(days=0 if d.group(1) == "day" else int(d.group(1)))).isoformat()
        host = re.search(r'<div class="organ">(.*?)</div>', body, re.S)
        out.setdefault(m.group(1), cand("wevity", name, f"https://www.wevity.com/?c=find&gub=1&gbn=view&ix={m.group(1)}", due=due, host=_txt(host.group(1)) if host else None))
    return list(out.values())


WEVITY_TERM = re.compile(r"접수기간\s*(?:\d{4}-\d{2}-\d{2})?\s*~\s*(\d{4}-\d{2}-\d{2})")


def wevity_shift(cands, detail_page: str):
    """목록의 D-n이 하루 전 것으로 남아 있을 때가 있다(12/22: 열린 158건 중 51건이 하루 늦음) — 첫 공고 상세의 접수 마감과 견줘 어긋난 날수(±1일)만큼 모두 옮긴다."""
    m = WEVITY_TERM.search(_txt(detail_page))
    if not cands or not cands[0]["due"] or not m:
        return cands
    gap = (dt.date.fromisoformat(m.group(1)) - dt.date.fromisoformat(cands[0]["due"])).days
    if abs(gap) != 1:
        return cands
    return [{**c, "due": (dt.date.fromisoformat(c["due"]) + dt.timedelta(days=gap)).isoformat() if c["due"] else None} for c in cands]


def parse_linkareer(page: str):
    m = re.search(r'<script id="__NEXT_DATA__"[^>]*>(.*?)</script>', page or "", re.S)
    if not m:
        return []
    st = json.loads(m.group(1))["props"]["pageProps"]["__APOLLO_STATE__"]
    out = {}
    for k, v in st.items():
        if k.startswith("Activity:") and v.get("title"):
            due = dt.datetime.fromtimestamp(v["recruitCloseAt"] / 1000, KST).strftime("%Y-%m-%d") if v.get("recruitCloseAt") else None
            out.setdefault(str(v["id"]), cand("linkareer", _txt(v["title"]), f"https://linkareer.com/activity/{v['id']}", due=due, host=v.get("organizationName")))
    return list(out.values())


def parse_bizinfo(page: str):
    out = {}
    for tr in re.findall(r"<tr>(.*?)</tr>", page or "", re.S):
        m = re.search(r'pblancId=(PBLN_\d+)" title="([^"]*?) 페이지 이동"', tr)
        if not m:
            continue
        rg = re.search(r"(\d{4}-\d{2}-\d{2})\s*~\s*(\d{4}-\d{2}-\d{2})", tr)
        due = rg.group(2) if rg else ("상시" if ROLLING.search(_txt(tr)) or UNTIL_FULL.search(_txt(re.sub(r"<a .*?</a>", " ", tr, flags=re.S))) else None)  # 「추후 공지」「차수별 상이」는 언제 내는지 몰라 뺀다
        out.setdefault(m.group(1), cand("bizinfo", _txt(m.group(2)), f"https://www.bizinfo.go.kr/sii/siia/selectSIIA200Detail.do?pblancId={m.group(1)}", due=due, kind="지원사업"))
    return list(out.values())


def bizinfo_who(page: str):
    """기업마당 목록 표의 사업수행기관과 등록일 칸(SPEC §89) — {글 번호: {"agency", "posted"}}. 칸이 8개(번호·분야·이름·기간·소관·수행·등록일·조회)인 줄만 읽는다.
    소관부처(고용노동부처럼 묶음 전체가 같은 것)는 읽지 않는다. 직접수행·기초자치단체 같은 말도 그대로 싣고 화면 규칙(core whoLine)이 거른다."""
    out = {}
    for tr in re.findall(r"<tr>(.*?)</tr>", page or "", re.S):
        m = re.search(r"pblancId=(PBLN_\d+)", tr)
        tds = [_txt(x) for x in re.findall(r"<td[^>]*>(.*?)</td>", tr, re.S)]
        if not m or len(tds) < 8:
            continue
        posted = tds[6] if ISO.match(tds[6]) else None
        out.setdefault(m.group(1), {"agency": tds[5] or None, "posted": posted})
    return out


def merge_who(old: dict, new: dict, open_ids=None):
    """지난 파일 위에 오늘 읽은 칸을 덮는다. 목록을 끝까지 읽었으면(open_ids) 목록에 없는 글은 뺀다 — 닫힌 글이 쌓이지 않게"""
    out = {**(old or {}), **(new or {})}
    if open_ids is not None:
        keep = set(open_ids)
        out = {k: v for k, v in out.items() if k in keep}
    return dict(sorted(out.items()))


def parse_kstartup(page: str):
    """K-Startup 진행 공고 — 마감일자는 슬라이드에선 링크 안, 본 목록에선 링크 뒤 칸이라 다음 공고 앞까지의 조각에서 읽는다."""
    out = {}
    hits = list(re.finditer(r"go_view\((\d+)\);'>(.*?)</a>", page or "", re.S))
    for i, m in enumerate(hits):
        t = re.search(r'<p class="tit">(.*?)</p>', m.group(2), re.S)
        if not t:
            continue
        seg = page[m.start(): hits[i + 1].start() if i + 1 < len(hits) else len(page)]
        d = re.search(r"마감일자\s*(\d{4}-\d{2}-\d{2})", seg)
        name = _txt(re.sub(r"<span[^>]*>.*?</span>", "", t.group(1), flags=re.S))
        out.setdefault(m.group(1), cand("k-startup", name, f"https://www.k-startup.go.kr/web/contents/bizpbanc-ongoing.do?schM=view&pbancSn={m.group(1)}",
                                        due=d.group(1) if d else None, kind="지원사업"))
    return list(out.values())


def parse_kstartup_api(payload):
    """공공데이터포털 K-Startup 사업공고 조회 — 모집 중(rcrt_prgs_yn=Y)만. 주소는 누리집 목록에서 받던 꼴 그대로(쪽 주소가 안 바뀌게)."""
    out = {}
    for x in (payload or {}).get("data") or []:
        sn = str(x.get("pbanc_sn") or "")
        if not sn.isdigit() or x.get("rcrt_prgs_yn") != "Y":
            continue
        end = re.sub(r"\D", "", str(x.get("pbanc_rcpt_end_dt") or ""))
        due = f"{end[:4]}-{end[4:6]}-{end[6:8]}" if len(end) == 8 else None
        out.setdefault(sn, cand("k-startup", _txt(x.get("biz_pbanc_nm")), f"https://www.k-startup.go.kr/web/contents/bizpbanc-ongoing.do?schM=view&pbancSn={sn}",
                                due=due, kind="지원사업"))
    return list(out.values())


def parse_allcon(payload, kind="공모"):
    out = []
    for x in (payload or {}).get("rows") or []:
        srl = str(x.get("cl_srl") or "")
        if not srl.isdigit():
            continue
        m = re.match(r"(\d\d)\.(\d\d)\.(\d\d)~(\d\d)\.(\d\d)\.(\d\d)", re.sub(r"\s", "", x.get("cl_date") or ""))
        due = f"20{m.group(4)}-{m.group(5)}-{m.group(6)}" if m else None
        out.append(cand("all-con", re.sub(r"(\s*N)?\s*새글$", "", _txt(x.get("cl_title"))), f"https://www.all-con.co.kr/view/contest/{srl}",
                        due=due, kind=kind, host=_txt(x["cl_host"]) if x.get("cl_host") else None))
    return out


def _tc_date(v):
    m = re.match(r"(\d{4}-\d{2}-\d{2})", str(v or ""))
    return m.group(1) if m else None


def parse_thinkcontest(payload, site="contest"):
    out = []
    for x in (payload or {}).get("listJsonData") or []:
        if not x.get("contest_pk") or not (x.get("program_nm") or "").strip():
            continue
        out.append(cand("thinkcontest", x["program_nm"], f"{TC_BASE}{site}/view.do?contest_pk={x['contest_pk']}", due=_tc_date(x.get("finish_dt")),
                        kind="공모" if site == "contest" else "기타", host=x.get("host_company"), eligibility=x.get("enter_qualified_nm")))
    return out


def _ck_due(step_text: str, str_no: str):
    m = re.findall(r"(\d{1,2})\.(\d{1,2})", step_text or "")
    if not m or not re.match(r"\d{8}", str_no or ""):
        return None
    year, pmon = int(str_no[:4]), int(str_no[4:6])
    mon, day = int(m[-1][0]), int(m[-1][1])
    if mon < pmon:
        year += 1
    return f"{year:04d}-{mon:02d}-{day:02d}"


def parse_contestkorea(page: str):
    out = []
    for body in re.split(r'(?=<div class="title">\s*<a href="view\.php\?int_gbn=1)', page or "")[1:]:
        m = re.match(r'<div class="title">\s*<a href="(view\.php\?int_gbn=1[^"]+)"', body)
        name = re.search(r'<span class="txt">(.*?)</span>', body, re.S)
        if not m or not name:
            continue
        href = _html.unescape(m.group(1))
        no = (re.search(r"str_no=(\d+)", href) or [None, ""])[1]
        host = re.search(r'<li class="icon_1"><strong>주최</strong>\s*\.\s*(.*?)</li>', body, re.S)
        step = re.search(r'<span class="step-1"><em>접수</em>(.*?)</span>', body, re.S)
        out.append(cand("contestkorea", _txt(name.group(1)), CK_BASE + href, due=_ck_due(_txt(step.group(1)) if step else "", no), host=_txt(host.group(1)) if host else None))
    return out


def _unstop_due(x):
    """낼 수 있는 마지막 날 = 참가 신청 마감. 대회 끝나는 날(end_date)이 더 이르면 그날(12/22: 신청이 끝난 대회가 열린 공고로 나옴)"""
    ends = [str(v)[:10] for v in (x.get("end_date"), (x.get("regnRequirements") or {}).get("end_regn_dt")) if v]
    return min((v for v in ends if ISO.match(v)), default=None)


def parse_unstop(payload, kind="공모"):
    d = (payload or {}).get("data") or {}
    out = []
    for x in d.get("data") or []:
        out.append(cand("unstop", _txt(x.get("title")), "https://unstop.com/" + str(x.get("public_url") or "").lstrip("/"),
                        due=_unstop_due(x), kind=kind, host=(x.get("organisation") or {}).get("name")))
    return out, int(d.get("last_page") or 1)


YOUTH_LIST = "https://www.youthcenter.go.kr/pubot/search/portalPolicySearch"
YOUTH_PAGE = "https://www.youthcenter.go.kr/youthPolicy/ythPlcyTotalSearch/ythPlcyDetail/"


def parse_youth(payload):
    """온통청년 정책 찾기 답(SPEC §105) — 마감이 아닌 것 전부. 신청할 것이 있는지, 자격 칸은 뒤 단계(scripts/youth-apply.ts)가 같은 목록에서 읽는다."""
    out = {}
    for x in ((payload or {}).get("searchResult") or {}).get("youthpolicy") or []:
        pid, state, end = str(x.get("DOCID") or ""), x.get("APLY_PRD_SE_CD"), str(x.get("APLY_PRD_END_YMD") or "")
        if not pid.isdigit() or state not in ("상시", "진행중"):
            continue
        due = "상시" if state == "상시" else (f"{end[:4]}-{end[4:6]}-{end[6:8]}" if re.match(r"^\d{8}$", end) else None)
        out.setdefault(pid, {**cand("youth", _txt(x.get("PLCY_NM")), YOUTH_PAGE + pid, due=due, kind="지원사업"), "source": "온통청년"})
    return list(out.values())


# ---------------------------------------------------------------- 행 만들기(순수)
def to_rows(cands, today: str):
    """후보 → 원천 행. 마감 지난 것·주소 없는 것·마감 모르는 것·중복 URL은 뺀다(AC-60-1)."""
    rows, seen = [], set()
    for c in cands:
        url = (c.get("url") or "").strip()
        name = (c.get("name") or "").strip()
        if not re.match(r"^https?://\S+$", url) or not name:
            continue
        due = c.get("due")
        if due and ISO.match(due):
            if due < today:
                continue
            due_date, due_txt = due, due
        elif due and ROLLING.search(due):
            due_date, due_txt = None, "상시"
        else:
            continue
        key = url.split("#")[0].rstrip("/")
        if key in seen:
            continue
        seen.add(key)
        note = []
        if c.get("host"):
            note.append(f"주최: {c['host']}")
        if c.get("eligibility"):
            note.append(f"응모대상 「{c['eligibility']}」")
        rows.append({"state": "후보", "kind": c.get("kind") or "공모", "name": name, "url": url,
                     "due_date": due_date, "due": due_txt, "note": " · ".join(note), **({"source": c["source"]} if c.get("source") else {})})
    return rows


# ---------------------------------------------------------------- 채널(fetch 주입)
def _paged(fetch_page, parse, max_pages):
    """쪽을 넘기며 새 주소가 안 나올 때까지. → 후보 목록."""
    got_all, seen = [], set()
    for pg in range(1, max_pages + 1):
        got = [c for c in parse(fetch_page(pg)) if c["url"] not in seen]
        if not got:
            break
        seen.update(c["url"] for c in got)
        got_all += got
    return got_all


def ch_wevity(fetch, today):
    got = _paged(lambda pg: fetch(f"https://www.wevity.com/?c=find&s=1&gub=1&gp={pg}"), lambda p: parse_wevity(p, today), MAX_PAGES["wevity"])
    dated = [c for c in got if c["due"]] + [c for c in got if not c["due"]]
    if not dated or not dated[0]["due"]:
        return got
    try:
        return wevity_shift(dated, fetch(dated[0]["url"]))
    except OSError:  # 상세를 못 받으면 목록 값 그대로(뒤 단계 check-deadlines가 다시 본다)
        return got


def ch_linkareer(fetch, today):
    return _paged(lambda pg: fetch(f"https://linkareer.com/list/contest?page={pg}"), parse_linkareer, MAX_PAGES["linkareer"])


def ch_bizinfo(fetch, today, wait=time.sleep):
    """열린 목록을 빈 쪽이 나올 때까지 읽는다(SPEC §81). 한 쪽이 안 열리면 쉬었다 두 번 더 묻고, 그래도 안 열리면 건너뛴다. 잇따라 두 쪽이 안 열리면 받은 데까지 쓴다. 첫 쪽부터 안 열리면 오류."""
    def page(pg):
        for rest in (10, 30, None):
            try:
                return fetch(f"https://www.bizinfo.go.kr/sii/siia/selectSIIA200View.do?rows=15&cpage={pg}&schEndAt=N")
            except OSError:
                if rest is None:
                    if pg == 1:
                        raise
                    return None
                wait(rest)
    got, lost, ended, who = {}, [], False, {}
    for pg in range(1, MAX_PAGES["bizinfo"] + 1):
        raw = page(pg)
        if raw is None:
            lost.append(pg)
            if pg - 1 in lost:
                break
            continue
        new = {c["url"]: c for c in parse_bizinfo(raw) if c["url"] not in got}
        if not new:
            ended = True
            break
        got.update(new)
        for k, v in bizinfo_who(raw).items():
            who.setdefault(k, v)
    LISTED["bizinfo"] = {"whole": ended and not lost, "ids": [u.rsplit("=", 1)[1] for u in got], "who": who}
    if lost or not ended:
        print(f"::warning::기업마당 목록을 끝까지 못 읽음(못 받은 쪽 {lost}) — 받은 {len(got)}건만", file=sys.stderr)
    return list(got.values())


def ch_kstartup(fetch, today, key=None):
    """공공데이터포털 조회 서비스로 모집 중 공고를 끝까지 받는다(12/27 누리집 79건 → 112건, 누리집 것은 다 든다). 열쇠가 없거나 안 열리면 누리집 목록으로."""
    key = key if key is not None else os.environ.get("DATA_GO_KR_KEY")
    if key:
        try:
            got, per = {}, 100
            for pg in range(1, 51):
                q = f"?serviceKey={quote(unquote(key), safe='')}&page={pg}&perPage={per}&returnType=json&{quote('cond[rcrt_prgs_yn::EQ]')}=Y"
                d = json.loads(fetch(KSTARTUP_API + q))
                got.update({c["url"]: c for c in parse_kstartup_api(d)})
                if pg * per >= int(d.get("matchCount") or 0) or not d.get("data"):
                    break
            if got:
                VIA["k-startup"] = "api"
                return list(got.values())
            print("::warning::K-Startup 조회 서비스가 0건 — 누리집 목록으로", file=sys.stderr)
        except (OSError, ValueError) as e:
            print(f"::warning::K-Startup 조회 서비스 실패({type(e).__name__}) — 누리집 목록으로", file=sys.stderr)
    VIA["k-startup"] = "site"
    return _paged(lambda pg: fetch(f"https://www.k-startup.go.kr/web/contents/bizpbanc-ongoing.do?page={pg}"), parse_kstartup, MAX_PAGES["k-startup"])


def ch_allcon(fetch, today):
    out = []
    for t, kind in ((1, "공모"), (2, "기타")):
        out += _paged(lambda pg: fetch("https://www.all-con.co.kr/page/ajax.contest_list.php", post=f"t={t}&page={pg}"),
                      lambda raw: parse_allcon(_json(raw), kind), MAX_PAGES["all-con"])
    return out


def ch_thinkcontest(fetch, today):
    out = []
    for site in ("contest", "outside"):
        def page(pg, site=site):
            body = json.dumps({"currentPageNo": pg, "recordsPerPage": 10, "sidx": "putup_sdt", "sord": "DESC", "searchKey": "", "searchVal": ""})
            return fetch(f"{TC_BASE}{site}/subList.do", {"Content-Type": "application/json", "Referer": f"{TC_BASE}{site}/index.do"}, post=body)
        out += _paged(page, lambda raw, site=site: parse_thinkcontest(_json(raw), site), MAX_PAGES["thinkcontest"])
    return out


def ch_contestkorea(fetch, today):
    return _paged(lambda pg: fetch(f"{CK_BASE}list.php?int_gbn=1&page={pg}"), parse_contestkorea, MAX_PAGES["contestkorea"])


def ch_unstop(fetch, today):
    out = []
    for op, kind in (("hackathons", "해커톤"), ("competitions", "공모")):
        last = [MAX_PAGES["unstop"]]

        def parse(raw, kind=kind):
            got, lp = parse_unstop(_json(raw), kind)
            last[0] = min(last[0], lp)
            return got
        for pg in range(1, MAX_PAGES["unstop"] + 1):
            got = parse(fetch(f"https://unstop.com/api/public/opportunity/search-result?opportunity={op}&per_page=30&page={pg}&sort=latest"))
            out += got
            if not got or pg >= last[0]:
                break
    return out


def ch_youth(fetch, today):
    """목록 전체를 한 번에 준다(12/28: 4,159개, 4초)"""
    body = json.dumps({"query": "", "pageNum": 1, "listCount": 10000, "searchFields": "all", "sortFields": ""})
    return parse_youth(_json(fetch(YOUTH_LIST, {"Content-Type": "application/json"}, post=body)))


CHANNELS = {"wevity": ch_wevity, "linkareer": ch_linkareer, "bizinfo": ch_bizinfo, "k-startup": ch_kstartup, "all-con": ch_allcon,
            "thinkcontest": ch_thinkcontest, "contestkorea": ch_contestkorea, "unstop": ch_unstop, "youth": ch_youth}


def run(fetch, today: str, channels=None):
    """→ (행 목록, {채널: {n, error}}). 채널 실패는 error로 남기고 계속한다. 0건은 오류(AC-60-6)."""
    rows, report, seen = [], {}, set()
    for name in channels or CHANNELS:
        err, n = None, 0
        try:
            got = to_rows(CHANNELS[name](fetch, today), today)
            for r in got:
                key = r["url"].split("#")[0].rstrip("/")
                if key not in seen:
                    seen.add(key)
                    rows.append(r)
                    n += 1
            if n == 0:
                err = "0건 — 구조 바뀜 또는 빈 목록"
        except Exception as e:  # noqa: BLE001 — 채널 실패는 보고하고 다음 채널로
            err = f"{type(e).__name__}: {e}"
        report[name] = {"n": n, "error": err, **({"via": VIA[name]} if name in VIA else {})}
    return rows, report


WHO_PATH = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "data", "bizinfo-who.json")


def write_who(path, listed):
    """기업마당 수행기관·등록일 칸을 data/bizinfo-who.json에 합쳐 쓴다(SPEC §89). 목록을 못 읽은 날은 손대지 않는다"""
    if not listed or not listed.get("who"):
        return
    old = {}
    if os.path.exists(path):
        with open(path, encoding="utf-8") as f:
            old = json.load(f)
    merged = merge_who(old, listed["who"], listed["ids"] if listed.get("whole") else None)
    with open(path, "w", encoding="utf-8") as f:
        json.dump(merged, f, ensure_ascii=False, indent=0, sort_keys=True)
        f.write("\n")


def write_outputs(rows, report, out_path):
    os.makedirs(os.path.dirname(os.path.abspath(out_path)), exist_ok=True)
    with open(out_path, "w", encoding="utf-8") as f:
        for r in rows:
            f.write(json.dumps(r, ensure_ascii=False) + "\n")
    with open(os.path.join(os.path.dirname(os.path.abspath(out_path)), "collect-report.json"), "w", encoding="utf-8") as f:
        json.dump(report, f, ensure_ascii=False, indent=1)
    if "bizinfo" in LISTED:  # 뒤 단계 check-closed.ts가 같은 목록을 또 묻지 않게(SPEC §82)
        with open(os.path.join(os.path.dirname(os.path.abspath(out_path)), "bizinfo-open.json"), "w", encoding="utf-8") as f:
            json.dump({"date": dt.datetime.now(KST).date().isoformat(), **{k: v for k, v in LISTED["bizinfo"].items() if k != "who"}}, f)


# ---------------------------------------------------------------- I/O(얇게)
def make_fetch():
    jar = http.cookiejar.CookieJar()
    opener = urllib.request.build_opener(urllib.request.HTTPCookieProcessor(jar))
    last = {}

    def fetch(url, headers=None, post=None):
        host = urlparse(url).netloc
        gap = SLOW_GAP.get(host, MIN_GAP) - (time.time() - last.get(host, 0))
        if gap > 0:
            time.sleep(gap)
        req = urllib.request.Request(url, data=post.encode() if post is not None else None, headers={"User-Agent": UA, **(headers or {})})
        if post is not None and "Content-Type" not in (headers or {}):
            req.add_header("Content-Type", "application/x-www-form-urlencoded; charset=UTF-8")
        try:
            with opener.open(req, timeout=25) as r:
                return r.read().decode("utf-8", "replace")
        finally:
            last[host] = time.time()
    return fetch


def main(argv=None):
    ap = argparse.ArgumentParser()
    ap.add_argument("--out", required=True)
    ap.add_argument("--channels", default="", help="쉼표 목록(기본 전부)")
    a = ap.parse_args(argv)
    today = dt.datetime.now(KST).date().isoformat()
    chans = [c for c in a.channels.split(",") if c] or None
    rows, report = run(make_fetch(), today, chans)
    write_outputs(rows, report, a.out)
    write_who(os.environ.get("BIZINFO_WHO_PATH") or WHO_PATH, LISTED.get("bizinfo"))
    for k, v in report.items():
        print(f"{k:13s} {v['n']:4d} {v['error'] or ''}")
    print(f"합계 {len(rows)}건 → {a.out}")
    return 0 if rows else 1


if __name__ == "__main__":
    sys.exit(main())
