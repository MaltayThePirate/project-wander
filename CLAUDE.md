# Project: Wander

## Mission
There is a popular web application today called Wanderlog. Wanderlog provides tools for planning and executing on a Trip typically in another city, country, or town. This tool feels hard to use and "heavy" providing information overload. There is room for a product that accomplishes the same task but with minimal overhead focusing on a less structured approach to travel. 

This project is building a new set of tools from scratch to deliver a more minimalist travel planning application. 

---

## Directory Layout
- **`docs/`**: Source of truth for markdown documentation, including:
  - Product Requirements Document (`docs/prd.md`)
  - Technical Design (`docs/technical_design.md`)
  - Release 1 User Stories grouped by product area (`docs/user-stories/`)
  - Implementation Plans (`docs/plans/`)
  - Outstanding work issue definitions (`docs/issues/`)
- **`tripsapi/`**: Backend API Ruby on Rails server for Trips.
- **`webui/`**: Frontend React Next.js web application for the product.
- **`e2e/`**: Playwright E2E test suite (`npm run test:e2e`; uses dedicated ports `3002`/`3003` via `playwright.config.ts`).
- **`DOMAIN.md`**: Business domain model description (also duplicated in `tripsapi/DOMAIN.md`).
- **`CODING_STANDARDS.md`**: Review-time standards for cross-view parity and E2E test resilience.

---

## References & Source of Truth
The following markdown files should be considered the source of truth for the high-level direction of the project:
- The Product Requirements Document is under `./docs/prd.md`
- The Technical Design is documented in `./docs/technical_design.md`
- The Business Domain Model is documented in `./DOMAIN.md`

Before making any decisions in implementation that may affect the design or user experience, ALWAYS validate that it aligns with these files. If I ever ask you to do something that would violate this source of truth, immediately halt the task and raise the violation as a blocker and ask if the documents need to be updated. 

---

## Pull Request & Branching Guidelines
When working on any issue or feature:
1. **Feature Branches:** Always create and work on a separate feature branch (never work directly on `main`).
2. **Pull Requests:** Submit all completed work as a Pull Request targeting `main`.
3. **High-Level Landing Page Description:** Every PR must include a clear, comprehensive description that acts as an overview and landing page for reviewers, explaining the architectural and functional context of the changes.
4. **Targeted User Stories:** The PR description must explicitly list all User Stories being addressed by the PR using their release keys (e.g., `R1-A-01`, `R1-B-03`).
5. **Logical Commit Philosophy:** Commits must represent clean, specific logical tasks accomplished (e.g. separate backend models/API commits from frontend UI feature commits and bug/resolution fixes), keeping the history easy for reviewers to audit step-by-step.
6. **User Stories Completion:** Any implemented user stories must be updated to status `✅ Done` in their respective markdown files under `docs/user-stories/` in the same PR.

## Agent skills

### Issue tracker

Specs live in GitHub Issues; ephemeral build tickets (`to-tickets` / `implement-spec`) live in gitignored `.scratch/`. See `docs/agents/issue-tracker.md`.

### Triage labels

Canonical triage roles mapped to repo labels. See `docs/agents/triage-labels.md`.

### Domain docs

Single-context layout (`DOMAIN.md`/root docs). See `docs/agents/domain.md`.

## MCP & Credentials Configuration

To enable GitHub MCP operations and secure Git credential persistence across sessions:
1. **GitHub Personal Access Token (PAT):** Generated from GitHub Settings → Developer Settings → Personal Access Tokens (Classic or Fine-grained) with `repo` scope permissions.
2. **MCP Integration:** Configured via project-root `.mcp.json` containing:
   ```json
   {
     "mcpServers": {
       "github": {
         "command": "npx",
         "args": ["-y", "@modelcontextprotocol/server-github"],
         "env": {
           "GITHUB_PERSONAL_ACCESS_TOKEN": "<YOUR_PAT>"
         }
       }
     }
   }
   ```
3. **Git Credentials Persistence:** Stored locally in `.git/credentials/store` using Git's credential helper (`git config --local credential.helper 'store --file=.git/credentials/store'`).


