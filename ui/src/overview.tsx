import { useMemo, useState } from 'preact/hooks';
import type { AgentProfile, Project, ReportingHealth, State, Task } from '../../src/types';
import { effectiveColor } from '../../src/colors';
import { attentionTasks } from '../../src/reporting';
import { profileForTask, profileForSession } from './workflow';
import './overview.css';

const agentNames: Record<string, string> = { codex: 'Codex', claude: 'Claude', antigravity: 'Antigravity', external: 'External' };
const agentLabel = (agent?: string) => agentNames[agent?.trim() || 'external'] || agent?.trim() || 'External';
const ago = (value: string) => {
  const minutes = Math.max(0, Math.floor((Date.now() - Date.parse(value)) / 60_000));
  return minutes < 1 ? 'Just now' : minutes < 60 ? `${minutes}m ago` : minutes < 1440 ? `${Math.floor(minutes / 60)}h ago` : `${Math.floor(minutes / 1440)}d ago`;
};
const href = (kind: string, id?: string) => `#/${kind}${id ? `/${encodeURIComponent(id)}` : ''}`;
const statusLabel = (status: string) => ({ in_progress: 'In progress', completed: 'Completed', blocked: 'Blocked', failed: 'Failed', todo: 'To do', cancelled: 'Cancelled' }[status] || status);

type AgentLoad = { id: string; name: string; tasks: Task[]; profile?: AgentProfile };

