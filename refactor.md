# Plan: Refactor + Redesign Portofolio (emirzaki.my.id)

Dokumen kerja. Tanggal: 18 Desember 2026. Cakupan: memindahkan portofolio dari Next.js ke Astro, mendesain ulang dengan arah tren 2026, dan menjadikannya basis untuk situs portofolio teman (lead UI/UX).

---

## 0. Ringkasan

- **Keputusan stack:** Astro (output statis) + React islands + Tailwind + GSAP, Strapi dan MinIO tetap dipakai.
- **Keputusan desain:** pertahankan identitas motorsport/telemetry, tapi naikkan ke gaya 2026: tipografi raksasa sebagai hero, bento grid, scroll-driven animation (CSS dulu, GSAP hanya untuk yang rumit), halaman case study per proyek, dan page transition bertema garage door.
- **Target performa:** LCP < 2,5 dtk, CLS ≈ 0, JS awal < ±100 KB, berat halaman pertama idealnya < 500 KB.
- **Estimasi:** ±45-70 jam dalam 4 fase. Fase 0 (prototipe) cuma 2-3 jam dan menentukan lanjut atau tidak.
- **Biaya tambahan:** Rp0 jika memakai VPS yang sudah ada.
- **Hasil sampingan:** layout, komponen SEO, dan sistem transisi bisa dipakai ulang untuk situs temanmu, menghemat ±10-15 jam di sana (estimasi).

---

## 1. Kondisi sekarang

