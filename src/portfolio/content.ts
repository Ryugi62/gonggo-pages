export const PORTFOLIO_TOSS_URL = 'https://minion.toss.im/L5iKJAEk';
export const PORTFOLIO_ORIGIN = 'https://gonggo.oaksoo.com';

export const TRACKS = ['university', 'school', 'career'] as const;
export type Track = (typeof TRACKS)[number];

interface Example {
  id: string;
  choice: string;
  title: string;
  material: string;
  steps: readonly [string, string, string];
  sample: string;
  next: string;
}

interface TrackContent {
  audience: string;
  label: string;
  title: string;
  intro: string;
  pick: string;
  save: string;
  share: string;
  note: string;
  examples: readonly Example[];
}

export const PORTFOLIO: Record<Track, TrackContent> = {
  university: {
    audience: '대학생 · 첫 취업',
    label: '팀플을 취업 포트폴리오로',
    title: '같은 팀플 PPT, 다른 포트폴리오',
    intro: '기획·마케팅 직무를 준비한다면, 지난 팀플에서 내가 내린 결정 하나를 찾아보세요.',
    pick: '팀에서 어떤 일을 했어요?',
    save: '포트폴리오 예시 저장',
    share: '팀원에게 보내기',
    note: '아래는 가상 예시예요. 팀원에게 기여 범위를 확인하고, 기존 작업물을 다시 낼 때는 공개·출품 제한과 공동저작물 사용 범위를 살펴보세요.',
    examples: [
      {
        id: 'research', choice: '조사·분석', title: '조사 결과로 처음 가설을 바꾼 장면',
        material: '팀플 PPT의 조사 슬라이드와 가설을 바꾸기 전 초안',
        steps: ['처음에 팀이 문제라고 생각한 것을 적어요.', '내가 모은 자료 가운데 가설과 달랐던 증거를 골라요.', '그 증거로 팀이 바꾼 결정과 내가 맡은 범위를 적어요.'],
        sample: '교내 행사 참여가 적은 이유를 홍보 부족으로 봤어요. 동아리원 인터뷰를 정리하니 신청 경로가 헷갈린다는 의견이 반복됐어요. 저는 질문과 응답 분류를 맡았고, 팀은 홍보물을 늘리는 대신 신청 순서를 한 장으로 정리했어요.',
        next: '최종본과 초기 가설이 적힌 슬라이드를 나란히 놓고, 내가 조사하기 전후에 바뀐 문장 하나를 표시해 보세요.',
      },
      {
        id: 'planning', choice: '기획·발표', title: '여러 대안에서 한 가지를 고른 장면',
        material: '팀플 PPT의 대안 비교표와 결정이 기록된 회의 메모',
        steps: ['어떤 제약 때문에 선택이 필요했는지 적어요.', '내가 제안한 기준과 그 기준으로 비교한 대안을 나열해요.', '최종안을 선정한 이유와 내가 기획하거나 발표한 범위를 적어요.'],
        sample: '교내 행사 신청 안내를 다시 만드는 팀플이었어요. 저는 운영 인력과 수정 시간을 기준으로 새 앱, 안내 페이지, 기존 폼 수정안을 비교했어요. 팀은 기존 폼 수정안을 택했고, 저는 화면 순서와 발표 자료를 맡았어요.',
        next: '팀원에게 당시 다른 대안이 뭐였는지 물어보고, 지금 다시 선택해도 같은 기준을 쓸지 한 줄로 정리해 보세요.',
      },
    ],
  },
  school: {
    audience: '중고등학생 · 진로 탐색',
    label: '진로 프로젝트 시작하기',
    title: '좋아하는 분야에서 이번 주 하나 만들어봐요',
    intro: '그림, 영상, 탐구에서 관심 있는 것을 골라 내 설명이 담긴 작업물 한 장을 만들어봐요.',
    pick: '무엇을 만들어보고 싶어요?',
    save: '진로 프로젝트 저장',
    share: '프로젝트 보내기',
    note: '진로 탐색과 작품·탐구 과정 기록을 위한 예시예요. 대입에 낼 자료는 지원하려는 대학의 모집요강을 확인하세요.',
    examples: [
      {
        id: 'design', choice: '디자인·영상', title: '읽기 어려운 안내문을 새 포스터로',
        material: '직접 적어본 안내 문구 또는 누구나 볼 수 있는 안내문',
        steps: ['처음 읽는 사람이 꼭 알아야 할 정보를 한 가지 골라요.', '글자 크기나 문장 순서를 바꾼 새 포스터를 그려요.', '원본과 개선안을 나란히 두고 무엇을 바꿨는지 세 줄로 적어요.'],
        sample: '가상의 동아리 안내문에서 장소가 잘 보이지 않았어요. 제목 바로 아래에 장소와 시간을 놓고, 준비물은 아래로 옮겼어요. 친구가 처음 보고 장소를 찾을 수 있는지 물어봤어요.',
        next: '안내문 한 장을 골라 꼭 남길 문장에 밑줄을 그어보세요.',
      },
      {
        id: 'data', choice: '과학·데이터 탐구', title: '궁금한 질문을 표와 그래프로',
        material: '직접 관찰한 기록이나 기상자료처럼 공개된 숫자',
        steps: ['한 가지 조건을 비교할 수 있는 질문을 적어요.', '같은 기준으로 모은 수치를 날짜별 표와 그래프로 정리해요.', '그래프에서 보이는 패턴과 더 확인해야 할 점을 적어요.'],
        sample: '낮에 구름이 많던 날과 적던 날의 최고 기온을 공개 기상자료에서 찾아봤어요. 같은 지역의 자료로 그래프를 그렸고, 바람이나 강수 조건도 함께 봐야 한다고 적었어요.',
        next: '비교하고 싶은 질문 하나와 기록할 값의 단위를 적어보세요.',
      },
    ],
  },
  career: {
    audience: '직장인 · 이직 준비',
    label: '업무 경험을 이직 사례로',
    title: '회사 자료 없이 이직 사례 한 장 만들기',
    intro: '반복 문의를 줄이거나 업무 흐름을 바꾼 경험에서, 서비스 기획에 보여줄 문제 해결 과정을 정리해요.',
    pick: '어떤 경험을 정리하고 싶어요?',
    save: '이직 사례 예시 저장',
    share: '예시와 양식 보내기',
    note: '실무 경험과 공개 자료로 만든 연습 사례를 구분해서 적으세요. 고객 정보·회사 화면·비공개 수치는 올릴 필요가 없어요.',
    examples: [
      {
        id: 'support', choice: '반복 문의 정리', title: '문의가 반복되는 지점을 찾아 안내를 바꾼 사례',
        material: '직접 기억하는 개선 과정과 누구나 볼 수 있는 서비스 화면',
        steps: ['문의가 어느 과정에서 반복됐고 내가 무엇을 살폈는지 적어요.', '원인 가설을 어떻게 좁혔고 어떤 변경을 제안했는지 적어요.', '공개 서비스에서 비슷한 마찰을 찾아, 별도 연습 사례에 개선 전후 흐름과 검증 방법을 그려요.'],
        sample: '가상 연습 사례예요. 공개 예약 화면에서 취소 가능한 시점을 찾기 어려웠어요. 예약 확인 화면에 취소 조건을 함께 표시하는 안을 그렸고, 취소 조건을 찾는 데 걸리는 시간으로 검증하기로 했어요.',
        next: '공개 서비스 화면 하나를 열고 사용자가 질문할 만한 지점에 표시해 보세요.',
      },
      {
        id: 'process', choice: '업무 흐름 개선', title: '반복 확인이 생기는 흐름을 바꾼 사례',
        material: '업무 과정에서 기억하는 병목과 본인 역할',
        steps: ['누가 언제 다시 확인해야 했는지를 역할 이름으로 정리해요.', '중복 확인을 줄이기 위해 내가 바꾼 규칙을 한 문장으로 적어요.', '공개 가능한 검증 근거를 적거나, 연습 사례라면 확인할 지표를 정해요.'],
        sample: '가상 연습 사례예요. 행사 신청 정보를 인계할 때 누락 여부를 매번 다시 확인했어요. 처음 확인할 항목을 한곳으로 모으고, 건당 추가 확인 횟수를 비교하는 방법을 정했어요.',
        next: '업무 이름을 빼고 처음 요청부터 완료까지 흐름을 네 칸으로 그려보세요.',
      },
    ],
  },
};

