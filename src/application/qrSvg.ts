// §55 4회차(검수 3회차 r1·r2·r3): PC 잠김 화면 — 같은 공고별 토스 링크를 QR로(폰 카메라 1번, 타자 0).
// 입출력 없는 순수 계산(글자 → SVG 글자)이라 application에 둔다(번들 스크립트는 domain·application만 — AC-64).
import qrcode from 'qrcode-generator';

/** 글자 → 크기 조절되는 SVG 문자열(오류 정정 M, 여백 2칸). 빈 글자는 빈 문자열. */
export function qrSvg(text: string): string {
  if (!text) return '';
  const q = qrcode(0, 'M');
  q.addData(text);
  q.make();
  return q.createSvgTag({ cellSize: 4, margin: 2, scalable: true, alt: '토스 앱 열기 QR' } as never);
}
