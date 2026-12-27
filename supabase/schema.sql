-- ============================================================================
-- Skema Database Katalog Toko Aplikasi Premium (Supabase / PostgreSQL)
-- ============================================================================
-- Cara pakai:
-- 1. Buka Supabase Dashboard -> SQL Editor -> New Query.
-- 2. Tempel seluruh isi file ini, lalu klik Run.
-- 3. Setelah membuat user admin pertama di Authentication -> Users,
--    daftarkan UUID user tersebut ke tabel public.admins (lihat bagian bawah).
-- ============================================================================

create extension if not exists pgcrypto;

-- ----------------------------------------------------------------------------
-- 1. TABEL
-- ----------------------------------------------------------------------------

-- Daftar user yang memiliki hak akses admin.
-- Tabel ini dikunci dari client (hanya bisa diubah lewat SQL Editor / Dashboard).
create table if not exists public.admins (
  user_id uuid primary key references auth.users (id) on delete cascade,
  created_at timestamptz not null default now()
);

-- Kategori produk.
create table if not exists public.categories (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(trim(name)) > 0),
  slug text not null unique check (slug ~ '^[a-z0-9]+(?:-[a-z0-9]+)*$'),
  sort_order integer not null default 0,
  created_at timestamptz not null default now()
);

-- Produk aplikasi premium.
create table if not exists public.products (
  id uuid primary key default gen_random_uuid(),
  category_id uuid references public.categories (id) on delete set null,
  name text not null check (char_length(trim(name)) > 0),
  slug text not null unique check (slug ~ '^[a-z0-9]+(?:-[a-z0-9]+)*$'),
  description text not null default '',
  terms text not null default '',
  logo_url text check (
    logo_url is null
    or logo_url ~ '^https?://'
  ),
  logo_path text,
  is_visible boolean not null default true,
  in_stock boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_products_category_id on public.products (category_id);
create index if not exists idx_products_visible_created on public.products (is_visible, created_at desc);

-- Pilihan paket per produk (relasi cascade saat produk dihapus).
create table if not exists public.packages (
  id uuid primary key default gen_random_uuid(),
  product_id uuid not null references public.products (id) on delete cascade,
  type text not null check (char_length(trim(type)) > 0),
  duration text not null check (char_length(trim(duration)) > 0),
  price integer not null check (price >= 0),
  sort_order integer not null default 0,
  created_at timestamptz not null default now()
);

create index if not exists idx_packages_product_id on public.packages (product_id, sort_order, price);

-- Pengaturan toko (single row, id = 1).
create table if not exists public.settings (
  id integer primary key default 1 check (id = 1),
  whatsapp_number text not null check (whatsapp_number ~ '^62[0-9]{7,15}$'),
  updated_at timestamptz not null default now()
);

-- ----------------------------------------------------------------------------
-- 2. TRIGGER UPDATED_AT
-- ----------------------------------------------------------------------------

create or replace function public.handle_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists trg_products_updated_at on public.products;
create trigger trg_products_updated_at
  before update on public.products
  for each row
  execute function public.handle_updated_at();

drop trigger if exists trg_settings_updated_at on public.settings;
create trigger trg_settings_updated_at
  before update on public.settings
  for each row
  execute function public.handle_updated_at();

-- ----------------------------------------------------------------------------
-- 3. FUNGSI HELPER OTORISASI ADMIN
-- ----------------------------------------------------------------------------

-- Memeriksa apakah user yang sedang login terdaftar di tabel public.admins.
create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.admins
    where user_id = auth.uid()
  );
$$;

revoke all on function public.is_admin() from public;
grant execute on function public.is_admin() to anon, authenticated;

-- ----------------------------------------------------------------------------
-- 4. ROW LEVEL SECURITY (RLS)
-- ----------------------------------------------------------------------------

alter table public.admins enable row level security;
alter table public.categories enable row level security;
alter table public.products enable row level security;
alter table public.packages enable row level security;
alter table public.settings enable row level security;

-- ---- Policy: admins ----
-- User hanya dapat membaca baris miliknya sendiri untuk verifikasi akses admin.
-- Tidak ada policy INSERT / UPDATE / DELETE, sehingga tabel admins tidak bisa
-- dimodifikasi sama sekali dari client.
drop policy if exists "admins_select_own" on public.admins;
create policy "admins_select_own"
  on public.admins
  for select
  to authenticated
  using (user_id = auth.uid());

grant select on public.admins to authenticated;
revoke insert, update, delete on public.admins from anon, authenticated;

-- ---- Policy: categories ----
drop policy if exists "categories_select_public" on public.categories;
create policy "categories_select_public"
  on public.categories
  for select
  to anon, authenticated
  using (true);

drop policy if exists "categories_insert_admin" on public.categories;
create policy "categories_insert_admin"
  on public.categories
  for insert
  to authenticated
  with check (public.is_admin());

