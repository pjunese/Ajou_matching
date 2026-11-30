# Google Cloud 베타 배포

2026-11-27 기준 `pjunese777@gmail.com` / `campuscrew-dev-777`에 배포했습니다.

- 접속 주소: https://campuscrew-beta-593683046262.asia-northeast3.run.app
- 리전: 서울 `asia-northeast3`
- Cloud Run: `campuscrew-beta`, 1 vCPU / 512 MiB, 동시 요청 20, 최소 0 / 서비스 최대 2 인스턴스, 요청 기반 CPU 과금
- Cloud SQL: `campuscrew-beta-db`, PostgreSQL 16 / Enterprise / `db-f1-micro` / 단일 존 / SSD 10 GB. 자동 저장소 증설은 꺼짐.
- DB / 사용자: `campuscrew` / `campuscrew`
- DB 연결: Cloud SQL 연결 소켓. 공개 IP에 허용된 외부 네트워크는 없음.
- 백업: 매일 18:00 UTC(한국 03:00), 7개 보관, PITR 7일, 인스턴스 삭제 보호 켜짐. 복원 훈련은 아직 하지 않음.
- 빌드: `cca3eabb-e2b1-40b1-a322-d4239dffce0c`
- 이미지: `asia-northeast3-docker.pkg.dev/campuscrew-dev-777/campuscrew/campuscrew@sha256:e6c45cc977871febe434189c80df20de29024e3e3a7fa749e48184708a3ee9b3`
- 마이그레이션 Job: `campuscrew-beta-migrate`, 실행 `campuscrew-beta-migrate-67rlk` 성공. 001–003 적용, 개발 seed 미실행.
- 최초 revision: `campuscrew-beta-00001-555`
- 런타임 서비스 계정: `campuscrew-beta@campuscrew-dev-777.iam.gserviceaccount.com`
- 빌드 서비스 계정: `campuscrew-build@campuscrew-dev-777.iam.gserviceaccount.com`
- Resend: `CampusCrew Beta Mail`, `univve.com` 발송 전용. 발신 `CampusCrew <noreply@univve.com>`.
- OAuth: 기존 localhost 콜백과 배포 주소 `/api/auth/google/callback`을 함께 등록. 배포 환경 Google 로그인 성공.

## 검증 현황

- 의존성 보안 업데이트: Next 16.4.6 / Nodemailer 10.6.1 / Zod 4.6.7, npm audit 0건.
- 자동 테스트 12개, TypeScript 검사, 로컬 및 Cloud Build 프로덕션 빌드 통과.
- 배포 서버 홈·로그인·팀원 찾기 응답 정상. 첫 화면 빈 모집 목록 확인.
- 비로그인 대화 API 401, 개발 로그인 API 404, 외부 origin 변경 요청 403.
- OAuth 콜백과 Secure / HttpOnly 쿠키 확인. Google 로그인 후 운영 DB 사용자/세션 생성 및 프로필 표시 성공.
- 실제 학교 인증메일 1통 발송. Resend Delivered 확인. 사용자가 메일 수신 및 번호 입력을 완료했고 운영 프로필의 학교 이메일 인증 완료 표시까지 확인.
- 학교 인증 후 팀원 찾기와 모집글 작성 화면 접근 정상 확인.
- 운영 데이터로 두 사용자 간 지원·대화 전 과정 검증은 아직 하지 않음. 해당 기능 자동 테스트는 격리된 로컬 DB에서 통과.

## 비용과 남은 운영 준비

2026-11-27 콘솔에서 확인한 계정은 이미 유료 결제 계정이며, 남은 체험 크레딧은 **₩360,278.20**, 만료일은 **2026-12-21**입니다. 이 작업에서 유료 계정으로 전환하지 않았습니다. 크레딧 적용 여부·잔액은 사용에 따라 달라지며, 소진/만료 후에는 결제 계정에 비용이 청구될 수 있습니다. Cloud SQL은 접속자가 없어도 비용이 발생합니다. 최대 인스턴스 수는 비용의 절대 상한이 아닙니다.

