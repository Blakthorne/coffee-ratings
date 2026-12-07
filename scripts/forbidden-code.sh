#!/bin/sh
# Code rules a type checker cannot see. Fails with the offending lines.
#  1. The clock is read only in src/time/: no new Date(, Date.now(, .toISOString( or
#     getTimezoneOffset anywhere else in src/.
#  2. No AI or usage-billed service SDKs, anywhere. A hard rule of this project.
set -eu
cd "$(dirname "$0")/.."
fail=0

hits=$(grep -rnE 'new Date\(|Date\.now\(|\.toISOString\(|getTimezoneOffset' src --include='*.ts' --include='*.tsx' | grep -v '^src/time/' || true)
if [ -n "$hits" ]; then
  echo "The clock is read only in src/time/time.ts. Move these there:"
  echo "$hits"
  fail=1
fi

hits=$(grep -rniE "@anthropic-ai|['\"]openai['\"]|@google/generative-ai|@google/genai|langchain|cohere-ai|replicate|@mistralai" package.json src 2>/dev/null || true)
if [ -n "$hits" ]; then
  echo "No AI or usage-billed services in this app (see CLAUDE.md):"
  echo "$hits"
  fail=1
fi

# A form control named like a property of its form (form, action, method, submit, …)
# hides that property, and htmx breaks on the next submit.
hits=$(grep -rnE 'name="(form|action|method|submit|elements|length|target|enctype|reset)"' src --include='*.tsx' || true)
if [ -n "$hits" ]; then
  echo "These control names hide a property of their form; pick another name:"
  echo "$hits"
  fail=1
fi

[ "$fail" -eq 0 ] && echo "Code guards passed."
exit "$fail"
