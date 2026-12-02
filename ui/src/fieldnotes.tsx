import { useEffect, useRef, useState } from 'preact/hooks';
import type { Project, ReportingHealth, State, Task } from '../../src/types';
import { effectiveColor } from '../../src/colors';
import { attentionTasks } from '../../src/reporting';
import { profileForTask } from './workflow';
import { ProjectGlyph, WorkIcon } from './icons';
import { ActivityChart } from './insights';

const href = (kind: string, id?: string) => `#/${kind}${id ? `/${encodeURIComponent(id)}` : ''}`;
const ago = (iso: string) => {
  const minutes = Math.max(0, Math.floor((Date.now() - Date.parse(iso)) / 60_000));
  return minutes < 1 ? 'Just now' : minutes < 60 ? `${minutes}m ago` : minutes < 1440 ? `${Math.floor(minutes / 60)}h ago` : `${Math.floor(minutes / 1440)}d ago`;
};
const agentLabel = (name: string) => ({ claude: 'Claude', codex: 'Codex', grok: 'Grok', antigravity: 'Antigravity', external: 'External' }[name] || name);

function ProjectCard({ project, state, tasks, attention, fresh }: { project: Project; state: State; tasks: Task[]; attention: number; fresh: boolean }) {
  const missions = Object.values(state.missions).filter(mission => mission.projectId === project.id && !mission.archivedAt);
  const running = missions.filter(mission => mission.status === 'running').length;
  const included = tasks.filter(task => task.status !== 'cancelled');
  const completed = included.filter(task => task.status === 'completed').length;
  const percent = included.length ? Math.round(completed / included.length * 100) : undefined;
  const agents = [...new Set(tasks.map(task => profileForTask(state, task)?.name || agentLabel(task.updatedBy)))];
  const latest = [...tasks].sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))[0];
  const color = effectiveColor(state, project.id);
  return <article class={`field-project ${fresh ? 'has-new-report' : ''}`} style={{ '--project-color': color }}>
    <a class="field-project-main" href={href('projects', project.id)}>
      <div class="field-project-top"><span class="field-project-glyph"><ProjectGlyph seed={project.id} /></span><span class={`field-project-status ${running ? 'running' : ''}`}><i />{running ? `${running} running` : included.length && completed === included.length ? 'All complete' : 'No running missions'}</span><WorkIcon name="arrow" className="field-project-arrow" /></div>
      <h3>{project.name}</h3><p>{project.description || `${missions.length} ${missions.length === 1 ? 'mission' : 'missions'} · ${tasks.length} tasks`}</p>
      <div class="field-progress-meta"><span>{included.length ? `${completed} of ${included.length} tasks complete` : 'No tasks reported'}</span><strong>{percent == null ? '—' : `${percent}%`}</strong></div>
      <div class="field-progress-track" role={percent == null ? undefined : 'progressbar'} aria-label={`${project.name} tasks completed`} aria-valuemin={0} aria-valuemax={100} aria-valuenow={percent}><span style={{ transform: `scaleX(${(percent || 0) / 100})` }} /></div>
      <div class="field-project-bottom"><span>{missions.length} missions · {ago(latest?.updatedAt || project.updatedAt)}</span><span class="field-avatars" aria-label={`Agents: ${agents.join(', ') || 'none reported'}`}>{agents.slice(0, 3).map(name => <span key={name} title={name}>{name.slice(0, 2)}</span>)}{agents.length > 3 && <span>+{agents.length - 3}</span>}</span></div>
      {attention > 0 && <div class="field-project-attention"><WorkIcon name="attention" /><span>{attention} {attention === 1 ? 'task needs' : 'tasks need'} attention</span><WorkIcon name="arrow" /></div>}
    </a>
    <details class="field-mission-preview"><summary><WorkIcon name="missions" /><span>Explore missions</span><span class="field-disclosure">+</span></summary><div class="field-mission-content">{missions.slice(0, 4).map(mission => <a key={mission.id} href={href('missions', mission.id)}><span class={`field-mission-dot ${mission.status}`} /><span>{mission.name}</span><small>{mission.status === 'running' ? 'Running' : mission.status === 'completed' ? 'Done' : mission.status}</small></a>)}{missions.length > 4 && <a href={href('projects', project.id)}>View all {missions.length} missions <WorkIcon name="arrow" /></a>}{!missions.length && <p>No missions reported yet.</p>}</div></details>
  </article>;
}

