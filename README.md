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

- `index.html` / `style.css` / `script.js` — 화면 (Supabase JS로 읽기/쓰기)
- `config.js` — Vercel 빌드 시 `SUPABASE_URL`, `SUPABASE_ANON_KEY` 주입
- `supabase/migrations/` — 스키마·RLS·시드·학습용 뷰

## 연결 절차

1. Supabase 대시보드에서 이 GitHub 저장소와 연동되어 있으면, `main` push 시 마이그레이션이 적용됩니다.
2. 연동이 없거나 테이블이 비어 있으면 SQL Editor에서 아래 파일을 **순서대로** 실행하세요.
   - `supabase/migrations/20261210120540_init_programs.sql`
   - `supabase/migrations/20261210122100_learning_helpers.sql`
3. Vercel → Settings → Environment Variables에 추가 (값은 채팅에 붙이지 마세요).

| Name | 출처 |
| --- | --- |
| `SUPABASE_URL` | Project Settings → API → Project URL |
| `SUPABASE_ANON_KEY` | 같은 화면 `anon` `public` key |

4. Redeploy 후 사이트 상단에 **Supabase 공유 저장**이 보이면 연결 성공입니다.

## 학생 확인 체크리스트

- 프로그램 6개, 「멘토링」 검색 1개, 초기화 후 6개
- 신청·승인·반려·취소·정원 제한
- 다른 브라우저에서도 같은 데이터
- Supabase Table Editor에서 `programs` / `applications` 행 확인
- SQL Editor: `select * from program_application_stats;`

교육용으로 anon에 읽기/쓰기를 열어 두었습니다. 실제 서비스·개인정보에는 쓰지 마세요.