export function OverviewDashboard({ state, projects, tasks, health, staleMinutes }: {
  state: State;
  projects: Project[];
  tasks: Task[];
  health: ReportingHealth | null;
  staleMinutes: number;
}) {
  const [view, setView] = useState<'all' | 'running' | 'attention'>('all');
  const attention = useMemo(() => attentionTasks(state, tasks, health, staleMinutes), [state, tasks, health, staleMinutes]);
  const attentionByProject = new Map<string, number>();
  for (const item of attention) attentionByProject.set(item.task.projectId, (attentionByProject.get(item.task.projectId) || 0) + 1);
  const runningMissionCount = (projectId: string) => Object.values(state.missions).filter(m => m.projectId === projectId && !m.archivedAt && m.status === 'running').length;
  const projectRows = projects.filter(project => view === 'all' || view === 'running' && runningMissionCount(project.id) > 0 || view === 'attention' && (attentionByProject.get(project.id) || 0) > 0);
  const visibleProjectIds = new Set(projectRows.map(project => project.id));
  const visibleTasks = tasks.filter(task => visibleProjectIds.has(task.projectId));
  const visibleAttention = attention.filter(item => visibleProjectIds.has(item.task.projectId));

  const loads = new Map<string, AgentLoad>();
  for (const task of visibleTasks.filter(task => ['todo', 'in_progress', 'blocked', 'failed'].includes(task.status))) {
    const profile = profileForTask(state, task);
    const id = profile?.id || task.updatedBy;
    const load = loads.get(id) || { id, name: profile?.name || agentLabel(task.updatedBy), tasks: [], profile };
    load.tasks.push(task);
    loads.set(id, load);
  }
  const agentLoads = [...loads.values()].sort((a, b) =>
    b.tasks.filter(task => task.status === 'in_progress').length - a.tasks.filter(task => task.status === 'in_progress').length ||
    b.tasks.length - a.tasks.length ||
    [...b.tasks].sort((x, y) => y.updatedAt.localeCompare(x.updatedAt))[0].updatedAt.localeCompare([...a.tasks].sort((x, y) => y.updatedAt.localeCompare(x.updatedAt))[0].updatedAt)
  ).slice(0, 6);

  const recentTasks = [...visibleTasks].sort((a, b) => b.updatedAt.localeCompare(a.updatedAt)).slice(0, 6);
  const progressFor = (projectId: string) => {
    const included = tasks.filter(task => task.projectId === projectId && task.status !== 'cancelled');
    const completed = included.filter(task => task.status === 'completed').length;
    return { included: included.length, completed, value: included.length ? Math.round(completed / included.length * 100) : undefined };
  };
  const agentsFor = (project: Project) => {
    const names = new Map<string, string>();
    for (const task of tasks.filter(task => task.projectId === project.id)) {
      const profile = profileForTask(state, task);
      names.set(profile?.id || task.updatedBy, profile?.name || agentLabel(task.updatedBy));
    }
    for (const session of Object.values(state.sessions).filter(session => session.projectId === project.id || session.projectIds?.includes(project.id))) {
      const profile = profileForSession(state, session);
      names.set(profile?.id || session.agent, profile?.name || agentLabel(session.agent));
    }
    return [...names.values()].sort((a, b) => a.localeCompare(b));
  };
  const attentionMessage = (item: { task: Task; reason: string }) => item.reason;

  return <div class="home-dashboard">
    <div class="home-heading">
      <div><span class="overline">WORKSPACE</span><h1>Overview</h1><p>{projects.length} {projects.length === 1 ? 'project' : 'projects'} · {visibleAttention.length ? `${visibleAttention.length} task${visibleAttention.length === 1 ? '' : 's'} need attention` : 'No tasks need attention'}</p></div>
    </div>
    <div class="home-grid">
      <div class="home-primary">
        <section class="home-section home-projects" aria-labelledby="home-projects-heading">
          <div class="home-section-heading"><div><h2 id="home-projects-heading">Projects</h2><span>{projectRows.length} shown</span></div><div class="home-segmented" role="group" aria-label="Filter overview projects">{(['all', 'running', 'attention'] as const).map(key => <button type="button" key={key} class={view === key ? 'selected' : ''} aria-pressed={view === key} onClick={() => setView(key)}>{key === 'all' ? `All ${projects.length}` : key === 'running' ? `Running ${projects.filter(project => runningMissionCount(project.id) > 0).length}` : `Needs attention ${new Set(attention.map(item => item.task.projectId)).size}`}</button>)}</div></div>
          <div class="home-project-list" tabIndex={0} role="region" aria-label="Projects, scroll to see all filtered results">{projectRows.length ? projectRows.map(project => {
            const projectMissions = Object.values(state.missions).filter(mission => mission.projectId === project.id && !mission.archivedAt);
            const progress = progressFor(project.id);
            const latestTask = [...tasks].filter(task => task.projectId === project.id).sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))[0];
            const agentNamesForProject = agentsFor(project);
            const needsAttention = attentionByProject.get(project.id) || 0;
            return <a class="home-project-row" href={href('projects', project.id)} key={project.id}>
              <span class="home-project-color" style={{ background: effectiveColor(state, project.id) }} aria-hidden="true" />
              <div class="home-project-main"><div class="home-project-title"><strong>{project.name}</strong><span class="home-arrow" aria-hidden="true">↗</span></div><span class="home-project-meta">{projectMissions.length} {projectMissions.length === 1 ? 'mission' : 'missions'} · {tasks.filter(task => task.projectId === project.id).length} tasks</span>{latestTask && <span class="home-project-latest">Latest: {latestTask.title} · {agentLabel(latestTask.updatedBy)} · {ago(latestTask.updatedAt)}</span>}</div>
              <div class="home-project-progress">{progress.value == null ? <span class="home-no-progress">No tasks reported</span> : <><div class="home-progress-meta"><span>{progress.completed} / {progress.included} tasks complete</span><strong>{progress.value}%</strong></div><div class="home-progress-track"><span style={{ width: `${progress.value}%` }} /></div></>}</div>
              <div class="home-project-side"><div class="home-project-status">{runningMissionCount(project.id) ? <span class="home-running-count">{runningMissionCount(project.id)} running</span> : <span>{projectMissions.filter(mission => mission.status === 'completed').length} completed</span>}{needsAttention > 0 && <span class="home-attention-count">{needsAttention} attention</span>}</div><div class="home-agent-stack" aria-label={`Agents: ${agentNamesForProject.join(', ') || 'none reported'}`}>{agentNamesForProject.slice(0, 4).map((name, index) => <span key={name} style={{ zIndex: 4 - index }} title={name}>{name.trim().slice(0, 1).toUpperCase()}</span>)}{agentNamesForProject.length > 4 && <span class="home-agent-overflow">+{agentNamesForProject.length - 4}</span>}</div></div>
            </a>;
          }) : <div class="home-empty"><strong>{projects.length ? 'No projects match this view.' : 'No projects reported yet.'}</strong><span>{projects.length ? 'Choose another overview filter.' : 'Connect an agent and start a session to see reported work here.'}</span>{!projects.length && <a href={href('agents')}>Check agent connections</a>}</div>}</div>
        </section>

        <section class="home-section home-recent" aria-labelledby="home-recent-heading"><div class="home-section-heading"><div><h2 id="home-recent-heading">Recent task activity</h2><span>Latest agent-reported task changes</span></div><a href={href('tasks')}>All tasks <span aria-hidden="true">↗</span></a></div>{recentTasks.length ? <div class="home-activity-list">{recentTasks.map(task => <a href={href('tasks', task.id)} key={task.id} class="home-activity-row"><span class={`home-activity-mark ${task.status}`} aria-hidden="true" /><span class="home-activity-copy"><strong>{task.title}</strong><span>{state.projects[task.projectId]?.name || 'Project'} · {state.missions[task.missionId]?.name || 'Mission'} · {agentLabel(task.updatedBy)}</span></span><span class={`home-activity-status ${task.status}`}>{statusLabel(task.status)}</span><time>{ago(task.updatedAt)}</time></a>)}</div> : <div class="home-empty compact"><span>No task reports yet.</span></div>}</section>
      </div>

      <aside class="home-sidebar">
        <section class="home-section home-attention" aria-labelledby="home-attention-heading"><div class="home-section-heading"><div><h2 id="home-attention-heading">Needs attention</h2><span>{visibleAttention.length ? `${visibleAttention.length} reported issues` : 'Based on agent reports'}</span></div><span class={`home-attention-total ${visibleAttention.length ? 'has-items' : ''}`}>{visibleAttention.length}</span></div>{visibleAttention.length ? <div class="home-attention-list">{visibleAttention.slice(0, 6).map(({ task, reason }) => <a href={href('tasks', task.id)} key={task.id} class="home-attention-row"><span class={`home-activity-mark ${task.status}`} aria-hidden="true" /><span><strong>{task.title}</strong><span>{state.projects[task.projectId]?.name} · {state.missions[task.missionId]?.name}</span><em>{attentionMessage({ task, reason })}</em></span></a>)}</div> : <div class="home-clear-state"><span class="home-clear-icon" aria-hidden="true">✓</span><div><strong>All clear</strong><span>No blocked, failed, stale, or disconnected tasks in this view.</span></div></div>}{visibleAttention.length > 6 && <a class="home-more-link" href={href('tasks')}>Review all {visibleAttention.length} tasks <span aria-hidden="true">↗</span></a>}</section>

        <section class="home-section home-agent-work" aria-labelledby="home-agents-heading"><div class="home-section-heading"><div><h2 id="home-agents-heading">Reported open work</h2><span>Grouped by the agent who last updated each task</span></div><a href={href('agents')} aria-label="View agents">↗</a></div>{agentLoads.length ? <div class="home-agent-list">{agentLoads.map(load => {
          const current = load.tasks.filter(task => task.status === 'in_progress').length;
          const latest = [...load.tasks].sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))[0];
          return <a href={href('agents', load.profile?.id)} class="home-agent-row" key={load.id}><span class="home-agent-avatar">{load.name.trim().slice(0, 1).toUpperCase()}</span><span class="home-agent-info"><strong>{load.name}</strong><span>{current} in progress · {load.tasks.length} open tasks</span><span class="home-agent-latest">{latest.title}</span></span><time>{ago(latest.updatedAt)}</time></a>;
        })}</div> : <div class="home-empty compact"><span>No open task reports.</span></div>}</section>
      </aside>
    </div>
    <p class="home-provenance">Progress and attention are based on the latest updates Angine receives from agents.</p>
  </div>;
}
