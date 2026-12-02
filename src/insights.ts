import type { Event, State, Task } from './types.js';

export interface ActivityDay { date: string; started: number; completed: number; blocked: number; failed: number }
export interface WorkInsights {
  days: ActivityDay[];
  totals: Omit<ActivityDay, 'date'>;
  agents: Array<{ agent: string; completed: number }>;
}
export function workInsights(state: State, events: Event[], options: { days: number; offset: number; projects?: string[]; agent?: string; timezone?: string; profile?: string }, timestamp = Date.now()): WorkInsights {
  // Offset is the browser's UTC offset, in minutes, so day boundaries match the viewer.
  const formatter = options.timezone ? new Intl.DateTimeFormat('en-CA', { timeZone: options.timezone, year: 'numeric', month: '2-digit', day: '2-digit' }) : undefined;
  const localKey = (time: number) => {
    if (!formatter) return new Date(time - options.offset * 60_000).toISOString().slice(0, 10);
    const parts = formatter.formatToParts(time);
    return ['year', 'month', 'day'].map(type => parts.find(part => part.type === type)!.value).join('-');
  };
  const today = localKey(timestamp);
  const midnight = Date.parse(today + 'T00:00:00Z');
  const days: ActivityDay[] = Array.from({ length: options.days }, (_, index) => ({
    date: new Date(midnight - (options.days - index - 1) * 86_400_000).toISOString().slice(0, 10),
    started: 0, completed: 0, blocked: 0, failed: 0
  }));
  const buckets = new Map(days.map(day => [day.date, day]));
  const previous = new Map<string, string>();
  const agents = new Map<string, number>();
  const included = options.projects ? new Set(options.projects) : undefined;
  for (const event of events) {
    if (!event.type.startsWith('task.')) continue;
    const task = event.payload as Task;
    if (event.type === 'task.removed') { previous.delete(task.id); continue; }
    const before = previous.get(task.id);
    previous.set(task.id, task.status);
    if (before === task.status || !Number.isFinite(Date.parse(event.timestamp))) continue;
    const current = state.tasks[task.id];
    // Resolve old worktree and pre-mission IDs through the current task where possible.
    const projectId = current?.projectId || state.projectAliases?.[task.projectId] || state.missions[task.projectId]?.projectId || task.projectId;
    const missionId = current?.missionId || task.missionId;
    if (state.projects[projectId]?.archivedAt || state.missions[missionId]?.archivedAt) continue;
    if (included && !included.has(projectId) || options.agent && task.updatedBy !== options.agent) continue;
    if (options.profile && state.sessions[task.updatedBySessionId || '']?.profileId !== options.profile) continue;
    const bucket = buckets.get(localKey(Date.parse(event.timestamp)));
    if (!bucket) continue;
    if (task.status === 'in_progress') bucket.started++;
    if (task.status === 'completed') { bucket.completed++; agents.set(task.updatedBy, (agents.get(task.updatedBy) || 0) + 1); }
    if (task.status === 'blocked') bucket.blocked++;
    if (task.status === 'failed') bucket.failed++;
  }
  const totals = days.reduce((sum, day) => ({
    started: sum.started + day.started, completed: sum.completed + day.completed,
    blocked: sum.blocked + day.blocked, failed: sum.failed + day.failed
  }), { started: 0, completed: 0, blocked: 0, failed: 0 });
  return { days, totals, agents: [...agents].map(([agent, completed]) => ({ agent, completed })).sort((a, b) => b.completed - a.completed) };
}