interface Opportunity {
  slug: string;
  title: string;
  host: string;
  closes: string;
  audience: string;
  work: string;
  check: string;
  source: string;
}

export const OPPORTUNITIES: Record<Track, readonly Opportunity[]> = {
  university: [
    {
      slug: 'kpr-24-kpr-pr-e4e05e1e', title: '제24회 KPR 대학생 PR 아이디어 공모전', host: 'KPR',
      closes: '2027-01-05T17:59:59+09:00',
      audience: '공고일 기준 대학·대학원 재학생 및 휴학생, 팀 최대 4명',
      work: '국문 또는 영문 PR 기획서 PDF. 팀플의 분석 구조를 활용해 주제에 맞는 기획을 새로 구성해요.',
      check: '다른 공모전에 이미 제출했거나 수상한 작품은 제한돼요. 팀 자료를 쓰기 전에 원문과 기여 범위를 확인하세요.',
      source: 'https://masscom.pknu.ac.kr/comm/4926?action=view&no=9996810',
    },
    {
      slug: '3-1879adc8', title: '제3회 스마트그리드 아이디어 공모전', host: '한국스마트그리드협회',
      closes: '2026-12-24T14:59:59+09:00',
      audience: '스마트그리드에 관심 있는 재학 중인 학부·석사·박사 학생 대상',
      work: '전시용 포스터와 상세설명서를 주최 측 양식으로 작성해요. 관련 수업에서 다룬 문제를 출발점으로 삼을 수 있어요.',
      check: '주최 측 공지의 기획안과 첨부 양식에서 자격과 제출 서류를 확인하세요.',
      source: 'https://ksga.org/web/Board/7914/detailView.do',
    },
    {
      slug: '2026-eu-eu-2-500-1-2d8b3fc7', title: '2026 슈만 챌린지 정책 아이디어 공모', host: '주한유럽연합대표부',
      closes: '2026-12-30T23:59:59+09:00',
      audience: '국내 같은 대학 학부·석사 학생 3명으로 구성된 팀. 국적과 지도자 조건도 있어요.',
      work: '12월 30일까지 팀 등록. 등록 후 1차에서 새 영문 정책 에세이를 제출해요.',
      check: '팀원 자격과 주제는 공식 상세 안내를 확인하세요. 12월 30일은 팀 등록 마감일이에요.',
      source: 'https://www.eeas.europa.eu/sites/default/files/2026/documents/%5BENG%5D%20Schuman%20Challenge%20Korea%202026-2027.pdf',
    },
  ],
  school: [
    {
      slug: '2027-75aa05c0', title: '2027 국가유산 재난안전 공모전', host: '국가유산청',
      closes: '2026-12-28T18:00:00+09:00',
      audience: '대한민국 국민 누구나, 개인 또는 3인 이내 팀',
      work: '국가유산 재난안전을 알리는 포스터 또는 동영상. 디자인 연습을 원문 주제에 맞춰 발전시켜 볼 수 있어요.',
      check: '작품 규격과 참가 서류는 공식 사이트에서 확인하세요.',
      source: 'https://www.xn--o39a5rglg9hq5qvyiili2xdbobhzaca.com/notice/1',
    },
  ],
  career: [],
};

export const portfolioPath = (track?: Track) => track ? `/portfolio/${track}/` : '/portfolio/';
