# Issue Tracker

This project uses a two-tier split between permanent specs and ephemeral build tickets:

## Specs & Tracked Issues (GitHub Issues)

- **Location:** GitHub Issues on `MaltayThePirate/project-wander` (via GitHub MCP tools).
- **Use for:** Feature specs, bugs, and anything worth permanent record-keeping.
- **Operations:** Read (`issue_read`), create (`issue_write`), comment (`add_issue_comment`), and close via PR (`Closes #<n>`).

## Ephemeral Build Tickets (`to-tickets` / `implement-spec`)

- **Location:** Local markdown files under `.scratch/<feature-slug>/issues/<NN>-<slug>.md` (gitignored).
- **Use for:** Vertical-slice implementation tickets created during development to coordinate agents.
- **Worktrees:** Pass the absolute path to the main repo's `.scratch/<feature-slug>/issues/` directory when dispatching worktree subagents so tickets stay readable and updatable without ever being committed.
- **Resolution:** Update ticket status locally as slices complete; delete or leave `.scratch/` untracked when done.

## PRs as a request surface

- **Enabled**: `false`