Hasil pengamatan situs live (https://www.emirzaki.my.id/):

| Aspek | Kondisi |
|---|---|
| Struktur | Satu halaman, nav: Home, About, Projects, Contact |
| Section | Hero, Selected Work, Core Toolkit, About + skill matrix + pengalaman + pendidikan, Featured Projects, Get In Touch, footer |
| Visual | Tema gelap (theme color `#0A0F1A`), section bernomor (01, 02, 03.1), label uppercase, header "PORTFOLIO / REVAMP / V.04" |
| Detail khas | Loading screen dengan counter persen, logo "EZ.", badge availability, jam Jakarta live |
| Proyek | 4 kartu dengan filter kategori (All, Frontend, Fullstack, Creative): ADGI, UMB PMB, Petrotekno, SOLBUSS |
| Yang belum ada | Halaman detail case study, blog, form kontak (kontak via mailto, sosial, WhatsApp) |
| Stack | Next.js, React, TypeScript, Tailwind, Framer Motion, GSAP |
| Hosting | VPS: Strapi (CMS), MinIO (gambar), Next.js (frontend) |
| Komponen khas | `SpeedGauge.js` (tachometer SVG), `Preloader.js` (garage-door reveal) |

Masalah yang ingin diselesaikan:
1. JS awal berat untuk situs yang kontennya hampir statis.
2. Preloader dengan counter menahan konten (merugikan LCP dan kesan "load cepat").
3. Tidak ada halaman case study, padahal itu yang dicari rekruter dan klien.
4. Proses Next.js di VPS memakan RAM (±150-300 MB) yang bisa dipakai untuk hal lain.

---

## 2. Tujuan dan metrik keberhasilan

| Metrik | Target |
|---|---|
| Lighthouse mobile (Performance, SEO, Accessibility, Best Practices) | ≥ 95 untuk semua |
| LCP | < 2,5 dtk (4G, mid-range phone) |
| CLS | ≤ 0,05 |
| JS awal (gzip) | < ±100 KB |
| Berat halaman pertama | idealnya < 500 KB (patokan dari artikel Line25, bukan standar baku) |
| Kontras teks | WCAG 2.1 AA (4,5:1 normal, 3:1 besar) |
| `prefers-reduced-motion` | semua animasi non-esensial mati |
| Waktu update konten (publish di Strapi → live) | < 3 menit |

---

## 3. Riset tren 2026 dan keputusan

Sumber tren: Webflow, Line25, DesignRush, Clay, Elementor, Figma, Clutch, Colorlib (daftar di bagian Sumber). Tren tidak diadopsi buta; tiap tren dinilai terhadap tujuan "heavy animation + SEO + fast load".

| Tren 2026 | Relevansi | Keputusan |
|---|---|---|
| Efek dan gaya milik sendiri (proprietary effects) | Tinggi. Tema telemetry-mu sudah "milikmu" | **Pakai.** Pertahankan gauge, garage door, jam live, penomoran section |
| Tipografi raksasa sebagai hero (sering variable font) | Tinggi, murah di performa | **Pakai.** Hero berupa teks, bukan gambar, jadi LCP cepat |
| Bento grid | Tinggi untuk toolkit dan proyek | **Pakai.** CSS Grid, tanpa JS |
| Animasi kinetik dan scroll-driven | Tinggi | **Pakai, CSS dulu.** Animasikan hanya `transform` dan `opacity`. GSAP ScrollTrigger hanya untuk narasi kompleks |
| Dark mode sebagai keputusan desain awal | Sudah jadi identitasmu | **Pakai.** Token warna dengan kontras AA sejak awal |
| Micro-interactions (hover, fokus, copy, loading) | Tinggi | **Pakai.** Tombol "Copy Email", state fokus, hover kartu |
| Guided scrolling (progress indicator sebagai wayfinding) | Tinggi, cocok tema | **Pakai.** Progress scroll dibuat seperti tachometer/rev bar |
| Pengalaman "TL;DR" (ringkasan dulu, detail kemudian) | Tinggi | **Pakai.** Hero + "Selected Work" + 3 angka kunci sebelum detail |
| Minimalisme di copy | Sedang | **Pakai.** Teks pendek, whitespace banyak |
| Page transition halus | Tinggi (kebutuhan proyek ini) | **Pakai.** Garage-door curtain via `ClientRouter` (lihat bagian 6) |
| Tipografi responsif dengan `clamp()` | Tinggi | **Pakai.** Fluid type, hapus override breakpoint |
| Desain hemat energi dan ringan | Tinggi | **Pakai.** Sejalan dengan target performa |
| Glassmorphism 2.0, claymorphism | Rendah, tidak cocok dengan tema | Lewati |
| Brutalisme penuh | Sedang | Ambil sebagian saja (grid terlihat, label mono), bukan seluruh gaya |
| 3D/WebGL penuh (ala portofolio 3D) | Bagus untuk kesan, mahal di performa | **Tunda.** Kalau mau, satu elemen 3D kecil dimuat lazy, bukan fondasi situs |

Catatan kehati-hatian:
- Artikel Line25 menyebut CSS Scroll-driven Animations didukung di Chrome, Edge, Firefox, dan Safari. Cek caniuse sebelum bergantung padanya, dan siapkan fallback (animasi mati atau Intersection Observer).
- Banyak daftar tren tahun ini (termasuk DesignRush) menekankan struktur yang ramah AI (HTML semantik, data terstruktur) bersama performa. Ini sejalan dengan rencana SEO di bagian 8.

---

## 4. Referensi visual (Awwwards 2026, kategori Portfolio)

Dari daftar kategori Portfolio di Awwwards (label "Portfolio Honors"):

| Situs | Catatan di listing |
|---|---|
| Pacôme Pertant Portfolio | Portfolio Honors Mei 2026, Site of the Day 9 Jun 2026 |
| Adcker | Portfolio Honors Apr 2026, Site of the Day 1 Mei 2026 |
| MERSI | Portfolio Honors Mar 2026, Site of the Day 10 Apr 2026 |
| Gavin Schneider Productions | Portfolio Honors Feb 2026, Site of the Day 4 Mar 2026 |
| Bruno's Portfolio (Bruno Simon) | Portfolio Honors Des 2025, Site of the Month Jan 2026 |

Awwwards juga punya filter berguna: "Portfolio Websites", "Transitions", "Gsap", "Microinteractions", "Typography", "Storytelling".

**Catatan jujur:** daftar di atas diambil dari listing, saya belum membedah masing-masing situs. Langkah berikutnya: buka 5 situs itu, lalu catat per situs (1) gaya hero, (2) pola grid proyek, (3) gaya transisi, (4) bobot halaman. Ambil pola, bukan salinan. Jangan menjiplak layout atau efek khas satu situs.

Template catatan:

```
Situs:
Hero (tipografi/gambar/3D):
Grid proyek:
Transisi antar halaman:
Yang bikin terasa premium:
Biaya performa (perkiraan):
Yang ingin diambil / yang tidak:
```

---

## 5. Konsep redesign: "Telemetry 2.0"

Prinsip: situs terasa seperti dashboard mobil balap yang tenang, bukan ramai. Semua elemen telemetry punya fungsi (navigasi, status, progres), bukan dekorasi.

### 5.1 Struktur halaman

| # | Section | Isi | Catatan teknis |
|---|---|---|---|
| 00 | Telemetry strip (sticky) | Jam Jakarta live, badge availability, progress scroll seperti rev bar | Progress pakai CSS scroll timeline, jam = island kecil |
| 01 | Hero | Headline raksasa (variable font, `clamp()`), 1 kalimat peran, CTA ganda (lihat karya, copy email) | Teks murni, tanpa gambar, jadi elemen LCP |
| 02 | Selected Work | Bento grid 4 kartu, tiap kartu ke halaman case study | Kartu: judul, kategori, tahun, 1 baris hasil |
| 03 | Toolkit | Bento "dashboard": Frontend, Backend, Infra, Tools | `SpeedGauge` dipakai sebagai visual keahlian utama, lazy (`client:visible`) |
| 04 | About (TL;DR) | 3 angka kunci + bio singkat + foto | Detail pengalaman di bawah |
| 05 | Experience & Education | Timeline | Statis, reveal CSS |
| 06 | Contact | Copy email, WhatsApp, mailto, sosial | Form kontak opsional di fase berikutnya |
| Footer | Sitemap kecil, tahun, status | |

Halaman tambahan: `/work` (daftar + filter), `/work/[slug]` (case study), `404`.

### 5.2 Template case study (`/work/[slug]`)
1. Hero: judul, peran, tahun, stack.
2. TL;DR: masalah → solusi → hasil dalam 3 baris.
3. Blok konten dari Strapi (teks, gambar, kutipan, metrik, galeri).
4. Detail teknis: arsitektur, tantangan, keputusan.
5. Proyek berikutnya / sebelumnya.

### 5.3 Sistem visual

Token awal (`src/styles/tokens.css`), sesuaikan setelah eksplorasi di Figma:

```css
:root {
  /* warna: basis gelap + sistem aksen, bukan satu aksen */
  --bg: #0a0f1a;            /* sudah dipakai situs saat ini */
  --surface: #111827;
  --surface-2: #182033;
  --text: #e6eaf2;
  --text-muted: #9aa6bd;     /* cek kontras >= 4.5:1 di atas --bg */
  --accent-speed: #ff4d2e;   /* merah balap, untuk CTA dan redline */
  --accent-data: #2ee6a6;    /* hijau telemetry, untuk status */
  --accent-warn: #ffc233;
  --line: #243049;

  /* tipografi fluid */
  --fs-hero: clamp(2.75rem, 1.2rem + 7vw, 8rem);
  --fs-h2: clamp(1.75rem, 1rem + 2.5vw, 3.5rem);
  --fs-body: clamp(1rem, 0.95rem + 0.25vw, 1.125rem);

  /* ritme */
  --space: clamp(1rem, 0.5rem + 2vw, 2rem);
  --radius: 14px;
  --ease: cubic-bezier(.2,.8,.2,1);
}
@media (prefers-reduced-motion: reduce) { * { animation: none !important; transition: none !important; } }
```

Tipografi: satu keluarga variable font untuk display dan satu untuk teks/mono. Contoh yang disebut di artikel tren: Fraunces, Cabinet Grotesk, Clash Display, Inter. **Cek lisensi tiap font dan self-host**, lalu subset dan preload maksimal dua file.

### 5.4 Motion

| Elemen | Teknik |
|---|---|
| Hero (LCP) | CSS saja, muncul tanpa menunggu JS |
| Reveal section | CSS scroll-driven atau Intersection Observer; atribut `data-reveal` |
| Progress rev bar | `animation-timeline: scroll(root)` |
| Gauge | SVG, animasi dipicu saat terlihat |
| Page transition | Garage-door curtain (GSAP) memakai `ClientRouter` |
| Hover/fokus | CSS transition pada `transform`/`opacity` |

Contoh progress rev bar tanpa JS:

```css
.rev-bar { transform-origin: left; animation: rev linear both; animation-timeline: scroll(root); }
@keyframes rev { from { transform: scaleX(0); } to { transform: scaleX(1); } }
@supports not (animation-timeline: scroll()) { .rev-bar { display: none; } }
```

### 5.5 Preloader: diubah, bukan dibuang
- Hanya tampil di **kunjungan pertama per sesi** (`sessionStorage`).
- Maksimal ±1,2 dtk, tanpa counter palsu; counter hanya jika menunggu aset nyata.
- HTML konten sudah ada di bawahnya, jadi SEO dan crawler tidak terblokir.
- Animasi garage door dipakai ulang sebagai **page transition** antar halaman, jadi identitasnya tetap.

---

## 6. Arsitektur teknis

### 6.1 Peta migrasi

| Sekarang (Next.js) | Di Astro |
|---|---|
| App Router, `layout`, `page` | `src/layouts`, `src/pages` |
| Fetch Strapi di server component | Fetch di frontmatter `.astro` saat build (memoized) |
| `next/image` | `astro:assets` `<Image>` (dioptimasi saat build) |
| `next/link` | `<a>`; navigasi diambil alih `ClientRouter` |
| Tailwind | Tetap (plugin Vite Tailwind) |
| `SpeedGauge.js`, `Preloader.js` | Island React (`client:visible` / `client:load`) |
| Framer Motion | Hanya di island yang memerlukannya (gunakan `LazyMotion`) |
| GSAP | Satu modul global, inisialisasi ulang di `astro:page-load` |
| ISR / revalidate | Webhook Strapi → rebuild |

### 6.2 Struktur repo

```
portfolio/
├─ src/
│  ├─ layouts/Layout.astro        # SEO, ClientRouter, curtain
│  ├─ pages/
│  │  ├─ index.astro
│  │  ├─ work/index.astro
│  │  ├─ work/[slug].astro
│  │  ├─ 404.astro
│  │  └─ robots.txt.ts
│  ├─ components/                 # .astro statis
│  ├─ islands/                    # .tsx: SpeedGauge, Clock, CopyEmail
│  ├─ lib/strapi.ts               # klien bertipe + cache build
│  ├─ scripts/transitions.ts      # curtain + init animasi per halaman
│  └─ styles/{tokens,global}.css
├─ public/fonts/
└─ astro.config.mjs
```

### 6.3 Page transition (garage door)
- `ClientRouter` di layout, `fallback="swap"`.
- Bungkus `event.loader` di `astro:before-preparation` untuk menutup "pintu" sambil halaman berikutnya dimuat; buka kembali di `astro:page-load`.
- Inisialisasi animasi per halaman lewat atribut `data-reveal` di satu modul global (hindari listener per halaman yang menumpuk); bersihkan dengan `gsap.context().revert()` di `astro:before-swap`.
- Hormati `prefers-reduced-motion` secara manual untuk bagian GSAP (router mematikan animasi view transition-nya sendiri).
- Elemen persist (curtain) tidak boleh memuat konten yang berubah per halaman.

### 6.4 Konten Strapi

| Tipe | Field utama |
|---|---|
| `project` | judul, slug, tahun, kategori, ringkasan (TL;DR), peran, stack, cover, galeri, `blocks` (dynamic zone: teks, gambar, kutipan, metrik) |
| `profile` (single) | bio, foto, angka kunci, sosial |
| `experience` (komponen berulang) | peran, perusahaan, mulai, selesai, deskripsi |
| `education` / `award` | judul, institusi/penyelenggara, tahun |
| `site-setting` (single) | judul situs, deskripsi SEO, gambar OG default, email, WhatsApp |

Gunakan API token read-only untuk build (jangan membuka endpoint publik tanpa perlu).

### 6.5 Hosting dan deploy

| Opsi | Cara | Catatan |
|---|---|---|
| **A. Statis di VPS (Nginx)** | CI build (GitHub Actions) → rsync ke VPS | Tanpa proses Node; hemat ±150-300 MB RAM; kontrol penuh |
| B. Vercel Hobby | Build di Vercel | Praktis; pakai untuk situs pribadi non-komersial dan baca Terms-nya |

Alur update konten: publish di Strapi → webhook → CI (atau Vercel deploy hook) → situs baru live dalam ±1-3 menit. Gambar tetap dari MinIO atau volume lokal; di Astro dioptimasi saat build.

---

## 7. Fase dan estimasi jam

Estimasi kasar, belum divalidasi dengan kodenya.

| Fase | Isi | Jam |
|---|---|---|
| **0. Spike** | Halaman home + 1 case study + 1 transisi + fetch Strapi; ukur Lighthouse, uji Safari/Firefox | 2-3 |
| **1. Refactor 1:1** | Pindahkan konten dan komponen ke Astro tanpa mengubah desain, siapkan CI deploy | 10-16 |
| **2. Redesign** | Eksplorasi di Figma (±6-10 jam), token, hero, bento, case study template, transisi garage door | 25-40 |
| **3. Polish** | Performa, a11y, SEO/OG, QA lintas browser dan perangkat | 6-10 |
| **Total** | | **±45-70** |

Gate keputusan:
- Setelah Fase 0: lanjut Astro hanya jika Lighthouse mobile ≥ 95 dan transisi terasa mulus di Safari dan Firefox.
- Setelah Fase 1: situs live dengan desain lama (rilis aman), baru mulai Fase 2.

---

## 8. SEO dan keterbacaan oleh mesin

- Judul dan deskripsi unik per halaman, `canonical`, OG image per proyek.
- `sitemap.xml` (`@astrojs/sitemap`) dan `robots.txt` yang menunjuk ke sitemap.
- Data terstruktur JSON-LD: `Person`, `WebSite`, dan `CreativeWork` per case study.
- Heading semantik berurutan (satu `h1` per halaman), `alt` bermakna, landmark (`header`, `main`, `nav`, `footer`).
- Konten penting selalu ada di HTML awal (tidak bergantung JS), supaya mudah dibaca crawler dan ringkasan berbasis AI.

---

## 9. Performa dan aksesibilitas (checklist)

Performa:
- [ ] Hero berupa teks, tanpa gambar, tanpa menunggu JS.
- [ ] Hanya `transform` dan `opacity` yang dianimasikan.
- [ ] Gambar WebP/AVIF, `width`/`height` eksplisit, `loading="lazy"` kecuali gambar LCP.
- [ ] Font self-host, subset, preload ≤ 2 file, `font-display: swap`.
- [ ] Island hanya untuk yang interaktif; `client:visible` sebagai default.
- [ ] Tidak ada autoplay video di atas lipatan.
- [ ] Smooth-scroll library (mis. Lenis) hanya jika desain benar-benar membutuhkan.

Aksesibilitas:
- [ ] Kontras AA untuk semua token warna (cek `--text-muted` di atas `--bg`).
- [ ] Fokus terlihat jelas di semua elemen interaktif.
- [ ] `prefers-reduced-motion` ditangani untuk CSS dan GSAP.
- [ ] Skip link ke konten utama.
- [ ] Tombol "Copy Email" mengumumkan status ("Tersalin") ke pembaca layar.

---

## 10. Risiko dan keputusan terbuka

| Risiko / pertanyaan | Mitigasi / keputusan |
|---|---|
| Repo belum bisa saya akses (GitHub belum terhubung) | Hubungkan GitHub, upload zip, atau tempel file kunci; estimasi jam di atas bisa berubah setelah kode terlihat |
| Safari/Firefox berperilaku beda untuk transisi dan scroll-driven animation | Uji di Fase 0; sediakan `fallback="swap"` dan fallback CSS |
| Redesign melebar tanpa batas | Rilis setelah Fase 1, lalu redesign bertahap |
| Preloader versi baru masih terasa lambat | Ukur; jika perlu, hanya animasi garage door tanpa counter |
| Elemen 3D | Tunda sampai Fase 3, lazy, satu elemen saja |
| Hosting: statis di VPS atau Vercel? | Pilih sebelum Fase 1 |
| Tentukan bahasa konten (ID/EN/dua-duanya) | Putuskan sebelum modeling Strapi |

---

## 11. Dipakai ulang untuk situs teman (lead UI/UX)

Dari proyek ini langsung bisa dipakai ulang:
- Layout + komponen SEO (meta, OG, JSON-LD, sitemap, robots).
- Sistem transisi (curtain/view transition) dan modul `data-reveal`.
- Klien Strapi bertipe + skema `project` dengan dynamic zone.
- Pipeline deploy (CI → VPS atau Vercel).

Yang berbeda: desain dari Figma milik temannya, token warna dan tipografi sendiri, dan lingkup halaman (lihat plan terpisah: skenario A ±35-50 jam, skenario B ±70-100 jam sebelum penghematan dari basis ini).

---

## 12. Langkah berikutnya

- [ ] Hubungkan GitHub / upload repo portofolio.
- [ ] Buka 5 referensi Awwwards dan isi template catatan (bagian 4).
- [ ] Putuskan hosting (Nginx statis vs Vercel) dan bahasa konten.
- [ ] Jalankan Fase 0 (spike 2-3 jam) dan ukur hasilnya.
- [ ] Jika lolos gate: Fase 1, rilis, lalu Fase 2.

---

## Sumber

Tren desain 2026:
- Webflow, "8 web design trends to watch in 2026": https://webflow.com/blog/web-design-trends-2026
- Line25, "Web Design Trends 2026: The Definitive Guide": https://line25.com/articles/web-design-trends-2026/
- DesignRush, "17 Web Design Trends for 2026": https://www.designrush.com/trends/web-design-trends
- Figma, "Top Web design trends for 2026": https://www.figma.com/resource-library/web-design-trends/
- Clay, "Top 10 Transformative Web Design Trends for 2026": https://clay.global/blog/web-design-guide/web-design-trends
- Elementor, "Web design trends 2026": https://elementor.com/blog/web-design-trends-2026/
- Clutch, "Web Design Trends Shaping the Future of High-Converting Websites": https://clutch.co/resources/web-design-trends-high-converting-websites
- Colorlib, "19 Best Portfolio Design Trends (In 2026)": https://colorlib.com/wp/portfolio-design-trends/

Referensi situs:
- Awwwards, kategori Portfolio: https://www.awwwards.com/websites/winner_category_portfolio/
- Awwwards, Transitions: https://www.awwwards.com/inspiration_search/transitions/
- Awwwards, GSAP: https://www.awwwards.com/inspiration_search/gsap/

Teknis:
- Astro, View Transitions: https://docs.astro.build/en/guides/view-transitions/
- Situs saat ini: https://www.emirzaki.my.id/