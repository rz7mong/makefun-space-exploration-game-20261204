# Lumen Drift

![Lumen Drift](https://make.fun/badge/best-space-exploration-game-20261204-1200.svg)
![Rank](https://make.fun/badge/best-space-exploration-game-20261204-1200/rank.svg)
![Reward](https://make.fun/badge/best-space-exploration-game-20261204-1200/reward.svg)

Game eksplorasi luar angkasa 2D top-down, canvas murni tanpa library, jalan
offline penuh di browser desktop. Entry untuk kompetisi make.fun
**best-space-exploration-game-20261204-1200** ($175, 50 tempat).

## Cerita

Kamu pilot kapal salvage **Kestrel** di sektor Lumen yang gelap. Enam
**Relik Bintang** tersebar di peta antariksa — kumpulkan keenamnya untuk menang.
Kalah bila fuel habis saat terdampar jauh dari stasiun, atau hull hancur karena
tabrakan asteroid.

## Cara main

| Kontrol | Aksi |
|---|---|
| W / ↑ | Thrust (membakar fuel) |
| A D / ← → | Putar kapal |
| S / ↓ | Rem (drift melambat) |
| E | Dock di stasiun/planet, ambil relik dekat |
| M | Peta besar sektor |
| R | Restart misi |
| Esc | Pause |
| Mouse | Scan — arahkan kursor ke planet/stasiun untuk nama & jarak |

**Keputusan inti = bahan bakar.** Setiap dorongan membakar fuel; melayang
(drift) gratis tapi lambat. Jalan pintas lewat sabuk asteroid hemat waktu tapi
berisiko hull; mampir stasiun mengisi fuel tapi memakan waktu. Salah satu
derelict menyembunyikan artefak **Ion Drive** — tanpa itu, gerbang nebula ungu
yang menyimpan Relik ke-6 tidak bisa ditembus.

## Sistem

- **Dunia deterministik** (seed `20261204`): 8 planet bernama dengan deskripsi,
  3 stasiun (refuel + repair), 2 sabuk asteroid, 6 lokasi relik, 12
  derelict/artefak — sama setiap run.
- **Log penemuan** di panel kanan: setiap penemuan menambah satu baris dengan
  jam misi, mis. `LOG 14:02 — Derelict 'Vostok-9': +40 kredit, +Ion Drive`.
- **HUD**: fuel gauge, hull bar, relik 0/6, kredit, jam misi, minimap sektor,
  kompas ke relik terdekat.
- **Audio WebAudio sintesis** (tanpa file audio): desis thrust, blip pickup,
  chime docking, alarm fuel rendah, fanfare menang / drone kalah.
- **Menang**: 6 relik terkumpul. **Kalah**: fuel 0 dan terdampar, atau hull 0.

## Menjalankan

```sh
node serve.ts
# buka http://localhost:8080
```

Tidak ada build step, tidak ada network request — semua asset inline atau file
di bawah `game/`.

## Struktur

```
game/index.html        canvas + HUD DOM
game/src/main.js       loop game, state title/play/win/lose/pause
game/src/world.js      gen dunia seeded (planet, stasiun, relik, derelict)
game/src/ship.js       fisika kapal, fuel, hull, docking
game/src/input.js      keyboard + mouse + scan
game/src/render.js     bintang, nebula, planet, kapal, asteroid, HUD, minimap
game/src/log.js        log penemuan + event
game/src/audio.js      WebAudio sintesis
game/src/ui.js         title/win/lose/pause screens, tombol restart
main.ts                hand-in: copy game/ + screenshots/ ke /output, tulis dossier.json
vendor/makefun-game.ts salinan kit make.fun (tidak diubah)
```

## Lisensi

MIT — lihat [LICENSE](LICENSE).
