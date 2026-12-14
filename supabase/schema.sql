-- Profiles (linked to Supabase Auth)
create table profiles (
  id uuid references auth.users primary key,
  cr_name text not null,
  batch text not null,
  dept_code text not null,
  section text not null,
  class_id text generated always as (batch || dept_code || '-' || section) stored,
  created_at timestamptz default now()
);

-- Students
create table students (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references profiles(id) on delete cascade not null,
  roll_number text not null,
  name text not null,
  created_at timestamptz default now(),
  unique(user_id, roll_number)
);

-- Subjects
create table subjects (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references profiles(id) on delete cascade not null,
  name text not null,
  created_at timestamptz default now(),
  unique(user_id, name)
);

-- Sessions
create table sessions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references profiles(id) on delete cascade not null,
  subject_id uuid references subjects(id) on delete cascade not null,
  date date not null default current_date,
  total_students int not null,
  completed boolean default false,
  completed_at timestamptz,
  created_at timestamptz default now()
);

-- Attendance Records
create table attendance_records (
  id uuid primary key default gen_random_uuid(),
  session_id uuid references sessions(id) on delete cascade not null,
  student_id uuid references students(id) on delete cascade not null,
  status text check (status in ('present', 'absent')) not null,
  created_at timestamptz default now(),
  unique(session_id, student_id)
);

-- Enable RLS
alter table profiles enable row level security;
alter table students enable row level security;
alter table subjects enable row level security;
alter table sessions enable row level security;
alter table attendance_records enable row level security;

-- Profiles policies
create policy "Users own their profile"
  on profiles for all
  to authenticated
  using (id = (select auth.uid()))
  with check (id = (select auth.uid()));

-- Students policies
create policy "Users own their students"
  on students for all
  to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

-- Subjects policies
create policy "Users own their subjects"
  on subjects for all
  to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

-- Sessions policies
create policy "Users own their sessions"
  on sessions for all
  to authenticated
  using (user_id = (select auth.uid()))
  with check (
    user_id = (select auth.uid())
    and exists (
      select 1 from public.subjects
      where subjects.id = subject_id
        and subjects.user_id = (select auth.uid())
    )
  );

-- Attendance records policies
create policy "Users own their attendance records"
  on attendance_records for all
  to authenticated
  using (
    exists (
      select 1 from public.sessions
      where sessions.id = session_id
        and sessions.user_id = (select auth.uid())
    )
  )
  with check (
    exists (
      select 1 from public.sessions
      where sessions.id = session_id
        and sessions.user_id = (select auth.uid())
    )
    and exists (
      select 1 from public.students
      where students.id = student_id
        and students.user_id = (select auth.uid())
    )
  );

create index students_user_id_idx on public.students (user_id);
create index subjects_user_id_idx on public.subjects (user_id);
create index sessions_user_id_idx on public.sessions (user_id);
create index sessions_subject_id_idx on public.sessions (subject_id);
create index attendance_records_session_id_idx on public.attendance_records (session_id);
create index attendance_records_student_id_idx on public.attendance_records (student_id);

-- Atomically save an absence-only attendance session.
create or replace function public.complete_attendance_session(
  p_session_id uuid,
  p_absent_student_ids uuid[]
)
returns void
language plpgsql
security invoker
set search_path = public
as $$
begin
  if not exists (
    select 1 from public.sessions
    where id = p_session_id and user_id = (select auth.uid())
  ) then
    raise exception 'Session not found or access denied';
  end if;

  if exists (
    select 1
    from unnest(coalesce(p_absent_student_ids, array[]::uuid[])) as requested(student_id)
    left join public.students
      on students.id = requested.student_id
     and students.user_id = (select auth.uid())
    where students.id is null
  ) then
    raise exception 'One or more students do not belong to the signed-in user';
  end if;

  delete from public.attendance_records where session_id = p_session_id;

  insert into public.attendance_records (session_id, student_id, status)
  select p_session_id, student_id, 'absent'
  from unnest(coalesce(p_absent_student_ids, array[]::uuid[])) as student_id;

  update public.sessions
  set completed = true, completed_at = now()
  where id = p_session_id and user_id = (select auth.uid());
end;
$$;

-- Function to handle new user signup
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id, cr_name, batch, dept_code, section)
  values (new.id, '', '', '', '');
  return new;
end;
$$;

revoke all on function public.handle_new_user() from public, anon, authenticated;

-- Trigger (optional, if you want auto-insert; we handle in app)
-- create trigger on_auth_user_created
--   after insert on auth.users
--   for each row execute procedure public.handle_new_user();

-- Keep Alive table for periodic database activity (prevents free plan pausing)
create table if not exists public.keep_alive (
  id integer primary key,
  checked_at timestamptz not null default now()
);

alter table public.keep_alive enable row level security;

drop policy if exists "Allow keep-alive select" on public.keep_alive;
drop policy if exists "Allow keep-alive insert" on public.keep_alive;
drop policy if exists "Allow keep-alive update" on public.keep_alive;

create policy "Allow keep-alive select"
on public.keep_alive for select
to anon
using (true);

create policy "Allow keep-alive insert"
on public.keep_alive for insert
to anon
with check (id = 1);

create policy "Allow keep-alive update"
on public.keep_alive for update
to anon
using (id = 1)
with check (id = 1);
