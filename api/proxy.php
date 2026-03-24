<?php
/**
 * Proxy API Aerodrop
 * ──────────────────
 * Gestiona l'autenticació OAuth2 (client credentials) al costat del
 * servidor i reenvía les peticions a l'API remota, afegint les
 * capçaleres CORS perquè el navegador no les bloquegi.
 *
 * Les credencials (CLIENT_ID, CLIENT_SECRET) romanen al servidor
 * i mai s'exposen al codi del navegador.
 *
 * Ús des de JavaScript:
 *   fetch('api/proxy.php?path=/api/funeral_service/...&page=1&per_page=50')
 *
 * Requereix: PHP ≥ 7.4, extensió cURL habilitada.
 */

// ── Capçaleres CORS ──────────────────────────────────────────────
header('Access-Control-Allow-Origin: *');
header('Access-Control-Allow-Methods: GET, OPTIONS');
header('Access-Control-Allow-Headers: Accept');
header('Content-Type: application/json; charset=utf-8');

if ($_SERVER['REQUEST_METHOD'] === 'OPTIONS') {
    http_response_code(204);
    exit;
}

// ── Configuració ─────────────────────────────────────────────────
require __DIR__ . '/config.php';

// ── Rutes permeses (evita SSRF) ───────────────────────────────────
$ALLOWED_PREFIXES = [
    '/api/funeral_service/',
    '/api/base/person/',
];

// ── Validació del paràmetre 'path' ────────────────────────────────
$apiPath = trim(isset($_GET['path']) ? $_GET['path'] : '');

if ($apiPath === '') {
    http_response_code(400);
    echo json_encode(['error' => 'Paràmetre path obligatori']);
    exit;
}

$allowed = false;
foreach ($ALLOWED_PREFIXES as $prefix) {
    if (strpos($apiPath, $prefix) === 0) {
        $allowed = true;
        break;
    }
}
if (!$allowed) {
    http_response_code(403);
    echo json_encode(['error' => 'Ruta no permesa: ' . $apiPath]);
    exit;
}

// ── Obtenció i caché del token OAuth2 ────────────────────────────

/**
 * Retorna un token vigent des de la caché, o en demana un de nou.
 */
function getToken() {
    if (file_exists(TOKEN_CACHE_PATH)) {
        $raw  = file_get_contents(TOKEN_CACHE_PATH);
        $data = json_decode($raw, true);
        // 30 s de marge per renovar abans de l'expiració real
        if (is_array($data)
            && isset($data['access_token'], $data['expires_at'])
            && $data['expires_at'] > time() + 30
        ) {
            return $data['access_token'];
        }
    }
    return fetchNewToken();
}

/**
 * Demana un nou token al servidor OAuth2 i el guarda a la caché.
 */
function fetchNewToken() {
    $ch = curl_init(AERODROP_BASE_URL . '/o/token/');
    curl_setopt_array($ch, [
        CURLOPT_RETURNTRANSFER => true,
        CURLOPT_POST           => true,
        CURLOPT_POSTFIELDS     => http_build_query([
            'grant_type'    => 'client_credentials',
            'client_id'     => AERODROP_CLIENT_ID,
            'client_secret' => AERODROP_CLIENT_SECRET,
        ]),
        CURLOPT_HTTPHEADER     => ['Content-Type: application/x-www-form-urlencoded'],
        CURLOPT_TIMEOUT        => 15,
        CURLOPT_SSL_VERIFYPEER => true,
    ]);

    $body     = curl_exec($ch);
    $httpCode = curl_getinfo($ch, CURLINFO_HTTP_CODE);
    $curlErr  = curl_error($ch);
    curl_close($ch);

    if ($curlErr) {
        http_response_code(502);
        echo json_encode(['error' => 'Error de xarxa en autenticar: ' . $curlErr]);
        exit;
    }
    if ($httpCode !== 200) {
        http_response_code(502);
        echo json_encode(['error' => 'Autenticació fallida (HTTP ' . $httpCode . ')']);
        exit;
    }

    $json = json_decode($body, true);
    if (!isset($json['access_token'])) {
        http_response_code(502);
        echo json_encode(['error' => 'Resposta de token invàlida']);
        exit;
    }

    $cache = [
        'access_token' => $json['access_token'],
        'expires_at'   => time() + (int)$json['expires_in'],
    ];
    file_put_contents(TOKEN_CACHE_PATH, json_encode($cache), LOCK_EX);

    return $json['access_token'];
}

/** Esborra la caché del token (força renovació). */
function invalidateToken() {
    if (file_exists(TOKEN_CACHE_PATH)) {
        @unlink(TOKEN_CACHE_PATH);
    }
}

// ── Construcció de la URL de destí ───────────────────────────────
$params = $_GET;
unset($params['path']);
$queryString = http_build_query($params);
$targetUrl   = AERODROP_BASE_URL . $apiPath . ($queryString ? '?' . $queryString : '');

// ── Petició a l'API ───────────────────────────────────────────────
function callApi($url, $token) {
    $ch = curl_init($url);
    curl_setopt_array($ch, [
        CURLOPT_RETURNTRANSFER => true,
        CURLOPT_HTTPHEADER     => [
            'Authorization: Bearer ' . $token,
            'Accept: application/json',
        ],
        CURLOPT_TIMEOUT        => 30,
        CURLOPT_SSL_VERIFYPEER => true,
    ]);
    $body     = curl_exec($ch);
    $httpCode = curl_getinfo($ch, CURLINFO_HTTP_CODE);
    $curlErr  = curl_error($ch);
    curl_close($ch);

    return ['body' => $body, 'code' => $httpCode, 'err' => $curlErr];
}

$token  = getToken();
$result = callApi($targetUrl, $token);

// Reintent automàtic si el token ha expirat (401)
if ($result['code'] === 401) {
    invalidateToken();
    $token  = fetchNewToken();
    $result = callApi($targetUrl, $token);
}

if ($result['err']) {
    http_response_code(502);
    echo json_encode(['error' => 'Error de xarxa: ' . $result['err']]);
    exit;
}

http_response_code($result['code']);
echo $result['body'];
