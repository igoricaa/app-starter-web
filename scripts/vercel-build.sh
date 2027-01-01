#!/usr/bin/env bash
# Vercel's build command: check the environment (scripts/guard.ts), migrate, then build.
set -euo pipefail

bun scripts/guard.ts
bun scripts/migrate.ts
bun run build
