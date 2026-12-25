// 같은 사이트에 다시 묻기까지 쉬는 시간(SPEC §81). 기업마당은 1초 1건으로 70건쯤 물으면 연결을 끊어(12/22 회차 세 번) 4초씩 쉰다.
export const siteGap = (url: string): number => (new URL(url).host === 'www.bizinfo.go.kr' ? 4000 : 1100);
