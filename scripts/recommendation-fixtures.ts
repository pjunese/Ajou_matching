// Role relevance is annotated from the activity the persona performed. These labels
// are evaluation metadata only and never enter the application database.
type Track = {
  id: string;
  role: string;
  alias: string;
  skills: string[];
  major: string;
  work: string;
  artifact: string;
};
const track = (
  id: string,
  role: string,
  alias: string,
  tools: string,
  major: string,
  work: string,
  artifact: string,
): Track => ({
  id,
  role,
  alias,
  skills: tools.split('|'),
  major,
  work,
  artifact,
});
export const tracks = [
  track(
    'backend',
    '백엔드',
    'Backend Developer',
    'PostgreSQL|API 설계|Spring',
    '소프트웨어학과',
    '예약 중복을 막는 서버를 구현',
    'API 명세서',
  ),
  track(
    'design',
    '디자이너',
    'UI designer',
    'Figma|프로토타이핑|디자인 시스템',
    '디지털미디어학과',
    '첫 사용 화면을 설계',
    '인터랙션 시안',
  ),
  track(
    'pm',
    'PM',
    '프로젝트 매니저',
    '일정 관리|요구사항 정의|우선순위 조정',
    '산업공학과',
    '팀 일정을 조율',
    '요구사항 문서',
  ),
  track(
    'data',
    '데이터 분석',
    'Data Analyst',
    'Python|Pandas|통계 분석',
    '수학과',
    '설문 응답의 편차를 분석',
    '분석 노트북',
  ),
  track(
    'research',
    '사용자 조사',
    'UX 리서처',
    '사용자 인터뷰|설문 설계|정성 분석',
    '심리학과',
    '참여자를 모집해 질문을 설계',
    '인터뷰 기록지',
  ),
  track(
    'literature',
    '자료 조사',
    '문헌조사 담당',
    '문헌 검색|출처 검증|서지 관리',
    '사학과',
    '상반되는 문헌의 출처를 대조',
    '참고문헌 목록',
  ),
  track(
    'presentation',
    '발표',
    '발표자',
    '발표 구성|슬라이드 제작|스피치',
    '국어국문학과',
    '결과를 청중에게 설명',
    '발표 대본',
  ),
  track(
    'video',
    '영상 편집',
    'Video Editor',
    '컷편집|자막 편집|음향 보정',
    '문화콘텐츠학과',
    '촬영본을 주제별로 편집',
    '상영용 영상',
  ),
  track(
    'marketing',
    '홍보',
    '마케터',
    '홍보 기획|카피라이팅|캠페인 분석',
    '경영학과',
    '축제 홍보 문구를 비교 실험',
    '캠페인 결과표',
  ),
  track(
    'study',
    '스터디 진행',
    '스터디 리더',
    '학습 계획|풀이 피드백|모임 운영',
    '교육학과',
    '주간 풀이 모임을 운영',
    '스터디 회고록',
  ),
  track(
    'frontend',
    '프론트엔드',
    'Frontend',
    'React|TypeScript|접근성 검사',
    '소프트웨어학과',
    '모바일 웹 화면을 구현',
    'UI 컴포넌트',
  ),
  track(
    'lab',
    '실험 설계',
    '실험 설계',
    '실험 통제|측정 기록|오차 분석',
    '물리학과',
    '센서 측정 실험을 설계',
    '측정 보고서',
  ),
  track(
    'writing',
    '에디터',
    '편집자',
    '교정|취재|기사 작성',
    '사회학과',
    '소식지 원고를 교정',
    '인터뷰 기사',
  ),
  track(
    'accounting',
    '회계',
    '회계 담당',
    '정산|예산 편성|장부 관리',
    '경영학과',
    '학생회 예산을 정리',
    '결산표',
  ),
  track(
    'sound',
    '음향',
    '녹음 담당',
    '믹싱|녹음|노이즈 제거',
    '문화콘텐츠학과',
    '공연 음량을 조절',
    '음향 큐시트',
  ),
  track(
    'translation',
    '번역',
    '번역가',
    '영문 교열|현지화|자막 번역',
    '영어영문학과',
    '행사 안내문을 번역',
    '다국어 안내서',
  ),
  track(
    'map',
    '지도 제작',
    'GIS',
    'QGIS|공간 분석|지도 시각화',
    '교통시스템공학과',
    '보행자 동선을 분석',
    '접근성 지도',
  ),
  track(
    'hardware',
    '회로 설계',
    '하드웨어',
    '회로도|납땜|측정 기록',
    '전자공학과',
    '센서 회로를 제작',
    '회로 기판',
  ),
];
const common = [
  '교육',
  '환경',
  '교통',
  '접근성',
  '공공데이터',
  '예술',
  '지역사회',
  '캠퍼스 생활',
  '여행',
  '스포츠',
  '복지',
  '게임',
  '언어',
  '공연',
  '학습',
  '음악',
];
const concepts = [
  '새내기 길찾기',
  '분리배출 지도',
  '학교 축제',
  '도서관 좌석',
  '통학 버스',
  '동아리 공연',
  '공유 우산',
  '지역 상권',
  '점심 혼잡도',
  '장애학생 이동권',
  '소모임 탐색',
  '학술제',
];
const settings = [
  '교양 팀플',
  '전공 실습',
  '공모전',
  '소모임',
  '캡스톤',
  '자율 스터디',
  '파란학기',
  '학생회',
];
const topics = [
  ['캠퍼스 길찾기 서비스', 'side', '접근성', 'backend', 'design', 'pm'],
  ['통학 데이터 연구', 'capstone', '교통', 'data', 'research'],
  ['교양 학술제 발표', 'course', '지역사회', 'literature', 'presentation'],
  ['축제 기록단', 'program', '공연', 'video', 'marketing'],
  ['학습 도우미 스터디', 'study', '교육', 'study', 'frontend'],
  ['센서 실험 졸업작품', 'graduation', '환경', 'lab'],
  ['배리어프리 공연', 'side', '접근성', 'braille', 'sign'],
] as const;
export const fixtureId = (group: number, index: number) =>
  `7${String(group).padStart(7, '0')}-0000-4000-8000-${String(index).padStart(12, '0')}`;
