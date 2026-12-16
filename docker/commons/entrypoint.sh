#!/bin/bash

##############################################################################
# GovPay Console - Script di Entrypoint
#
# Configura nginx e avvia il server per l'applicazione Angular.
#
# Variabili d'ambiente supportate:
#   SERVER_PORT           Porta su cui ascolta nginx          (default: 80)
#   GOVPAY_CONSOLE_HOME   Document root dei file statici
#   GOVPAY_CONSOLE_LOGDIR Directory dei log di nginx
#   GOVPAY_API_BACKEND    Se valorizzata, nginx fa da reverse proxy per
#                         /govpay-console-api verso questo backend
#                         (es: https://lab.link.it). Evita problemi di CORS.
#                         Il path lato client e' quello che l'app chiama, cioe'
#                         GOVAPI.GOVPAY di app-config.json.
#   GOVPAY_API_BACKEND_PATH
#                         Path upstream sul backend a cui mappare le chiamate
#                         /govpay-console-api/* (default: /govpay/console-api,
#                         come dichiarato in openapi.yaml di govpay-console-api).
#                         Usare "/" se il backend serve gli endpoint alla radice:
#                         in tal caso il prefisso viene rimosso prima dell'inoltro.
#   GOVPAY_CONSOLE_BASE_PATH
#                         Base path da cui e' servita la console (default: /).
#                         Es. "/govpay-console" per un'installazione
#                         raggiungibile su https://host/govpay-console/. Viene
#                         scritto nel tag <base href> di index.html: tutti gli
#                         URL prodotti dalla build sono relativi, quindi asset,
#                         file di configurazione e rotte Angular si allineano
#                         di conseguenza.
#   GOVPAY_CONSOLE_CSP    Content Security Policy inviata da nginx (default:
#                         policy restrittiva, vedi CSP_DEFAULT). Da estendere
#                         se la console chiama le API o carica font/immagini
#                         da un'altra origine.
#   GOVPAY_CONSOLE_CSP_REPORT_ONLY
#                         "true" invia la policy come
#                         Content-Security-Policy-Report-Only: il browser
#                         segnala le violazioni in console senza bloccare.
#                         "false" (default) la applica (Content-Security-Policy).
##############################################################################

set -e

# Funzioni di logging
log_info() { echo -e "\033[0;32m[INFO]\033[0m $(date '+%Y-%m-%d %H:%M:%S') - $1"; }
log_warn() { echo -e "\033[1;33m[WARN]\033[0m $(date '+%Y-%m-%d %H:%M:%S') - $1"; }
log_error() { echo -e "\033[0;31m[ERROR]\033[0m $(date '+%Y-%m-%d %H:%M:%S') - $1"; }

log_info "========================================"
log_info "Avvio Servizio GovPay Console"
log_info "========================================"

##############################################################################
# Configurazione porta server
##############################################################################

SERVER_PORT=${SERVER_PORT:-80}

##############################################################################
# Base path dell'applicazione
##############################################################################

# Normalizza nella forma "/prefisso/": slash iniziale e finale sempre presenti,
# "/" quando la console sta alla radice.
BASE_PATH="${GOVPAY_CONSOLE_BASE_PATH:-/}"
BASE_PATH="/${BASE_PATH#/}"
BASE_PATH="${BASE_PATH%/}/"

# Il valore finisce sia in index.html sia nella configurazione nginx: si
# accettano solo caratteri leciti in un path, per non doverne fare l'escape.
if ! echo "${BASE_PATH}" | grep -qE '^/[A-Za-z0-9._~/-]*$'; then
    log_error "GOVPAY_CONSOLE_BASE_PATH contiene caratteri non ammessi: ${GOVPAY_CONSOLE_BASE_PATH}"
    exit 1
fi

INDEX_HTML="${GOVPAY_CONSOLE_HOME}/index.html"

if [ ! -f "${INDEX_HTML}" ]; then
    log_error "index.html non trovato in ${GOVPAY_CONSOLE_HOME}"
    exit 1
fi

if ! grep -qE '<base[^>]*href="[^"]*"' "${INDEX_HTML}"; then
    log_error "Nessun tag <base href> in ${INDEX_HTML}: impossibile impostare il base path"
    exit 1
fi

