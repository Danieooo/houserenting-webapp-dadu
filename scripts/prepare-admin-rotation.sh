#!/usr/bin/env bash

set -euo pipefail
umask 077

if [[ ! -t 0 || ! -t 1 ]]; then
  echo "Run this script directly in an interactive Terminal." >&2
  exit 1
fi

current_email=""
new_email=""
new_password=""
confirm_password=""

clear_secrets() {
  current_email=""
  new_email=""
  new_password=""
  confirm_password=""
}
trap clear_secrets EXIT INT TERM

printf "Current admin email: "
IFS= read -r current_email

printf "New admin email: "
IFS= read -r new_email

printf "New password (hidden): "
IFS= read -r -s new_password
printf "\n"

printf "Confirm new password (hidden): "
IFS= read -r -s confirm_password
printf "\n"

if [[ "$new_password" != "$confirm_password" ]]; then
  echo "Password confirmation does not match." >&2
  exit 1
fi

project_root="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd -P)"
printf '%s\0%s\0%s\0' "$current_email" "$new_email" "$new_password" \
  | node "$project_root/backend/scripts/prepare-admin-rotation.js"
