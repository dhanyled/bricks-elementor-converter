/**
 * Netlify Serverless Function: fetch-url
 * Author: @leddhany (https://github.com/dhanyled)
 * Version: 2.1.0
 */
const dns = require('dns').promises;
const net = require('net');

function isPrivateIp(ip) {
    if (net.isIPv4(ip)) {
        const parts = ip.split('.').map(Number);
        // 127.0.0.0/8 (Loopback)
        if (parts[0] === 127) return true;
        // 10.0.0.0/8 (Private)
        if (parts[0] === 10) return true;
        // 172.16.0.0/12 (Private)
        if (parts[0] === 172 && parts[1] >= 16 && parts[1] <= 31) return true;
        // 192.168.0.0/16 (Private)
        if (parts[0] === 192 && parts[1] === 168) return true;
        // 169.254.0.0/16 (Link Local / Cloud Metadata)
        if (parts[0] === 169 && parts[1] === 254) return true;
        // 0.0.0.0/8
        if (parts[0] === 0) return true;
        return false;
    } else if (net.isIPv6(ip)) {
        const lower = ip.toLowerCase();
        if (lower === '::1' || lower === '::') return true;
        if (lower.startsWith('fe80:')) return true;
        if (lower.startsWith('fc00:') || lower.startsWith('fd00:')) return true;
        return false;
    }
    return false;
}

async function validateSafeUrl(urlStr) {
    let parsed;
    try {
        parsed = new URL(urlStr);
    } catch (e) {
        return { safe: false, error: 'Format URL tidak valid' };
    }

    if (!['http:', 'https:'].includes(parsed.protocol)) {
        return { safe: false, error: 'URL harus diawali dengan http:// atau https://' };
    }

    const hostname = parsed.hostname.toLowerCase();
    if (['localhost', '127.0.0.1', '::1', '0.0.0.0'].includes(hostname)) {
        return { safe: false, error: 'Akses ke IP lokal / private dilarang' };
    }

    try {
        const lookup = await dns.lookup(hostname);
        if (isPrivateIp(lookup.address)) {
            return { safe: false, error: `Akses ke alamat IP private/internal (${lookup.address}) dilarang demi keamanan` };
        }
    } catch (e) {
        return { safe: false, error: 'Gagal me-resolve domain URL target' };
    }

    return { safe: true };
}

exports.handler = async (event) => {
    const corsHeaders = {
        'Access-Control-Allow-Origin': '*',
        'Access-Control-Allow-Headers': 'Content-Type',
        'Access-Control-Allow-Methods': 'POST, OPTIONS',
        'Content-Type': 'application/json'
    };

    if (event.httpMethod === 'OPTIONS') {
        return { statusCode: 204, headers: corsHeaders, body: '' };
    }

    if (event.httpMethod !== 'POST') {
        return {
            statusCode: 405,
            headers: corsHeaders,
            body: JSON.stringify({ error: 'Method Not Allowed' })
        };
    }

    let body;
    try {
        body = JSON.parse(event.body || '{}');
    } catch (e) {
        return {
            statusCode: 400,
            headers: corsHeaders,
            body: JSON.stringify({ error: 'Invalid JSON body' })
        };
    }

    const url = (body.url || '').trim();
    if (!url) {
        return {
            statusCode: 400,
            headers: corsHeaders,
            body: JSON.stringify({ error: 'URL tidak boleh kosong' })
        };
    }

    const check = await validateSafeUrl(url);
    if (!check.safe) {
        return {
            statusCode: 400,
            headers: corsHeaders,
            body: JSON.stringify({ error: check.error })
        };
    }

    try {
        const response = await fetch(url, {
            headers: {
                'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
                'Accept-Language': 'en-US,en;q=0.9',
                'Accept-Encoding': 'gzip, deflate, br'
            },
            signal: AbortSignal.timeout(10000)
        });

        if (!response.ok) {
            return {
                statusCode: response.status,
                headers: corsHeaders,
                body: JSON.stringify({ error: `HTTP Error ${response.status}: ${response.statusText}` })
            };
        }

        const html = await response.text();
        if (!html || !html.trim()) {
            return {
                statusCode: 400,
                headers: corsHeaders,
                body: JSON.stringify({ error: 'URL mengembalikan HTML kosong' })
            };
        }

        return {
            statusCode: 200,
            headers: corsHeaders,
            body: JSON.stringify({ html })
        };
    } catch (err) {
        const isTimeout = err.name === 'TimeoutError' || err.code === 'UND_ERR_CONNECT_TIMEOUT';
        return {
            statusCode: isTimeout ? 408 : 500,
            headers: corsHeaders,
            body: JSON.stringify({
                error: isTimeout
                    ? 'Timeout: URL terlalu lama merespons (>10 detik)'
                    : `Gagal mengambil URL: ${err.message}`
            })
        };
    }
};
