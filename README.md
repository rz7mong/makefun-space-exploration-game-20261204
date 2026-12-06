# Lumen Drift

[![Lumen Drift — best space exploration game](https://make.fun/badge/best-space-exploration-game-20261204-1200.svg)](https://make.fun/c/best-space-exploration-game-20261204-1200)
[![Rank](https://make.fun/badge/best-space-exploration-game-20261204-1200/rz7mong/makefun-space-exploration-game-20261204/rank.svg)](https://make.fun/c/best-space-exploration-game-20261204-1200)
[![Reward](https://make.fun/badge/best-space-exploration-game-20261204-1200/rz7mong/makefun-space-exploration-game-20261204/reward.svg)](https://make.fun/c/best-space-exploration-game-20261204-1200)

Game eksplorasi luar angkasa 2D top-down untuk kompetisi
[best space exploration game](https://make.fun/c/best-space-exploration-game-20261204-1200)
di make.fun. Kamu pilot kapal salvage **Kestrel** di sektor Lumen yang gelap:
kumpulkan **6 Relik Bintang** yang tersebar di antara planet, sabuk asteroid,
dan gerbang nebula — sebelum fuel habis atau lambung hancur.

## Keputusan inti: bahan bakar

Setiap dorongan (thrust) membakar fuel; melayang (drift) gratis tapi lambat.
Jalan pintas lewat sabuk asteroid hemat waktu tapi berisiko hull.
Mampir stasiun mengisi fuel tapi memakan waktu. Penemuan mengubah langkah
berikutnya: artefak **Ion Drive** dari derelict `Vostok-9` membuat thrust hemat
fuel dan membuka Gerbang Nebula, tempat relik keenam tersembunyi.

## Cara main

| Kontrol | Aksi |
| --- | --- |
| W / ↑ | Thrust (membakar fuel) |
| A D / ← → | Belok |
| S / ↓ | Rem |
| E | Dock di stasiun / singgah di planet / salvage derelict |
| Mouse | Scan — hover planet/stasiun/relik untuk nama + jarak |
| M | Peta besar sektor Lumen |
| R | Restart misi |
| Esc | Jeda / lanjutkan |

**Menang:** kumpulkan 6 Relik Bintang.
**Kalah:** fuel 0 saat terdampar jauh dari stasiun, atau hull 0 karena tabrakan.

## Sistem yang ada di game

- **Dunia seeded** (seed `20261204`, sama setiap run): 8 planet bernama dengan
  permukaan prosedural (kawah/lautan/garis awan), 3 stasiun, 2 sabuk asteroid
  (80 asteroid yang mengorbit), 6 relik, 12 derelict, dan Gerbang Nebula.
- **Log penemuan** di panel kanan: setiap planet, derelict, docking, dan relik
  menambah satu baris berstempel jam misi.
- **HUD lengkap:** gauge fuel, bar hull, relik 0/6, kredit, jam misi, minimap
  sektor, dan kompas ke relik terdekat.
- **Audio WebAudio sintesis** (tanpa file audio): desis thrust, blip pickup,
  chime docking, alarm fuel rendah, fanfare menang, drone kalah.
- **Visual prosedural:** bintang parallax 3 lapis, nebula ungu + teal,
  planet dengan atmosfer glow, kapal siluet khas dengan lampu navigasi.

## Jalankan lokal

```sh
node serve.ts
# buka http://localhost:8080 di browser desktop
```

Game berjalan penuh offline dari file statis — tanpa network request,
tanpa CDN, tanpa font eksternal.

## Penyerahan (hand-in)

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

`main.ts` menyalin `game/` + `screenshots/` ke direktori output dan menulis
`dossier.json` lewat `buildDossier` dari `vendor/makefun-game.ts`.

## Struktur source

- `game/index.html` — canvas + HUD DOM
- `game/src/main.js` — loop game, state title/play/win/lose/pause
- `game/src/world.js` — gen dunia seeded (planet, stasiun, asteroid, relik, derelict)
- `game/src/ship.js` — fisika kapal, fuel, hull, docking
- `game/src/input.js` — keyboard + mouse + scan
- `game/src/render.js` — bintang, nebula, planet, kapal, asteroid, HUD, minimap
- `game/src/log.js` — log penemuan + jam misi
- `game/src/audio.js` — WebAudio sintesis
- `game/src/ui.js` — layar title/win/lose/pause, tombol restart
- `main.ts` — program penyerahan (Node 22 stdlib)
- `vendor/makefun-game.ts` — salinan kit make.fun (tidak diubah)

## Lisensi

MIT — lihat [LICENSE](LICENSE).