drop policy if exists "categories_update_admin" on public.categories;
create policy "categories_update_admin"
  on public.categories
  for update
  to authenticated
  using (public.is_admin())
  with check (public.is_admin());

drop policy if exists "categories_delete_admin" on public.categories;
create policy "categories_delete_admin"
  on public.categories
  for delete
  to authenticated
  using (public.is_admin());

-- ---- Policy: products ----
-- Publik hanya boleh membaca produk dengan is_visible = true.
-- Admin dapat membaca seluruh produk termasuk yang disembunyikan.
drop policy if exists "products_select_visible_or_admin" on public.products;
create policy "products_select_visible_or_admin"
  on public.products
  for select
  to anon, authenticated
  using (is_visible = true or public.is_admin());

drop policy if exists "products_insert_admin" on public.products;
create policy "products_insert_admin"
  on public.products
  for insert
  to authenticated
  with check (public.is_admin());

drop policy if exists "products_update_admin" on public.products;
create policy "products_update_admin"
  on public.products
  for update
  to authenticated
  using (public.is_admin())
  with check (public.is_admin());

drop policy if exists "products_delete_admin" on public.products;
create policy "products_delete_admin"
  on public.products
  for delete
  to authenticated
  using (public.is_admin());

-- ---- Policy: packages ----
-- Publik hanya boleh membaca paket milik produk yang tampil (is_visible = true).
-- Paket dari produk yang disembunyikan tidak bisa diakses publik.
drop policy if exists "packages_select_visible_product_or_admin" on public.packages;
create policy "packages_select_visible_product_or_admin"
  on public.packages
  for select
  to anon, authenticated
  using (
    public.is_admin()
    or exists (
      select 1
      from public.products p
      where p.id = packages.product_id
        and p.is_visible = true
    )
  );

drop policy if exists "packages_insert_admin" on public.packages;
create policy "packages_insert_admin"
  on public.packages
  for insert
  to authenticated
  with check (public.is_admin());

drop policy if exists "packages_update_admin" on public.packages;
create policy "packages_update_admin"
  on public.packages
  for update
  to authenticated
  using (public.is_admin())
  with check (public.is_admin());

drop policy if exists "packages_delete_admin" on public.packages;
create policy "packages_delete_admin"
  on public.packages
  for delete
  to authenticated
  using (public.is_admin());

-- ---- Policy: settings ----
drop policy if exists "settings_select_public" on public.settings;
create policy "settings_select_public"
  on public.settings
  for select
  to anon, authenticated
  using (true);

drop policy if exists "settings_insert_admin" on public.settings;
create policy "settings_insert_admin"
  on public.settings
  for insert
  to authenticated
  with check (public.is_admin());

drop policy if exists "settings_update_admin" on public.settings;
create policy "settings_update_admin"
  on public.settings
  for update
  to authenticated
  using (public.is_admin())
  with check (public.is_admin());

drop policy if exists "settings_delete_admin" on public.settings;
create policy "settings_delete_admin"
  on public.settings
  for delete
  to authenticated
  using (public.is_admin());

-- ----------------------------------------------------------------------------
-- 5. DATA AWAL SETTINGS
-- ----------------------------------------------------------------------------
-- Ubah nomor WhatsApp default di bawah ini atau lewat tab Pengaturan di dashboard.
insert into public.settings (id, whatsapp_number)
values (1, '6281234567890')
on conflict (id) do nothing;

-- ----------------------------------------------------------------------------
-- 6. STORAGE BUCKET UNTUK LOGO PRODUK
-- ----------------------------------------------------------------------------
-- Bucket publik untuk baca logo (maks 2MB, hanya PNG/JPEG/WebP).
-- Hanya user admin yang bisa upload, mengganti, dan menghapus file.

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'product-logos',
  'product-logos',
  true,
  2097152,
  array['image/png', 'image/jpeg', 'image/webp']
)
on conflict (id) do update
set
  public = excluded.public,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "product_logos_select_public" on storage.objects;
create policy "product_logos_select_public"
  on storage.objects
  for select
  to anon, authenticated
  using (bucket_id = 'product-logos');

drop policy if exists "product_logos_insert_admin" on storage.objects;
create policy "product_logos_insert_admin"
  on storage.objects
  for insert
  to authenticated
  with check (
    bucket_id = 'product-logos'
    and public.is_admin()
  );

drop policy if exists "product_logos_update_admin" on storage.objects;
create policy "product_logos_update_admin"
  on storage.objects
  for update
  to authenticated
  using (
    bucket_id = 'product-logos'
    and public.is_admin()
  )
  with check (
    bucket_id = 'product-logos'
    and public.is_admin()
  );

drop policy if exists "product_logos_delete_admin" on storage.objects;
create policy "product_logos_delete_admin"
  on storage.objects
  for delete
  to authenticated
  using (
    bucket_id = 'product-logos'
    and public.is_admin()
  );

