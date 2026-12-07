#!/bin/sh
# Issues an intermediate CA for one server, signed by the root from make-root.sh. The
# server's HTTPS proxy (Caddy) uses it to issue and renew its own site certificates.
#
#   sh scripts/ca/make-intermediate.sh <name> [dir]
#   e.g. sh scripts/ca/make-intermediate.sh coffee.example.com ~/.dialed-ca
#
# Intermediate: EC P-256, 5 years, CA:TRUE pathlen:0, name-constrained to <name> alone,
# so if the server were ever compromised it could vouch for nothing else. Writes
# <dir>/<name>/intermediate.{crt,key}; copy both, and root.crt, to the server.
set -eu
name="${1:?usage: make-intermediate.sh <name> [dir]}"
dir="${2:-$HOME/.dialed-ca}"
case "$name" in (*[!a-z0-9.-]*|.*|*.) echo "That doesn't look like a host name: $name" >&2; exit 1;; esac
[ -e "$dir/root.key" ] || { echo "No root in $dir. Run make-root.sh first." >&2; exit 1; }
out="$dir/$name"
mkdir -p "$out"
umask 077
openssl ecparam -name prime256v1 -genkey -noout -out "$out/intermediate.key"
cat > "$out/intermediate.cnf" <<CNF
[req]
distinguished_name = dn
prompt = no
[dn]
CN = Dialed Homelab Intermediate ($name)
O = Homelab
[ext]
basicConstraints = critical, CA:TRUE, pathlen:0
keyUsage = critical, keyCertSign, cRLSign
subjectKeyIdentifier = hash
authorityKeyIdentifier = keyid:always
nameConstraints = critical, permitted;DNS:$name
CNF
openssl req -new -key "$out/intermediate.key" -config "$out/intermediate.cnf" -out "$out/intermediate.csr"
openssl x509 -req -in "$out/intermediate.csr" -CA "$dir/root.crt" -CAkey "$dir/root.key" -CAcreateserial \
  -sha256 -days 1826 -extfile "$out/intermediate.cnf" -extensions ext -out "$out/intermediate.crt"
rm -f "$out/intermediate.csr"
chmod 644 "$out/intermediate.crt"
openssl verify -CAfile "$dir/root.crt" "$out/intermediate.crt" >/dev/null
echo "Intermediate for $name created in $out. Expires: $(openssl x509 -in "$out/intermediate.crt" -noout -enddate | cut -d= -f2)"
echo "Put a reminder in your calendar a month before that date (renewal: run this script again)."
