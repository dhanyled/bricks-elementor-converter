/**
 * Elementor <-> Bricks Converter Web Application
 * Author: @leddhany (https://github.com/dhanyled)
 * Version: 2.1.0
 * Handles UI interactions, client-side conversions, and URL fetching.
 */

let currentTab = 'html';
let removeDomBloat = true;
let outputFormat = 'bricks';
let lastResult = null;

// Initialize on page load
document.addEventListener('DOMContentLoaded', () => {
    setupDragAndDrop();
});

function switchTab(tab) {
    currentTab = tab;
    document.querySelectorAll('.tab-content').forEach(el => el.classList.remove('active'));
    document.querySelectorAll('.tab-btn').forEach(el => el.classList.remove('active'));

    const activeContent = document.getElementById(tab + '-tab');
    if (activeContent) activeContent.classList.add('active');

    const activeBtn = document.querySelector(`button[data-tab="${tab}"]`);
    if (activeBtn) activeBtn.classList.add('active');
}

function toggleDomBloat(value) {
    removeDomBloat = value;
}

function setOutputFormat(value) {
    outputFormat = value;
}

function handleFileUpload(event) {
    const file = event.target.files[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (e) => {
        const content = e.target.result;
        if (file.name.endsWith('.json')) {
            switchTab('json');
            document.getElementById('jsonInput').value = content;
            showNotification(`File ${file.name} berhasil dimuat!`, 'success');
        } else if (file.name.endsWith('.html') || file.name.endsWith('.htm')) {
            switchTab('html');
            document.getElementById('htmlInput').value = content;
            showNotification(`File ${file.name} berhasil dimuat!`, 'success');
        } else {
            document.getElementById('jsonInput').value = content;
            showNotification(`File ${file.name} dimuat ke editor JSON.`, 'success');
        }
    };
    reader.onerror = () => {
        showNotification('Gagal membaca file', 'error');
    };
    reader.readAsText(file);
}

function setupDragAndDrop() {
    const dropZones = [document.getElementById('htmlInput'), document.getElementById('jsonInput')];
    dropZones.forEach(zone => {
        if (!zone) return;
        zone.addEventListener('dragover', (e) => {
            e.preventDefault();
            zone.style.borderColor = '#667eea';
            zone.style.backgroundColor = 'rgba(102, 126, 234, 0.05)';
        });
        zone.addEventListener('dragleave', (e) => {
            e.preventDefault();
            zone.style.borderColor = '';
            zone.style.backgroundColor = '';
        });
        zone.addEventListener('drop', (e) => {
            e.preventDefault();
            zone.style.borderColor = '';
            zone.style.backgroundColor = '';
            if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
                const file = e.dataTransfer.files[0];
                const reader = new FileReader();
                reader.onload = (ev) => {
                    zone.value = ev.target.result;
                    showNotification(`File ${file.name} berhasil dimasukkan!`, 'success');
                };
                reader.readAsText(file);
            }
        });
    });
}

