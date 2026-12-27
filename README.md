# AksesApp — Katalog Toko Aplikasi Premium

Website katalog toko aplikasi premium berbasis React, TypeScript, Vite, Tailwind CSS, React Router, dan Supabase (Database, Auth, Storage).

## Fitur Utama

### Sisi Pembeli
- **Katalog (`/`)**: pencarian produk, filter kategori, grid responsif (2 kolom di HP, 4 kolom di desktop), menampilkan logo, nama, kategori, harga mulai dari (`Rp25.000`), dan status stok.
- **Detail Produk (`/produk/:slug`)**: deskripsi, pilihan paket (tipe, durasi, harga), ketentuan/garansi, dan tombol **Order via WhatsApp** yang aktif setelah paket dipilih (dan produk tersedia).
- Tanpa login/daftar. Tidak ada tautan atau petunjuk ke panel admin di sisi pembeli.

### Sisi Admin
- **Login (`/<VITE_ADMIN_PATH>`)**: menggunakan email & kata sandi via Supabase Auth tanpa fitur pendaftaran.
- **Dashboard (`/<VITE_ADMIN_PATH>/dashboard`)**:
  - Tambah, edit, dan hapus produk (dengan dialog konfirmasi).
  - Kelola beberapa paket per produk (tipe, durasi, harga, dan urutan).
  - Upload, ganti, dan hapus logo produk ke Supabase Storage (`product-logos`).
  - Toggle cepat tampil/sembunyi dan stok tersedia/habis.
  - Kelola card promo (judul, deskripsi, label singkat, kode promo yang bisa disalin, gambar banner opsional, batas tanggal berlaku, dan tujuan tombol ke WhatsApp/produk/kategori/tautan kustom).
  - Laporan penjualan (catat/edit/hapus transaksi, filter hari ini / 7 hari / bulan ini / pilih tanggal, ringkasan omzet & unit terjual, rekap per produk, ekspor CSV).
  - Kelola kategori (tambah, edit, urutan, hapus).
  - Ubah nomor WhatsApp toko (`62xxx`).
  - Logout.

---

## Panduan Setup Supabase

### 1. Buat Project Supabase
1. Buka [supabase.com](https://supabase.com) dan buat project baru.
2. Setelah project siap, buka **Project Settings → API**.
3. Catat **Project URL** dan **anon / public key**.
   > **Penting:** Jangan pernah menggunakan `service_role` key di frontend.

### 2. Jalankan Skema Database & Storage
1. Buka **SQL Editor → New Query** di dashboard Supabase.
2. Salin seluruh isi file `supabase/schema.sql`, lalu klik **Run**.
3. Perintah tersebut akan otomatis membuat:
   - Tabel `admins`, `categories`, `products`, `packages` (`on delete cascade`), `settings`, `sales` (khusus admin), dan `promos` (publik hanya membaca promo aktif yang belum kedaluwarsa).
   - Row Level Security (RLS) aktif pada **seluruh tabel**.
   - Fungsi otorisasi `public.is_admin()`.
   - Data awal nomor WhatsApp di tabel `settings`.
   - Bucket Storage publik `product-logos` (maksimal 2 MB, format PNG/JPG/WebP) dengan kebijakan upload/update/delete khusus admin.

### 3. Buat Akun Admin Pertama
Karena tidak ada fitur pendaftaran di aplikasi dan tabel `admins` dikunci dari client:
1. Buka **Authentication → Users → Add user → Create new user**.
2. Masukkan email dan kata sandi admin, lalu centang **Auto Confirm User**.
3. Buka **SQL Editor → New Query**, lalu jalankan perintah berikut (ganti email dengan email admin Anda):

```sql
insert into public.admins (user_id)
select id
from auth.users
where email = 'admin@gmail.com'
on conflict (user_id) do nothing;
```

### 4. Konfigurasi Environment Variable
Salin `.env.example` menjadi `.env`, lalu isi nilainya:

```env
VITE_SUPABASE_URL="https://YOUR_PROJECT_ID.supabase.co"
VITE_SUPABASE_ANON_KEY="YOUR_SUPABASE_ANON_KEY"

# Opsional: sesuaikan identitas toko dan alamat login admin
VITE_STORE_NAME="AksesApp"
VITE_DEFAULT_WA_NUMBER="6281234567890"
VITE_ADMIN_PATH="kelola-katalog-x9k2"
```

Ganti `VITE_ADMIN_PATH` dengan path rahasia pilihan Anda sebelum dipublikasikan. Akses login admin berada di `/<VITE_ADMIN_PATH>` dan dashboard di `/<VITE_ADMIN_PATH>/dashboard`.

### 5. Jalankan Aplikasi
```bash
npm install
npm run dev
```

Untuk build produksi:
```bash
npm run build
```

---

## Struktur Folder

```text
├── supabase/
│   └── schema.sql                # Skema PostgreSQL, RLS, trigger, dan Storage
├── src/
│   ├── config/
│   │   └── store.ts              # Konfigurasi toko dari env var
│   ├── lib/
│   │   ├── format.ts             # Format Rupiah, slug, URL WhatsApp, validasi URL
│   │   └── supabase.ts           # Inisialisasi client Supabase
│   ├── types/
│   │   └── database.ts           # Tipe TypeScript untuk tabel & form
│   ├── services/
│   │   ├── catalog.ts            # Query publik katalog & detail produk
│   │   └── admin.ts              # Auth, CRUD produk/paket/kategori, upload logo, settings
│   ├── components/
│   │   ├── admin/
│   │   │   ├── CategoriesTab.tsx
│   │   │   ├── ProductFormModal.tsx
│   │   │   ├── RequireAdmin.tsx
│   │   │   └── SettingsTab.tsx
│   │   ├── ConfigNotice.tsx
│   │   ├── ConfirmDialog.tsx
│   │   ├── Footer.tsx
│   │   ├── Header.tsx
│   │   ├── ProductCard.tsx
│   │   └── ProductLogo.tsx
│   ├── pages/
│   │   ├── admin/
│   │   │   ├── AdminDashboardPage.tsx
│   │   │   └── AdminLoginPage.tsx
│   │   ├── CatalogPage.tsx
│   │   ├── NotFoundPage.tsx
│   │   └── ProductDetailPage.tsx
│   ├── App.tsx                   # Definisi route React Router
│   ├── index.css                 # Konfigurasi Tailwind v4 & design tokens
│   └── main.tsx
└── .env.example
```

## Ringkasan Keamanan
- Row Level Security aktif pada `admins`, `categories`, `products`, `packages`, `settings`, `sales`, dan `promos`.
- Publik hanya dapat membaca produk dengan `is_visible = true` beserta paketnya, serta promo dengan `is_active = true` yang belum kedaluwarsa. Produk tersembunyi dan paketnya tidak bisa dibaca oleh publik.
- Tabel `sales` (laporan penjualan & kontak pembeli) tertutup sepenuhnya untuk publik dan hanya dapat diakses oleh user di `public.admins`.
- Operasi insert, update, dan delete (termasuk upload/hapus logo di Storage) hanya diizinkan untuk user yang `user_id`-nya terdaftar di tabel `public.admins`.
- Tabel `public.admins` tidak memiliki policy tulis dari client sehingga tidak dapat dimodifikasi lewat frontend.
- Hanya `VITE_SUPABASE_ANON_KEY` yang dipakai di frontend; `service_role` key tidak pernah digunakan di browser.
- Upload logo dibatasi pada tipe gambar aman (`PNG`, `JPG`, `WebP`) dengan batas ukuran `2 MB` di sisi client maupun bucket Supabase.
