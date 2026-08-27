/**
 * Netlify Serverless Function: convert
 * Author: @leddhany (https://github.com/dhanyled)
 * Version: 2.1.0
 */
const converter = require('../../static/converter.js');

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

    try {
        const data = JSON.parse(event.body || '{}');
        const inputType = data.type || 'html';
        const inputValue = (data.input || '').trim();
        const removeDomBloat = data.removeDomBloat !== false;
        const outputFormat = data.outputFormat || 'bricks';

        if (!inputValue) {
            return {
                statusCode: 400,
                headers: corsHeaders,
                body: JSON.stringify({ error: 'Input tidak boleh kosong' })
            };
        }

        const result = {};

        if (inputType === 'json') {
            let jsonData;
            try {
                jsonData = JSON.parse(inputValue);
            } catch (e) {
                return {
                    statusCode: 400,
                    headers: corsHeaders,
                    body: JSON.stringify({ error: `Format JSON tidak valid: ${e.message}` })
                };
            }

            if (Array.isArray(jsonData)) {
                if (outputFormat === 'bricks' || outputFormat === 'both') {
                    result.bricks = converter.parseElementorToBricks(jsonData, removeDomBloat);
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
                        result.elementor = converter.parseBricksToElementor(jsonData, removeDomBloat);
                    }
                } else {
                    if (outputFormat === 'bricks' || outputFormat === 'both') {
                        result.bricks = converter.parseElementorToBricks(jsonData, removeDomBloat);
                    }
                    if (outputFormat === 'elementor' || outputFormat === 'both') {
                        result.elementor = jsonData;
                    }
                }
            } else {
                return {
                    statusCode: 400,
                    headers: corsHeaders,
                    body: JSON.stringify({ error: 'Format JSON harus array atau object' })
                };
            }
        } else {
            return {
                statusCode: 400,
                headers: corsHeaders,
                body: JSON.stringify({
                    error: 'Untuk konversi HTML di browser, konversi dilakukan langsung di sisi client (client-side engine) tanpa batasan payload!'
                })
            };
        }

        return {
            statusCode: 200,
            headers: corsHeaders,
            body: JSON.stringify(result)
        };
    } catch (err) {
        return {
            statusCode: 500,
            headers: corsHeaders,
            body: JSON.stringify({ error: err.message })
        };
    }
};