function loadSample(type) {
    if (type === 'html') {
        switchTab('html');
        document.getElementById('htmlInput').value = 
`<section class="hero-section" style="background-color: #f8fafc; padding-top: 40px; padding-bottom: 40px;">
    <div class="elementor-container">
        <h1 style="color: #1e293b; font-size: 32px; font-weight: 700; text-align: center;">Selamat Datang di Website Kami</h1>
        <p style="color: #64748b; font-size: 18px; text-align: center;">Konversi halaman Elementor Anda ke Bricks Builder dengan cepat dan bersih tanpa bloat.</p>
        <div style="text-align: center; margin-top: 20px;">
            <a href="https://example.com" style="color: #ffffff; background-color: #667eea; padding-top: 12px; padding-bottom: 12px; padding-left: 24px; padding-right: 24px;">Pelajari Selengkapnya</a>
        </div>
    </div>
</section>`;
        showNotification('Contoh HTML dimuat!', 'success');
    } else if (type === 'json') {
        switchTab('json');
        document.getElementById('jsonInput').value = JSON.stringify([
            {
                "id": "e1a2b3c4d5e6f7",
                "elType": "section",
                "settings": {
                    "background_color": "#1e1b4b",
                    "padding": { "top": "50px", "bottom": "50px" }
                },
                "elements": [
                    {
                        "id": "e2b3c4d5e6f7a8",
                        "elType": "column",
                        "settings": {},
                        "elements": [
                            {
                                "id": "e3c4d5e6f7a8b9",
                                "elType": "widget",
                                "widgetType": "heading",
                                "settings": {
                                    "title": "Header Elementor Keren",
                                    "header_size": "h2",
                                    "text_color": "#38bdf8",
                                    "font_size": { "size": 28, "unit": "px" },
                                    "text_align": "center"
                                }
                            },
                            {
                                "id": "e4d5e6f7a8b9c0",
                                "elType": "widget",
                                "widgetType": "text-editor",
                                "settings": {
                                    "editor": "Ini adalah teks paragraf yang siap dipindahkan ke Bricks Builder native.",
                                    "text_color": "#cbd5e1",
                                    "text_align": "center"
                                }
                            }
                        ]
                    }
                ]
            }
        ], null, 2);
        showNotification('Contoh JSON Elementor dimuat!', 'success');
    }
}

function isPrivateOrLocalUrl(urlStr) {
    try {
        const parsed = new URL(urlStr);
        if (!['http:', 'https:'].includes(parsed.protocol)) {
            return { safe: false, reason: "URL harus diawali dengan http:// atau https://" };
        }
        const hostname = parsed.hostname.toLowerCase();
        if (['localhost', '127.0.0.1', '::1', '0.0.0.0'].includes(hostname)) {
            return { safe: false, reason: "Akses ke IP lokal / localhost dilarang demi keamanan" };
        }
        if (/^10\./.test(hostname) || /^192\.168\./.test(hostname) || /^172\.(1[6-9]|2[0-9]|3[0-1])\./.test(hostname) || /^169\.254\./.test(hostname)) {
            return { safe: false, reason: "Akses ke alamat IP private/internal dilarang demi keamanan" };
        }
        return { safe: true };
    } catch (e) {
        return { safe: false, reason: "Format URL tidak valid" };
    }
}

async function fetchUrlContent(url) {
    // 1. Coba Netlify Serverless Function jika tersedia
    try {
        const res = await fetch('/api/fetch-url', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ url })
        });
        if (res.ok) {
            const data = await res.json();
            if (data.html) return data.html;
        }
    } catch (e) {
        // Lanjutkan ke fallback jika serverless endpoint tidak ada (misal Netlify Drop biasa)
    }

    // 2. Fallback: Coba via Public CORS Proxy (AllOrigins)
    try {
        const proxyUrl = `https://api.allorigins.win/get?url=${encodeURIComponent(url)}`;
        const res = await fetch(proxyUrl, { signal: AbortSignal.timeout(15000) });
        if (res.ok) {
            const data = await res.json();
            if (data.contents && data.contents.length > 50) {
                return data.contents;
            }
        }
    } catch (e) {
        // Fallback proxy gagal
    }

    // 3. Fallback kedua: corsproxy.io
    try {
        const proxyUrl2 = `https://corsproxy.io/?${encodeURIComponent(url)}`;
        const res2 = await fetch(proxyUrl2, { signal: AbortSignal.timeout(15000) });
        if (res2.ok) {
            const text = await res2.text();
            if (text && text.length > 50) {
                return text;
            }
        }
    } catch (e) {
        // Fallback kedua gagal
    }

    throw new Error(
        "Gagal mengambil HTML dari URL secara otomatis karena proteksi CORS / Firewall situs target. " +
        "Solusi mudah: Buka link tersebut di tab baru, tekan Ctrl+U (View Source), lalu copy dan paste HTML-nya ke tab 'Paste HTML'."
    );
}

