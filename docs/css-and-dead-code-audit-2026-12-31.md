# Audit CSS, Dead Code, dan Unused Code — 31 Desember 2026

## Snapshot yang diperiksa

- Repository: `Rversse/sim-sppg`
- Branch: `main`
- Commit dasar: `982bc74d9c9ca4044de474490057ae8a1a07d72b`
- Audit sebelumnya mencatat 294 file repository, 38 stylesheet, dan 79 file TypeScript/TSX di `src/`.

## Status hasil

Audit batch sebelumnya membersihkan selector CSS yang tidak direferensikan, memperbaiki selector malformed, dan menghapus import CSS duplikat yang telah dipastikan memiliki import pemilik. Rincian perubahan CSS tersebut tetap dicatat pada commit dan audit sebelumnya.

Pemeriksaan lanjutan pada snapshot ini memeriksa entry point, import CSS global, router, lazy loader, kebijakan role, konfigurasi TypeScript/ESLint, package scripts, workflow CI/deploy, serta dokumentasi.

### Temuan yang dapat dikonfirmasi

- `src/index.css` mengimpor stylesheet global secara eksplisit.
- `src/app/router.tsx` menggunakan seluruh page component yang didaftarkan di `lazyPages`.
- `src/app/AppLayout.tsx` menggunakan `preloadPage` untuk pemuatan halaman navigasi; helper tersebut bukan dead code.
- `tsconfig.app.json` mengaktifkan `noUnusedLocals` dan `noUnusedParameters`.
- ESLint menggunakan konfigurasi recommended TypeScript, React Hooks, dan React Refresh.
- `npm run check` adalah quality gate yang menjalankan lint, test, dan production build.
- Frontend hanya mengenali role `admin`, `operator`, `koperasi`, dan `accountant`. Role `viewer` tidak didukung oleh AuthProvider.

### Batas pembuktian

Pada pemeriksaan awal tersebut, tidak ada file TypeScript/TSX, fungsi, komponen, hook, helper, konfigurasi, atau migration yang dihapus. Pencarian teks GitHub dan pemeriksaan file satu per satu bukan pengganti analisis graph dependency dari checkout lengkap, terutama untuk pemanggilan dinamis, registrasi runtime, Edge Function, dan SQL/RPC. Pencarian teks GitHub dan pemeriksaan file satu per satu bukan pengganti analisis graph dependency dari checkout lengkap, terutama untuk pemanggilan dinamis, registrasi runtime, Edge Function, dan SQL/RPC.

Karena itu, laporan ini tidak mengklaim bahwa seluruh dead code lintas repository telah ditemukan atau bahwa seluruh file yang tampak tidak dipakai aman dihapus. Tidak ada penghapusan yang dilakukan tanpa bukti consumer nol.

## Batas perubahan

- Tidak mengubah alur transaksi, kalkulasi, saldo, mapping, role, permission, schema, migration, Edge Function, atau data produksi.
- Tidak menghapus migration historis atau snapshot database.
- Tidak melakukan upgrade dependency.
- PR #323 hanya menyinkronkan README dan catatan audit; cleanup source lanjutan dicatat pada bagian berikut.

## Validasi

Workflow CI pada pull request menjalankan `npm run check` (ESLint, unit test, TypeScript, dan production build). Status akhir validasi harus dibaca dari GitHub Actions pada commit PR; audit dokumentasi tidak menganggap pemeriksaan telah lulus sebelum status tersebut selesai.


## Cleanup source lanjutan — 31 Desember 2026

### Temuan dan perubahan yang dilakukan

- `src/pages/BankPage.tsx`: menghapus cabang Guest yang tidak dapat dicapai oleh autentikasi aplikasi saat ini. `AuthProvider` hanya menerima role `admin`, `operator`, `koperasi`, dan `accountant`; route Transaksi Bank juga memerlukan permission `bank.view`, yang hanya diberikan kepada Admin dan Operator. Tampilan rekening, kolom aksi, grup rekening, dan realtime refresh sekarang mengikuti satu jalur aktif.
- `src/features/bank/bank-service.ts`: menghapus wrapper frontend `getGuestBankOverview`; consumer satu-satunya adalah cabang Guest yang telah dihapus. RPC/migration database historis tidak diubah.
- `tests/role-policy.test.mjs`: menambahkan regresi bahwa Guest tidak memiliki permission Bank pada aplikasi.
- Menghapus aset tanpa consumer internal setelah pemeriksaan seluruh file source/stylesheet serta entry HTML:
  - `public/favicon.svg` — duplikat identik `fav.svg` di root; entry HTML menggunakan `./fav.svg`.
  - `public/icons.svg` — sprite ikon tidak memiliki referensi dari source atau entry HTML.
  - `src/features/maker-pencairan/assets/hero.png`
  - `src/features/maker-pencairan/assets/react.svg`
  - `src/features/maker-pencairan/assets/vite.svg` — ketiga aset Maker tersebut tidak direferensikan dari komponen, halaman, atau stylesheet.
- Total aset yang dihapus: **31.351 byte** sebelum kompresi.

### Batas backend

Migration historis, snapshot schema, RLS, RPC, Edge Function, dan data produksi tidak diubah. Keberadaan fungsi/policy Guest di database tidak otomatis berarti Guest adalah role frontend aktif; perubahan backend memerlukan audit dan migration tersendiri.

### Validasi yang diminta

CI PR menjalankan ESLint, test Node.js, TypeScript check, dan production build melalui `npm run check`. Hasil harus dikonfirmasi dari status workflow pada commit PR sebelum auto-merge.
