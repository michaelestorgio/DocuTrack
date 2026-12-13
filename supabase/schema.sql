create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  id_number text unique not null,
  full_name text not null,
  role text not null check (role in ('student', 'alumni', 'staff', 'superadmin'))
);

alter table public.profiles enable row level security;
grant select on public.profiles to authenticated;

-- users can only read their own profile, no role changes from the site
create policy "read own profile" on public.profiles
  for select to authenticated using ((select auth.uid()) = id);


