# App Starter (web)

The app-kit starter for custom web apps: TanStack Start on Vercel, Effect services on Neon Postgres with Drizzle, and Better Auth with email codes. Shape replaces this paragraph with what the app is, who uses it, and what makes it special.

## A note from Igor

I like simple systems and software that feels obvious. Don't preserve complexity because it already exists, and don't add machinery because it looks impressive. Understand the real constraint, then build the smallest thing that makes the correct behaviour unsurprising.

Measure twice, cut once, and YAGNI. Fight scope creep.

Treat this file as good defaults, not hard rules. If a rule fights the task in front of you, say so and ask before breaking it.

## The ways to hurt yourself

1. **Touching production.**
   - Never run a migration or a script against production's database, `vercel --prod`, or `vercel env pull` for production.
   - Production changes only by merging to `main`; Vercel's build migrates and deploys it (`scripts/vercel-build.sh`).
   - Never read, print or copy a production URL or key.
2. **Printing secrets.** Never echo, log or commit one. Generate a secret and pipe it straight in: `openssl rand -base64 32 | vercel env add BETTER_AUTH_SECRET development`.
3. **Breaking open tabs.** Users keep the old frontend open after a deploy, so a server function's input and return value change only additively. Removals and renames go in a later PR.
4. **Narrowing data in one step.** It takes three PRs: widen the schema, backfill, then narrow, and only after the backfill has completed. Igor takes a backup first.
5. **Trusting a migration that no real data has met.** Tests run every migration on an empty database, and nothing tries it on a copy of real data before the merge.
   - One that moves or rewrites existing data gets a test: apply the migrations before it, insert rows in the old shape, apply it, check the rows.
   - Vercel's build migrates before it builds, and a build that then fails leaves the old version running. So the old code must work with the new schema.
   - Never edit an applied migration. Change `src/server/schema.ts`, run `bun run db:generate`, and commit the new folder in `drizzle/`.
6. **Using dev from a worktree.** Worktrees share the Neon `dev` branch through `.env.local`. Builders never migrate it or run the dev server; they test with `bun run test`, which starts its own PostgreSQL. Nothing migrates `dev` for an unmerged migration; `/build`'s browser walk runs on `bun run walk:local`.

## Hit every surface

The most common defect is a change that works on the path you tested and is missing everywhere else. Before calling work done, walk this list and say which entries applied:

- **Entry points:** every route, nav item and link that reaches the feature.
- **Roles and tenants:** who may see or do it, and what everyone else sees.
- **Reverse states:** a way in needs a way out and a way to see it.
- **Loading, empty and error states,** at 1440 and 390.
- **Email:** any message the change sends or should send.
- **Seed data:** a new kind of record needs seed rows, so the local copy shows it.
- **Docs:** whether the change makes existing guidance wrong.

## Dev servers

- `bun run setup` installs dependencies and checks out Effect's source in `.repos/effect`. New worktrees run it from `t3.json`, and get `.env.local` and `.repos` linked from the main checkout.
- `bun run dev` runs Vite on port 3000, against the Neon `dev` branch in `.env.local`. Only Igor runs it. It deletes `src/routeTree.gen.ts` first, to work around a nitro beta bug (see `docs/internals/effect-services.md`).
- **Agents run `bun run walk:local`:** the app, built, on a free port, with a throwaway PostgreSQL and the seeded accounts. It reads no `.env.local`, so it can't reach a shared database. Ctrl-C, or SIGINT to its PID, stops all of it.
- Stop what you started, by the PID you captured. Never kill by name or pattern.

## Test data

- `bun run seed` creates the seeded accounts (see `src/server/auth.ts`). It refuses wherever `TEST_OTP_CODE` is unset, which includes production.
- Sign in as a seeded account with the code in `TEST_OTP_CODE`. It works only outside production, and only for seeded addresses. `walk:local` and `bun run e2e` make a new code for each run.

## Verifying

