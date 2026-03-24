/**
 * Servidor local per a les pantalles Cuberta
 * ─────────────────────────────────────────
 * Arrenca amb:  node server.js
 * Accedeix a:   http://localhost:3000
 *
 * Fa dues coses:
 *   1. Serveix els fitxers estàtics (HTML, JS, PNG…)
 *   2. Fa de proxy per a les crides a l'API Aerodrop,
 *      afegint les capçaleres CORS necessàries perquè
 *      el navegador no les bloquegi.
 *
 * No requereix cap paquet npm — només Node.js (≥ 14).
 */

'use strict';

const http  = require('http');
const https = require('https');
const fs    = require('fs');
const path  = require('path');

// ── Configuració ────────────────────────────────────────────────
const PORT     = 3000;
const API_HOST = 'cubertaserveisfuneraris.ad-funerarias.com';

const MIME_TYPES = {
    '.html': 'text/html; charset=utf-8',
    '.js':   'application/javascript; charset=utf-8',
    '.css':  'text/css; charset=utf-8',
    '.png':  'image/png',
    '.jpg':  'image/jpeg',
    '.jpeg': 'image/jpeg',
    '.svg':  'image/svg+xml',
    '.ico':  'image/x-icon',
    '.json': 'application/json; charset=utf-8'
};

const CORS_HEADERS = {
    'Access-Control-Allow-Origin':  '*',
    'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type, Authorization'
};

// ── Proxy cap a l'API ────────────────────────────────────────────
function proxyToApi(req, res) {
    // Llegim el cos de la petició (per al POST del token)
    let body = [];
    req.on('data', chunk => body.push(chunk));
    req.on('end', () => {
        const bodyBuffer = Buffer.concat(body);

        // Construïm les capçaleres per a la petició cap a l'API
        const proxyHeaders = {};
        const headersToForward = ['content-type', 'authorization', 'accept'];
        headersToForward.forEach(h => {
            if (req.headers[h]) proxyHeaders[h] = req.headers[h];
        });
        if (bodyBuffer.length > 0) {
            proxyHeaders['content-length'] = bodyBuffer.length;
        }

        const options = {
            hostname: API_HOST,
            port:     443,
            path:     req.url,
            method:   req.method,
            headers:  proxyHeaders
        };

        const proxyReq = https.request(options, proxyRes => {
            res.writeHead(proxyRes.statusCode, {
                'content-type': proxyRes.headers['content-type'] || 'application/json',
                ...CORS_HEADERS
            });
            proxyRes.pipe(res, { end: true });
        });

        proxyReq.on('error', err => {
            console.error('[proxy] Error:', err.message);
            res.writeHead(502, CORS_HEADERS);
            res.end(JSON.stringify({ error: 'Proxy error: ' + err.message }));
        });

        if (bodyBuffer.length > 0) proxyReq.write(bodyBuffer);
        proxyReq.end();
    });
}

// ── Servei de fitxers estàtics ───────────────────────────────────
function serveStatic(req, res) {
    // Ruta per defecte → estat-tanatoris.html
    let urlPath = req.url.split('?')[0];
    if (urlPath === '/') urlPath = '/estat-tanatoris.html';

    const filePath = path.join(__dirname, urlPath);

    // Seguretat: evitar path traversal
    if (!filePath.startsWith(__dirname + path.sep) && filePath !== __dirname) {
        res.writeHead(403); res.end('Forbidden'); return;
    }

    fs.readFile(filePath, (err, data) => {
        if (err) {
            res.writeHead(404);
            res.end('Not found: ' + urlPath);
            return;
        }
        const ext  = path.extname(filePath).toLowerCase();
        const mime = MIME_TYPES[ext] || 'application/octet-stream';
        res.writeHead(200, { 'Content-Type': mime });
        res.end(data);
    });
}

// ── Servidor HTTP ────────────────────────────────────────────────
const server = http.createServer((req, res) => {
    // Preflight CORS (OPTIONS)
    if (req.method === 'OPTIONS') {
        res.writeHead(204, CORS_HEADERS);
        res.end();
        return;
    }

    // Les rutes de l'API es proxegen
    const isApiRoute = req.url.startsWith('/o/')   // token endpoint
                    || req.url.startsWith('/api/'); // endpoints de dades

    if (isApiRoute) {
        proxyToApi(req, res);
    } else {
        serveStatic(req, res);
    }
});

server.listen(PORT, '127.0.0.1', () => {
    console.log('\n✓ Servidor Cuberta en marxa\n');
    console.log('  Pantalles disponibles:');
    console.log('  → http://localhost:' + PORT + '/estat-tanatoris.html');
    console.log('  → http://localhost:' + PORT + '/serveis-funeraris.html');
    console.log('  → http://localhost:' + PORT + '/pgo.html');
    console.log('\n  (Ctrl+C per aturar)\n');
});
