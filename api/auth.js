// ================================================================
// MÒDUL D'AUTENTICACIÓ OAuth2 — Client Credentials Flow
// ----------------------------------------------------------------
// El token s'emmagatzema en memòria del procés JavaScript (no en
// localStorage ni sessionStorage) per minimitzar el risc XSS.
// Es perd en recarregar la pàgina i es renova automàticament.
//
// NOTA CORS: Si l'API no retorna capçaleres CORS permissives, les
// crides des del navegador seran bloquejades. En aquest cas cal
// configurar un proxy invers al servidor que serveixi les pàgines.
//
// Requereix: api/config.js carregat abans (defineix API_CONFIG).
// ================================================================

(function () {
    // ---- Token en memòria (privat al mòdul) --------------------
    let _token        = null;
    let _tokenExpires = 0;       // timestamp (ms) d'expiració

    // ---- Obté un token nou del servidor OAuth2 -----------------
    async function _fetchToken() {
        const body = new URLSearchParams({
            grant_type:    'client_credentials',
            client_id:     API_CONFIG.CLIENT_ID,
            client_secret: API_CONFIG.CLIENT_SECRET
        });

        let res;
        try {
            res = await fetch(API_CONFIG.BASE_URL + '/o/token/', {
                method:  'POST',
                headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
                body
            });
        } catch (err) {
            throw new Error('Error de xarxa en autenticar: ' + err.message);
        }

        if (!res.ok) {
            const txt = await res.text().catch(() => '');
            throw new Error('Autenticació fallida (' + res.status + '). ' + txt);
        }

        const json = await res.json();
        _token        = json.access_token;
        // 30 s de marge per renovar abans de l'expiració real
        _tokenExpires = Date.now() + (json.expires_in - 30) * 1000;
        return _token;
    }

    // ---- API pública (exposada globalment) ---------------------

    /** Retorna el token vigent; renova si ha expirat. */
    window.getToken = async function () {
        if (_token && Date.now() < _tokenExpires) return _token;
        return _fetchToken();
    };

    /** Invalida el token i en força la renovació. Útil després d'un 401. */
    window.forceRefreshToken = async function () {
        _token        = null;
        _tokenExpires = 0;
        return _fetchToken();
    };
})();