export function OverviewDashboard({ state, projects, tasks, health, staleMinutes, agent = 'all', profile = 'all' }: {
  state: State; projects: Project[]; tasks: Task[]; health: ReportingHealth | null; staleMinutes: number; agent?: string; profile?: string;
}) {
  const [view, setView] = useState<'all' | 'running' | 'attention'>('all');
  const [fresh, setFresh] = useState<string[]>([]);
  const previous = useRef<Record<string, string>>();
  useEffect(() => {
    const versions = Object.fromEntries(projects.map(project => [project.id, tasks.filter(task => task.projectId === project.id).map(task => task.updatedAt).sort().at(-1) || '']));
    if (previous.current) {
      const changed = Object.keys(versions).filter(id => versions[id] && previous.current?.[id] !== undefined && previous.current[id] !== versions[id]);
      setFresh(changed);
    }
    previous.current = versions;
    const timeout = setTimeout(() => setFresh([]), 1600);
    return () => clearTimeout(timeout);
  }, [state.seq]);
  const projectIds = new Set(projects.map(project => project.id));
  const scopedTasks = tasks.filter(task => projectIds.has(task.projectId) && (agent === 'all' || task.updatedBy === agent) && (profile === 'all' || profileForTask(state, task)?.id === profile));
  const attention = attentionTasks(state, scopedTasks, health, staleMinutes);
  const attentionCount = (id: string) => attention.filter(item => item.task.projectId === id).length;
  const runningCount = (id: string) => Object.values(state.missions).filter(mission => mission.projectId === id && !mission.archivedAt && mission.status === 'running').length;
  const rows = projects.filter(project => view === 'all' || view === 'running' && runningCount(project.id) > 0 || view === 'attention' && attentionCount(project.id) > 0);
  const loads = new Map<string, { id: string; name: string; tasks: Task[] }>();
  for (const task of scopedTasks.filter(task => ['todo', 'in_progress', 'blocked', 'failed'].includes(task.status))) {
    const profile = profileForTask(state, task);
    const id = profile?.id || task.updatedBy;
    const load = loads.get(id) || { id: profile?.id || '', name: profile?.name || agentLabel(task.updatedBy), tasks: [] };
    load.tasks.push(task); loads.set(id, load);
  }
  const recent = [...scopedTasks].sort((a, b) => b.updatedAt.localeCompare(a.updatedAt)).slice(0, 3);
  return <div class="field-overview">
    <div class="field-page-heading"><div><span class="field-eyebrow">{new Date().toLocaleDateString(undefined, { weekday: 'long', month: 'long', day: 'numeric' })}</span><h1>Your work, in view.</h1></div><a class="field-insights-link" href={href('insights')}><WorkIcon name="insights" />Explore insights<WorkIcon name="arrow" /></a></div>
    <section class="field-metrics" aria-label="Workspace summary">{[
      ['Projects', projects.length, 'In this view', 'projects'],
      ['Running missions', projects.reduce((sum, project) => sum + runningCount(project.id), 0), 'Latest reported status', 'missions'],
      ['Tasks in progress', scopedTasks.filter(task => task.status === 'in_progress').length, 'Reported by agents', 'tasks'],
      ['Needs attention', attention.length, 'Blocked, failed, or quiet', 'attention']
    ].map(([label, count, foot, icon]) => <div key={String(label)}><span class="field-metric-label"><WorkIcon name={icon as 'projects'} />{label}</span><strong>{count}</strong><span class="field-metric-foot">{foot}</span></div>)}</section>
    <div class="field-home-grid"><div class="field-home-main">
      <section aria-labelledby="field-projects-heading"><div class="field-section-heading"><h2 id="field-projects-heading">Your projects <span>{rows.length}</span></h2><div class="field-segmented" role="group" aria-label="Filter overview projects">{(['all', 'running', 'attention'] as const).map(key => <button key={key} type="button" aria-pressed={view === key} onClick={() => setView(key)}>{key === 'all' ? 'All' : key === 'running' ? 'In progress' : 'Attention'}</button>)}</div></div>
      <div class="field-project-scroll" tabIndex={rows.length > 6 ? 0 : undefined} role={rows.length > 6 ? 'region' : undefined} aria-label="Projects"><div class="field-project-grid">{rows.map(project => <ProjectCard key={project.id} project={project} state={state} tasks={scopedTasks.filter(task => task.projectId === project.id)} attention={attentionCount(project.id)} fresh={fresh.includes(project.id)} />)}{!rows.length && <div class="field-empty"><ProjectGlyph seed="angine" /><h3>{projects.length ? 'No projects in this view.' : 'Your next project starts here.'}</h3><p>{projects.length ? 'Choose a different project filter.' : 'Connect an agent and ask it to report its work.'}</p><a href={href('agents')}>View agent connections <WorkIcon name="arrow" /></a></div>}</div></div></section>
      <ActivityChart compact seq={state.seq} projectIds={[...projectIds]} agent={agent} profile={profile} />
    </div><aside class="field-home-aside">
      <section class="field-panel field-attention"><div class="field-panel-heading"><h2>Needs your attention</h2><span class="field-count">{attention.length}</span></div>{attention.length ? <div class="field-attention-list">{attention.slice(0, 5).map(({ task, reason }) => <a key={task.id} href={href('tasks', task.id)}><WorkIcon name="attention" /><div><strong>{task.title}</strong><span>{state.projects[task.projectId]?.name} / {state.missions[task.missionId]?.name}</span><small>{reason}</small></div><WorkIcon name="arrow" /></a>)}</div> : <div class="field-all-clear"><WorkIcon name="check" /><strong>Room to focus.</strong><span>No tasks need attention in this view.</span></div>}{attention.length > 5 && <a class="field-panel-link" href={href('tasks')}>Review all {attention.length} tasks<WorkIcon name="arrow" /></a>}</section>
      <section class="field-panel"><div class="field-panel-heading"><h2>Reported open work</h2><a href={href('agents')} aria-label="View agents"><WorkIcon name="arrow" /></a></div>{[...loads.values()].sort((a, b) => b.tasks.length - a.tasks.length).slice(0, 4).map(load => <a class="field-agent-row" key={load.name} href={href('agents', load.id || undefined)}><span class="field-agent-glyph"><WorkIcon name="agents" /></span><span><strong>{load.name}</strong><small>{load.tasks.filter(task => task.status === 'in_progress').length} in progress · {load.tasks.length} open</small></span></a>)}{!loads.size && <p class="field-empty-copy">No open task reports.</p>}</section>
      <section class="field-panel"><div class="field-panel-heading"><h2>Latest task reports</h2></div>{recent.map(task => <a class="field-recent-row" key={task.id} href={href('tasks', task.id)}><WorkIcon name={task.status === 'completed' ? 'check' : 'signal'} /><span><strong>{task.title}</strong><small>{state.projects[task.projectId]?.name} · {agentLabel(task.updatedBy)} · {ago(task.updatedAt)}</small></span></a>)}{!recent.length && <p class="field-empty-copy">No task reports yet.</p>}</section>
    </aside></div>
  </div>;
}
