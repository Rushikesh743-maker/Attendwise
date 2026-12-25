-- AttendWise Multi-User PostgreSQL Schema & Strict Row Level Security (RLS)
-- Run this in your Supabase Dashboard -> SQL Editor

-- 1. Profiles
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text,
  username text unique,
  college_name text,
  department text,
  academic_year text,
  current_semester_label text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.profiles enable row level security;

create policy "Users can view own profile"
  on public.profiles for select
  using (auth.uid() = id);

create policy "Users can insert own profile"
  on public.profiles for insert
  with check (auth.uid() = id);

create policy "Users can update own profile"
  on public.profiles for update
  using (auth.uid() = id)
  with check (auth.uid() = id);

create policy "Users can delete own profile"
  on public.profiles for delete
  using (auth.uid() = id);

-- 2. Semesters
create table if not exists public.semesters (
  id uuid primary key,
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  name text not null,
  start_date date not null,
  end_date date not null,
  min_attendance_percent int not null default 75,
  working_days jsonb not null default '[1,2,3,4,5,6]'::jsonb,
  daily_start_time text not null default '09:00',
  daily_end_time text not null default '17:00',
  is_active boolean not null default false,
  is_archived boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_semesters_user on public.semesters(user_id);
alter table public.semesters enable row level security;

create policy "Users manage own semesters"
  on public.semesters for all
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

-- 3. Subjects
create table if not exists public.subjects (
  id uuid primary key,
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  semester_id uuid not null references public.semesters(id) on delete cascade,
  name text not null,
  code text not null,
  type text not null,
  min_attendance_percent int,
  faculty_name text,
  color text not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_subjects_user_sem on public.subjects(user_id, semester_id);
alter table public.subjects enable row level security;

create policy "Users manage own subjects"
  on public.subjects for all
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

-- 4. Timetable Slots
create table if not exists public.timetable_slots (
  id uuid primary key,
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  semester_id uuid not null references public.semesters(id) on delete cascade,
  subject_id uuid not null references public.subjects(id) on delete cascade,
  weekday int not null,
  start_time text not null,
  end_time text not null,
  lecture_type text not null,
  batch text,
  room text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_slots_user_sem on public.timetable_slots(user_id, semester_id);
alter table public.timetable_slots enable row level security;

create policy "Users manage own timetable_slots"
  on public.timetable_slots for all
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

-- 5. Holidays
create table if not exists public.holidays (
  id uuid primary key,
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  semester_id uuid not null references public.semesters(id) on delete cascade,
  title text not null,
  start_date date not null,
  end_date date not null,
  category text not null,
  description text,
  source text not null default 'MANUAL',
  verification_status text not null default 'APPROVED',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_holidays_user_sem on public.holidays(user_id, semester_id);
alter table public.holidays enable row level security;

create policy "Users manage own holidays"
  on public.holidays for all
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

-- 6. Lecture Sessions
create table if not exists public.lecture_sessions (
  id uuid primary key,
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  semester_id uuid not null references public.semesters(id) on delete cascade,
  subject_id uuid not null references public.subjects(id) on delete cascade,
  timetable_slot_id uuid,
  date date not null,
  start_time text not null,
  end_time text not null,
  lecture_type text not null,
  batch text,
  room text,
  status text not null,
  generation_source text not null,
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_sessions_user_sem_date on public.lecture_sessions(user_id, semester_id, date);
alter table public.lecture_sessions enable row level security;

create policy "Users manage own lecture_sessions"
  on public.lecture_sessions for all
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

-- 7. Attendance History
create table if not exists public.attendance_history (
  id uuid primary key,
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  session_id uuid not null references public.lecture_sessions(id) on delete cascade,
  semester_id uuid not null references public.semesters(id) on delete cascade,
  subject_id uuid not null references public.subjects(id) on delete cascade,
  previous_status text not null,
  new_status text not null,
  changed_at timestamptz not null default now(),
  reason text
);

create index if not exists idx_history_user_sem on public.attendance_history(user_id, semester_id);
alter table public.attendance_history enable row level security;

create policy "Users manage own attendance_history"
  on public.attendance_history for all
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

-- 8. Timetable Exceptions
create table if not exists public.timetable_exceptions (
  id uuid primary key,
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  semester_id uuid not null references public.semesters(id) on delete cascade,
  date date not null,
  type text not null,
  timetable_slot_id uuid,
  subject_id uuid,
  start_time text,
  end_time text,
  lecture_type text,
  batch text,
  room text,
  reason text,
  created_at timestamptz not null default now()
);

create index if not exists idx_exceptions_user_sem on public.timetable_exceptions(user_id, semester_id);
alter table public.timetable_exceptions enable row level security;

create policy "Users manage own timetable_exceptions"
  on public.timetable_exceptions for all
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

-- 9. Calendar Events
create table if not exists public.calendar_events (
  id uuid primary key,
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  semester_id uuid not null references public.semesters(id) on delete cascade,
  title text not null,
  date date not null,
  start_time text,
  end_time text,
  type text not null,
  description text,
  created_at timestamptz not null default now()
);

create index if not exists idx_events_user_sem on public.calendar_events(user_id, semester_id);
alter table public.calendar_events enable row level security;

create policy "Users manage own calendar_events"
  on public.calendar_events for all
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

-- 10. User Settings
create table if not exists public.user_settings (
  user_id uuid primary key default auth.uid() references auth.users(id) on delete cascade,
  default_attendance_threshold int not null default 75,
  safety_margin_percent int not null default 2,
  default_working_days jsonb not null default '[1,2,3,4,5,6]'::jsonb,
  theme text not null default 'light',
  personality_mode text not null default 'BESTIE',
  notifications_enabled boolean not null default true,
  onboarding_completed boolean not null default false,
  updated_at timestamptz not null default now()
);

alter table public.user_settings enable row level security;

create policy "Users manage own user_settings"
  on public.user_settings for all
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

-- Helper: Check username availability without exposing other users' profiles
create or replace function public.is_username_available(candidate text)
returns boolean
language sql
security definer
set search_path = public
as $$
  select not exists (
    select 1 from public.profiles where lower(username) = lower(trim(candidate))
  );
$$;

grant execute on function public.is_username_available(text) to anon, authenticated;

-- Helper: Auto-create profile row on signup
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, full_name, username)
  values (
    new.id,
    nullif(trim(coalesce(new.raw_user_meta_data->>'full_name', '')), ''),
    nullif(trim(coalesce(new.raw_user_meta_data->>'username', '')), '')
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- Helper: Secure self-service account deletion (cascades all user data)
create or replace function public.delete_my_account()
returns void
language plpgsql
security definer
set search_path = public, auth
as $$
begin
  if auth.uid() is null then
    raise exception 'Not authenticated';
  end if;
  delete from auth.users where id = auth.uid();
end;
$$;

grant execute on function public.delete_my_account() to authenticated;

-- Explicit table & schema grants for the authenticated role (RLS still enforces auth.uid() isolation)
grant usage on schema public to authenticated;
grant select, insert, update, delete on
  public.profiles,
  public.semesters,
  public.subjects,
  public.timetable_slots,
  public.holidays,
  public.lecture_sessions,
  public.attendance_history,
  public.timetable_exceptions,
  public.calendar_events,
  public.user_settings
to authenticated;
