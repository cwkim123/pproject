# T34 | 2일차 V6 + Supabase 학습용 DB

행정학과 프로그램 센터 교육용 프로토타입입니다. 프로그램·신청은 **Supabase Postgres**, 취업정보는 **워크넷 OpenAPI**(Edge Function 프록시)입니다.

## 학습용 데이터베이스 (사이트 내용과 1:1)

| 객체 | 역할 |
| --- | --- |
| `programs` | 프로그램 목록 (제목, 분야, 대상, 마감, 정원, 모집상태) |
| `applications` | 가상 학생 신청 (신청대기·승인·반려·취소) |
| `program_application_stats` | 프로그램별 집계 **뷰** (JOIN·집계 실습용) |

초기 시드: 프로그램 6개. 실제 개인정보는 넣지 마세요.

## 구성

- `index.html` / `style.css` / `script.js` — 화면 (학생 / 관리자 / **취업정보** 탭)
- `config.js` — GitHub Actions가 `SUPABASE_URL`, `SUPABASE_ANON_KEY`로 생성
- `supabase/migrations/` — 스키마·RLS·시드·학습용 뷰
- `supabase/functions/jobs/` — 워크넷 XML을 JSON으로 바꿔 주는 프록시 (키는 서버에만)

## 연결 절차 (시크릿 값은 채팅에 붙이지 마세요)

현재 공개 URL: https://cwkim123.github.io/pproject/

### A. GitHub Actions (Pages 배포)

저장소 → Settings → Secrets and variables → Actions:

| Secret | 출처 |
| --- | --- |
| `SUPABASE_URL` | Project Settings → API Keys 근처의 Project URL |
| `SUPABASE_ANON_KEY` | Publishable 또는 Legacy `anon` 키 |
| `SUPABASE_ACCESS_TOKEN` | [Account → Access Tokens](https://supabase.com/dashboard/account/tokens) (마이그레이션·함수 배포) |
| `SUPABASE_PROJECT_REF` | Project Settings → General → Reference ID |
| `SUPABASE_DB_PASSWORD` | 프로젝트 DB 비밀번호 |
| `WORKNET_API_KEY` | [워크넷 OpenAPI](https://openapi.work.go.kr/opiMain.do) 인증키 |

Pages 소스: **GitHub Actions**.

### B. 워크넷 취업정보 탭

브라우저에서 워크넷을 직접 치면 CORS·키 노출·XML만 지원 문제가 있어, Supabase Edge Function `jobs`가 대신 호출합니다.

1. 인증키 발급: https://openapi.work.go.kr/opiMain.do (또는 공공데이터포털 워크넷 채용정보 활용신청)
2. Supabase → **Edge Functions → Secrets**에 `WORKNET_API_KEY` 추가 (또는 GitHub 같은 이름 시크릿)
3. 함수 배포: GitHub에 `SUPABASE_ACCESS_TOKEN` 등이 있으면 Actions가 `functions deploy jobs`를 실행합니다. 없으면 로컬에서:

```bash
supabase functions deploy jobs
supabase secrets set WORKNET_API_KEY=발급받은키
```

4. 사이트 **취업정보** 탭 → 공고 카드(제목·기관·지역·마감·원문 링크)

키가 없으면 샘플 공고를 넣지 않고 설정 안내만 보여 줍니다.

### C. DB 마이그레이션

SQL Editor에서 순서대로:

1. `supabase/migrations/20261210120540_init_programs.sql`
2. `supabase/migrations/20261210122100_learning_helpers.sql`
3. `supabase/migrations/20261210131200_grant_anon_table_privileges.sql`

## 학생 확인 체크리스트

- 프로그램 6개, 「멘토링」 검색 1개, 초기화 후 6개
- 신청·승인·반려·취소·정원 제한
- 다른 브라우저에서도 같은 데이터
- **취업정보** 탭에서 워크넷 공고 (키 설정 후)
- SQL Editor: `select * from program_application_stats;`

교육용으로 anon에 프로그램 테이블 읽기/쓰기를 열어 두었습니다. 실제 개인정보에는 쓰지 마세요.