async function handleConvert() {
    const convertBtn = document.getElementById('convertBtn');
    const originalBtnText = convertBtn ? convertBtn.textContent : 'Convert';

    let input = '';
    if (currentTab === 'html') {
        input = document.getElementById('htmlInput').value.trim();
    } else if (currentTab === 'json') {
        input = document.getElementById('jsonInput').value.trim();
    } else if (currentTab === 'url') {
        input = document.getElementById('urlInput').value.trim();
    }

    if (!input) {
        showNotification('Input tidak boleh kosong', 'error');
        return;
    }

    if (convertBtn) {
        convertBtn.disabled = true;
        convertBtn.textContent = '⏳ Memproses...';
    }

    try {
        const result = {};

        // 1. INPUT TYPE: HTML
        if (currentTab === 'html') {
            if (outputFormat === 'bricks' || outputFormat === 'both') {
                result.bricks = ConverterEngine.parseHtmlToBricks(input, removeDomBloat);
            }
            if (outputFormat === 'elementor' || outputFormat === 'both') {
                result.elementor = ConverterEngine.parseHtmlToElementor(input, removeDomBloat);
            }
        }

        // 2. INPUT TYPE: JSON
        else if (currentTab === 'json') {
            let jsonData;
            try {
                jsonData = JSON.parse(input);
            } catch (err) {
                showNotification(`Format JSON tidak valid: ${err.message}`, 'error');
                if (convertBtn) {
                    convertBtn.disabled = false;
                    convertBtn.textContent = originalBtnText;
                }
                return;
            }

            if (Array.isArray(jsonData)) {
                if (outputFormat === 'bricks' || outputFormat === 'both') {
                    result.bricks = ConverterEngine.parseElementorToBricks(jsonData, removeDomBloat);
                }
                if (outputFormat === 'elementor' || outputFormat === 'both') {
                    result.elementor = jsonData;
                }
            } else if (typeof jsonData === 'object' && jsonData !== null) {
                if (jsonData.type === 'bricks') {
                    if (outputFormat === 'bricks' || outputFormat === 'both') {
                        result.bricks = jsonData;
                    }
                    if (outputFormat === 'elementor' || outputFormat === 'both') {
                        result.elementor = ConverterEngine.parseBricksToElementor(jsonData, removeDomBloat);
                    }
                } else {
                    if (outputFormat === 'bricks' || outputFormat === 'both') {
                        result.bricks = ConverterEngine.parseElementorToBricks(jsonData, removeDomBloat);
                    }
                    if (outputFormat === 'elementor' || outputFormat === 'both') {
                        result.elementor = jsonData;
                    }
                }
            } else {
                showNotification('Format JSON harus array atau object', 'error');
                if (convertBtn) {
                    convertBtn.disabled = false;
                    convertBtn.textContent = originalBtnText;
                }
                return;
            }
        }

        // 3. INPUT TYPE: URL
        else if (currentTab === 'url') {
            const check = isPrivateOrLocalUrl(input);
            if (!check.safe) {
                showNotification(check.reason, 'error');
                if (convertBtn) {
                    convertBtn.disabled = false;
                    convertBtn.textContent = originalBtnText;
                }
                return;
            }

            if (convertBtn) convertBtn.textContent = '🌐 Mengambil URL...';
            const htmlContent = await fetchUrlContent(input);

            if (convertBtn) convertBtn.textContent = '⚡ Mengonversi...';
            if (outputFormat === 'bricks' || outputFormat === 'both') {
                result.bricks = ConverterEngine.parseHtmlToBricks(htmlContent, removeDomBloat);
            }
            if (outputFormat === 'elementor' || outputFormat === 'both') {
                result.elementor = ConverterEngine.parseHtmlToElementor(htmlContent, removeDomBloat);
            }
        }

        lastResult = result;
        displayOutput(result);
        showNotification('✅ Konversi berhasil!', 'success');

    } catch (error) {
        showNotification(`Error: ${error.message}`, 'error');
    } finally {
        if (convertBtn) {
            convertBtn.disabled = false;
            convertBtn.textContent = originalBtnText;
        }
    }
}

