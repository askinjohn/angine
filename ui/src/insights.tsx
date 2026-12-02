import { useEffect, useState } from 'preact/hooks';
import type { State } from '../../src/types';
import type { WorkInsights } from '../../src/insights';
import { WorkIcon } from './icons';
import { YourWork } from './accomplishments';

export function ActivityChart({ seq, projectIds, agent = 'all', profile = 'all', compact = false }: { seq: number; projectIds: string[]; agent?: string; profile?: string; compact?: boolean }) {
  const [range, setRange] = useState(14);
  const [result, setResult] = useState<{ key: string; data: WorkInsights }>();
  const [error, setError] = useState('');
  const [retry, setRetry] = useState(0);
  const [selected, setSelected] = useState<string>();
  const scope = [...projectIds].sort().join(',');
  const dayKey = new Date().toLocaleDateString();
  const key = `${scope}:${agent}:${profile}:${range}:${dayKey}`;
  useEffect(() => {
    const controller = new AbortController();
    setError('');
    const params = new URLSearchParams({ days: String(range), offset: String(new Date().getTimezoneOffset()), projects: scope });
    if (agent !== 'all') params.set('agent', agent);
    if (profile !== 'all') params.set('profile', profile);
    params.set('timezone', Intl.DateTimeFormat().resolvedOptions().timeZone);
    fetch(`/api/insights?${params}`, { signal: controller.signal }).then(async response => {
      if (!response.ok) throw new Error(response.status === 404 ? 'Restart Angine to load activity charts.' : 'Activity history is unavailable.');
      return response.json() as Promise<WorkInsights>;
    }).then(data => { if (!controller.signal.aborted) setResult({ key, data }); }).catch(failure => {
      if (!controller.signal.aborted) setError(failure.message || 'Activity history is unavailable.');
    });
    return () => controller.abort();
  }, [seq, scope, agent, profile, range, dayKey, retry]);
  const data = result?.key === key ? result.data : undefined;
  const max = Math.max(1, ...data?.days.flatMap(day => [day.started, day.completed]) || []);
  const picked = data?.days.find(day => day.date === selected);
  const label = (date: string) => new Date(date + 'T12:00:00').toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
  return <section class={`field-panel field-activity ${compact ? 'compact' : ''}`} aria-labelledby="activity-chart-heading">
    <div class="field-panel-heading"><div><h2 id="activity-chart-heading">Work in motion</h2><span>Agent-reported task transitions</span></div><label class="chart-range"><span class="visually-hidden">Activity date range</span><select value={range} onChange={event => { setRange(Number(event.currentTarget.value)); setSelected(undefined); }}>{[7, 14, 30, 90].map(days => <option key={days} value={days}>Last {days} days</option>)}</select></label></div>
    {error ? <div class="field-chart-empty" role="status"><WorkIcon name="signal" /><p>{error}</p><button class="secondary-button" onClick={() => setRetry(value => value + 1)}>Try again</button></div> : !data ? <div class="field-chart-empty"><span>Loading activity history…</span></div> : <>
      {!compact && <div class="insight-metrics">{(['started', 'completed', 'blocked', 'failed'] as const).map(kind => <div key={kind}><span>{kind === 'completed' ? 'Completions' : kind === 'started' ? 'Starts' : kind === 'blocked' ? 'Blocked reports' : 'Failed reports'}</span><strong>{data.totals[kind]}</strong></div>)}</div>}
      <div class="field-chart-legend"><span><i />Started</span><span><i />Completed</span></div>
      <figure class="field-chart-figure">
        <div class="field-chart-wrap"><div class="field-chart-axis" aria-hidden="true"><span>{max}</span><span>{Math.round(max / 2)}</span><span>0</span></div><div class="field-chart-plot" style={{ '--days': data.days.length }}>{data.days.map((day, index) => <button type="button" key={day.date} class={`field-chart-day ${selected === day.date ? 'selected' : ''}`} onClick={() => setSelected(day.date)} aria-label={`${label(day.date)}: ${day.started} started, ${day.completed} completed, ${day.blocked} blocked, ${day.failed} failed`} aria-pressed={selected === day.date}>
          <span class="field-chart-bars"><i style={{ height: `${day.started / max * 100}%` }} /><i style={{ height: `${day.completed / max * 100}%` }} /></span>
          {(index === 0 || index === data.days.length - 1 || index === Math.floor(data.days.length / 2)) && <span class="field-chart-date">{label(day.date)}</span>}
        </button>)}</div></div>
        <figcaption>{picked ? <span><strong>{label(picked.date)}</strong> · {picked.started} started · {picked.completed} completed · {picked.blocked} blocked · {picked.failed} failed</span> : <span>{data.totals.completed ? <><strong>{data.totals.completed} completions</strong> over {range} days</> : 'No task completions reported in this period.'}</span>}<span>Local time</span></figcaption>
      </figure>
      <details class="field-chart-data"><summary>View daily numbers</summary><div class="field-table-scroll" tabIndex={0} role="region" aria-label="Daily task transitions"><table><caption>Task status transitions · last {range} days</caption><thead><tr><th scope="col">Day</th><th scope="col">Started</th><th scope="col">Completed</th><th scope="col">Blocked</th><th scope="col">Failed</th></tr></thead><tbody>{data.days.map(day => <tr key={day.date}><th scope="row">{label(day.date)}</th><td>{day.started}</td><td>{day.completed}</td><td>{day.blocked}</td><td>{day.failed}</td></tr>)}</tbody></table></div></details>
      {!compact && <div class="field-agent-totals"><h3>Completions by reporting agent</h3>{data.agents.length ? data.agents.map(item => <div key={item.agent}><span>{item.agent}</span><div class="field-mini-track"><span style={{ transform: `scaleX(${item.completed / Math.max(1, ...data.agents.map(value => value.completed))})` }} /></div><strong>{item.completed}</strong></div>) : <p>No completions reported.</p>}<p>Counts reflect reported transitions, including completed tasks reopened and completed again.</p></div>}
    </>}
  </section>;
}

