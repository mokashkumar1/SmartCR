drop policy if exists "Users own their profile" on public.profiles;
drop policy if exists "Users own their students" on public.students;
drop policy if exists "Users own their subjects" on public.subjects;
drop policy if exists "Users own their sessions" on public.sessions;
drop policy if exists "Users own their attendance records" on public.attendance_records;

create policy "Users own their profile" on public.profiles for all to authenticated
using (id = (select auth.uid())) with check (id = (select auth.uid()));

create policy "Users own their students" on public.students for all to authenticated
using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

create policy "Users own their subjects" on public.subjects for all to authenticated
using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

create policy "Users own their sessions" on public.sessions for all to authenticated
using (user_id = (select auth.uid()))
with check (
  user_id = (select auth.uid())
  and exists (
    select 1 from public.subjects
    where subjects.id = subject_id and subjects.user_id = (select auth.uid())
  )
);

create policy "Users own their attendance records" on public.attendance_records for all to authenticated
using (
  exists (
    select 1 from public.sessions
    where sessions.id = session_id and sessions.user_id = (select auth.uid())
  )
)
with check (
  exists (
    select 1 from public.sessions
    where sessions.id = session_id and sessions.user_id = (select auth.uid())
  )
  and exists (
    select 1 from public.students
    where students.id = student_id and students.user_id = (select auth.uid())
  )
);

create index if not exists students_user_id_idx on public.students (user_id);
create index if not exists subjects_user_id_idx on public.subjects (user_id);
create index if not exists sessions_user_id_idx on public.sessions (user_id);
create index if not exists sessions_subject_id_idx on public.sessions (subject_id);
create index if not exists attendance_records_session_id_idx on public.attendance_records (session_id);
create index if not exists attendance_records_student_id_idx on public.attendance_records (student_id);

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

drop policy if exists "Allow keep-alive insert" on public.keep_alive;
drop policy if exists "Allow keep-alive update" on public.keep_alive;

create policy "Allow keep-alive insert" on public.keep_alive for insert to anon
with check (id = 1);

create policy "Allow keep-alive update" on public.keep_alive for update to anon
using (id = 1) with check (id = 1);
