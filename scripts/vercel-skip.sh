#!/usr/bin/env bash
# Vercel's ignoreCommand, which may be at most 256 characters itself. Exit 0 skips a production build:
# nothing the app is built from changed since the last production deployment. Anything unsure builds,
# and so does a redeploy of the live commit, which is how a changed setting gets live.
set -u

previous=${VERCEL_GIT_PREVIOUS_SHA:-}
[ "${VERCEL_ENV:-}" = production ] && [ -n "$previous" ] || exit 1
[ "$previous" != "$(git rev-parse HEAD)" ] || exit 1

paths=(":/" ":/!*.md" ":/!*.test.ts")
for folder in docs tests .agents .claude .github; do paths+=(":/!$folder"); done
# It also fails when the previous commit is missing from Vercel's shallow clone.
git diff --quiet "$previous" HEAD -- "${paths[@]}" || exit 1