export function InsightsView({ state }: { state: State }) {
  const [view, setView] = useState<'work' | 'activity'>('work');
  const [project, setProject] = useState('all');
  const [agent, setAgent] = useState('all');
  const projects = Object.values(state.projects).filter(item => view === 'work' || !item.archivedAt);
  const agents = [...new Set(Object.values(state.tasks).map(task => task.updatedBy))].sort();
  const ids = projects.filter(item => project === 'all' || item.id === project).map(item => item.id);
  return <div class="field-insights"><div class="field-page-heading"><div><span class="field-eyebrow">Workspace / Insights</span><h1>{view === 'work' ? 'Your work.' : 'Work, day by day.'}</h1></div><div class="field-insight-filters"><label><span>Project</span><select value={project} onChange={event => setProject(event.currentTarget.value)}><option value="all">All projects</option>{projects.map(item => <option key={item.id} value={item.id}>{item.name}</option>)}</select></label><label><span>Agent</span><select value={agent} onChange={event => setAgent(event.currentTarget.value)}><option value="all">All agents</option>{agents.map(name => <option key={name}>{name}</option>)}</select></label></div></div><div class="field-segmented insights-view-switch" role="group" aria-label="Insights view"><button type="button" aria-pressed={view==='work'} onClick={()=>setView('work')}>Your work</button><button type="button" aria-pressed={view==='activity'} onClick={()=>setView('activity')}>Daily activity</button></div>{view==='work' ? <YourWork state={state} project={project} agent={agent} /> : <><ActivityChart seq={state.seq} projectIds={ids} agent={agent} /><p class="field-footnote">Based on recorded task history. Archived work is excluded. Counts describe reports, not independently verified outcomes or hours worked.</p></>}</div>;
}
