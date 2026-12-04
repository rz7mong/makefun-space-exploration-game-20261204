# Lumen Drift

[![Kompetisi](https://img.shields.io/badge/make.fun-best--space--exploration--game--20261204--1200-7df9ff?style=for-the-badge)](https://make.fun/bounty/best-space-exploration-game-20261204-1200)
[![Hadiah](https://img.shields.io/badge/hadiah-%24175-ffd166?style=for-the-badge)](https://make.fun/bounty/best-space-exploration-game-20261204-1200)
[![Deadline](https://img.shields.io/badge/deadline-7%20Des%202026%2019%3A00%20WIB-ff6b5e?style=for-the-badge)](https://make.fun/bounty/best-space-exploration-game-20261204-1200)

Game eksplorasi luar angkasa 2D top-down, canvas murni tanpa library, jalan
offline penuh di browser desktop. Kamu pilot kapal salvage **Kestrel** di
Sektor Lumen yang gelap. Enam **Relik Bintang** tersebar di peta antariksa —
kumpulkan semuanya untuk menang.

## Keputusan inti: bahan bakar

Setiap dorongan (thrust) membakar fuel; melayang (drift) gratis tapi lambat.
Rute adalah keputusan: jalan pintas lewat sabuk asteroid hemat waktu tapi
berisiko hull; mampir stasiun mengisi fuel tapi memakan waktu. Penemuan
mengubah langkah berikutnya: artefak tertentu memberi drive hemat bahan
bakar, peta sektor baru terbuka setelah relik ditemukan.

## Dunia

Satu sektor besar dengan seed tetap (`20261204`) — dunia sama setiap run:

- **8 planet** bernama, masing-masing dengan warna, permukaan prosedural
  (kawah, lautan, garis awan, lava), dan satu kalimat deskripsi
- **3 stasiun** (refuel + repair): Meridian, Halcyon, Vostok
- **2 sabuk asteroid** yang berbahaya bagi hull
- **6 lokasi Relik Bintang** — satu di antaranya berada di balik gerbang
  nebula dan butuh artefak Ion Drive
- **12 derelict/artefak** untuk di-scan dan di-salvage demi kredit

## Kontrol

| Tombol | Aksi |
| --- | --- |
| W / ↑ | Dorong (membakar fuel) |
| A D / ← → | Putar kapal |
| S / ↓ | Rem |
| E | Dock di stasiun (refuel + repair) |
| Mouse | Scan — hover planet menampilkan nama & jarak |
| M | Peta besar sektor |
| R | Restart misi |
| Esc | Jeda |
| Enter | Mulai dari layar judul |

## Cara main

Buka `game/index.html` lewat server statis apa pun (misalnya
`npx serve game` atau `python3 -m http.server` di dalam folder `game/`),
lalu tekan **Enter** untuk terbang. Tidak ada network request sama sekali:
semua asset ada di bawah `game/`.

## Struktur source

- `game/index.html` — canvas + HUD DOM minimal
- `game/src/main.js` — loop game, state machine (title/play/pause/win/lose)
- `game/src/world.js` — dunia seeded deterministik (mulberry32)
- `game/src/ship.js` — fisika Kestrel: thrust, drift, fuel, hull, docking
- `game/src/input.js` — keyboard + mouse scan
- `game/src/render.js` — bintang parallax, nebula, planet, kapal, HUD, minimap

## Lisensi

MIT — lihat [LICENSE](LICENSE).
