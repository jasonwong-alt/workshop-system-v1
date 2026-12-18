FROM nginx:1.29-alpine

# Upstream service URLs. Overridden by docker compose / your orchestrator.
ENV PAYMENT_SERVICE_URL=http://payment-service:3001 \
    LEDGER_SERVICE_URL=http://ledger-service:3002

# The nginx image runs envsubst on /etc/nginx/templates/*.template at startup
# and writes the result to /etc/nginx/conf.d/.
COPY nginx.conf /etc/nginx/templates/default.conf.template
COPY public /usr/share/nginx/html

EXPOSE 80

HEALTHCHECK --interval=10s --timeout=3s --retries=3 \
  CMD wget -q -O /dev/null http://127.0.0.1/ || exit 1
