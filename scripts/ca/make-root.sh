#!/bin/sh
# Creates David's own certificate authority: a root that can vouch only for names under
# one domain. Run once, on the Mac. The keys never enter this repo.
#
#   sh scripts/ca/make-root.sh <domain> [dir]
#   e.g. sh scripts/ca/make-root.sh example.com ~/.dialed-ca
#
# Root: EC P-256, 10 years, CA:TRUE pathlen:1, name-constrained to <domain> and its
# subdomains. Its key stays in <dir> (mode 600) and is used only to sign intermediates.
set -eu
domain="${1:?usage: make-root.sh <domain> [dir]}"
dir="${2:-$HOME/.dialed-ca}"
case "$domain" in (*[!a-z0-9.-]*|.*|*.) echo "That doesn't look like a domain: $domain" >&2; exit 1;; esac
mkdir -p "$dir" && chmod 700 "$dir"
[ -e "$dir/root.key" ] && { echo "A root already exists in $dir. Nothing was changed." >&2; exit 1; }

umask 077
openssl ecparam -name prime256v1 -genkey -noout -out "$dir/root.key"
cat > "$dir/root.cnf" <<CNF
[req]
distinguished_name = dn
prompt = no
[dn]
CN = Dialed Homelab Root CA
O = Homelab
[ext]
basicConstraints = critical, CA:TRUE, pathlen:1
keyUsage = critical, keyCertSign, cRLSign
subjectKeyIdentifier = hash
nameConstraints = critical, permitted;DNS:$domain
CNF
openssl req -x509 -new -key "$dir/root.key" -sha256 -days 3652 \
  -config "$dir/root.cnf" -extensions ext -out "$dir/root.crt"
# The same certificate in DER form, which some Android versions prefer.
openssl x509 -in "$dir/root.crt" -outform der -out "$dir/root.cer"
chmod 644 "$dir/root.crt" "$dir/root.cer"
echo "Root created in $dir. Expires: $(openssl x509 -in "$dir/root.crt" -noout -enddate | cut -d= -f2)"
echo "Next: sh scripts/ca/make-intermediate.sh <name> $dir, then trust root.crt on each device (docs/runbooks/phone-setup.md)."
