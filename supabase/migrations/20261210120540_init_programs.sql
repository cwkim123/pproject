-- Educational shared store for PA Innovation Lab V6 (no real personal data).
create table if not exists public.programs (
  id text primary key,
  title text not null,
  category text not null,
  target text not null,
  deadline text not null,
  open boolean not null default true,
  capacity integer not null check (capacity >= 1),
  manual integer not null default 0,
  created_at timestamptz not null default now()
);

create table if not exists public.applications (
  id text primary key,
  student text not null,
  program_id text not null references public.programs (id) on delete restrict,
  status text not null check (status in ('신청대기', '승인', '반려', '취소')),
  reason text not null default '',
  created_at timestamptz not null default now()
);

create index if not exists applications_program_id_idx on public.applications (program_id);
create index if not exists applications_student_idx on public.applications (student);

alter table public.programs enable row level security;
alter table public.applications enable row level security;

-- Classroom prototype: anon key is used from the static site. Tighten before any real data.
drop policy if exists programs_anon_all on public.programs;
create policy programs_anon_all on public.programs
  for all to anon, authenticated
  using (true) with check (true);

drop policy if exists applications_anon_all on public.applications;
create policy applications_anon_all on public.applications
  for all to anon, authenticated
  using (true) with check (true);

insert into public.programs (id, title, category, target, deadline, open, capacity, manual)
values
  ('program-1', '공무원 진로 특강', '진로', '전체', '12.10', true, 3, 0),
  ('program-2', '공기업 취업 멘토링', '진로', '3~4학년', '12.11', true, 2, 0),
  ('program-3', '행정학 전공탐색 워크숍', '전공탐색', '1학년', '12.12', true, 4, 0),
  ('program-4', '정책제안 공모전 설명회', '공모전', '전체', '12.14', false, 5, 0),
  ('program-5', 'PSAT 자료해석 특강', '학습지원', '전체', '12.15', true, 2, 0),
  ('program-6', '행정학 독서토론회', '전공탐색', '전체', '12.16', false, 3, 0)
on conflict (id) do nothing;
