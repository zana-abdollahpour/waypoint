---
description: Review changes, stage safe files, commit, and push the current branch
---

Review the current changes, create one commit on the current branch, and push it.

1. Inspect the repository state before staging:
   - Run `git status --short --branch`, `git diff`, `git diff --cached`, and `git diff --stat`.
   - For untracked files, read them individually so you understand what would be committed.
   - If there are no changes to commit, say so and stop.

2. Decide what to stage. Stage modified and new files that are part of the change, using explicit paths (`git add -- <path>`). Never use `git add -A`, `git add .`, or `git add -f`.
   - Never stage anything ignored by `.gitignore`. Check suspicious paths with `git check-ignore -v <path>`.
   - Never stage secrets or credentials: no `.env`/`.env.*` files with real values, API keys, tokens, passwords, private keys, or service-account files. `.env.example` is acceptable only when its values are placeholders.
   - Inspect the diff and untracked file contents for secret-like values before staging. If a tracked file contains a secret, leave that file unstaged (use `git restore --staged -- <path>` if needed) and warn the user instead of committing it.
   - Do not edit or discard the user's changes.

3. Verify the staged set:
   - Run `git diff --cached --stat` and `git diff --cached`, and confirm every staged file is intentional and safe.
   - If nothing is staged, explain why and stop.

4. Write a concise commit message that summarizes what changed. Check recent commits with `git log --oneline -5` and follow the repository's style. Do not mention the commit process itself.

5. Commit with `git commit -m "<message>"`.

6. Push to the current branch:
   - Run `git branch --show-current`. If it is empty (detached HEAD), report that and stop without pushing.
   - Check for an upstream with `git rev-parse --abbrev-ref --symbolic-full-name @{u}`.
   - If an upstream exists, run `git push`.
   - If there is no upstream, run `git push --set-upstream origin <branch>`.
   - If the push fails, report the error. Do not force-push or rewrite history.

7. Report the full commit hash (`git rev-parse HEAD`), the branch name, and a one-line summary of what was committed.
