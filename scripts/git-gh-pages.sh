#!/usr/bin/env bash
# Git wrapper for gh-pages: supplies GitHub credentials from the gh CLI without
# touching global git configuration. gh-pages runs git in a temporary clone, so
# a repo-local credential helper is not inherited; this wrapper adds it to every
# git invocation.
set -euo pipefail
exec git -c 'credential.helper=!f() { test "$1" = get && printf "username=x-access-token\npassword=%s\n" "$(gh auth token)"; }; f' "$@"
