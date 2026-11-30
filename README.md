# CampusCrew

아주대학교 프로젝트·스터디 모집 웹 앱의 첫 개발 버전입니다.

## 구현 범위

- Google OAuth 로그인: Authorization Code + PKCE, state, nonce 검증, 서버 세션
- 별도의 학교메일 인증(아주대 `@ajou.ac.kr`, 경기대 `@kyonggi.ac.kr`): 10분 코드, 5회 제한, 재발송 간격, 중복 인증 제한
- 프로필: 이름, 학과, 한 줄 소개, 희망 역할, 역량, 관심분야, 같은 학교 내 공개 여부
- 프로젝트 하나에 역할별 모집글 여러 개 생성
- 과목명·교수명·분반·제목·본문·역량 검색과 유형·상태 필터
- 최신순 / AI 추천 보기: 검색 결과를 임의로 숨기지 않고 순서만 변경
- 공개 프로필 후보 탐색, 모집 역할별 후보 추천과 합류 제안
- 작성자만 모집 마감·재모집 가능. 마감일 경과 시 모집마감 표시
- 모바일 대응 화면, 입력 검증, 빈 결과·오류 화면

**2차 추가 구현:** 모집글 수정, 지원·합류 제안, 수락 후 채팅·읽음 표시, 양쪽 합류 확인과 정원 관리, 서비스 내 알림, 차단·신고 저장. `docs/phase-two-checklist.md`에 계정 전환과 직접 점검 순서를 정리했습니다.

**보류 범위:** 세부 시간표·일정, 파일 첨부·푸시 알림, 거절·탈퇴 후 재지원, 신고 처리 관리자 화면. 외부 로그인·메일·실제 AI·배포 완료 여부는 연결 현황 문서를 확인하세요.

## 기술 구성

- Next.js 16 App Router, React 19, TypeScript
- 서버 Route Handler와 Server Component를 한 앱에서 운영
- PostgreSQL SQL + `pg`. 로컬은 PGlite를 통해 같은 SQL을 디스크에 저장
- 운영 대상: Cloud Run + Cloud SQL PostgreSQL + Secret Manager
- 추천: 구조화 조건 점수 + 선택적 Vertex AI `gemini-embedding-001` 의미 유사도

## 로컬 실행

Node.js 22 LTS 권장. Node.js 20.9 이상이 필요합니다.

```sh
cd /Users/pjunese/campuscrew
npm ci
cp .env.example .env.local
# .env.local의 APP_SECRET을 무작위 32자 이상 문자열로 바꿉니다.
npm run db:seed
npm run dev
```

기본 주소: http://localhost:3000

이 작업 공간에는 개발용 `.env.local`과 예시 데이터가 이미 준비되어 있습니다. 바로 `npm run dev`로 시작할 수 있습니다. 로컬 화면에서 로그인 → **개발용 예시 계정으로 체험**을 누르면 작성자 동작을 확인할 수 있습니다.

macOS 파일 감시 제한이 발생하면 다음 명령을 사용합니다.

```sh
WATCHPACK_POLLING=true npm run dev -- --webpack
```

예시 데이터는 가상 프로필 5개, 프로젝트 5개, 모집글 6개입니다. `db:seed` 재실행은 기존 내용을 덮어쓰지 않습니다. 개발용 로그인은 `NODE_ENV=development` + `ENABLE_DEMO=true`이고 Cloud Run이 아닐 때만 동작합니다. 운영에는 예시 데이터와 개발 로그인 기능을 사용하지 않습니다.

PGlite는 **단일 프로세스 개발용**입니다. 개발 서버를 종료한 후 `db:seed`, `db:migrate`, `ai:index`를 실행하세요. `.data/postgres`는 개인정보가 들어갈 수 있으므로 버전 관리·이미지 빌드에서 제외합니다. 여러 서버가 연결하는 배포 환경에서는 Cloud SQL을 사용합니다.

### 가상 프로필 1,000명으로 팀원 추천 체험