# La sostituzione rimpiazza qualunque valore sia presente, non solo "/", ed e'
# quindi idempotente: sopravvive ai restart del container, dove index.html e'
# gia' stato riscritto da un avvio precedente.
sed -i -E "s#<base[^>]*href=\"[^\"]*\"[^>]*>#<base href=\"${BASE_PATH}\">#" "${INDEX_HTML}"
log_info "Base path applicazione: ${BASE_PATH}"

# Quando la console non sta alla radice la si serve anche sotto il proprio
# prefisso. Serve nelle installazioni in cui il reverse proxy davanti inoltra
# ${BASE_PATH} senza riscriverlo: senza questa location nginx risponderebbe
# index.html anche alle richieste di /prefisso/main-XXX.js, restituendo HTML
# al posto del JavaScript. Dove invece il proxy rimuove il prefisso, le
# richieste arrivano su "/" e questa location semplicemente non viene usata.
BASE_LOCATION_BLOCK=""
if [ "${BASE_PATH}" != "/" ]; then
    BASE_LOCATION_BLOCK=$(cat <<EOF

    location ${BASE_PATH} {
        alias ${GOVPAY_CONSOLE_HOME}/;
        try_files \$uri \$uri/ ${BASE_PATH}index.html;
    }
EOF
)
fi

##############################################################################
# Configurazione applicativa
##############################################################################

# La build di produzione carica assets/config/app-config.json. Prima della
# correzione di link-it/govpay-console#36 caricava app-config.dev.json, e il
# README indicava di montare la configurazione su quel file: un file montato
# li' ora non viene piu' letto.
APP_CONFIG_DIR="${GOVPAY_CONSOLE_HOME}/assets/config"
if grep -qs " ${APP_CONFIG_DIR}/app-config.dev.json " /proc/self/mountinfo; then
    log_warn "Trovato un file montato su ${APP_CONFIG_DIR}/app-config.dev.json: la console non lo legge."
    log_warn "La configurazione dell'installazione va montata su ${APP_CONFIG_DIR}/app-config.json."
fi

##############################################################################
# Blocco opzionale di reverse proxy verso il backend GovPay
##############################################################################

# Path upstream sul backend (default: stesso prefisso, nessun rewrite)
GOVPAY_API_BACKEND_PATH="${GOVPAY_API_BACKEND_PATH:-/govpay/console-api}"

API_PROXY_BLOCK=""
if [ -n "${GOVPAY_API_BACKEND}" ]; then
    # Rimuove eventuale slash finale dal backend
    BACKEND="${GOVPAY_API_BACKEND%/}"
    # Normalizza il path upstream: garantisce lo slash iniziale e rimuove
    # quello finale. "/" o stringa vuota -> upstream sulla radice del backend
    # (il prefisso viene rimosso prima dell'inoltro).
    UPSTREAM_PATH="/${GOVPAY_API_BACKEND_PATH#/}"
    UPSTREAM_PATH="${UPSTREAM_PATH%/}"
    log_info "Reverse proxy /govpay-console-api/ -> ${BACKEND}${UPSTREAM_PATH}/"
    API_PROXY_BLOCK=$(cat <<EOF

    location /govpay-console-api/ {
        proxy_pass ${BACKEND}${UPSTREAM_PATH}/;
        proxy_set_header Host \$proxy_host;
        proxy_set_header X-Real-IP \$remote_addr;
        proxy_set_header X-Forwarded-For \$proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto \$scheme;
        proxy_ssl_server_name on;
    }
EOF
)
else
    log_info "Reverse proxy API non configurato (GOVPAY_API_BACKEND non impostata)"
fi

##############################################################################
# Header di sicurezza (Content Security Policy)
##############################################################################

# Policy di default, tarata sulla build di production:
# - script-src 'self': nessuno script inline (inlineCritical disattivato in
#   angular.json, altrimenti la build aggiunge uno <script> per i fogli CSS);
# - style-src 'nonce-{nonce}': Angular, Material e CDK iniettano <style> a
#   runtime; Angular li marca con il nonce letto da ngCspNonce in index.html.
#   {nonce} diventa $request_id di nginx, diverso a ogni richiesta, scritto
#   sia nell'header sia in index.html (sub_filter su __CSP_NONCE__);
# - img-src data: blob:: i loghi degli enti sono object URL;
# - connect-src 'self': le API passano dal proxy /govpay-console-api/.
#   Il login OAuth2 e' una navigazione verso l'IdP, non una chiamata.
CSP_DEFAULT="default-src 'self'; script-src 'self'; style-src 'self' 'nonce-{nonce}'; img-src 'self' data: blob:; font-src 'self' data:; connect-src 'self'; frame-ancestors 'none'; base-uri 'self'; object-src 'none'; form-action 'self'"
CSP_POLICY="${GOVPAY_CONSOLE_CSP:-${CSP_DEFAULT}}"