const special = [
  track(
    'braille',
    '점자 교정',
    '점역 교정',
    '점자 교열',
    '국어국문학과',
    '점자 안내판을 점검',
    '점역 교정표',
  ),
  track(
    'sign',
    '수어 통역',
    '수어 통역',
    '한국수어',
    '국어국문학과',
    '행사를 통역',
    '수어 영상',
  ),
];
export const projects = topics.map(
  ([title, category, interest, ...ids], i) => ({
    id: fixtureId(2, i),
    post: fixtureId(3, i),
    title,
    category,
    interest,
    roles: ids.map((id, j) => ({
      ...[...tracks, ...special].find((t) => t.id === id)!,
      slot: fixtureId(4, i * 10 + j),
    })),
  }),
);

// Ten sets of five manually chosen comparisons. Each row records declared role,
// skill tags, activity, and independently judged target (empty = hard negative).
const cases = [
  [
    'Backend Developer;Postgres,API 설계;수강신청 대기열 서버와 재시도 처리를 구현했어요.;backend',
    '백엔드;Spring;동아리 게시판 API를 배포했습니다.;backend',
    'PM;Figma;화면 시안을 참고해 회의와 일정을 조율했어요.;pm',
    ';SQL;가입 기록 정제와 집계를 맡았어요.;data',
    '프론트엔드;React;서버는 배우고 싶고 아직 화면 개발만 했습니다.;frontend',
  ],
  [
    'UI designer;피그마,프로토타이핑;버튼 상태와 가입 흐름 프로토타입을 만들었어요.;design',
    '디자인;;접근성을 고려한 앱 시안을 만들었습니다.;design',
    'PM;Figma;디자인 리뷰 회의를 진행했고 직접 화면을 그리진 않았어요.;pm',
    ';Figma;피그마 튜토리얼을 이제 막 시작했어요.;',
    '영상 편집;자막 편집;디자인 동아리 전시를 영상으로 기록했습니다.;video',
  ],
  [
    '프로젝트 매니저;일정 관리;축제 일정과 예산 담당자를 조율했어요.;pm',
    ';요구사항 정의,우선순위 조정;기능 우선순위와 합의 과정을 문서화했습니다.;pm',
    'PM;;처음으로 PM을 해보고 싶어요.;',
    '발표자;슬라이드 제작;팀 회의에서 결과 발표만 맡았습니다.;presentation',
    '백엔드;Spring;회의록을 참고해 데이터 저장 기능을 만들었습니다.;backend',
  ],
  [
    'Data Analyst;파이썬,Pandas;실측값을 정제하고 구간별 차이를 분석했어요.;data',
    ';통계 분석;회귀 모형 결과를 해석해 포스터에 실었습니다.;data',
    '백엔드;Python;웹 서버만 개발했고 분석 경험은 없어요.;backend',
    '데이터 분석;;데이터 분야를 탐색하는 신입생이에요.;',
    ';측정 기록;실험자의 측정 오차를 기록했어요.;lab',
  ],
  [
    'UX research;인터뷰,설문 설계;참여자를 섭외해 질문지를 검증했습니다.;research',
    ';정성 분석;대화 전사본에서 반복되는 불편을 분류했습니다.;research',
    '홍보;카피라이팅;인터뷰 참여자 모집 포스터를 홍보했어요.;marketing',
    '자료 조사;문헌 검색;선행 사용자 연구 논문을 모았어요.;literature',
    ';;세 명에게 직접 물어보고 답변을 묶어 서비스 개선안을 냈어요.;research',
  ],
  [
    '문헌 조사;출처 검증;사료의 발행연도를 대조했습니다.;literature',
    ';서지 관리;인용 문헌을 주제별로 분류했어요.;literature',
    '발표;문헌 검색;자료 한 편을 읽고 발표 위주로 참여했어요.;presentation',
    '자료 조사;;논문 찾는 법을 배우고 싶어요.;',
    '사용자 조사;사용자 인터뷰;실사용자 의견을 모았습니다.;research',
  ],
  [
    '발표자;스피치,슬라이드 제작;청중 질문까지 맡아 발표했습니다.;presentation',
    ';발표 구성;시연 순서와 대본 작성 후 무대에서 발표했어요.;presentation',
    '디자이너;슬라이드 제작;표지는 만들었지만 발표는 다른 팀원이 했어요.;design',
    ';;학술제에서 결과를 직접 설명하고 질문을 받았습니다.;presentation',
    '홍보;홍보 기획;발표회를 SNS로 소개했어요.;marketing',
  ],
  [
    'Video Editor;영상 컷편집,자막 편집;러닝타임을 줄이고 자막을 달았습니다.;video',
    ';음향 보정;다큐 장면 전환과 오디오를 직접 다듬었어요.;video',
    '음향;믹싱;음원만 제작했습니다.;sound',
    '영상 편집;;영상 편집에 도전해보고 싶어요.;',
    '홍보;캠페인 분석;영상 조회수와 유입을 정리했어요.;marketing',
  ],
  [
    '마케터;카피라이팅,캠페인 분석;전단 문구별 유입을 비교했습니다.;marketing',
    ';홍보 기획;새내기 캠페인을 설계하고 반응을 추적했어요.;marketing',
    '디자이너;Figma;홍보팀의 배너 그래픽을 만들었어요.;design',
    ';자막 편집;홍보 영상을 편집했습니다.;video',
    'PM;일정 관리;캠페인 일정 조율을 맡았습니다.;pm',
  ],
  [
    '스터디 리더;학습 계획,풀이 피드백;세 차례 모임을 운영하고 과제를 리뷰했어요.;study',
    ';모임 운영;동료 학습 일정을 세우고 진도를 챙겼어요.;study',
    '프론트엔드;React;스터디에 참여해 웹 컴포넌트를 만들었어요.;frontend',
    '스터디 진행;;이번에 처음 모임을 열어보고 싶어요.;',
    '점자 교정;점자 교열;도서관 안내문 점역본을 원문과 대조했어요.;braille',
  ],
].flat();
function randomSource(seed: number) {
  let state = seed >>> 0;
  return () => {
    state = (Math.imul(1664525, state) + 1013904223) >>> 0;
    return state / 4294967296;
  };
}
export function makeProfiles(seed = 20261127) {
  const random = randomSource(seed);
  const pick = <T>(items: readonly T[]) =>
    items[Math.floor(random() * items.length)];
  const family = [...'김이박최정강조윤장임한오서신권황안송류홍'];
  const given = [
    '하늘',
    '서윤',
    '도현',
    '유진',
    '지호',
    '서아',
    '우진',
    '가람',
    '유찬',
    '예림',
    '은재',
    '해솔',
    '윤서',
    '하온',
    '가온',
    '보라',
    '지수',
    '태현',
    '수민',
    '연우',
    '나경',
    '규리',
    '현진',
    '다인',
    '라온',
  ];
  return Array.from({ length: 1000 }, (_, i) => {
    const t = pick(tracks),
      other = pick(tracks.filter((v) => v.id !== t.id));
    const novice = random() < 0.17,
      detailed = random() < 0.78;
    const concept = pick(concepts),
      setting = pick(settings),
      interest = pick(common);
    let roles = random() < 0.17 ? [] : [pick([t.role, t.alias])];
    let skills =
      random() < 0.18
        ? []
        : t.skills.filter(() => random() < (novice ? 0.4 : 0.78));
    let interests = [
      ...new Set([
        interest,
        pick(common),
        ...(random() < 0.35 ? [pick(common)] : []),
      ]),
    ];
    let relevant = novice ? [] : [t.id];
    let bio = novice
      ? pick([
          `‘${concept}’ 팀에 참여해 처음부터 배워 보고 싶어요. 목표는 ‘${t.artifact}’ 완성입니다.`,
          `아직 개인 연습 단계예요. ${setting}에서 ${t.role} 역할에 도전하고 싶습니다.`,
        ])
      : pick([
          `‘${concept}’ ${setting}에서 ${t.work}했어요.`,
          `지난 ${setting}의 주제는 ‘${concept}’였어요. 제 결과물은 ${t.artifact}입니다. 다음 관심사는 ${interest} 쪽이에요.`,
          `‘${concept}’ 팀에서 ${t.work}했습니다. 작업 과정을 정리해 팀원들과 공유했어요.`,
        ]);
    if (!novice && random() < 0.17) {
      roles.push(other.alias);
      skills.push(pick(other.skills));
      relevant.push(other.id);
      bio += ` ${other.work}한 경험도 있어요.`;
    }
    if (detailed && i % 4 === 1) {
      const notes = [
        '자료부터 읽고 질문을 정리하는 편이에요.',
        '작은 시안을 먼저 공유하고 피드백을 받고 싶어요.',
        '회의 때 결정한 내용은 글로 남기는 편이에요.',
        '중간 발표부터 같이 준비할 팀을 찾고 있어요.',
        '다른 전공 팀원과 협업해 보고 싶습니다.',
        '이전 팀에서는 마지막 시연 준비까지 맡았어요.',
      ];
      bio += ' ' + notes[Math.floor(i / 4) % (novice ? 5 : notes.length)];
    }
    if (!detailed)
      bio = random() < 0.45 ? '' : '짧은 프로젝트부터 함께하고 싶어요.';
    if (random() < 0.13) interests = [];
    if (i < cases.length) {
      const [role, tools, description, label] = cases[i].split(';');
      roles = role ? [role] : [];
      skills = tools ? tools.split(',') : [];
      bio = description;
      relevant = label ? [label] : [];
    }
    const keeper = i < 50;
    const school = !keeper && i % 8 === 0 ? 'kyonggi.ac.kr' : 'ajou.ac.kr';
    return {
      id: fixtureId(1, i),
      i,
      name:
        i === 0
          ? '김하늘'
          : `${pick(family)}${pick(given)}·${i.toString().padStart(3, '0')}`,
      major: pick(random() < 0.74 ? [t.major] : tracks.map((v) => v.major)),
      roles: [...new Set(roles)],
      skills: [...new Set(skills)],
      interests,
      bio,
      relevant,
      school,
      verified: keeper || i % 17 !== 0,
      public: keeper || i % 11 !== 0,
      busy: !keeper && i % 29 === 0,
      created: new Date(
        Date.UTC(2026, 0, 1, 0, Math.floor(random() * 300000)),
      ).toISOString(),
    };
  });
}
