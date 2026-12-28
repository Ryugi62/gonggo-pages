// SPEC §113 — 원문이 자리를 맞추려고 한 글자씩 벌려 쓴 이름표(「심 사 :」「(사 업 량)」「## 참 가 곡」)를 붙인다. 줄 머리의 이름표만 보고 문장 속은 건드리지 않는다. 순수.
const LABEL = /^((?:## )?(?:\d+차 |(?:[^가-힣A-Za-z]*[\s(])?))([가-힣](?: [가-힣])+)(?=\s*[:：)]|\s*$)/;
/** 한 글자 낱말이 이어진 말이라 붙이면 틀리는 것 — 낼 것, 할 일, 그 외, 한 줄 */
const WORDS = /^(?:[할낼쓸볼올갈살될알둘그한첫두각] )|(?: (?:것|중|및|외|수|말|초|내|후|때|팀))+$|(?:^| )(?:및|중|등) /;
export const joinSpread = (line: string): string => line.replace(LABEL, (all, pre: string, w: string) => (WORDS.test(w) || (/\s$/.test(line) && !line.trim()) ? all : pre + w.replace(/ /g, '')));
