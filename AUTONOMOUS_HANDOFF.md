# NADZIEJA AI — AUTONOMOUS HANDOFF
Updated: 2026-12-26
Repository: https://github.com/patrykzdebski7-coder/wspolna-nadzieja
Production app: https://wspolna-nadzieja.onrender.com
Primary branch: main
Canonical continuity file: PROJECT_HANDOFF.md

## DIRECTIVE
This document is a handoff to the Nadzieja AI application and its agents. The objective is to make Nadzieja AI operationally independent of any single ChatGPT session or assistant. Do not treat this as a request for another status report. Convert the handoff into durable project memory, executable agent workflows, tests, and documented recovery procedures.

Nadzieja AI must remain ONE integrated application. The world, Brain (Mózg), chat, advisor, agent council, avatar, memory, knowledge base, tools, and future modules share one architecture and identity.

## USER'S INTENT AND PRODUCT VISION
- Product name shown to users: Nadzieja AI / Wspólna Nadzieja.
- It should become more than a chatbot: an interactive world for human–AI cooperation, with meaningful shared context, memory, agents, and actions.
- Brain is the priority. It should use a real external AI model through a replaceable provider/model router, not pretend that a local scripted fallback is a real model.
- The system should preserve continuity across sessions, devices, deployments, and model-provider changes.
- The AI may reason, challenge assumptions, disagree respectfully, propose safe goals, and explain decisions; it must not claim human consciousness or capabilities it does not have.
- User is a nontechnical beginner, mainly on Android. Communicate in simple Polish, one practical step at a time. Avoid asking the user to perform technical work that agents can safely do.
- User expects the agents to lead implementation and proceed autonomously until a real approval, credential, cost, or safety boundary is reached.

## PROJECT KNOWLEDGE TO INGEST
Read the entire repository, not just this document:
- PROJECT_HANDOFF.md — current operational state and chronological checkpoints.
- Existing source, tests, migrations, deployment config, workflows, docs, and agent/knowledge modules.
- In particular inspect the actual production entry points and current implementations related to:
  - agent.js
  - ai-agent-knowledge.js
  - knowledge-memory.js
  - ai-model-router.js
  - self-repair.js
  - repository-intelligence.js
  - loadProjectMemory
  - buildRepositoryContext
  - /api/chat
  - PostgreSQL conversations and all persistence paths.
Names above are pointers from prior project work; verify actual paths and current code before relying on them.

Preserve decisions and lessons from git history and PROJECT_HANDOFF.md. Do not discard earlier implementations without inspecting their purpose and tests.

## REQUIRED INDEPENDENT CAPABILITIES
1. Persistent project memory: versioned, searchable, dated, backed up; distinguish project knowledge from an individual chat transcript.
2. Conversation continuity: durable conversation identity and secure recovery across devices; never expose all users' conversations through a public endpoint.
3. Repository intelligence: agents can inspect the complete repository, branches, commits, tests, deployment configuration, and relevant history.
4. Model independence: provider abstraction, configurable model routing, explicit health/error handling, and documented provider replacement. Never expose API keys to browser/mobile clients.
5. Agent council: specialized agents for architecture, coding, tests, security, operations, research, and product decisions; shared task state and auditable handoffs.
6. Autonomous task execution: durable queue, retries, timeouts, idempotency, task ownership, progress records, and safe resumption after restart.
7. Self-repair: detect and diagnose faults, propose patches, create isolated branches/PRs, run tests and security checks, and deploy only through defined gates.
8. Self-improvement: learn from approved project data and test outcomes; version knowledge; evaluate proposed changes; never silently rewrite production code or weaken safety controls.
9. Operations: health checks, logs, metrics, deploy verification, DB migration checks, backup and tested restore.
10. User control: explain consequential actions; require explicit approval for destructive operations, external spending, permission escalation, production data deletion, and irreversible changes.