# Il valore finisce tra doppi apici nella configurazione nginx: si rifiutano
# i caratteri che chiuderebbero la stringa o verrebbero interpretati da nginx.
if printf '%s' "${CSP_POLICY}" | grep -q '["\\$]' || [ "$(printf '%s' "${CSP_POLICY}" | wc -l)" -gt 0 ]; then
    log_error "GOVPAY_CONSOLE_CSP contiene caratteri non ammessi (\", \\, \$ o a capo)"
    exit 1
fi

# {nonce} si sostituisce dopo il controllo, che rifiuta ogni $ scritto a mano.
CSP_POLICY_NGINX=$(printf '%s' "${CSP_POLICY}" | sed 's/{nonce}/$request_id/g')

case "${GOVPAY_CONSOLE_CSP_REPORT_ONLY:-false}" in
    true)  CSP_HEADER="Content-Security-Policy-Report-Only" ;;
    false) CSP_HEADER="Content-Security-Policy" ;;
    *)
        log_error "GOVPAY_CONSOLE_CSP_REPORT_ONLY deve valere true o false: ${GOVPAY_CONSOLE_CSP_REPORT_ONLY}"
        exit 1
        ;;
esac

##############################################################################
# Generazione configurazione nginx
##############################################################################

NGINX_CONF="/etc/nginx/conf.d/default.conf"

cat > "${NGINX_CONF}" <<EOF
# index.html contiene il nonce della richiesta: non va messo in cache.
map \$sent_http_content_type \$govpay_console_cache_control {
    ~^text/html "no-store";
    default     "";
}

server {
    listen ${SERVER_PORT};
    server_name _;
    root ${GOVPAY_CONSOLE_HOME};
    index index.html;

    # Header di sicurezza: "always" li aggiunge anche alle risposte di errore
    # e a quelle del proxy API. Le location non definiscono add_header propri,
    # quindi li ereditano tutti.
    server_tokens off;
    add_header ${CSP_HEADER} "${CSP_POLICY_NGINX}" always;
    add_header Cache-Control \$govpay_console_cache_control always;
    add_header X-Frame-Options "DENY" always;
    add_header X-Content-Type-Options "nosniff" always;
    add_header Referrer-Policy "strict-origin-when-cross-origin" always;

    # Compressione asset statici
    gzip on;
    gzip_types text/plain text/css application/javascript application/json image/svg+xml;
    gzip_min_length 1024;

    # Nonce della CSP: lo stesso valore dell'header in index.html.
    sub_filter_once off;
    sub_filter __CSP_NONCE__ \$request_id;

    location / {
        try_files \$uri \$uri/ /index.html;
    }
${BASE_LOCATION_BLOCK}${API_PROXY_BLOCK}
    access_log ${GOVPAY_CONSOLE_LOGDIR}/access.log;
    error_log ${GOVPAY_CONSOLE_LOGDIR}/error.log;
}
EOF

log_info "========================================"
log_info "Riepilogo Configurazione"
log_info "========================================"
log_info "Porta Server: ${SERVER_PORT}"
log_info "Document Root: ${GOVPAY_CONSOLE_HOME}"
log_info "Base path: ${BASE_PATH}"
log_info "Log Directory: ${GOVPAY_CONSOLE_LOGDIR}"
log_info "Backend API: ${GOVPAY_API_BACKEND:-<nessuno>}"
[ -n "${GOVPAY_API_BACKEND}" ] && log_info "Path upstream: ${UPSTREAM_PATH:-/}/"
log_info "CSP (${CSP_HEADER}): ${CSP_POLICY}"
log_info "========================================"

# Verifica della configurazione generata
nginx -t

##############################################################################
# Avvio nginx
##############################################################################

log_info "Avvio nginx..."
log_info "========================================"

exec nginx -g "daemon off;"
