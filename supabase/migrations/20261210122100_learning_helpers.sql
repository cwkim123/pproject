-- Learning helpers for classroom exploration in Supabase Table/SQL Editor.

comment on table public.programs is
  '학과 프로그램 목록. 화면의 프로그램 카드·관리 테이블과 연결됩니다.';
comment on table public.applications is
  '가상 학생 신청 기록. program_id는 programs.id를 참조합니다.';
comment on column public.applications.status is
  '신청대기 | 승인 | 반려 | 취소';
comment on column public.programs.capacity is
  '모집 정원. 승인 건수가 capacity에 도달하면 정원 마감입니다.';

-- Students can SELECT this view to practice joins / aggregates.
create or replace view public.program_application_stats as
select
  p.id,
  p.title,
  p.category,
  p.capacity,
  p.open as is_open,
  count(a.id) as total_applications,
  count(a.id) filter (where a.status = '신청대기') as pending_count,
  count(a.id) filter (where a.status = '승인') as approved_count,
  count(a.id) filter (where a.status = '반려') as rejected_count,
  count(a.id) filter (where a.status = '취소') as cancelled_count,
  greatest(p.capacity - count(a.id) filter (where a.status = '승인'), 0) as remaining_seats
from public.programs p
left join public.applications a on a.program_id = p.id
group by p.id, p.title, p.category, p.capacity, p.open;

comment on view public.program_application_stats is
  '프로그램별 신청·승인 집계 뷰. SQL Editor에서 select * from program_application_stats; 로 확인합니다.';

grant select on public.program_application_stats to anon, authenticated;