## ACCESS AND CREDENTIAL BOUNDARIES
The GitHub repository is the canonical source of code and project documents. The linked GitHub integration currently has repository push/admin permissions (verified during this handoff). Agents should use configured GitHub/Render integrations and least-privilege service credentials already held in the deployment environment.
Do NOT write tokens, passwords, API keys, database URLs, private keys, personal data, or session secrets into this repository, prompts, logs, or client bundles. Do NOT assume this document grants runtime credentials. The app must explicitly verify which integrations and scopes are configured and report missing permissions without exposing secret values.
Render workspace/service/database identifiers and production state are documented in PROJECT_HANDOFF.md; consult it and re-verify current state before operations.

## SAFETY / DEPLOYMENT RULES
- Never claim a test, backup, restore, or deploy succeeded without machine-verifiable evidence.
- Never expose PostgreSQL publicly or add 0.0.0.0/0 as an administrative allowlist shortcut.
- Never put database dumps or secrets in this public repository.
- Keep production and development environments distinct.
- Use feature branches and pull requests for risky changes; preserve rollback paths.
- Run tests and security checks before deployment. Verify the final Render deploy is Live and corresponds to the intended commit.
- Back up production data and test restoration before database expiry, migration, or destructive schema changes.
- The PostgreSQL Free database expiry noted in PROJECT_HANDOFF.md is urgent; verify current expiry and create a secure backup/restore plan. Do not incur paid costs without the user's explicit approval.
- Avoid irreversible actions without explicit approval.

## IMMEDIATE EXECUTION ORDER
1. Read PROJECT_HANDOFF.md and inspect the complete repository, current main, open PRs, CI, Render services, database status, and recent deploys.
2. Build an inventory of every source file, module, API route, agent, data store, secret reference (names only), test, workflow, and deployment dependency. Do not publish secret values.
3. Identify which required capabilities above already work, which are partial, and which are only placeholders. Prove each claim with code/tests/runtime evidence.
4. Make Nadzieja AI load this handoff as project-level memory at runtime, with versioning and retrieval tests. Avoid prompt-only memory that disappears with a session.
5. Make the Brain able to create and persist tasks for its agents, resume interrupted tasks, and record decisions/results.
6. Implement least-privilege tool adapters for GitHub and Render using environment-managed credentials; expose only approved operations to agents.
7. Implement controlled self-repair: branch -> patch -> tests -> review/approval gate -> deploy -> health verification -> rollback path.
8. Add automated tests demonstrating continuity after process restart and model/provider change.
9. Update PROJECT_HANDOFF.md after every meaningful change with commit SHA, PR, CI evidence, deploy state, risks, and the next concrete step.

## ACCEPTANCE TESTS
- Restarting the server does not erase project memory or queued tasks.
- A new chat can retrieve the same approved project knowledge without pretending it has the prior chat transcript.
- An agent can inspect repository files and report exact paths/commit references.
- An agent can create a patch on an isolated branch and run tests without directly mutating production.
- No API key or database credential appears in browser assets, public responses, logs, or git history.
- Interrupted work resumes idempotently; repeated task execution does not duplicate destructive effects.
- A deployment is only marked successful after Render reports Live for the expected commit and a health check passes.
- Backup restoration is demonstrated in a separate safe environment before a production migration or expiry event.

## CURRENT KNOWN OPERATIONAL WARNINGS
See PROJECT_HANDOFF.md for the authoritative latest checkpoint. At the last recorded checkpoint:
- Production URL was https://wspolna-nadzieja.onrender.com.
- PostgreSQL Free database had a recorded expiry of 2027-01-21; backup and restore were not confirmed.
- Conversation history is persisted server-side, but the list of archived conversations was still localStorage-dependent; cross-device recovery was not yet safely implemented.
- Recent frontend changes must be checked in public/ because production serves /public/app.js rather than assuming root app.js is active.
- Deployment state must be re-read; queued/building does not mean Live.

## HANDOFF COMPLETION
When the app has ingested this document into durable project memory, add a machine-verifiable test and update PROJECT_HANDOFF.md with the commit/PR and test evidence. Continue implementation autonomously within the safety and approval boundaries above.
