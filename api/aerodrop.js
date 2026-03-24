// ================================================================
// CLIENT DE L'API AERODROP — via proxy PHP
// ----------------------------------------------------------------
// Totes les crides van a api/proxy.php, que gestiona l'autenticació
// OAuth2 al costat del servidor. Cap credencial en el navegador.
//
// Requereix: api/proxy.php accessible al mateix servidor web.
// ================================================================

// URL del proxy PHP (relativa al fitxer HTML que carrega aquest script)
var PROXY_URL = 'api/proxy.php';

// ── Funció base ──────────────────────────────────────────────────
async function _apiRequest(apiPath, params) {
    var url = new URL(PROXY_URL, window.location.href);
    url.searchParams.set('path', apiPath);

    Object.keys(params || {}).forEach(function (k) {
        var v = params[k];
        if (v !== null && v !== undefined && v !== '') {
            url.searchParams.set(k, String(v));
        }
    });

    var res;
    try {
        res = await fetch(url.toString(), {
            headers: { 'Accept': 'application/json' }
        });
    } catch (err) {
        throw new Error('Error de xarxa: ' + err.message);
    }

    if (!res.ok) {
        var txt = '';
        try { txt = await res.text(); } catch (e) { /* ignore */ }
        throw new Error('Error ' + res.status + (txt ? ': ' + txt : ''));
    }

    return res.json();
}

// ── Endpoints públics ────────────────────────────────────────────

/**
 * Llistat de fallecidos recents (deceased/last/list).
 * @param {Object} filters  - Filtres opcionals: name, nif, city, mortuary_room, etc.
 * @param {number} page     - Pàgina (per defecte 1)
 * @param {number} perPage  - Resultats per pàgina (per defecte 200)
 */
function getLastDeceased(filters, page, perPage) {
    filters = filters || {};
    page    = page    || 1;
    perPage = perPage || 200;
    return _apiRequest(
        '/api/funeral_service/funeral-service/deceased/last/list/',
        Object.assign({}, filters, { page: page, per_page: perPage })
    );
}

/**
 * Llistat complet de fallecidos (deceased/list).
 */
function getAllDeceased(filters, page, perPage) {
    filters = filters || {};
    page    = page    || 1;
    perPage = perPage || 50;
    return _apiRequest(
        '/api/funeral_service/funeral-service/deceased/list/',
        Object.assign({}, filters, { page: page, per_page: perPage })
    );
}

/**
 * Resum mortuori per a la pàgina PGO (mortuary-summary/list).
 */
function getMortuarySummary(filters, page, perPage) {
    filters = filters || {};
    page    = page    || 1;
    perPage = perPage || 50;
    return _apiRequest(
        '/api/funeral_service/funeral-service/mortuary-summary/list/',
        Object.assign({}, filters, { page: page, per_page: perPage })
    );
}

/**
 * Detall d'una persona per ID.
 * @param {string|number} id
 */
function getPersonDetail(id) {
    return _apiRequest('/api/base/person/' + encodeURIComponent(id) + '/detail/', {});
}
