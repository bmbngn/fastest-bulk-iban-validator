# Bulk IBAN Validator

[![make.fun · u-bryanphan-fastest-bulk-iban-checksum-validator-in-689658c9](https://make.fun/badge/u-bryanphan-fastest-bulk-iban-checksum-validator-in-689658c9.svg)](https://make.fun/bounty/u-bryanphan-fastest-bulk-iban-checksum-validator-in-689658c9?utm_source=github&utm_medium=readme&utm_campaign=u-bryanphan-fastest-bulk-iban-checksum-validator-in-689658c9)
[![rank](https://make.fun/badge/u-bryanphan-fastest-bulk-iban-checksum-validator-in-689658c9/bmbngn/fastest-bulk-iban-validator/rank.svg)](https://make.fun/bounty/u-bryanphan-fastest-bulk-iban-checksum-validator-in-689658c9/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=u-bryanphan-fastest-bulk-iban-checksum-validator-in-689658c9)
[![reward](https://make.fun/badge/u-bryanphan-fastest-bulk-iban-checksum-validator-in-689658c9/bmbngn/fastest-bulk-iban-validator/reward.svg)](https://make.fun/bounty/u-bryanphan-fastest-bulk-iban-checksum-validator-in-689658c9?utm_source=github&utm_medium=readme&utm_campaign=u-bryanphan-fastest-bulk-iban-checksum-validator-in-689658c9)

Validator checksum IBAN bulk yang dirancang untuk kecepatan maksimum: ribuan IBAN divalidasi dalam satu lintasan (one-pass) tanpa alokasi string perantara, memakai tabel byte (byte-table) untuk memetakan setiap karakter langsung ke nilai numeriknya dan mengakumulasi sisa mod-97 secara malas (lazy reduction) agar operasi pembagian mahal sesedikit mungkin. Implementasi intinya ada di `main.mjs`, sedangkan `main.ts` adalah entry point tipis yang menjalankannya dengan Node. Pendekatan ini menghindari regex, pemotongan string, dan konversi BigInt yang biasanya menjadi bottleneck pada validator IBAN konvensional.

## Desain

- **One-pass byte-table**: setiap byte IBAN diterjemahkan lewat tabel lookup 256 entri — digit `0`–`9` menjadi nilai 0–9 dan huruf `A`–`Z` menjadi 10–35 — sehingga tidak ada cabang per karakter maupun pemanggilan `charCodeAt` berulang yang mahal.
- **Lazy mod-97**: sisa checksum hanya direduksi modulo 97 ketika akumulator mendekati batas aman integer, bukan pada setiap digit, sehingga jumlah operasi `%` turun drastis pada input bulk yang panjang.
- **Tanpa alokasi per IBAN**: tidak ada string hasil rotasi (empat karakter pertama dipindah ke akhir secara logis lewat urutan pembacaan, bukan disalin), tidak ada array sementara, dan tidak ada objek hasil per baris — cocok untuk memproses daftar IBAN dalam jumlah besar dengan tekanan GC minimal.
- **Validasi struktural terpadu**: panjang per negara dan posisi karakter diperiksa dalam lintasan yang sama dengan checksum, jadi IBAN yang jelas-jelas tidak valid ditolak lebih awal sebelum kerja mod-97 yang tidak perlu.

## Cara menjalankan

Entry point-nya adalah `main.ts`, yang mengimpor implementasi di `main.mjs` dan menjalankannya dengan Node:

```bash
node main.ts
```

Tidak ada dependensi eksternal yang perlu diinstal; cukup Node versi modern yang mendukung modul ES (`main.mjs`). Untuk memakai validatornya dari kode lain, impor fungsi yang diekspor `main.mjs` dan berikan daftar IBAN yang ingin divalidasi — hasilnya menunjukkan IBAN mana saja yang lolos checksum mod-97 beserta pemeriksaan strukturalnya.