`npm run dev:recommendations`를 실행하고 [실험용 로그인](http://127.0.0.1:3107/login)에서 **개발용 예시 계정으로 체험**을 선택합니다. ‘캠퍼스 길찾기 서비스 팀원 모집’에서 **이 모집에 맞는 팀원 찾기**를 누르면 백엔드·디자이너·PM 후보를 각각 비교할 수 있습니다. 상단 **팀원 찾기**에서는 공개 프로필 전체를 검색할 수 있습니다.

체험 서버는 시작 시점의 소스를 사용합니다. 소스 수정을 반영하려면 체험 서버를 다시 실행하세요. 가상 프로필과 제안 이력은 프로젝트의 `.data/recommendation-lab-v1`에 저장됩니다. `npm run eval:recommendations`는 고정 시드로 메모리 DB를 만들고 14개 역할을 비교해 `work/recommendation-evaluation.md`에 결과를 기록합니다. 팀원 추천은 희망 역할, 역할별 등록 역량과 공통 관심분야를 사용합니다.

## 외부 연결 설정

### Google 로그인

Google Cloud Console에서 OAuth 웹 클라이언트를 만든 뒤 `.env.local`에 `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`을 설정합니다. 비밀 키를 소스나 채팅에 붙이지 마세요.

- 승인된 리디렉션 URI: `http://localhost:3000/api/auth/google/callback`
- 운영 URI: `https://실제서비스주소/api/auth/google/callback`
- `APP_URL`은 해당 환경의 정확한 origin과 일치해야 합니다.
- 구글 로그인 성공 자체는 학교 인증이 아닙니다. 로그인 후 내 프로필에서 별도로 인증합니다.

### 학교메일

`SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASSWORD`, `SMTP_FROM`을 설정합니다. 실제 메일 발송 공급자와 발신 도메인은 별도로 준비해야 합니다. 개발 모드에서 SMTP가 없으면 인증번호를 서버 터미널에만 출력합니다. 운영에서는 SMTP 설정이 없을 때 발송을 막습니다.

### 모집글 AI 추천

Vertex AI API, 실행 서비스 계정의 Vertex AI 사용 권한, `GOOGLE_CLOUD_PROJECT`, `AI_EMBEDDINGS_ENABLED=true`가 필요합니다. 로컬은 Google Application Default Credentials, Cloud Run은 서비스 계정을 사용합니다.

```sh
# 개발 서버를 멈춘 상태 또는 Cloud SQL에 연결된 별도 작업 환경에서 실행
npm run ai:index
```

명시적으로 공개한 인증 프로필과 모집글을 색인합니다. 이름·학교메일·로그인 이메일은 AI에 전달하지 않습니다. 입력은 소개·역할·기술·관심분야입니다. 외부 AI를 사용하므로 실제 사용자 대상 운영 전 처리 방침에 반영해야 합니다.

프로필·모집글 수정 시 텍스트 해시가 변경되어 기존 임베딩이 사용되지 않습니다. 이후 `ai:index`를 다시 실행합니다. 요청 시 AI를 호출하지 않고 저장된 벡터만 읽어 비용과 응답 지연을 제한합니다. 현재 프로필 또는 결과 중 하나라도 색인이 없으면 결과 전체에 같은 조건 점수를 적용하고 **조건 기반 추천**이라고 표시합니다. 실제 Vertex 응답은 아직 계정 설정 전이므로 검증하지 않았습니다.

`score = 0.65 × 조건점수 + 35 × max(0, 코사인 유사도)`이며, 점수는 확률이나 사람의 능력 점수가 아닙니다. 화면에는 규칙에서 확인된 추천 근거만 표시합니다. 스케줄 겹침은 아직 계산하지 않습니다.

## 검증

```sh
npm test
npm run typecheck
npm run build
# db:seed 후 개발 서버가 실행된 환경에서만 실행
npx playwright install chromium
npx playwright test
```

브라우저 검증은 개발용 데이터를 변경합니다. 별도 DB 디렉터리에서 실행하거나 실행 후 테스트 모집글을 정리하세요. 개발 서버와 별도 프로세스가 같은 PGlite 파일을 동시에 열지 않아야 합니다.

## 개발 이어가기

- `docs/phase-one-release.md`: 실제 로그인·메일·배포의 남은 순서와 연결 현황
- `npm run setup:check`: 비밀값을 출력하지 않는 설정 유무 점검
- `docs/architecture.md`: 데이터·권한·검색·추천 결정 사항
- `docs/gcp-deployment.md`: GCP 연결과 수동 배포 절차
- `src/app`: 화면과 API
- `src/lib`: DB, 인증, 입력 검증, 검색, 추천
- `migrations/001_initial.sql`: 초기 운영 스키마

2차 로컬 지원·제안·합류 흐름 구현을 마쳤으며, 다음은 외부 연결 검증과 공개 운영 준비입니다. 실제 Google 로그인·로그아웃·재로그인은 검증했습니다. Cloud Run 배포, Cloud SQL 연결, 실제 SMTP 발송·Vertex 호출은 아직 검증하지 않았습니다.
