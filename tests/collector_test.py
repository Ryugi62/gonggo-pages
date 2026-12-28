"""SPEC §60 AC-60-1·6 — 수집기 parse·필터·채널 실패 격리. 실행: python3 -m unittest tests/collector_test.py"""
import json
import os
import re
import sys
import tempfile
import unittest

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, os.path.join(ROOT, "collector"))
import collect  # noqa: E402

FX = os.path.join(ROOT, "tests", "fixtures", "collector")
TODAY = "2026-12-15"
KINDS = {"공모", "대회", "해커톤", "지원사업", "지원금", "장학", "기타"}


def fx(name):
    with open(os.path.join(FX, name), encoding="utf-8", errors="replace") as f:
        return f.read()


class ParseTest(unittest.TestCase):
    def test_wevity_dday_to_iso(self):
        c = collect.parse_wevity(fx("wevity.html"), TODAY)
        self.assertGreaterEqual(len(c), 10)
        first = c[0]
        self.assertRegex(first["url"], r"^https://www\.wevity\.com/\?c=find")
        self.assertRegex(first["due"], r"^\d{4}-\d{2}-\d{2}$")
        self.assertTrue(first["host"])

    def test_unstop_due_is_registration_end(self):
        row = lambda **k: {"data": {"data": [{"title": "T", "public_url": "h/t-1", **k}]}}  # noqa: E731
        due = lambda **k: collect.parse_unstop(row(**k))[0][0]["due"]  # noqa: E731
        self.assertEqual(due(end_date="2027-01-08T23:59:40+05:30", regnRequirements={"end_regn_dt": "2026-11-13T23:59:07+05:30"}), "2026-11-13")
        self.assertEqual(due(end_date="2027-01-08T23:59:40+05:30"), "2027-01-08")
        self.assertIsNone(due())

    def test_wevity_stale_dday_shift(self):
        c = [{"url": "u1", "due": "2027-01-08"}, {"url": "u2", "due": "2026-12-24"}, {"url": "u3", "due": None}]
        page = "<li><span>접수기간</span> 2026-12-10 ~ 2027-01-07 <span>D-16</span></li>"
        self.assertEqual([x["due"] for x in collect.wevity_shift(c, page)], ["2027-01-07", "2026-12-23", None])
        self.assertEqual(collect.wevity_shift(c, page.replace("01-07", "01-08")), c)  # 같으면 그대로
        self.assertEqual(collect.wevity_shift(c, page.replace("01-07", "02-20")), c)  # 하루가 아니면 다른 까닭
        self.assertEqual(collect.wevity_shift(c, ""), c)

    def test_wevity_dday_math(self):
        page = '<li><div class="tit"><a href="?c=find&s=1&gub=1&gbn=view&gp=1&ix=1">가 공모전</a></div><div class="organ">주</div><div class="day">D-3<span class="dday ing">접수중</span></div></li>'
        self.assertEqual(collect.parse_wevity(page, "2026-12-30")[0]["due"], "2027-01-02")

    def test_linkareer(self):
        c = collect.parse_linkareer(fx("linkareer.html"))
        self.assertGreaterEqual(len(c), 5)
        self.assertTrue(all(x["url"].startswith("https://linkareer.com/activity/") for x in c))
        self.assertTrue(any(x["due"] for x in c))

    def test_bizinfo(self):
        c = collect.parse_bizinfo(fx("bizinfo.html"))
        self.assertGreaterEqual(len(c), 5)
        self.assertTrue(all("pblancId=PBLN_" in x["url"] for x in c))

    def test_bizinfo_who(self):
        """SPEC §89 — 목록 표의 사업수행기관과 등록일 칸, 소관부처는 안 읽는다"""
        w = collect.bizinfo_who(fx("bizinfo.html"))
        self.assertEqual(len(w), 15)
        self.assertEqual(w["PBLN_000000000128381"], {"agency": "기초자치단체", "posted": "2026-12-14"})
        self.assertIn({"agency": "한국보건산업진흥원", "posted": "2026-12-14"}, w.values())
        self.assertFalse(any(v["agency"] in ("보건복지부", "강원특별자치도") for v in w.values()))
        self.assertEqual(collect.bizinfo_who('<tr><td><a href="/x?pblancId=PBLN_1">가</a></td><td>2026-01-01</td></tr>'), {})

    def test_merge_who(self):
        old = {"PBLN_1": {"agency": "가", "posted": None}, "PBLN_2": {"agency": "나", "posted": None}}
        new = {"PBLN_2": {"agency": "다", "posted": "2026-12-01"}}
        self.assertEqual(collect.merge_who(old, new)["PBLN_2"]["agency"], "다")
        self.assertEqual(set(collect.merge_who(old, new)), {"PBLN_1", "PBLN_2"})
        self.assertEqual(set(collect.merge_who(old, new, ["PBLN_2"])), {"PBLN_2"}, "끝까지 읽은 날은 목록에 없는 글을 뺀다")

    def test_bizinfo_until_filled(self):
        """SPEC §81 AC-81-4 — 날짜 대신 「모집 완료시까지」면 상시, 「추후 공지」면 마감 모름"""
        tr = '<tr><td><a href="/x?pblancId=PBLN_1" title="가 모집 공고 페이지 이동">가</a></td><td>%s</td></tr>'
        self.assertEqual([collect.parse_bizinfo(tr % t)[0]["due"] for t in ("모집 완료시까지", "예산 소진시까지", "추후 공지", "차수별 상이")], ["상시", "상시", None, None])

    def test_bizinfo_until_full(self):
        """SPEC §84 — 날짜 대신 적힌 「선착순 접수」「모집 완료시」 같은 말도 상시. 신청 기간 칸만 보고 공고 이름의 선착순은 안 본다(12/26: 56개가 빠져 있었다)"""
        tr = '<tr><td><a href="/x?pblancId=PBLN_1" title="%s 공고 페이지 이동">가</a></td><td>%s</td></tr>'
        due = lambda name, t: collect.parse_bizinfo(tr % (name, t))[0]["due"]
        for t in ("선착순 접수", "모집 완료시", "모집 완료 시", "모집 마감시", "모집 마감시까지", "모집규모 충족시", "선순 마감"):
            self.assertEqual(due("가 모집", t), "상시", t)
        for t in ("추후 공지", "세부사업별 상이", "지원별 상이", "분기별 상이", "매월 10일 18:00까지"):
            self.assertIsNone(due("선착순 100명 모집", t), t)
        self.assertEqual(due("선착순 모집", "2026-12-01 ~ 2027-01-04"), "2027-01-04")

    def test_kstartup(self):
        c = collect.parse_kstartup(fx("kstartup.html"))
        self.assertGreaterEqual(len(c), 5)
        self.assertTrue(any(re.match(r"\d{4}-\d{2}-\d{2}$", x["due"] or "") for x in c))

    def test_kstartup_due_in_main_list(self):
        # 본 목록(공지 li)은 마감일자가 제목 링크 뒤 bottom 칸에 있다 — 앞 7건(슬라이드)만 읽던 결함
        c = collect.parse_kstartup(fx("kstartup.html"))
        self.assertGreaterEqual(sum(1 for x in c if x["due"]), 15)

    def test_allcon(self):
        c = collect.parse_allcon(json.loads(fx("allcon.json")))
        self.assertGreaterEqual(len(c), 5)
        self.assertTrue(all(x["url"].startswith("https://www.all-con.co.kr/view/contest/") for x in c))
        self.assertNotIn("<", c[0]["name"])

    def test_thinkcontest(self):
        c = collect.parse_thinkcontest(json.loads(fx("thinkcontest.json")), "contest")
        self.assertGreaterEqual(len(c), 5)
        self.assertIn("contest_pk=", c[0]["url"])

    def test_contestkorea(self):
        c = collect.parse_contestkorea(fx("contestkorea.html"))
        self.assertGreaterEqual(len(c), 5)

    def test_unstop(self):
        c, last = collect.parse_unstop(json.loads(fx("unstop.json")))
        self.assertGreaterEqual(len(c), 5)
        self.assertGreaterEqual(last, 1)
        self.assertRegex(c[0]["due"], r"^\d{4}-\d{2}-\d{2}$")


