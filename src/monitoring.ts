import type { State, WorkUpdate } from './types.js';

export function latestMonitoring(updates: WorkUpdate[]): WorkUpdate[] {
  const latest = new Map<string, WorkUpdate>();
  for (const update of updates) {
    if (update.phase !== 'monitoring') continue;
    const key = JSON.stringify([update.projectId, update.missionId || null]);
    const previous = latest.get(key);
    if (!previous || update.reportedAt >= previous.reportedAt) latest.set(key, update);
  }
  return [...latest.values()].sort((a, b) => b.reportedAt.localeCompare(a.reportedAt));
}

export function activeMonitoring(state: State, updates: WorkUpdate[]): WorkUpdate[] {
  return latestMonitoring(updates).filter(update => update.status !== 'completed'
    && !state.projects[update.projectId]?.archivedAt
    && (!update.missionId || !state.missions[update.missionId]?.archivedAt));
}
