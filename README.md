# T34 | 2일차 V6 + Supabase 학습용 DB

행정학과 프로그램 센터 교육용 프로토타입입니다. 화면의 프로그램·신청 데이터는 **Supabase Postgres**에 저장되어, 학생·브라우저가 달라도 같은 실습 데이터를 봅니다.

## 학습용 데이터베이스 (사이트 내용과 1:1)

| 객체 | 역할 |
| --- | --- |
| `programs` | 프로그램 목록 (제목, 분야, 대상, 마감, 정원, 모집상태) |
| `applications` | 가상 학생 신청 (신청대기·승인·반려·취소) |
| `program_application_stats` | 프로그램별 집계 **뷰** (JOIN·집계 실습용) |

초기 시드: 프로그램 6개. 실제 개인정보는 넣지 마세요.

## 구성

- `index.html` / `style.css` / `script.js` — 화면. 데이터는 `fetch()`로 Supabase REST (`/rest/v1/...`)를 호출합니다. 최근 요청·응답은 화면의 **최근 API 호출** 패널에 보입니다.
- `config.js` — GitHub Actions가 `SUPABASE_URL`, `SUPABASE_ANON_KEY`로 생성
- `supabase/migrations/` — 스키마·RLS·시드·학습용 뷰

## 연결 절차 (시크릿 값은 채팅에 붙이지 마세요)

현재 공개 URL: https://cwkim123.github.io/pproject/

### A. GitHub Actions (Pages 배포 + 선택적 마이그레이션)

저장소 → Settings → Secrets and variables → Actions 에 추가:

| Secret | 출처 |
| --- | --- |
| `SUPABASE_URL` | Supabase → Project Settings → API → Project URL |
| `SUPABASE_ANON_KEY` | 같은 화면 `anon` `public` key |
| `SUPABASE_ACCESS_TOKEN` | [Account → Access Tokens](https://supabase.com/dashboard/account/tokens) (마이그레이션용, 선택) |
| `SUPABASE_PROJECT_REF` | Project Settings → General → Reference ID |
| `SUPABASE_DB_PASSWORD` | 프로젝트 DB 비밀번호 |

추가 후 Actions 탭에서 **Pages + Supabase config** 워크플로를 Run 하면 `config.js`가 채워져 Pages에 배포됩니다.

### B. 마이그레이션만 수동

SQL Editor에서 순서대로 실행:

1. `supabase/migrations/20261210120540_init_programs.sql`
2. `supabase/migrations/20261210122100_learning_helpers.sql`
3. `supabase/migrations/20261210131200_grant_anon_table_privileges.sql`

### C. Vercel을 쓰는 경우

같은 `SUPABASE_URL` / `SUPABASE_ANON_KEY`를 Vercel Environment Variables에 넣고 Redeploy 하세요.  
(`pproject.vercel.app` 은 다른 앱일 수 있으니, 이 저장소에 연결된 Vercel 프로젝트 URL을 확인하세요.)

## API 실습 (화면에서 REST 보기)

브라우저가 Supabase Data API를 직접 호출합니다. 화면 상단 **최근 API 호출**과 개발자 도구 **Network**가 같은 요청입니다.

| 화면 | HTTP |
| --- | --- |
| 불러오기 | `GET /rest/v1/programs`, `GET /rest/v1/applications` |
| 참여 신청 | `POST /rest/v1/applications` (상태 201) |
| 취소·승인·반려 | `PATCH /rest/v1/applications?id=eq.{id}` |
| 프로그램 등록/수정/삭제 | `POST` / `PATCH` / `DELETE /rest/v1/programs` |

교육용 publishable key는 브라우저에 들어가며, 패널에는 키 값을 그리지 않습니다. 실제 개인정보에는 쓰지 마세요. `program_application_stats` 뷰는 SQL 실습용으로 그대로 둡니다.

## 학생 확인 체크리스트

- 프로그램 6개, 「멘토링」 검색 1개, 초기화 후 6개
- 신청 후 패널에 `POST /rest/v1/applications` 와 201
- 관리자 승인 후 패널에 `PATCH`
- 다른 브라우저에서도 같은 데이터
- Supabase Table Editor에서 `programs` / `applications` 행 확인
- SQL Editor: `select * from program_application_stats;`

교육용으로 anon에 읽기/쓰기를 열어 두었습니다. 실제 서비스·개인정보에는 쓰지 마세요.