- **Smallest proof:** format the files you touched with `bunx oxfmt <files>`; run the tests that cover the change, plus type-aware lint (`bunx oxlint --type-aware <files>`) and typecheck (`bunx tsc --noEmit`). CI runs the full suite.
- **Tests need PostgreSQL 18**, Neon's version (`brew install postgresql@18`). They start a throwaway cluster, and each test layer gets a fresh copy of the migrated database.
- **Backend changes** ship with focused tests at the service boundary: who may call it, whose data it touches, and the error codes. Copy `src/server/AccountService.test.ts`.
- **Test meaningful behaviour.** No static-render tests, no tests that mirror the implementation, no snapshots.
- **End-to-end:** one Playwright test (sign-in). `bun run e2e` starts its own copy of the app for it; CI does the same. Add one only for a flow whose breaking would really hurt.
- **Browsers:** the browser walk runs on `bun run walk:local` through `e2e mcp` (see `/build` and `.agents/skills/e2e`); otherwise only when Igor asks. `walk:local` writes the ignored `.env.e2e` that the sessions read. Each session opens with `tests/open.e2e.ts`; the walk types the code as the `sign-in-code` secret. Sign-ins as the seeded account must not overlap, so sessions sign in one at a time.

## Pull requests

- Conventional commit titles in plain language, with the Linear key: `feat(account): edit display name (APP-12)`.
- The body follows [docs/agents/build.md](docs/agents/build.md).
- **Every PR runs `/review`** ([review skill](.agents/skills/review/SKILL.md)). Every later commit except a clean merge of `main` gets a re-look.
- **You merge your own PRs.** Do not ask. Once every reviewer has answered, nothing is open on the latest commit, the walk passed (UI) and CI is green, merge as [docs/agents/build.md](docs/agents/build.md) says. Merging deploys production.
- **Igor's word first**, for that exact PR, when it:
  - moves, rewrites or deletes stored data (he takes the backup);
  - changes what people pay, or how billing or sign-in works, or spends money;
  - changes who can see or do something, unless the ticket he approved states that rule and a test proves it;
  - shows users something new for the first time (not code that ships switched off, not a design he picked);
  - sends people outside something it does not send today;
  - weakens a safety gate, a rule in this file or the only test of a rule;
  - can't be undone within an hour, or he asked to see it first.
- For those, ask once per batch, naming each PR, with your pick. Take other work meanwhile.

## Documentation

Most changes need no doc change. Agents can read the code.
- **`docs/internals/`** is for constraints that span files and traps that are hard to see in the source. Before adding a paragraph, ask what a maintainer would get wrong without it.
- **Rewrite or delete** text that a change makes untrue. Never append a second account.
- **`GLOSSARY.md`** holds terms only.
- **`docs/adr/`** is for decisions that are hard to reverse, surprising, and a real trade-off.
- **`docs/decisions.md`** holds product rules in force, one line each, added only on Igor's yes.

## Plans and work artifacts

- Never commit plans, research notes, reports, handovers or scratch files.
- Specs and tickets live in Linear (`docs/agents/issue-tracker.md`). A merged PR is the implementation record.
- Research is saved only when Igor says so.

## How it works

- **Data:** routes load data on the server with `ensureQueryData`, calling server functions (`src/functions/`) through TanStack Query. A server function runs one Effect service call; services query Postgres with Drizzle.
- **Auth:** Better Auth runs inside the app at `/api/auth/*`, with its own connection pool.
  - The root route reads the session on the server, so signed-in pages render with data.
  - `_authed` redirects signed-out visitors on the server.
- **Database:** Neon, through Vercel's Neon integration. The app uses the pooled `DATABASE_URL`; migrations use the direct `DATABASE_URL_UNPOOLED`.
- **Deploys:** only `main` builds on Vercel (`git.deploymentEnabled` in `vercel.json`), with `scripts/vercel-build.sh`. Pull requests get no preview: in older apps previews were most of the Vercel bill.
  - A push to `main` whose changes since the last production deployment touch only `*.md`, `docs/`, `tests/`, `*.test.ts`, `.github/`, `.agents/` or `.claude/` skips the build (`scripts/vercel-skip.sh`). `vercel redeploy` of the live commit always builds, which is how a changed setting gets live.
  - The build refuses everything but production from `main`, and `TEST_OTP_CODE` in production (`scripts/guard.ts`).
  - It migrates under an advisory lock, so concurrent deploys apply migrations one at a time; then it builds.
  - Production uses Neon's `main` branch. `dev` is the project's default branch, so a database branch made by hand holds no production data.
- **When a client needs a link:** screenshots or a recording of `walk:local` first. If that is not enough, ask Igor about a staging setup; don't switch previews back on.

## Where code lives

- `src/server/`: the backend.
  - Read `.repos/effect/LLMS.md` and `docs/internals/effect-services.md` before writing Effect code.
  - `src/server/runtime.ts` holds the only runtime; `run` and `runAuthed` are the only way in.
  - `src/server/schema.ts` is the database schema; `drizzle/` holds the generated migrations.
