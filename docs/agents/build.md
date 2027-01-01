# This app's facts for /build and /review

The two skills are the same in every repo. What is only true here is in this file.

## Build

- **Worktree:** `git worktree add ../<app>-wt/<slug> -b <feat|fix|chore>/<slug> origin/main`, then the setup command from `t3.json` in it.
- **Design doc:** `docs/internals/web-ui.md`. The UI foundation (`/design`) writes it, before any screen.
- **PR body** has no template: the problem and the fix; before/after screenshots when the look changed; the door line ("Two-way door: a flag flip reverts it", or "One-way door: drops column X"); the Linear links; `Surfaces:`; who built it; the Review line.

## Walk

- **Where:** on `bun run walk:local` in the PR's worktree, started in the background. It prints `Ready` with the app's address when it is up. Each worktree has its own copy and database, so walks may run side by side; within one worktree, one at a time, because they share `.env.e2e`.
- **Walker:** runs in that worktree, one session at a time, because sign-ins as the one seeded account must not overlap: `open_session { target, test: "tests/open.e2e.ts" }`. It signs in by typing the `sign-in-code` secret by name, takes no screenshot until it is signed in (screenshots mask only password fields), uses the app's own theme switch, restores data it changed, and closes every session.
- **What it checks:** `docs/design.md` → The review pass, on the changed screens. For the UI foundation, navigation, shared components, new interaction patterns, auth, money and permissions: every state, both themes, long content and focus.
- Stop the copy when the walk ends (SIGINT to its PID). That also deletes its database and `.env.e2e`.
- Codex loads the `e2e` tools only in a folder it trusts (`/app-setup` does that).

## Merge

From the main checkout, one PR at a time:

1. The PR's head must be the commit the Review line names, or that plus clean merges of `main`. Then `gh pr update-branch <n>`, `git pull --ff-only` in the worktree, and `gh pr ready <n>`.
2. `gh pr checks <n> --watch`, then `gh pr checks <n> --json name,bucket --jq '.[] | select(.name == "verify" or .name == "e2e") | .bucket'` must print `pass` twice. No Vercel build runs before the merge. `skipping` is the draft's old result. A real failure: `gh pr ready <n> --undo`.
3. If `main` moved, start again at 1. Otherwise, at once: `gh pr merge <n> --squash --delete-branch --match-head-commit <that head> --subject "<PR title> (#<n>)" --body "Co-Authored-By: <builder model attribution>"`.
4. Confirm shipped: the merge SHA's deployment is Ready (or skipped, because nothing the app is built from changed), and `/sign-in` and `/api/auth/ok` return 200.

**A deploy that fails** shows after the merge, and the old version stays live. Fix it at once. If its log shows that the migration ran, neither a revert nor a redeploy undoes it: check that the live version works with the new schema, and fix forward with a new migration.

CI that never started because of GitHub billing: run what the required checks run on that exact commit, put the results in the PR, and merge if all pass. Any other red CI blocks.

## High-Stakes, besides the review skill's list

- a server function's input or return value that changes other than by adding.

Only Igor dismisses a Critical or High finding on a High-Stakes PR that names its concrete failing case, or the rule left without its only test (his rule, 23 December).

## Invariants

- Every server function checks who is asking, and the tenant through the record itself. Another user's record answers like a missing one.
- Server-only code is never reachable from a client. Every argument is validated. Returns are narrow.

## Users

Signed out, and every role the app has.
