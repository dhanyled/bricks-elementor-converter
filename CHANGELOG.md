# Changelog

Semua perubahan penting pada proyek **Elementor to Bricks Converter** didokumentasikan di file ini.

Format changelog ini mengacu pada [Keep a Changelog](https://keepachangelog.com/id/1.0.0/) dan mematuhi [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

---

## [2.1.0] - 2026-08-27

**Dibuat oleh:** [@leddhany](https://t.me/leddhany) ([GitHub](https://github.com/dhanyled))

### Ditambahkan (Added)
- **Dukungan Penuh Netlify (Netlify Ready)**:
  - Menyediakan `index.html` dan `style.css` di root direktori sehingga situs langsung bisa dibuka setelah di-upload ke Netlify (baik via Netlify Drop maupun Git repository).
  - Konfigurasi `netlify.toml` dengan publish directory, custom security headers (`X-Frame-Options`, `X-Content-Type-Options`), serta API redirects.
- **Engine Konversi Native Client-Side (`static/converter.js`)**:
  - Konversi HTML ↔ Bricks, JSON Elementor ↔ Bricks, pembersihan DOM Bloat, dan ekstraksi styling kini berjalan 100% langsung di browser pengguna tanpa memerlukan server backend.
  - Zero latency (0ms proses), tanpa batasan kuota payload server, dan privasi penuh karena data input tidak dikirim keluar browser.
- **Fitur Interaktif & UX Baru (`static/app.js`)**:
  - Tombol instan **💡 Coba Contoh HTML** dan **💡 Coba Contoh JSON** untuk uji coba 1-klik.
  - Dukungan **Drag & Drop** file `.json` dan `.html` langsung ke area input.
  - Badge versi `v2.1.0`, status Netlify Ready, dan credit creator `@leddhany` pada UI.
- **Netlify Serverless Functions (`netlify/functions/`)**:
  - `fetch-url.js`: Serverless crawler dengan proteksi SSRF (validasi IP lokal, private subnet, dan cloud metadata).
  - `convert.js`: Endpoint API serverless untuk integrasi pihak ketiga yang memanggil `/api/convert`.
- **Fallback URL Fetching**:
  - Dukungan CORS proxy fallback pada browser jika aplikasi di-deploy tanpa serverless functions.

### Diperbaiki (Fixed)
- Fragmen HTML tanpa tag `<body>` kini diparse secara utuh menghasilkan pohon node Bricks lengkap.
- Konversi JSON Elementor ke Bricks kini mempertahankan struktur hierarki dan teks judul/konten esensial.
- Parsing font-size non-px (seperti `1.5em`, `rem`, `%`) tidak lagi menghasilkan error.
- Tag HTML `<section>` dan `<hr>` kini dipetakan dengan tepat ke tipe komponen yang sesuai.

---

## [2.0.0] - 2026-06-26

**Dibuat oleh:** [@leddhany](https://github.com/dhanyled)

### Ditambahkan (Added)
- Rilis awal Elementor to Bricks Converter berbasis Python Flask.
- Modul konverter `converter.py` dengan BeautifulSoup4.
- Dukungan konversi HTML ke JSON Bricks Builder v2.0.
- Dukungan konversi JSON Elementor ke JSON Bricks.
- Filter optimasi DOM bloat untuk membersihkan wrapper div berlebih.
- Antarmuka web glassmorphism interaktif dengan fitur Copy dan Download JSON.
- Endpoint API `/api/convert` dan `/api/fetch-url`.