- `src/functions/`: server functions, one service call each.
- **The reference slice:** `src/server/AccountService.ts`, its test, `src/functions/account.ts` and `src/routes/_authed/account.tsx`. Copy its shape for new features.
- `src/routes/`: pages (file routes); `_authed/` needs a session.
- `src/components/ui/`: shadcn components (Base UI). They own their look.
- `src/lib/`: the auth client and the browser side of errors.
- `scripts/`: the Vercel build, the local copy of the app (`local.ts`), migrations, seed and setup.
- `tests/`: the test database and app layers; `tests/e2e/` holds the one Playwright test.

## Taste

- **Every server function** decodes its input with Effect Schema and makes one service call through `run` or `runAuthed`. Logic lives in services.
- **Errors the user may see** are `Schema.TaggedError`s in `src/server/errors.ts`. Anything else is a defect: logged, never shown.
- **Identity** comes from `CurrentUser`, never from input.
- **Ownership and tenancy:** one `update … where id and owner … returning` statement checks the record and its owner together; no row back answers `NotFound`, for another user's record and a missing one alike. See `docs/internals/effect-services.md`.
- **External services:** an Effect service, provided in `src/server/runtime.ts`.
- **Validation** uses Effect Schema. No Zod unless a dependency forces it.
- UI components own their look. Pick a `variant` or `size`; never restyle one with `className`. Layout goes on a wrapping element. `@shadcn/lint` enforces it. See `docs/internals/web-ui.md` once the UI foundation writes it.
- Inferred types over annotations. `any` is the enemy.
- **Comments** describe how a thing is used, mostly on functions. Never narrate lines. A lint or type suppression carries its reason.

<!-- app-kit:start (kit-owned; refresh replaces this block) -->

## Agents, sessions and routing

The same in every repo. Igor works only in T3 Code. This section wins over any skill.

### Sessions

Once work has Igor's go, start every next step that needs nothing from him yourself. If the Skill tool refuses a typed-only skill the work needs, read its `SKILL.md` and follow it.

- **Shape** (one session): `/grill-with-docs` (ADR only if hard to reverse, surprising and a real trade-off) → one screen Igor approves (approach, spec outline, risks, test seams, `Design:` Paper first or code) → `/to-spec` → spec challenge (blockers only, smallest fix) → `/to-tickets`, with `/design` before it when Paper comes first. The approved screen answers those skills' own questions; ask only what it leaves open. Commit the glossary, decisions and ADRs straight to `main`, then launch `/build` in a fresh thread. Igor can stop at any step.
- **Build:** `/build`, a fresh thread per batch. A small, clear feature (one piece, no new data model, not High-Stakes) skips Shape: `/build <what>` writes one ticket (acceptance criteria, test seam) and builds it.
- **Tiny tweaks** (copy, spacing, a label; nothing High-Stakes): straight to `main`, no PR, no review.

### Routing

- **Models, effort, accounts and reviewers:** Igor's rules file, "Who does what", loaded in every session. One addition: Sonnet 5.6 `medium` builds screens and views that aren't High-Stakes.
- **Review tiers** (High-Stakes or Standard) and procedure: [review skill](.agents/skills/review/SKILL.md). High-Stakes work gets its own PR.
- **Limits:** at most 10 Opus agents (6 at `high`) and 20 Codex agents at once. Never fan out per item. If T3 is unreachable, stop and say so; never swap a model silently.
- **Read-only:** reviews, challenges and batched checks, whichever model runs them. Sol 6.2 writes code only when Igor asks. Gemini 4 Neon writes only the report file a `/research` brief names, and word-for-word copies in the tracker.
- **T3 tasks:** each retry gets a new `clientRequestId`. Only `status: completed` + `workState: result_available` is a result. To replace a task, `task_cancel` it and wait for it to stop. Omit `runtimeMode` on `delegate_task`; `approval-required` is not read-only, it waits for Igor's click per command.
- **Web reads:** a refusal can look like a 404. Then use hosted Firecrawl, also for clicks and logins.
- **Blockers:** don't stall. A choice that can be undone: make it and log it in the ticket or PR. Shared databases, migrations, merges that need his word, manual deploys, spend and irreversible steps stay Igor's.
- **Bugs:** reproduce first, with `diagnosing-bugs`.

<!-- app-kit:end -->

## Agent skills

### Issue tracker

Linear (MCP `<server>`), team `TEAM_KEY`, project `PROJECT_NAME`. See `docs/agents/issue-tracker.md`.

### Domain docs

Single-context. See `docs/agents/domain.md`.
