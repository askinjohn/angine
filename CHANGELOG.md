# Release notes

## 0.5.0 — Your work

- Add Your work within Insights: project accomplishment cards with expandable mission and task journeys, reporting agents, and unique completion totals.
- Add completion-date and archived-work filters; keep undated legacy completions in All time and exclude reopened tasks from completion totals.

## 0.4.1 — Monitoring visibility and history

- Add a separate Monitoring page with Active and History views and project filtering.
- Remove completed monitoring checks from active summaries while preserving report history.
- Add a saved dashboard visibility preference, with Hide monitoring and a restore control on the Monitoring page.

## 0.4.0 — Fieldnotes and daily insights

- Redesign the local dashboard with Fieldnotes navigation, project cards, expandable missions, focused attention items, and recent task reports.
- Add daily task transition charts for 7, 14, 30, and 90 days, including project, agent, and overview profile filtering, accessible daily tables, and completion counts by reporting agent.
- Count recorded transitions rather than repeated reports; support reopened tasks, merged worktrees, archived work, and the viewer's historical timezone offsets.
- Add custom hierarchy icons and project glyphs, locally hosted open-license fonts, and brief animations with reduced-motion support.
- Keep sample design comparison pages in the repository's design folder and out of the npm archive.


## 0.3.0 — Native desktop notifications

- Add optional native macOS and Linux notifications for agent-reported task completion, blockers, and failures, with per-agent filters in Preferences.
- Deliver notifications from the local Angine daemon, so the dashboard may be closed while the daemon is running.
- Store notification preferences with local Angine data and add a test notification control.
- Remove the workspace terminal-launch action; Angine continues to display reported terminal metadata and supported attach actions.

## 0.2.1 — Robust Antigravity setup

- Treat an empty Antigravity MCP config as an empty configuration so `angine setup` can recover it safely. Existing config files are backed up before Angine writes its settings.
- Include the affected config path in errors when Antigravity settings contain invalid JSON.

## 0.2.0 — Monitoring and Antigravity

- Add `report_update` checkpoints for requests, implementation, deployment, monitoring, and blockers. Mission checkpoints also appear on the parent project.
- Add a highlighted Monitoring view with environment, latest check, status, and next-step details.
- Add Antigravity setup, automatic detection in `angine setup`, diagnostics, and clean uninstall while preserving unrelated MCP configuration and guidance.
- Add `angine stop` and consistent local history backups with `angine backup`.
- Expand CI to Ubuntu, macOS, and Windows on Node 20 and 22; include a fresh npm archive smoke check.

## 0.1.1 — Worktrees, colors, and graph

- Add a live React Flow graph tab with pan/zoom, draggable nodes, minimap, filtering, inherited colors, and saved node positions.

- Group Git worktrees under their shared repository while retaining workspace paths and observed branches.
- Merge existing worktree projects with a backup; preserve mission/task/session IDs, archived work, project links, and event history.
- Add a default color per project, inherited by missions and tasks, with editable project colors and optional mission overrides.

## 0.1.0 — Initial local MVP

- Project → Missions → Tasks, with workspace grouping, mission pages and filters, and automatic migration preserving IDs/history.
- Agent-reported mission plans and task updates over MCP, CLI, and local HTTP.
- Setup integration for Codex and Claude Code, with automatic server startup on reporting.
- Project and task pages, status lists, progress, and independently scrolling board columns.
- Agent/profile/project filtering, saved filters, stale indicators, and configurable browser alerts.
- Profiles, reported sessions and child-agent IDs, shared projects, related tasks, and blocker details.
- Archive/restore controls that preserve local history.
- Metadata persistence, input validation, token-protected HTTP reporting, and same-origin dashboard edits.
- A restart command for loading server updates, with proactive UI/server compatibility notices.
- MCP reporter heartbeat, connection check, accepted/rejected report diagnostics, and a compact needs-attention summary.
- Expandable connection instructions and secondary filters to keep the main views concise.

This version depends on agents reporting their work. Shared team hosting, Wi-Fi/mobile access, independent observation, and alerts with no open dashboard tab are future work.
