# T34 | 2일차 V6 + Supabase 저장

행정학과 프로그램 센터 교육용 프로토타입입니다. 프로그램·신청 데이터는 브라우저 `localStorage` 대신 **Supabase**에 저장되어, 기기·브라우저가 달라도 같은 데이터를 봅니다.

## 구성

- `index.html` / `style.css` / `script.js` — 화면
- `config.js` — Vercel 빌드 시 `SUPABASE_URL`, `SUPABASE_ANON_KEY`로 생성
- `supabase/migrations/` — 테이블·RLS·초기 프로그램 6개

## Vercel 환경 변수

프로젝트 Settings → Environment Variables에 추가합니다 (값은 채팅에 붙이지 마세요).

| Name | 출처 |
| --- | --- |
| `SUPABASE_URL` | Supabase → Project Settings → API → Project URL |
| `SUPABASE_ANON_KEY` | 같은 화면의 `anon` `public` key |

추가 후 Redeploy 하면 `config.js`에 주입됩니다.

## Supabase 마이그레이션

GitHub에 `supabase/`가 연결되어 있으면 push 시 마이그레이션이 적용됩니다. 아니면 SQL Editor에서 `supabase/migrations/20261210120540_init_programs.sql`을 실행하세요.

교육용이라 anon 역할에 읽기/쓰기 정책을 열어 두었습니다. 실제 개인정보가 들어가면 정책을 좁히세요.

## 기본 확인

초기 프로그램 6개, 「멘토링」 검색 1개, 초기화 후 6개. 가상 학생 신청·승인·반려·취소·정원 제한. 다른 브라우저에서 같은 데이터가 보이는지 확인.
