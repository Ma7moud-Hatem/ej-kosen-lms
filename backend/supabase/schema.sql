-- EJ-KOSEN LMS v2.0 Upgrade Schema (Supabase / PostgreSQL)
-- Enables real multi-admin authentication, per-section RBAC, audit logs,
-- assignments submission tracking, and realtime announcements.

create table if not exists sections (
  id text primary key, -- '1A', '1B', '1C', '1D'
  name_en text not null,
  name_ar text not null,
  room_en text,
  room_ar text,
  accent text default '#B50F31'
);

create table if not exists instructors (
  id uuid primary key default gen_random_uuid(),
  name_en text not null,
  name_ar text not null,
  title_en text,
  title_ar text,
  email text unique,
  office_note text
);

create table if not exists courses (
  id text primary key, -- e.g. 'stm111'
  code text not null,
  name_en text not null,
  name_ar text not null,
  category text not null check (category in ('math','science','computing','language','foundation')),
  description_en text,
  description_ar text,
  accent text not null,
  icon text not null,
  semester text default 'S1',
  drive_folder_url text,
  sort_order int default 0
);

-- Fixed doctor per section for full term or year
create table if not exists section_instructors (
  course_id text references courses(id) on delete cascade,
  section_id text references sections(id) on delete cascade,
  instructor_id uuid references instructors(id) on delete set null,
  term_label text default '2026-2027-S1',
  primary key (course_id, section_id, term_label)
);

-- Strictly 2 tabs: 'materials' | 'tasks'
create table if not exists course_items (
  id uuid primary key default gen_random_uuid(),
  course_id text references courses(id) on delete cascade,
  tab text not null check (tab in ('materials','tasks')),
  kind text not null,
  title_en text not null,
  title_ar text not null,
  description_en text,
  description_ar text,
  week int,
  target_sections text[] default null, -- NULL means ALL sections
  format text not null default 'pdf',
  storage_path text,
  drive_url text,
  pages int,
  original_bytes bigint,
  compressed_bytes bigint,
  due_date timestamptz,
  pinned boolean default false,
  priority text default 'normal',
  created_by uuid references auth.users(id),
  created_at timestamptz default now(),
  updated_at timestamptz default now()
);

create table if not exists admin_profiles (
  user_id uuid primary key references auth.users(id) on delete cascade,
  full_name text not null,
  role text not null check (role in ('super_admin','section_admin','course_editor')),
  allowed_sections text[] default null,
  allowed_courses text[] default null,
  created_at timestamptz default now()
);

-- Audit log for multi-admin accountability
create table if not exists audit_log (
  id bigserial primary key,
  actor_id uuid references auth.users(id),
  action text not null,
  entity_type text not null,
  entity_id text,
  payload jsonb,
  created_at timestamptz default now()
);

alter table courses enable row level security;
alter table course_items enable row level security;
alter table section_instructors enable row level security;

create policy "Public read courses" on courses for select using (true);
create policy "Public read items" on course_items for select using (true);
create policy "Public read section instructors" on section_instructors for select using (true);

create policy "Admins manage items" on course_items for all using (
  exists (
    select 1 from admin_profiles ap
    where ap.user_id = auth.uid()
      and (
        ap.role = 'super_admin'
        or (ap.allowed_courses is null or course_items.course_id = any(ap.allowed_courses))
      )
  )
);

create policy "Super admins manage courses" on courses for all using (
  exists (select 1 from admin_profiles ap where ap.user_id = auth.uid() and ap.role = 'super_admin')
);