class RowsTest(unittest.TestCase):
    def cands(self):
        c = []
        c += collect.parse_wevity(fx("wevity.html"), TODAY)
        c += collect.parse_allcon(json.loads(fx("allcon.json")))
        c += collect.parse_bizinfo(fx("bizinfo.html"))
        return c

    def test_ac_60_1_row_shape_and_filters(self):
        base = self.cands()
        base.append({"channel": "x", "name": "마감 지난 공모", "url": "https://a.example/1", "due": "2026-12-01", "kind": "공모"})
        base.append({"channel": "x", "name": "주소 없는 공모", "url": "", "due": "2027-01-01", "kind": "공모"})
        base.append({"channel": "x", "name": "마감 모르는 공모", "url": "https://a.example/2", "due": None, "kind": "공모"})
        base.append({"channel": "x", "name": "상시 모집 공모", "url": "https://a.example/3", "due": "상시", "kind": "지원사업"})
        rows = collect.to_rows(base, TODAY)
        self.assertGreater(len(rows), 10)
        names = {r["name"] for r in rows}
        self.assertNotIn("마감 지난 공모", names)
        self.assertNotIn("주소 없는 공모", names)
        self.assertNotIn("마감 모르는 공모", names)
        self.assertIn("상시 모집 공모", names)
        for r in rows:
            self.assertEqual(r["state"], "후보")
            self.assertIn(r["kind"], KINDS)
            self.assertTrue(r["name"] and r["url"].startswith("http"))
            self.assertTrue(r["due_date"] is None or (re.match(r"\d{4}-\d{2}-\d{2}$", r["due_date"]) and r["due_date"] >= TODAY))
            self.assertTrue(r["due_date"] or r["due"] == "상시")
            self.assertEqual(set(r), {"state", "kind", "name", "url", "due_date", "due", "note"})

    def test_url_dedupe(self):
        c = {"channel": "x", "name": "같은 공모", "url": "https://a.example/9", "due": "2027-01-01", "kind": "공모"}
        self.assertEqual(len(collect.to_rows([c, dict(c)], TODAY)), 1)

    def test_host_in_note(self):
        rows = collect.to_rows([{"channel": "x", "name": "주최 있는 공모", "url": "https://a.example/h", "due": "2027-01-01", "kind": "공모", "host": "진에어"}], TODAY)
        self.assertIn("주최: 진에어", rows[0]["note"])


