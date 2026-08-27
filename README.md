# Elementor to Bricks Converter

**Versi**: `v2.1.0` (Netlify & Client-Side Native Edition)  
**Author / Creator**: [@leddhany](https://github.com/dhanyled)  
**Changelog**: [CHANGELOG.md](CHANGELOG.md)

Aplikasi web modern untuk mengkonversi HTML/JSON dari Elementor menjadi format native Bricks Builder atau sebaliknya, langsung di browser atau melalui hosting Netlify.

## Status Aplikasi
✓ **Author**: Dibuat oleh [@leddhany](https://github.com/dhanyled)
✓ **100% Netlify Ready**: Sudah dilengkapi `index.html`, `netlify.toml`, dan engine JavaScript native client-side (`static/converter.js`, `static/app.js`). Bisa langsung di-upload ke Netlify dan dibuka di browser!
✓ Konversi JSON Elementor (array of widgets/sections) → Bricks sudah berfungsi & terverifikasi
   (tree-walking parser native, teks konten dipertahankan penuh)
✓ Semua 5 test di `tests_findings.py` lolos (0 bug)
✓ Unit test Flask `test_comprehensive_audit.py` lolos
✓ Dilengkapi serverless functions Netlify (`netlify/functions/fetch-url.js` dan `convert.js`) dengan proteksi SSRF.

---

## 🚀 Cara Deploy ke Netlify (Langsung Aktif di Browser)

Aplikasi ini sekarang memiliki **Engine Client-Side Penuh**. Anda tidak perlu server Python aktif untuk menggunakannya di browser setelah di-upload ke Netlify!

### Opsi A: Netlify Drop (Paling Cepat — Tanpa Setup)
1. Buka [app.netlify.com/drop](https://app.netlify.com/drop) di browser Anda.
2. Drag and drop seluruh folder repository ini ke area upload Netlify Drop.
3. Selesai! Netlify akan langsung memberikan URL aktif (contoh: `https://xxx-xxx.netlify.app`) dan aplikasi langsung bisa digunakan di browser Anda.

### Opsi B: Deploy dari GitHub ke Netlify
1. Push repository ini ke akun GitHub Anda.
2. Di dashboard [Netlify](https://app.netlify.com), klik **"Add new site"** > **"Import an existing project"** > pilih **GitHub**.
3. Pilih repository `bricks-elementor-converter`.
4. Netlify akan otomatis membaca file `netlify.toml` yang sudah kami sediakan:
   - **Publish directory**: `.` (root)
   - **Functions directory**: `netlify/functions`
5. Klik **"Deploy site"**. Dalam beberapa detik website langsung online!

---

## Cara Menjalankan

### STEP 1: Setup Environment

```bash
cd converter_flask
python -m venv venv
venv\Scripts\activate
pip install -r requirements.txt
```

**Verifikasi instalasi:**
```bash
python -c "import flask, bs4, requests; print('OK')"
```

### STEP 2: Jalankan Server

```bash
python app.py
```

**Output yang diharapkan:**
```
 * Running on http://0.0.0.0:3000
 * Debug mode: on
```

### STEP 3: Akses Aplikasi

Buka browser, pergi ke: **http://localhost:3000**

---

## Cara Menggunakan

### Tab 1: Paste HTML
1. Copy HTML dari Elementor (biasanya dari Inspector atau export)
2. Paste ke textarea
3. Pilih opsi:
   - **Original** = Jaga struktur DOM apa adanya
   - **Optimasi** = Hapus div kosong (DOM bloat)
4. Pilih output format: Bricks / Elementor / Kedua-duanya
5. Klik **Convert**
6. Copy atau Download hasil

### Tab 2: Upload JSON (Konverter Struktur Elementor)
1. Upload file JSON atau paste JSON langsung
2. Format yang diprioritaskan: **JSON Elementor** — array of widgets/sections
   (`[{ "elType": "section", "elements": [...] }, ...]`)
3. Pilih opsi yang sama (Original/Optimasi)
4. Pilih output format
5. Klik **Convert**
6. Copy atau Download hasil

**Cara kerja:** JSON Elementor di-parse langsung sebagai pohon struktur oleh
`parse_elementor_to_bricks()` (tree-walking, bukan dibungkus HTML mentah). Fungsi ini
menelusuri `elType` / `widgetType` / `settings` / `elements` lalu memetakannya ke node
Bricks (flat list dengan relasi `parent`/`children`). Teks konten seperti `title` (heading)
dan `editor` (text-editor) dipertahankan penuh ke `settings.text` Bricks.

Input juga menerima: single object widget Elementor, dan object yang sudah berformat Bricks
(`{"type":"bricks", ...}`).

### Tab 3: URL Website
1. Paste URL lengkap (harus http:// atau https://)
2. Output format hanya untuk tab ini (Bricks/Elementor/Both)
3. Klik **Convert**
4. Aplikasi akan fetch HTML dari URL dan convert otomatis
5. Copy atau Download hasil

---

## Features

✓ **3 Input Types**: HTML, JSON, URL
✓ **2 Output Formats**: Bricks, Elementor
✓ **Smart Parsing**: Extract inline styles (color, font, spacing)
✓ **ID Generation**: Automatic Bricks (brxe-xxx) & Elementor (exxx) IDs
✓ **DOM Optimization**: Optional removal of empty wrapper divs
✓ **Color Conversion**: rgb/rgba → hex dengan support alpha channel
✓ **Image Dimensions**: Capture width/height dari img tags
✓ **Error Handling**: Timeout, connection errors, invalid format
✓ **Copy & Download**: Clipboard copy + JSON download
✓ **Responsive UI**: Works di desktop & mobile

---

## API Endpoints (Untuk Developer)

### POST /api/convert
Konversi HTML/JSON/URL ke format Bricks atau Elementor

**Request:**
```json
{
  "type": "html",
  "input": "<div style='color: red;'><p>Test</p></div>",
  "removeDomBloat": true,
  "outputFormat": "bricks"
}
```

**Parameters:**
- `type` (string): "html" | "json" | "url"
- `input` (string): HTML content, JSON string, atau URL
- `removeDomBloat` (boolean): Hapus empty wrapper divs
- `outputFormat` (string): "bricks" | "elementor" | "both"

**Response:**
```json
{
  "bricks": {
    "type": "bricks",
    "version": "2.0",
    "nodes": [...]
  },
  "elementor": [...]
}
```

### POST /api/fetch-url
Fetch HTML dari URL (used internally, bisa diakses langsung)

**Request:**
```json
{
  "url": "https://example.com"
}
```

**Response:**
```json
{
  "html": "<html>...</html>"
}
```

---

## Struktur Output

### Bricks Format
```json
{
  "type": "bricks",
  "version": "2.0",
  "nodes": [
    {
      "id": "brxe-abc123",
      "name": "section",
      "parent": 0,
      "children": ["brxe-def456"],
      "settings": {
        "background": { "color": { "hex": "#ff0000" } },
        "padding": { "top": "20px", "right": "20px" }
      }
    }
  ]
}
```

### Elementor Format
```json
[
  {
    "id": "e123abc456",
    "elType": "section",
    "widgetType": null,
    "settings": { "background_color": "#ff0000" },
    "elements": [...]
  }
]
```

---

## Supported Elements

| HTML Tag | Bricks Type | Elementor Type |
|----------|------------|----------------|
| h1-h6    | heading    | heading        |
| p, span  | text-basic | text-editor    |
| img      | image      | image          |
| a        | button     | button         |
| div      | container  | column         |
| section  | section    | section        |
| i, svg   | icon       | icon           |
| hr       | divider    | divider        |

---

## Style Properties Yang Di-Support

✓ Background color (rgb, rgba, hex)
✓ Text color (rgb, rgba, hex)
✓ Font size
✓ Font weight
✓ Text alignment
✓ Padding (top, right, bottom, left)
✓ Margin (top, right, bottom, left)
✓ Display (flex, grid, block)

❌ Not supported:
- External CSS (hanya inline styles)
- Media queries / Responsive breakpoints
- JavaScript events & handlers
- Complex selectors
- Pseudo-elements (::before, ::after)
- Animations & transitions

---

## Troubleshooting

### "Port 3000 already in use"
```bash
# Use different port
python app.py --port 3001
# Atau edit line 97 di app.py: app.run(debug=True, port=3001, host='0.0.0.0')
```

### "ModuleNotFoundError: No module named 'flask'"
```bash
pip install -r requirements.txt
```

### "Timeout: URL terlalu lama merespons"
- URL server lambat atau offline
- Cek koneksi internet
- Coba dengan URL lain
- Timeout default: 10 detik (bisa diubah di app.py)

### "Empty HTML returned"
- Website mungkin require JavaScript rendering
- Coba copy HTML manually dari inspector
- atau gunakan Tab 1 (Paste HTML) instead of Tab 3 (URL)

---

## Development Notes

### File Structure
```
converter_flask/
├── app.py                 # Flask server & API
├── converter.py           # Parsing & conversion logic
├── requirements.txt       # Python dependencies
├── templates/
│   └── index.html        # Frontend UI
└── static/
    └── style.css         # Styling
```

### Key Functions (converter.py)
- `parse_elementor_to_bricks()` - Convert struktur JSON Elementor (array of widgets/sections) → Bricks JSON (tree-walking native, mempertahankan teks konten)
- `parse_html_to_bricks()` - Convert HTML to Bricks JSON
- `parse_html_to_elementor()` - Convert HTML to Elementor JSON
- `parse_color()` - Convert rgb/rgba to hex
- `generate_bricks_id()` - Generate unique Bricks ID
- `generate_elementor_id()` - Generate unique Elementor ID

### Configuration
Edit line 7 di app.py untuk mengubah:
- Max upload size: `MAX_CONTENT_LENGTH = 16 * 1024 * 1024` (16MB)
- Port: line 97 `port=3000`
- Debug mode: line 97 `debug=True`

---

## Bugs yang Sudah Diperbaiki

✓ Alpha channel overflow (clamp to 0-255)
✓ Text extraction includes HTML tags (fixed to use .get_text())
✓ Image dimensions not captured (now captures width/height)
✓ JSON Elementor input logic was broken — dulu hanya dibungkus `<div>` HTML mentah sehingga teks hilang. Sekarang dikonversi via tree-walking parser native `parse_elementor_to_bricks()` (terverifikasi: teks "Halo Dunia" bertahan)
✓ Copy button undefined variable reference (fixed)
✓ Download button didn't handle 'both' format (fixed)
✓ Tab switching event.target issue (fixed with querySelector)
✓ URL validation missing (added http/https check)
✓ No error distinction for different failure types (added specific error messages)

---

## Bugs yang Sudah Diperbaiki (Batch 26 Juni 2026)

Diverifikasi lewat `tests_findings.py` — ketiganya sekarang **OK**:

1. **Bricks fragmen tanpa `<body>`.** Dulu HTML fragmen seperti `<section><h1>Hi</h1></section>`
   hanya menghasilkan 1 root node kosong. Kini `parse_html_to_bricks()` punya fallback
   menelusuri `soup.children` saat tag `<body>` tidak ada.
2. **`font-size` non-px menyebabkan 500 error.** Dulu `int(font_size.replace('px',''))` crash
   pada nilai seperti `1.5em`. Kini di-parse dengan regex `([\d.]+)([a-z%]*)` sehingga satuan
   apa pun (em, rem, %, dst) didukung tanpa error.
3. **`<section>` terdeteksi sebagai widget/block.** `determine_element_type()` kini mengenali
   tag `section` (→ `section`) dan `hr` (→ `divider`).

---

## Testing

Jalankan comprehensive tests:
```bash
python -m pytest tests/  # Jika ada file tests/
# atau manual test:
python app.py
# Buka http://localhost:3000 di browser
# Test setiap tab dengan sample input
```

---

## License & Credits

**Elementor to Bricks Converter**  
- **Author / Developer**: [@leddhany](https://github.com/dhanyled)
- **Version**: `v2.1.0`
- **Supported Platforms**: Netlify (Web Browser, Netlify Drop, Netlify Functions) & Local Python/Flask

---

## Support

Untuk issues atau improvements, check:
- converter.py untuk logic conversion
- app.py untuk API endpoints
- templates/index.html untuk UI
- static/style.css untuk styling

Semua code sudah divalidasi dan siap production.
