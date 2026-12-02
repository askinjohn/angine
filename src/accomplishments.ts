import type { Mission, Project, State, Task } from './types.js';

export interface MissionJourney { mission: Mission; tasks: Task[]; completedInRange: boolean; agents: string[] }
export interface ProjectJourney { project: Project; missions: MissionJourney[]; completedTasks: number; completedMissions: number; latestCompletion?: string }
export interface AccomplishmentFilters { days: number; project: string; agent: string; includeArchived: boolean }

/** A snapshot of unique, currently completed work. Activity charts retain transition history. */
export function accomplishments(state: State, filters: AccomplishmentFilters, timestamp = Date.now()) {
  const start = new Date(timestamp);
  start.setHours(0, 0, 0, 0);
  if (filters.days) start.setDate(start.getDate() - filters.days + 1);
  const inRange = (date?: string) => !filters.days || Boolean(date && Number.isFinite(Date.parse(date)) && Date.parse(date) >= start.getTime() && Date.parse(date) <= timestamp);
  const canonical = (id: string) => state.projectAliases?.[id] || id;
  const allTasks = [...new Map(Object.values(state.tasks).map(task => [task.id, task])).values()];
  const allMissions = [...new Map(Object.values(state.missions).map(mission => [mission.id, mission])).values()];
  const result: ProjectJourney[] = [];
  const seenProjects = new Set<string>();
  for (const project of Object.values(state.projects)) {
    const projectId = canonical(project.id);
    if (seenProjects.has(projectId)) continue;
    seenProjects.add(projectId);
    const root = state.projects[projectId] || project;
    if (filters.project !== 'all' && projectId !== canonical(filters.project) || !filters.includeArchived && root.archivedAt) continue;
    const journeys: MissionJourney[] = [];
    for (const mission of allMissions.filter(item => canonical(item.projectId) === projectId)) {
      if (!filters.includeArchived && mission.archivedAt) continue;
      const peers = allTasks.filter(task => task.missionId === mission.id);
      const reporters = [...new Set(peers.map(task => task.updatedBy))].sort();
      const tasks = peers.filter(task => task.status === 'completed' && inRange(task.completedAt) && (filters.agent === 'all' || task.updatedBy === filters.agent))
        .sort((a, b) => (b.completedAt || '').localeCompare(a.completedAt || '') || a.title.localeCompare(b.title));
      const completedInRange = mission.status === 'completed' && inRange(mission.completedAt) && (filters.agent === 'all' || reporters.includes(filters.agent));
      if (!tasks.length && !completedInRange) continue;
      journeys.push({ mission, tasks, completedInRange, agents: reporters });
    }
    if (!journeys.length) continue;
    journeys.sort((a, b) => (b.mission.completedAt || b.tasks[0]?.completedAt || '').localeCompare(a.mission.completedAt || a.tasks[0]?.completedAt || ''));
    const dates = journeys.flatMap(item => [...item.tasks.map(task => task.completedAt), ...(item.completedInRange ? [item.mission.completedAt] : [])]).filter((date): date is string => Boolean(date)).sort();
    result.push({ project: root, missions: journeys, completedTasks: journeys.reduce((sum, item) => sum + item.tasks.length, 0), completedMissions: journeys.filter(item => item.completedInRange).length, latestCompletion: dates.at(-1) });
  }
  result.sort((a, b) => (b.latestCompletion || '').localeCompare(a.latestCompletion || '') || a.project.name.localeCompare(b.project.name));
  return { projects: result, totals: { projects: result.length, missions: result.reduce((sum, item) => sum + item.completedMissions, 0), tasks: result.reduce((sum, item) => sum + item.completedTasks, 0) } };
}
