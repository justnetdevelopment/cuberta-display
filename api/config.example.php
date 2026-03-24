<?php
/**
 * Configuració de l'API Aerodrop — EXEMPLE
 * ─────────────────────────────────────────
 * Copieu aquest fitxer com api/config.php i ompliu els valors reals.
 * MAI afegiu api/config.php al control de versions (git).
 */

define('AERODROP_BASE_URL',      'https://example.ad-funerarias.com');
define('AERODROP_CLIENT_ID',     'EL_TEU_CLIENT_ID');
define('AERODROP_CLIENT_SECRET', 'EL_TEU_CLIENT_SECRET');

define('TOKEN_CACHE_PATH', sys_get_temp_dir() . '/aerodrop_token.json');