class RunTest(unittest.TestCase):
    """AC-60-6 — 채널 하나 실패해도 계속, 0건 채널은 오류."""

    def test_youth(self):
        """SPEC §105 AC-105-1 — 온통청년 목록 한 번. 마감과 끝날이 지난 것은 빼고, 날짜가 0이면 상시"""
        row = lambda i, st, end, nm="청년 이사비 지원": {"DOCID": i, "PLCY_NM": nm, "APLY_PRD_SE_CD": st, "APLY_PRD_END_YMD": end, "SPRVSN_INST_CD_NM": "진주시"}  # noqa: E731
        raw = json.dumps({"searchResult": {"youthpolicy": [row("1", "상시", "0"), row("2", "진행중", "20991231"), row("3", "마감", "20200101"), row("4", "진행중", "20200101"), row("", "상시", "0"), row("6", "상시", "20991130")]}})
        asked = []

        def fetch(url, headers=None, post=None):
            asked.append((url, post))
            return raw
        rows, report = collect.run(fetch, TODAY, channels=["youth"])
        self.assertEqual([(r["url"].rsplit("/", 1)[1], r["due"]) for r in rows], [("1", "상시"), ("2", "2099-12-31"), ("6", "상시")])
        self.assertEqual((report["youth"]["n"], report["youth"]["error"], len(asked)), (3, None, 1))
        self.assertTrue(all(r["kind"] == "지원사업" and r["source"] == "온통청년" for r in rows))

    def test_youth_broken_is_error(self):
        rows, report = collect.run(lambda *a, **k: "<html>점검</html>", TODAY, channels=["youth"])
        self.assertEqual((rows, report["youth"]["n"]), ([], 0))
        self.assertTrue(report["youth"]["error"])

    def fake(self, broken=()):
        seen = {}
        files = {"wevity.com": "wevity.html", "all-con.co.kr": "allcon.json", "thinkcontest.com": "thinkcontest.json"}

        def fetch(url, headers=None, post=None):
            host = re.sub(r"^https?://(www\.)?", "", url).split("/")[0]
            if host in broken:
                raise RuntimeError("curl 22")
            n = seen[host] = seen.get(host, 0) + 1
            if host in files and n == 1:
                return fx(files[host])
            if host in files:
                return ""
            return "<html>구조 바뀜</html>" if "{" not in "" else ""
        return fetch

    def test_failure_isolated_and_zero_is_error(self):
        rows, report = collect.run(self.fake(broken=("thinkcontest.com",)), TODAY, channels=["wevity", "all-con", "thinkcontest", "bizinfo"])
        self.assertTrue(len(rows) > 10)
        self.assertGreater(report["wevity"]["n"], 0)
        self.assertIsNone(report["wevity"]["error"])
        self.assertIn("curl", report["thinkcontest"]["error"])
        self.assertEqual(report["thinkcontest"]["n"], 0)
        self.assertEqual(report["bizinfo"]["n"], 0)
        self.assertTrue(report["bizinfo"]["error"])

    @staticmethod
    def biz_page(pg, last, due="예산 소진시까지"):
        """한 쪽 두 건짜리 가짜 목록. 마지막 쪽 뒤는 빈 목록"""
        if pg > last:
            return "<tbody></tbody>"
        return "".join(f'<tr><td><a href="x?pblancId=PBLN_{pg:03d}{i}" title="공고 {pg}-{i} 페이지 이동">공고</a></td><td>{due}</td></tr>' for i in (1, 2))

    def test_bizinfo_reads_to_the_end(self):
        """SPEC §81 AC-81-6 — 열린 목록을 빈 쪽이 나올 때까지 읽는다(12/25: 앞 10쪽만 읽어 648건이 빠져 있었다)"""
        got = collect.ch_bizinfo(lambda url, *a, **k: self.biz_page(int(re.search(r"cpage=(\d+)", url).group(1)), 71), TODAY, wait=lambda s: None)
        self.assertEqual(len(got), 142)
        self.assertEqual((collect.LISTED["bizinfo"]["whole"], len(collect.LISTED["bizinfo"]["ids"])), (True, 142))

    def test_bizinfo_listed_keeps_unknown_due(self):
        """마감을 몰라 안 싣는 글도 열린 목록 번호에는 든다 — 빠지면 일찍 닫힌 공고 찾기가 헛물음을 한다"""
        collect.ch_bizinfo(lambda url, *a, **k: self.biz_page(int(re.search(r"cpage=(\d+)", url).group(1)), 2, "추후 공지"), TODAY, wait=lambda s: None)
        self.assertEqual({k: v for k, v in collect.LISTED["bizinfo"].items() if k != "who"}, {"whole": True, "ids": ["PBLN_0011", "PBLN_0012", "PBLN_0021", "PBLN_0022"]})

    def test_bizinfo_retry_and_keep(self):
        """SPEC §81 AC-81-2 — 한 번 끊겨도 다시 묻고, 끝내 안 열린 쪽은 건너뛰어 뒤쪽을 이어 읽는다. 잇따라 두 쪽이 안 열리면 멈춘다. 첫 쪽부터 안 열리면 오류"""
        def site(bad, last=6):
            tries, waits = [], []

            def fetch(url, *a, **k):
                pg = int(re.search(r"cpage=(\d+)", url).group(1))
                tries.append(pg)
                if pg in bad or tries.count(1) == 1:
                    raise TimeoutError("timed out")
                return self.biz_page(pg, last)
            return collect.ch_bizinfo(fetch, TODAY, wait=waits.append), tries, waits
        got, tries, waits = site({3})
        self.assertEqual(tries, [1, 1, 2, 3, 3, 3, 4, 5, 6, 7])
        self.assertEqual(waits, [10, 10, 30])
        self.assertEqual(len(got), 10)
        self.assertFalse(collect.LISTED["bizinfo"]["whole"])
        got, tries, _ = site({3, 4})
        self.assertEqual((len(got), tries[-1]), (4, 4))
        self.assertFalse(collect.LISTED["bizinfo"]["whole"])

        def dead(url, *a, **k):
            raise TimeoutError("timed out")
        with self.assertRaises(OSError):
            collect.ch_bizinfo(dead, TODAY, wait=lambda s: None)

    def test_kstartup_api_parse(self):
        """K-Startup은 공공데이터포털 조회 서비스로 받는다 — 모집 중(Y)만, 주소는 누리집에서 받던 것과 같은 꼴(쪽 주소가 안 바뀌게)"""
        c = collect.parse_kstartup_api(json.loads(fx("kstartup-api.json")))
        by = {x["url"].rsplit("=", 1)[1]: x for x in c}
        self.assertEqual(sorted(by), ["180026", "180027", "180030", "2"])
        self.assertEqual(by["180030"]["url"], "https://www.k-startup.go.kr/web/contents/bizpbanc-ongoing.do?schM=view&pbancSn=180030")
        self.assertEqual((by["180027"]["due"], by["2"]["due"], by["2"]["name"]), ("2026-12-30", None, "마감 없는 공고"))
        self.assertTrue(all(x["kind"] == "지원사업" and x["host"] is None for x in c))

    @staticmethod
    def ks_api(total, fail=False):
        asked = []

        def fetch(url, *a, **k):
            asked.append(url)
            if "apis.data.go.kr" in url:
                if fail:
                    raise TimeoutError("timed out")
                pg, per = int(re.search(r"[?&]page=(\d+)", url).group(1)), int(re.search(r"perPage=(\d+)", url).group(1))
                ids = range((pg - 1) * per + 1, min(pg * per, total) + 1)
                return json.dumps({"matchCount": total, "data": [{"pbanc_sn": i, "biz_pbanc_nm": f"공고 {i}", "pbanc_rcpt_end_dt": "20270110", "rcrt_prgs_yn": "Y"} for i in ids]})
            return fx("kstartup.html") if "page=1" in url else ""
        return fetch, asked

    def test_kstartup_api_uses_current_address(self):
        """창업진흥원이 11/24에 주소를 02로 바꿈. 01은 90일 뒤 꺼진다."""
        self.assertTrue(collect.KSTARTUP_API.endswith("/kisedKstartupService02/getAnnouncementInformation02"))

    def test_kstartup_api_reads_all_pages(self):
        fetch, asked = self.ks_api(250)
        got = collect.ch_kstartup(fetch, TODAY, key="a+b/c=")
        self.assertEqual(len(got), 250)
        self.assertEqual(collect.VIA["k-startup"], "api")
        self.assertEqual(len(asked), 3)
        self.assertTrue(all("serviceKey=a%2Bb%2Fc%3D" in u and "rcrt_prgs_yn" in u for u in asked))

    def test_kstartup_falls_back_to_site(self):
        """열쇠가 없거나 조회 서비스가 안 열리면 누리집 목록으로 받고, 어느 길로 받았는지 보고에 남긴다"""
        for key, fail in ((None, False), ("k", True)):
            fetch, asked = self.ks_api(5, fail)
            got = collect.ch_kstartup(fetch, TODAY, key=key)
            self.assertGreaterEqual(len(got), 5)
            self.assertEqual(collect.VIA["k-startup"], "site")
            self.assertTrue(any("k-startup.go.kr/web/contents/bizpbanc-ongoing.do?page=1" in u for u in asked))
        rows, report = collect.run(self.ks_api(5)[0], TODAY, channels=["k-startup"])
        self.assertEqual(report["k-startup"]["via"], collect.VIA["k-startup"])

    def test_cli_writes_jsonl_and_report(self):
        with tempfile.TemporaryDirectory() as d:
            out = os.path.join(d, "opps.jsonl")
            rows, report = collect.run(self.fake(), TODAY, channels=["wevity"])
            collect.write_outputs(rows, report, out)
            lines = [json.loads(x) for x in open(out, encoding="utf-8")]
            self.assertEqual(len(lines), len(rows))
            rep = json.load(open(os.path.join(d, "collect-report.json"), encoding="utf-8"))
            self.assertEqual(rep["wevity"]["n"], report["wevity"]["n"])


if __name__ == "__main__":
    unittest.main()
