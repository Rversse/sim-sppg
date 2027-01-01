# Audit migration OPS Harian Arutala dan salary mapping

Tanggal audit: 1 Januari 2027  
Project Supabase: `odtrmvghellmcefdwzfx`  
Repository utama: `Rversse/sim-sppg`  
Repository historis: `Rversse/maker-pencairan`  
Snapshot `main`: `57697d2311c002ecc70f9f72bfc5ca19bac2c1da`

## Migration produksi-only tanpa source SQL

Metadata produksi mencatat tiga migration yang belum mempunyai file source
SQL yang dapat diverifikasi di kedua repository:

| Version produksi | Name produksi | Hasil pencarian source |
|---|---|---|
| `20261102031024` | `support_accountant_and_nutritionist_salary_mappings` | Tidak ditemukan file exact atau commit path pada SIM-SPPG maupun Maker-Pencairan. |
| `20261102071532` | `route_ops_harian_arutala_to_neutral_ops` | Tidak ditemukan file exact atau commit path pada SIM-SPPG maupun Maker-Pencairan. |
| `20261102071602` | `verify_ops_harian_arutala_source_identity` | Tidak ditemukan file exact atau commit path pada SIM-SPPG maupun Maker-Pencairan. |

## Dua migration lanjutan salary mapping yang source-nya tersedia

Dua checkpoint SQL setelah migration pembuka telah ditemukan pada repository
utama dan cocok dengan metadata produksi:

| Version produksi | Name produksi | File lokal | Commit sumber (UTC) | Blob SHA |
|---|---|---|---|---|
| `20261102040004` | `route_ops_harian_salary_notes_to_salary_mappings` | `supabase/migrations/20261102040004_route_ops_harian_salary_notes_to_salary_mappings.sql` | `316ca8e2b817efab71294ae3be1294167ecbd2ba` · 04:00:33 | `99f4e0711e0357d6e200aea532c1e702feb88c24` |
| `20261102040023` | `label_nutritionist_ops_harian_destination` | `supabase/migrations/20261102040023_label_nutritionist_ops_harian_destination.sql` | `b35f73c5b7061517e276b2b83414daa5a4a08350` · 04:00:35 | `60df1aa69c398f62d764106ba5e39768666ad714` |

Source pertama memperluas resolusi jenis rule untuk catatan OPS Harian yang
telah diverifikasi: `Gaji Pengawas Keuangan` diarahkan ke `gaji_akuntan`,
dan `Gaji Pengawas Gizi` ke `gaji_ahli_gizi`. Source kedua mengubah fallback
label tujuan agar tipe `gaji_ahli_gizi` menghasilkan label `Pengawas Gizi
[nama dapur]`, sementara fallback lainnya memakai label Akuntan.

Commit aplikasi yang mendahului dua migration tersebut:

- `a1764a1c4585535c27c015215832822f9c6ebeeb`, 2 November 2026 03:05:17 UTC:
  menambahkan tipe rule Gaji Akuntan dan Gaji Ahli Gizi pada UI Data Rekening.
- `60fab61f18afefc34ddc7c7481d0d18b05938472`, 2 November 2026 03:59:42 UTC:
  mengarahkan catatan OPS Harian yang sesuai ke mapping gaji Akuntan/Ahli Gizi.

Commit aplikasi tersebut membantu menjelaskan konteks pemakaian, tetapi
bukan source SQL untuk `support_accountant_and_nutritionist_salary_mappings`.

## Kondisi produksi saat audit

### Rule type dan data mapping salary

Constraint `kitchen_operational_account_rules_rule_type_check` saat ini
mengizinkan `gaji_akuntan` dan `gaji_ahli_gizi`.

Pemeriksaan agregat produksi menunjukkan:

| Rule type | Row aktif | Dapur |
|---|---:|---:|
| `gaji_akuntan` | 9 | 9 |
| `gaji_ahli_gizi` | 9 | 9 |
| `gaji_relawan` | 10 | 10 |
| `ops_harian` | 10 | 10 |

Fungsi produksi `import_maker_transactions` saat ini memuat resolusi untuk
`gaji_akuntan` dan `gaji_ahli_gizi`. Kehadiran constraint, data mapping,
dan branch function tersebut membuktikan kondisi aktif, tetapi tidak
mengungkap SQL migration pembukanya.

### Routing OPS Harian Arutala

Function `import_maker_transactions` produksi mempunyai flag internal
`v_ops_harian_arutala`. Saat jalur khusus ini dipakai, function memeriksa
bahwa rekening Koperasi Arutala merupakan rekening netral yang dimapping
untuk dapur terpilih dan identitas penerima/sumber cocok dengan Koperasi
Arutala serta rekening mapping-nya. Jalur ini dikecualikan dari validasi
OPS Harian biasa, tetapi tetap mewajibkan identitas source yang cocok.

Pemeriksaan data mapping BNI Koperasi Arutala menghasilkan:

| Jenis mapping | Baris | Dapur |
|---|---:|---:|
| Flow `neutral` | 9 | 9 |
| Flow `income` | 9 | 9 |
| Total | 18 | 9 |

Commit aplikasi `ae800ba74e543cd46ba4d2f6e3fa7bed3726d872` (2 November 2026
07:15:09 UTC) mengubah `src/pages/MakerImportPage.tsx` untuk merutekan OPS
Harian Arutala melalui mapping neutral. Commit ini bukan source SQL bagi dua
migration produksi pada 07:15:32 dan 07:16:02.

## Batas atribusi dan keputusan

1. Tiga migration produksi-only di tabel awal tetap berstatus
   **source SQL belum ditemukan**.
2. Dua migration lanjutan salary mapping tetap dipertahankan sebagai source
   lokal yang cocok dengan production history.
3. Data mapping dan definisi function produksi hanya digunakan sebagai bukti
   kondisi akhir; tidak digunakan untuk membangun SQL pengganti.
4. Jangan mengganti filename/version, menyatukan tiga gap ke salah satu
   checkpoint, menjalankan `migration repair`, atau menggunakan
   `supabase db push` untuk menyamakan history.

Ketiga nama produksi-only tetap termasuk dalam hitungan 52 migration produksi
yang belum terpetakan setelah normalisasi nama.

Audit ini dilakukan secara read-only. Tidak ada schema, data, function,
privilege, atau migration history produksi yang diubah.