-- ----------------------------------------------------------------------------
-- 7. TABEL LAPORAN PENJUALAN (KHUSUS ADMIN)
-- ----------------------------------------------------------------------------
-- Hanya user yang terdaftar di public.admins yang dapat membaca, menambah,
-- mengubah, atau menghapus data penjualan. Publik/pembeli tidak memiliki akses.

create table if not exists public.sales (
  id uuid primary key default gen_random_uuid(),
  sale_date date not null default current_date,
  product_id uuid references public.products (id) on delete set null,
  product_name text not null check (char_length(trim(product_name)) > 0),
  package_label text not null default '',
  quantity integer not null default 1 check (quantity > 0),
  unit_price integer not null check (unit_price >= 0),
  total_price integer generated always as (quantity * unit_price) stored,
  buyer_contact text not null default '',
  payment_method text not null default '',
  notes text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_sales_date_created on public.sales (sale_date desc, created_at desc);
create index if not exists idx_sales_product_id on public.sales (product_id);

drop trigger if exists trg_sales_updated_at on public.sales;
create trigger trg_sales_updated_at
  before update on public.sales
  for each row
  execute function public.handle_updated_at();

alter table public.sales enable row level security;

revoke all on public.sales from anon;
grant select, insert, update, delete on public.sales to authenticated;

drop policy if exists "sales_select_admin" on public.sales;
create policy "sales_select_admin"
  on public.sales
  for select
  to authenticated
  using (public.is_admin());

drop policy if exists "sales_insert_admin" on public.sales;
create policy "sales_insert_admin"
  on public.sales
  for insert
  to authenticated
  with check (public.is_admin());

drop policy if exists "sales_update_admin" on public.sales;
create policy "sales_update_admin"
  on public.sales
  for update
  to authenticated
  using (public.is_admin())
  with check (public.is_admin());

drop policy if exists "sales_delete_admin" on public.sales;
create policy "sales_delete_admin"
  on public.sales
  for delete
  to authenticated
  using (public.is_admin());

-- ----------------------------------------------------------------------------
-- 8. TABEL PROMO (CARD PROMO)
-- ----------------------------------------------------------------------------
-- Kartu promo yang tampil di halaman katalog pembeli.
-- Publik hanya bisa membaca promo aktif yang belum melewati tanggal berlaku.
-- Insert / update / delete hanya diizinkan untuk admin.
-- Gambar promo disimpan di bucket 'product-logos' pada folder 'promos/'.

create table if not exists public.promos (
  id uuid primary key default gen_random_uuid(),
  title text not null check (char_length(trim(title)) > 0),
  subtitle text not null default '',
  highlight_label text not null default '',
  promo_code text not null default '',
  cta_label text not null default 'Lihat promo',
  cta_url text not null default '',
  image_url text check (image_url is null or image_url ~ '^https?://'),
  image_path text,
  is_active boolean not null default true,
  sort_order integer not null default 0,
  valid_until date,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_promos_active_order
  on public.promos (is_active, sort_order asc, created_at desc);

drop trigger if exists trg_promos_updated_at on public.promos;
create trigger trg_promos_updated_at
  before update on public.promos
  for each row
  execute function public.handle_updated_at();

alter table public.promos enable row level security;

grant select on public.promos to anon, authenticated;
grant insert, update, delete on public.promos to authenticated;

drop policy if exists "promos_select_public_or_admin" on public.promos;
create policy "promos_select_public_or_admin"
  on public.promos
  for select
  to anon, authenticated
  using (
    public.is_admin()
    or (
      is_active = true
      and (valid_until is null or valid_until >= current_date)
    )
  );

drop policy if exists "promos_insert_admin" on public.promos;
create policy "promos_insert_admin"
  on public.promos
  for insert
  to authenticated
  with check (public.is_admin());

drop policy if exists "promos_update_admin" on public.promos;
create policy "promos_update_admin"
  on public.promos
  for update
  to authenticated
  using (public.is_admin())
  with check (public.is_admin());

drop policy if exists "promos_delete_admin" on public.promos;
create policy "promos_delete_admin"
  on public.promos
  for delete
  to authenticated
  using (public.is_admin());

-- ----------------------------------------------------------------------------
-- 9. DAFTARKAN ADMIN PERTAMA (admin@gmail.com)
-- ----------------------------------------------------------------------------
-- Demi keamanan dan kompatibilitas Supabase Auth, kata sandi tidak disimpan
-- di file SQL ini. Buat user lebih dulu lewat:
--   Supabase Dashboard -> Authentication -> Users -> Add user -> Create new user
--   Email: admin@gmail.com (centang Auto Confirm User)
--
-- Setelah user tersebut dibuat, perintah di bawah ini otomatis mendaftarkannya
-- sebagai admin (aman dijalankan ulang karena memakai on conflict do nothing):

insert into public.admins (user_id)
select id
from auth.users
where lower(email) = lower('admin@gmail.com')
on conflict (user_id) do nothing;


