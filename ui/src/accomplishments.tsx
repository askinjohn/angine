import { useState } from 'preact/hooks';
import type { State } from '../../src/types';
import { accomplishments, type ProjectJourney } from '../../src/accomplishments';
import { effectiveColor } from '../../src/colors';
import { ProjectGlyph, WorkIcon } from './icons';
import { agentLabel } from './workflow';
import './accomplishments.css';

const href = (type: string, id: string) => `#/${type}/${encodeURIComponent(id)}`;
const dateLabel = (value?: string) => value ? new Date(value).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' }) : 'Date not reported';

function JourneyCard({ journey, state }: { journey: ProjectJourney; state: State }) {
  const { project, missions, completedTasks, completedMissions } = journey;
  return <article class="accomplishment-card" style={{ '--journey-color': effectiveColor(state, project.id) }}>
    <div class="accomplishment-card-top"><span class="accomplishment-glyph"><ProjectGlyph seed={project.id} /></span><div><h3><a href={href('projects', project.id)}>{project.name}<WorkIcon name="arrow" /></a></h3><span>{project.archivedAt ? 'Archived project' : 'Project'} · {dateLabel(journey.latestCompletion)}</span></div></div>
    <div class="accomplishment-card-counts"><span><strong>{completedMissions}</strong> missions completed</span><span><strong>{completedTasks}</strong> tasks completed</span></div>
    <section class="accomplishment-missions" aria-label={`${project.name} mission journeys`}>{missions.map(item => <details key={item.mission.id} class="accomplishment-mission">
      <summary><span class="accomplishment-chevron" aria-hidden="true">›</span><WorkIcon name={item.completedInRange ? 'check' : 'missions'} /><span><strong>{item.mission.name}</strong><small>{item.completedInRange ? 'Completed mission' : 'Completed tasks in an ongoing mission'}{item.mission.archivedAt ? ' · Archived' : ''} · {item.tasks.length} tasks in view</small></span></summary>
      <div class="accomplishment-tasks"><div class="accomplishment-agents"><span>Reporting agents</span>{item.agents.map(agent => <span key={agent}>{agentLabel(agent)}</span>)}</div>
        {item.tasks.length ? <ul>{item.tasks.map(task => <li key={task.id}><WorkIcon name="check" /><a href={href('tasks', task.id)}><strong>{task.title}</strong><span>{agentLabel(task.updatedBy)} · {dateLabel(task.completedAt)}</span></a></li>)}</ul> : <p>No completed tasks have completion dates in this range.</p>}
        <a class="accomplishment-mission-link" href={href('missions', item.mission.id)}>Open mission<WorkIcon name="arrow" /></a>
      </div>
    </details>)}</section>
  </article>;
}

export function YourWork({ state, project, agent }: { state: State; project: string; agent: string }) {
  const [days, setDays] = useState(0);
  const [includeArchived, setIncludeArchived] = useState(false);
  const summary = accomplishments(state, { days, project, agent, includeArchived });
  return <section class="your-work" aria-labelledby="your-work-heading"><div class="your-work-heading"><div><h2 id="your-work-heading">The work you've moved forward.</h2><p>Completed missions and the steps behind them.</p></div><div class="your-work-controls"><label><span>Completed</span><select value={days} onChange={event => setDays(Number(event.currentTarget.value))}><option value={0}>All time</option><option value={7}>Last 7 days</option><option value={30}>Last 30 days</option><option value={90}>Last 90 days</option></select></label><label class="your-work-archives"><input type="checkbox" checked={includeArchived} onChange={event => setIncludeArchived(event.currentTarget.checked)} />Include archived work</label></div></div>
    <div class="accomplishment-totals">{[
      ['projects', 'Projects with completed work', summary.totals.projects],
      ['missions', 'Missions completed', summary.totals.missions],
      ['tasks', 'Unique tasks completed', summary.totals.tasks]
    ].map(([icon, label, value]) => <div key={String(icon)}><span class="accomplishment-total-icon"><WorkIcon name={icon as 'projects'} /></span><strong>{value}</strong><span>{label}</span></div>)}</div>
    {summary.projects.length ? <div class="accomplishment-scroll" tabIndex={summary.projects.length > 4 ? 0 : undefined} role={summary.projects.length > 4 ? 'region' : undefined} aria-label="Project accomplishments"><div class="accomplishment-grid">{summary.projects.map(journey => <JourneyCard key={journey.project.id} journey={journey} state={state} />)}</div></div> : <div class="field-empty"><WorkIcon name="missions" /><h3>No completed work in this view yet.</h3><p>Try another date range, project, or agent, or include archived work.</p></div>}
    <p class="field-footnote">Currently completed work, counted once per task. Date filters use reported completion dates. Reopened tasks return here when completed again. Reporting agents are the latest reporters on a mission’s tasks.</p>
  </section>;
}
