-- WismaIn schema for Supabase (PostgreSQL)
create extension if not exists pgcrypto;

create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text not null default '',
  username text unique,
  email text,
  role text not null default 'user' check (role in ('user','admin')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.rooms (
  id uuid primary key default gen_random_uuid(),
  name text not null unique,
  capacity integer not null check (capacity > 0),
  facilities text not null default '',
  status text not null default 'available' check (status in ('available','maintenance')),
  created_at timestamptz not null default now()
);

create table if not exists public.reservations (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  student_name text not null,
  guardian_name text not null,
  relationship text not null check (relationship in ('Ayah','Ibu','Wali')),
  room_id uuid not null references public.rooms(id) on delete restrict,
  check_in date not null,
  check_out date not null,
  guest_count integer not null check (guest_count > 0),
  notes text not null default '',
  identity_path text,
  status text not null default 'pending' check (status in ('pending','approved','checkin','completed','rejected')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint valid_reservation_dates check (check_out > check_in)
);
create index if not exists reservations_room_dates_idx on public.reservations(room_id,check_in,check_out);
create index if not exists reservations_user_created_idx on public.reservations(user_id,created_at desc);

-- New auth users automatically receive a normal user profile. Admins are promoted manually below.
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  insert into public.profiles(id,full_name,email,username,role)
  values (
    new.id,
    coalesce(new.raw_user_meta_data->>'full_name',new.raw_user_meta_data->>'name',''),
    new.email,
    nullif(lower(new.raw_user_meta_data->>'user_name'),''),
    'user'
  ) on conflict (id) do nothing;
  return new;
end; $$;
drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created after insert on auth.users for each row execute procedure public.handle_new_user();

create or replace function public.set_updated_at()
returns trigger language plpgsql as $$ begin new.updated_at=now(); return new; end; $$;
drop trigger if exists profiles_updated_at on public.profiles;
create trigger profiles_updated_at before update on public.profiles for each row execute procedure public.set_updated_at();
drop trigger if exists reservations_updated_at on public.reservations;
create trigger reservations_updated_at before update on public.reservations for each row execute procedure public.set_updated_at();

-- Username sign-in helper. It returns an email only for an exact username match.
create or replace function public.email_for_username(input_username text)
returns text language sql stable security definer set search_path = '' as $$
  select email from public.profiles where username = lower(trim(input_username)) limit 1;
$$;
grant execute on function public.email_for_username(text) to anon, authenticated;

-- Server-side validation closes the race condition between availability check and submission.
-- Pending, approved and checked-in bookings reserve the room; rejected/completed bookings release it.
create or replace function public.validate_reservation()
returns trigger language plpgsql security definer set search_path = '' as $$
declare room_capacity integer; room_status text;
begin
  select capacity,status into room_capacity,room_status from public.rooms where id=new.room_id for update;
  if room_capacity is null then raise exception 'Kamar tidak ditemukan.'; end if;
  if new.status in ('pending','approved','checkin') then
    if room_status <> 'available' then raise exception 'Kamar sedang tidak tersedia.'; end if;
    if new.guest_count > room_capacity then raise exception 'Jumlah tamu melebihi kapasitas kamar.'; end if;
  end if;
  if new.status in ('pending','approved','checkin') and exists (
    select 1 from public.reservations r where r.room_id=new.room_id and r.id is distinct from new.id
      and r.status in ('pending','approved','checkin')
      and daterange(r.check_in,r.check_out,'[)') && daterange(new.check_in,new.check_out,'[)')
  ) then raise exception 'Kamar sudah dipesan pada rentang tanggal tersebut.'; end if;
  return new;
end; $$;
drop trigger if exists reservations_validate on public.reservations;
create trigger reservations_validate before insert or update of room_id,check_in,check_out,guest_count,status on public.reservations for each row execute procedure public.validate_reservation();

alter table public.profiles enable row level security;
alter table public.rooms enable row level security;
alter table public.reservations enable row level security;

-- Security helper avoids recursive profile policies. The function checks the signed-in user's role.
create or replace function public.current_user_is_admin()
returns boolean language sql stable security definer set search_path = '' as $$
  select exists(select 1 from public.profiles where id=auth.uid() and role='admin');
$$;
grant execute on function public.current_user_is_admin() to authenticated;

 drop policy if exists "profiles read own or admin" on public.profiles;
create policy "profiles read own or admin" on public.profiles for select to authenticated using (id=auth.uid() or public.current_user_is_admin());
drop policy if exists "profiles update own basic fields" on public.profiles;
create policy "profiles update own basic fields" on public.profiles for update to authenticated using (id=auth.uid()) with check (id=auth.uid() and role='user');
drop policy if exists "admins manage profiles" on public.profiles;
create policy "admins manage profiles" on public.profiles for all to authenticated using (public.current_user_is_admin()) with check (public.current_user_is_admin());

drop policy if exists "rooms readable by everyone" on public.rooms;
create policy "rooms readable by everyone" on public.rooms for select to anon,authenticated using (true);
drop policy if exists "admins manage rooms" on public.rooms;
create policy "admins manage rooms" on public.rooms for all to authenticated using (public.current_user_is_admin()) with check (public.current_user_is_admin());

drop policy if exists "users read own reservations and admins read all" on public.reservations;
create policy "users read own reservations and admins read all" on public.reservations for select to authenticated using (user_id=auth.uid() or public.current_user_is_admin());
drop policy if exists "users create own reservations" on public.reservations;
create policy "users create own reservations" on public.reservations for insert to authenticated with check (user_id=auth.uid());
drop policy if exists "admins update reservations" on public.reservations;
create policy "admins update reservations" on public.reservations for update to authenticated using (public.current_user_is_admin()) with check (public.current_user_is_admin());
drop policy if exists "admins delete reservations" on public.reservations;
create policy "admins delete reservations" on public.reservations for delete to authenticated using (public.current_user_is_admin());

-- Private bucket: users can upload/read their own folder; admins can inspect all uploads.
insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
values ('ktp-uploads','ktp-uploads',false,5242880,array['image/jpeg','image/png'])
on conflict (id) do update set public=false,file_size_limit=5242880,allowed_mime_types=array['image/jpeg','image/png'];
drop policy if exists "users upload own identity" on storage.objects;
create policy "users upload own identity" on storage.objects for insert to authenticated with check (bucket_id='ktp-uploads' and (storage.foldername(name))[1]=auth.uid()::text);
drop policy if exists "users and admins read identity" on storage.objects;
create policy "users and admins read identity" on storage.objects for select to authenticated using (bucket_id='ktp-uploads' and ((storage.foldername(name))[1]=auth.uid()::text or public.current_user_is_admin()));
drop policy if exists "users delete own identity" on storage.objects;
create policy "users delete own identity" on storage.objects for delete to authenticated using (bucket_id='ktp-uploads' and (storage.foldername(name))[1]=auth.uid()::text);

-- Seed data: six sample rooms (safe to re-run).
insert into public.rooms(name,capacity,facilities,status) values
 ('Wisma A — Kamar 01',4,'AC, kamar mandi dalam, lemari','available'),
 ('Wisma A — Kamar 02',3,'Kipas angin, kamar mandi luar','available'),
 ('Wisma A — Kamar 03',4,'AC, kamar mandi dalam','available'),
 ('Wisma B — Kamar 01',2,'AC, tempat tidur twin','available'),
 ('Wisma B — Kamar 02',5,'AC, kamar mandi dalam, lemari','maintenance'),
 ('Wisma B — Kamar 03',3,'Kipas angin, kamar mandi luar','available')
on conflict (name) do nothing;

-- Promote an existing account to admin manually after first login:
-- update public.profiles set role='admin' where email='admin@kampus.ac.id';