function displayOutput(data) {
    const mainOutput = document.getElementById('mainOutput');
    mainOutput.innerHTML = '';
    const bricksSection = document.getElementById('bricksOutput');
    const elementorSection = document.getElementById('elementorOutput');

    if (bricksSection) bricksSection.style.display = 'none';
    if (elementorSection) elementorSection.style.display = 'none';

    if (outputFormat === 'both') {
        document.getElementById('outputTitle').textContent = '✅ Output: Bricks & Elementor';
        if (bricksSection) bricksSection.style.display = 'block';
        if (elementorSection) elementorSection.style.display = 'block';

        document.getElementById('bricksOutputPre').textContent = JSON.stringify(data.bricks, null, 2);
        document.getElementById('elementorOutputPre').textContent = JSON.stringify(data.elementor, null, 2);
    } else if (outputFormat === 'elementor') {
        document.getElementById('outputTitle').textContent = '🔴 JSON Elementor';
        const pre = document.createElement('pre');
        pre.id = 'singleOutputPre';
        pre.textContent = JSON.stringify(data.elementor, null, 2);
        mainOutput.appendChild(pre);
    } else {
        document.getElementById('outputTitle').textContent = '🟢 JSON Bricks';
        const pre = document.createElement('pre');
        pre.id = 'singleOutputPre';
        pre.textContent = JSON.stringify(data.bricks, null, 2);
        mainOutput.appendChild(pre);
    }
}

function getOutputJsonString() {
    if (!lastResult) return '';

    if (outputFormat === 'both') {
        return JSON.stringify(lastResult, null, 2);
    } else if (outputFormat === 'elementor') {
        return JSON.stringify(lastResult.elementor, null, 2);
    } else {
        return JSON.stringify(lastResult.bricks, null, 2);
    }
}

function handleCopy() {
    const text = getOutputJsonString();
    if (text) {
        navigator.clipboard.writeText(text).then(() => {
            showNotification('📋 Tersalin ke clipboard!', 'success');
        }).catch(() => {
            // Fallback copy
            const textarea = document.createElement('textarea');
            textarea.value = text;
            document.body.appendChild(textarea);
            textarea.select();
            document.execCommand('copy');
            document.body.removeChild(textarea);
            showNotification('📋 Tersalin ke clipboard!', 'success');
        });
    } else {
        showNotification('Tidak ada output untuk disalin', 'error');
    }
}

function handleDownload() {
    const text = getOutputJsonString();
    let filename = 'converted.json';

    if (outputFormat === 'both') {
        filename = 'converted-both.json';
    } else if (outputFormat === 'elementor') {
        filename = 'converted-elementor.json';
    } else {
        filename = 'converted-bricks.json';
    }

    if (!text) {
        showNotification('Tidak ada output untuk didownload', 'error');
        return;
    }

    const blob = new Blob([text], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    showNotification(`⬇️ File ${filename} berhasil didownload!`, 'success');
}

function handleReset() {
    lastResult = null;
    document.getElementById('htmlInput').value = '';
    document.getElementById('jsonInput').value = '';
    document.getElementById('urlInput').value = '';
    document.getElementById('fileInput').value = '';
    document.getElementById('mainOutput').innerHTML = '';
    const bricksSec = document.getElementById('bricksOutput');
    const elemSec = document.getElementById('elementorOutput');
    if (bricksSec) bricksSec.style.display = 'none';
    if (elemSec) elemSec.style.display = 'none';
    document.getElementById('outputTitle').textContent = 'Output JSON';
    showNotification('Form berhasil di-reset', 'success');
}

function showNotification(message, type) {
    const notif = document.getElementById('notification');
    if (!notif) return;
    notif.textContent = message;
    notif.className = 'notification ' + type;
    notif.style.display = 'block';
    if (window._notifTimer) clearTimeout(window._notifTimer);
    window._notifTimer = setTimeout(() => {
        notif.style.display = 'none';
    }, 4000);
}
