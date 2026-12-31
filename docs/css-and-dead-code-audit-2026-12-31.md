# Audit CSS, Dead Code, dan Unused Code — 31 Desember 2026

## Cakupan

Audit dilakukan pada snapshot `main` sebelum perubahan ini:

- 294 file repository secara keseluruhan.
- 38 stylesheet CSS.
- 79 file TypeScript/TSX di `src/`.
- Entry point, routing/lazy loading, import CSS, komponen Maker-Pencairan, test, README, dan dokumentasi yang relevan.

## Hasil inventaris

- Seluruh 38 stylesheet CSS terhubung ke `src/index.css`, halaman/komponen, atau entry Maker-Pencairan. Tidak ada file stylesheet utuh yang dihapus hanya berdasarkan nama atau ukuran.
- Seluruh file TS/TSX berada di jalur aplikasi atau dipakai oleh modul lain. Tidak ditemukan satu modul TS/TSX utuh yang bisa dinyatakan dead dengan bukti yang cukup.
- Konfigurasi TypeScript sudah mengaktifkan `noUnusedLocals` dan `noUnusedParameters`; ESLint juga memeriksa unused locals/imports. Pada batch ini tidak ada penghapusan fungsi transaksi atau helper TypeScript karena tidak ditemukan kandidat yang aman dan terbukti tidak dipakai.
- Nama kelas yang dirakit secara dinamis tetap dipertahankan. Contohnya varian baris rekening Bank berdasarkan `accountType`, serta helper kelas flow Dashboard.

## Perubahan yang dilakukan

### CSS dead selectors dibersihkan

Selector yang tidak direferensikan oleh TSX/JSX dan tidak termasuk jalur pembentukan kelas dinamis dihapus dari 14 stylesheet:

- `src/styles/dashboard.css`
- `src/styles/bank.css`
- `src/styles/disbursement-accounts.css`
- `src/styles/supplier.css`
- `src/styles/vehicle.css`
- `src/styles/reports.css`
- `src/styles/kitchen.css`
- `src/styles/professional-system.css`
- `src/features/maker-pencairan/styles/components.css`
- `src/features/maker-pencairan/styles/enterprise-modules.css`
- `src/features/maker-pencairan/styles/features/history.css`
- `src/features/maker-pencairan/styles/features/workspace.css`
- `src/features/maker-pencairan/styles/interaction-contract.css`
- `src/features/maker-pencairan/styles/typography.css`

Total ukuran CSS berkurang sekitar **56.501 byte** sebelum kompresi. Penghapusan dilakukan pada selector/rule yang tak punya konsumen; aturan yang masih memiliki alternatif selector hidup dipertahankan, termasuk bagian aktif pada `:is()`, `:where()`, dan `:not()`.

### Warning optimizer CSS diperbaiki

Di `src/styles/professional-system.css` ditemukan rangkaian selector lama yang terputus tanpa blok deklarasi. Rangkaian itu membuat optimizer menggabungkan `.vehicle-notification-item:hover` dengan `@media (prefers-reduced-motion: reduce)`, menghasilkan warning `Invalid dangling combinator in selector`.

Blok malformed dan duplikatnya dihapus. Aturan login dan notifikasi yang valid sudah tersedia pada stylesheet khususnya dan tetap dipertahankan.

### Import CSS duplikat di Maker-Pencairan

Empat import duplikat dari `MakerPencairanPage.tsx` dihapus karena stylesheet yang sama sudah diimpor oleh komponen pemiliknya:

- `features/history.css` oleh `App.tsx`
- `features/admin.css` oleh `AdminPanel.tsx`
- `features/date-range-picker.css` oleh `DateRangePicker.tsx`
- `skeleton.css` oleh `SkeletonRows.tsx`

Import pada komponen tetap ada; tidak ada stylesheet yang kehilangan entry pemuat.

## Yang sengaja tidak diubah

- Tidak menghapus file CSS utuh karena seluruh stylesheet memiliki jalur import.
- Tidak menghapus komponen atau modul TS/TSX tanpa bukti pemakaian nol.
- Tidak mengubah aturan bisnis, kalkulasi, transaksi, saldo, role, schema, migration, Edge Function, atau data production.
- Tidak melakukan upgrade dependency.

## Validasi

Menunggu CI pada PR ini untuk lint, test, dan production build. Warning optimizer CSS dinyatakan selesai hanya setelah log build CI tidak lagi menampilkannya.
