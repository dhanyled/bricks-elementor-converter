"""
Elementor to Bricks Converter
Author: @leddhany (https://github.com/dhanyled)
Version: 2.1.0
"""
from flask import Flask, render_template, request, jsonify
from typing import Tuple
import json
import requests
import socket
import ipaddress
from urllib.parse import urlparse
from converter import (
    parse_html_to_bricks,
    parse_html_to_elementor,
    parse_elementor_to_bricks,
    parse_bricks_to_elementor
)

app = Flask(__name__)
app.config['MAX_CONTENT_LENGTH'] = 16 * 1024 * 1024  # 16MB max

def is_safe_url(url: str) -> Tuple[bool, str]:
    """Validate URL to prevent SSRF by checking scheme and resolved IP address."""
    parsed = urlparse(url)
    if parsed.scheme not in ('http', 'https'):
        return False, "URL harus diawali dengan http:// atau https://"

    hostname = parsed.hostname
    if not hostname:
        return False, "URL tidak valid"

    # Block localhost string explicitly
    if hostname.lower() in ('localhost', '127.0.0.1', '::1', '0.0.0.0'):
        return False, "Akses ke IP lokal / private dilarang"

    try:
        # Resolve hostname to IP address
        addr_info = socket.getaddrinfo(hostname, None)
        for family, _, _, _, sockaddr in addr_info:
            ip_str = sockaddr[0]
            ip = ipaddress.ip_address(ip_str)
            if ip.is_private or ip.is_loopback or ip.is_link_local or ip.is_multicast or ip.is_reserved:
                return False, f"Akses ke alamat IP private/internal ({ip_str}) dilarang demi keamanan"
    except socket.gaierror:
        return False, "Gagal me-resolve domain URL"
    except Exception as e:
        return False, f"URL validation error: {str(e)}"

    return True, ""

@app.route('/')
def index():
    return render_template('index.html')

@app.route('/api/convert', methods=['POST'])
def convert():
    try:
        data = request.json or {}
        input_type = data.get('type', 'html')  # html, json, url
        input_value = data.get('input', '').strip()
        remove_dom_bloat = data.get('removeDomBloat', True)
        output_format = data.get('outputFormat', 'bricks')  # bricks, elementor, both

        if not input_value:
            return jsonify({'error': 'Input tidak boleh kosong'}), 400
        
        result = {}

        # ==========================================
        # 1. HANDLING INPUT TYPE: HTML
        # ==========================================
        if input_type == 'html':
            if output_format in ['bricks', 'both']:
                bricks_json = parse_html_to_bricks(input_value, remove_dom_bloat)
                result['bricks'] = bricks_json

            if output_format in ['elementor', 'both']:
                elementor_json = parse_html_to_elementor(input_value, remove_dom_bloat)
                result['elementor'] = elementor_json
        
        # ==========================================
        # 2. HANDLING INPUT TYPE: JSON
        # ==========================================
        elif input_type == 'json':
            try:
                json_data = json.loads(input_value)

                # JIKA INPUT ADALAH ARRAY (Format Utama Elementor: Array of Widgets/Sections)
                if isinstance(json_data, list):
                    if output_format in ['bricks', 'both']:
                        result['bricks'] = parse_elementor_to_bricks(json_data, remove_dom_bloat)

                    if output_format in ['elementor', 'both']:
                        result['elementor'] = json_data

                # JIKA INPUT ADALAH OBJECT (Single Widget atau Bricks JSON)
                elif isinstance(json_data, dict):
                    if 'type' in json_data and json_data['type'] == 'bricks':
                        # Kasus: Input data berformat Bricks
                        if output_format in ['bricks', 'both']:
                            result['bricks'] = json_data
                        if output_format in ['elementor', 'both']:
                            result['elementor'] = parse_bricks_to_elementor(json_data, remove_dom_bloat)
                    else:
                        # Kasus: Input data berupa Single Object Widget Elementor
                        if output_format in ['bricks', 'both']:
                            result['bricks'] = parse_elementor_to_bricks(json_data, remove_dom_bloat)
                        if output_format in ['elementor', 'both']:
                            result['elementor'] = json_data
                else:
                    return jsonify({'error': 'Format JSON harus array atau object'}), 400

            except json.JSONDecodeError as e:
                return jsonify({'error': f'Format JSON tidak valid: {str(e)}'}), 400
        
        # ==========================================
        # 3. HANDLING INPUT TYPE: URL
        # ==========================================
        elif input_type == 'url':
            safe, err_msg = is_safe_url(input_value)
            if not safe:
                return jsonify({'error': err_msg}), 400

            try:
                headers = {
                    'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
                    'Accept-Language': 'en-US,en;q=0.9',
                    'Accept-Encoding': 'gzip, deflate, br',
                    'Connection': 'keep-alive'
                }
                response = requests.get(input_value, headers=headers, timeout=10)
                response.raise_for_status()
                html_content = response.text

                if not html_content or len(html_content.strip()) == 0:
                    return jsonify({'error': 'URL mengembalikan HTML kosong'}), 400

                if output_format in ['bricks', 'both']:
                    bricks_json = parse_html_to_bricks(html_content, remove_dom_bloat)
                    result['bricks'] = bricks_json

                if output_format in ['elementor', 'both']:
                    elementor_json = parse_html_to_elementor(html_content, remove_dom_bloat)
                    result['elementor'] = elementor_json

            except requests.exceptions.Timeout:
                return jsonify({'error': 'Timeout: URL terlalu lama merespons (>10 detik)'}), 408
            except requests.exceptions.ConnectionError:
                return jsonify({'error': 'Gagal terhubung ke URL. Periksa URL atau koneksi internet'}), 400
            except requests.exceptions.HTTPError as e:
                return jsonify({'error': f'HTTP Error {e.response.status_code}: {e.response.reason}'}), 400
            except requests.exceptions.RequestException as e:
                return jsonify({'error': f'Gagal mengambil URL: {str(e)}'}), 400
        
        return jsonify(result)
    
    except Exception as e:
        return jsonify({'error': str(e)}), 500

@app.route('/api/fetch-url', methods=['POST'])
def fetch_url():
    try:
        data = request.json or {}
        url = data.get('url', '').strip()

        if not url:
            return jsonify({'error': 'URL tidak boleh kosong'}), 400

        safe, err_msg = is_safe_url(url)
        if not safe:
            return jsonify({'error': err_msg}), 400

        headers = {
            'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
            'Accept-Language': 'en-US,en;q=0.9',
            'Accept-Encoding': 'gzip, deflate, br',
            'Connection': 'keep-alive'
        }

        # Mengambil HTML mentah dari URL target
        response = requests.get(url, headers=headers, timeout=10)
        response.raise_for_status()

        if not response.text or len(response.text.strip()) == 0:
            return jsonify({'error': 'URL mengembalikan HTML kosong'}), 400

        return jsonify({'html': response.text})

    except requests.exceptions.Timeout:
        return jsonify({'error': 'Timeout: URL terlalu lama merespons (>10 detik)'}), 408
    except requests.exceptions.ConnectionError:
        return jsonify({'error': 'Gagal terhubung ke URL. Periksa URL atau koneksi internet'}), 400
    except requests.exceptions.HTTPError as e:
        return jsonify({'error': f'HTTP Error {e.response.status_code}: {e.response.reason}'}), 400
    except requests.exceptions.RequestException as e:
        return jsonify({'error': f'Gagal mengambil URL: {str(e)}'}), 400
    except Exception as e:
        return jsonify({'error': f'Error: {str(e)}'}), 500

if __name__ == '__main__':
    app.run(debug=True, port=3000, host='0.0.0.0')
