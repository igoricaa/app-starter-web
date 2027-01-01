# app-starter-web

app-kit's starter for custom web apps: TanStack Start on Vercel, Effect services on Neon Postgres with Drizzle, Better Auth with email codes, and shadcn/ui on Base UI.

New apps are created from this template with `/app-setup new <name> web`, the user-level skill in [igoricaa/app-kit](https://github.com/igoricaa/app-kit). It also wires the app's services.

## Inside

- The account page as the reference slice: `src/server/AccountService.ts`, its tests on real PostgreSQL, and `src/routes/_authed/account.tsx`.
- Sign-in with email codes, a seeded test account, and one Playwright test of the flow.
- `bun run walk:local`: the built app on this machine, with a throwaway PostgreSQL and the seeded account. `bun run e2e` runs the Playwright test on such a copy.
- CI: `verify` on every PR and on `main`; `e2e` on every PR. The repository variable `CI_RUNNER` names another runner than GitHub's own.
- `scripts/vercel-build.sh`, the only path to production: merging to `main`. Pull requests get no Vercel preview, and a push that changes only docs or tests skips the build.
- The kit's agent files: `AGENTS.md`, the skills in `.agents/skills/` and `docs/agents/`.

## Links

- [`AGENTS.md`](AGENTS.md): how to work here. Read it first.
- [`docs/internals/effect-services.md`](docs/internals/effect-services.md): Effect, database and auth rules.
- Live: https://app-starter-web.vercel.app