- 공개 모집 확대 전: 개인정보 안내·약관·운영 연락처/탈퇴·삭제 요청 절차, 신고 처리 담당과 절차 정리.
- 비용 알림, 장애 알림, 백업 복원 훈련은 미완료.
- 첫 베타는 Google 제공 HTTPS 주소 사용. `univve.com`은 메일 발신에만 사용하며 웹 DNS는 변경하지 않음.
- Google OAuth는 외부/테스트 상태, 기본 신원 범위(`openid email profile`)만 요청. 테스트 상태 안내가 표시될 수 있음. [Google 공식 안내](https://developers.google.com/identity/protocols/oauth2/production-readiness/overview).
- `ENABLE_DEMO=false`, `AI_EMBEDDINGS_ENABLED=false`. 현재 추천은 조건 기반이며 Vertex AI는 연결하지 않음.
- 기존 `campuscrew-prod-2026` 프로젝트는 사용하지 않음.

## 키와 환경변수

비밀값은 Git/빌드 업로드에서 제외된 `secrets/`와 Secret Manager에 저장했습니다. 파일 권한은 0600, 디렉터리는 0700입니다. 서비스 계정 JSON 키는 만들지 않았습니다.

| 런타임 변수          | Secret Manager 이름 (현재 버전 1)    |
| -------------------- | ------------------------------------ |
| PGPASSWORD           | campuscrew-beta-db-password          |
| APP_SECRET           | campuscrew-beta-app-secret           |
| GOOGLE_CLIENT_SECRET | campuscrew-beta-google-client-secret |
| SMTP_PASSWORD        | campuscrew-beta-smtp-password        |

비밀값이 아닌 배포 환경은 `work/beta/run-env.json`에 있습니다. 로컬 `.env.local`과 운영 DB는 별개이며 로컬 테스트 데이터는 업로드하지 않았습니다. 실제 키를 명령행 인자·로그·문서·Git에 넣지 마세요.

## 구성

- Cloud Run: Next.js Node 컨테이너, PORT 8080, 비 root 사용자
- Cloud SQL PostgreSQL: 영구 데이터. Cloud Run의 로컬 디스크에 DB 저장 금지
- Artifact Registry + Cloud Build: 이미지 저장·빌드
- Secret Manager: Google OAuth secret, DB password, APP_SECRET, SMTP password
- Vertex AI: 선택적 임베딩 생성

Cloud Run에는 실제 사용자 로그인 전 접근이 가능하도록 공개 HTTP 접근을 설정하되, 앱의 사용자 권한은 서버 세션으로 검사합니다. DB는 웹에서 직접 접근하지 않으며 Cloud SQL 연결을 사용합니다.

## 계정에서 먼저 준비할 값

프로젝트 ID, 배포 리전(예: asia-northeast3), Cloud SQL instance connection name, DB 이름·전용 DB 사용자, Cloud Run 서비스 계정, OAuth 웹 클라이언트, SMTP 발신 설정을 준비합니다. 비밀값은 Secret Manager에 저장합니다. Cloud Run 서비스 계정에는 필요한 Secret 접근, Cloud SQL Client, 선택적으로 Vertex AI User 권한을 부여합니다.

## 배포 순서

1. Cloud SQL PostgreSQL에 빈 `campuscrew` 데이터베이스와 전용 사용자를 준비합니다.
2. Artifact Registry Docker 저장소를 준비합니다. `cloudbuild.yaml`의 저장소·리전 치환값을 확인합니다.
3. 다음 명령으로 이미지를 빌드합니다. 이 단계는 실제 클라우드 작업이며 비용이 발생할 수 있습니다.

```sh
sh scripts/gcloud.sh builds submit \
  --project=campuscrew-dev-777 --region=asia-northeast3 \
  --config=cloudbuild.yaml \
  --service-account=projects/campuscrew-dev-777/serviceAccounts/campuscrew-build@campuscrew-dev-777.iam.gserviceaccount.com \
  --gcs-source-staging-dir=gs://campuscrew-dev-777-build-source/source
```

4. 빌드 결과 이미지로 Cloud Run **마이그레이션 Job**을 만들고 실행합니다. 엔트리포인트는 `node`, 인자는 `scripts/production-migrate.mjs`입니다. Job에도 서비스와 같은 Cloud SQL 연결 및 DB secret을 설정해야 합니다. 스키마 변경은 웹 요청 중 실행하지 않습니다.
5. 같은 이미지로 Cloud Run 서비스를 생성합니다. 기본 CMD는 `node server.js`이며 DB 마이그레이션을 자동 실행하지 않습니다.
6. Cloud SQL 연결에 해당 instance를 추가합니다. `PGHOST=/cloudsql/PROJECT:REGION:INSTANCE`, `PGDATABASE`, `PGUSER`, `PGPASSWORD`를 설정합니다. `PGPASSWORD`는 secret으로 연결합니다. 또는 검증된 PostgreSQL 연결 문자열 `DATABASE_URL`을 사용합니다.
7. `APP_URL`에 서비스의 정확한 HTTPS origin, `GOOGLE_CLIENT_ID` 및 secret, 무작위 `APP_SECRET`을 설정합니다. 서비스 URL 확인이 필요하면 첫 배포 후 환경변수 revision을 갱신합니다.
8. Google OAuth 웹 클라이언트에 `APP_URL/api/auth/google/callback`을 등록합니다. OAuth 동의 화면과 테스트 사용자·게시 상태를 확인합니다.
9. 학교메일용 SMTP 값과 발신자를 설정합니다. TLS 587 또는 465를 지원합니다.
10. 개발 옵션 `ENABLE_DEMO`를 끄고 PGlite 관련 환경변수를 제거합니다. 운영에서 로컬 DB와 개발 로그인을 사용하는 경로는 코드에서도 차단됩니다.
11. 인증·학교메일·모집글 작성·권한·상태 변경을 실제 서비스 주소에서 확인합니다.

운영 DB는 처음에는 비어 있습니다. 개발용 seed 명령은 실행하지 않습니다. DB 스키마는 `migrations/001_initial.sql`, `002_matching.sql`, `003_reapplication.sql`이며 단일 트랜잭션과 advisory lock으로 적용합니다. 다음 스키마 변경부터는 번호가 증가하는 별도 마이그레이션을 작성해야 합니다.

## AI 색인

서비스 계정으로 Vertex API에 접근합니다. 모델별 지원 리전은 운영 시 공식 문서에서 확인하고 `VERTEX_LOCATION`에 설정합니다. 웹 서비스 리전과 모델 리전은 별개이며 현재 기본 모델 리전은 `us-central1`입니다.

초기 색인은 Cloud SQL에 연결된 개발 환경에서 `npm run ai:index`로 실행할 수 있습니다. 자동 실행용 Job 패키징은 이후 작업입니다. 조회 요청 자체는 외부 AI API를 호출하지 않습니다.

## 참고

- [Next.js 자체 호스팅](https://nextjs.org/docs/app/guides/self-hosting)
- [Cloud Run과 Cloud SQL PostgreSQL](https://docs.cloud.google.com/sql/docs/postgres/connect-run)
- [Google OpenID Connect](https://developers.google.com/identity/openid-connect/openid-connect)
- [Vertex AI 텍스트 임베딩](https://docs.cloud.google.com/vertex-ai/generative-ai/docs/embeddings/get-text-embeddings)
