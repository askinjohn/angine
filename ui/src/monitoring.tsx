import { useEffect, useState } from 'preact/hooks';
import type { Event, State, WorkUpdate } from '../../src/types';
import { activeMonitoring } from '../../src/monitoring';
import { WorkIcon } from './icons';
import { agentLabel } from './workflow';
import './monitoring.css';

export function MonitoringPanel({ updates, state, onHide, history = false }: { updates: WorkUpdate[]; state: State; onHide?: () => void; history?: boolean }) {
  const items = history ? updates : activeMonitoring(state, updates);
  if (!items.length) return null;
  return <section class="monitoring-panel" aria-label={history ? 'Monitoring history' : 'Active monitoring'}>
    <div class="monitoring-heading"><WorkIcon name="signal" /><div><h2>{history ? 'Monitoring history' : 'Monitoring'}</h2><span>{items.length} {history ? 'reported checks' : 'active checks'}</span></div><div class="monitoring-actions">{!history && <a href="#/monitoring">View monitoring <WorkIcon name="arrow" /></a>}{onHide && <button class="text-button" type="button" onClick={onHide}>Hide monitoring</button>}</div></div>
    <div class="monitoring-list">{items.map(update => {
      const mission = update.missionId ? state.missions[update.missionId] : undefined;
      return <a class="monitoring-row" key={update.id} href={`#/${mission ? 'missions' : 'projects'}/${encodeURIComponent(mission?.id || update.projectId)}`}><span class="monitoring-copy"><span class="monitoring-location">{state.projects[update.projectId]?.name || 'Project'}{mission ? ` / ${mission.name}` : ''}</span><strong>{update.summary}</strong>{update.nextStep && <span class="monitoring-next">Next: {update.nextStep}</span>}<span class="monitoring-byline">{agentLabel(update.updatedBy)} · <time dateTime={update.reportedAt}>{new Date(update.reportedAt).toLocaleString()}</time></span></span><span class="monitoring-state"><span class={`badge ${update.status}`}>{({ in_progress: 'In progress', completed: 'Completed', blocked: 'Blocked', failed: 'Failed' })[update.status]}</span>{update.environment && <span class="monitoring-environment">{update.environment}</span>}</span><WorkIcon name="arrow" /></a>;
    })}</div>
  </section>;
}

export function MonitoringView({ state, showOnDashboard, setShowOnDashboard }: { state: State; showOnDashboard: boolean; setShowOnDashboard: (show: boolean) => void }) {
  const [view, setView] = useState<'active' | 'history'>('active');
  const [updates, setUpdates] = useState<WorkUpdate[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [retry, setRetry] = useState(0);
  const [project, setProject] = useState('all');
  const ids = Object.keys(state.projects).sort().join(',');
  useEffect(() => {
    const controller = new AbortController();
    setLoading(true); setError('');
    Promise.all(ids.split(',').filter(Boolean).map(async id => {
      const response = await fetch(`/api/projects/${encodeURIComponent(id)}/events`, { signal: controller.signal });
      if (!response.ok) throw new Error('Monitoring history could not be loaded.');
      const events = await response.json() as Event[];
      return events.filter(event => event.type === 'work.update_reported' && (event.payload as WorkUpdate).phase === 'monitoring').map(event => {
        const update = event.payload as WorkUpdate;
        return { ...update, projectId: state.projectAliases?.[update.projectId] || update.projectId };
      });
    })).then(groups => {
      if (controller.signal.aborted) return;
      const unique = new Map(groups.flat().map(update => [update.id, update]));
      setUpdates([...unique.values()].sort((a, b) => b.reportedAt.localeCompare(a.reportedAt)));
    }).catch(failure => { if (!controller.signal.aborted) setError(failure.message); }).finally(() => { if (!controller.signal.aborted) setLoading(false); });
    return () => controller.abort();
  }, [state.seq, ids, retry]);
  const active = activeMonitoring(state, updates);
  const selected = (view === 'active' ? active : updates).filter(update => project === 'all' || update.projectId === project);
  return <div class="monitoring-page"><div class="field-page-heading"><div><span class="field-eyebrow">Workspace</span><h1>Monitoring</h1></div><label class="monitoring-visibility"><input type="checkbox" checked={showOnDashboard} onChange={event => setShowOnDashboard(event.currentTarget.checked)} />Show monitoring on dashboard</label></div>
    <div class="monitoring-toolbar"><div class="field-segmented" role="group" aria-label="Monitoring view"><button type="button" aria-pressed={view === 'active'} onClick={() => setView('active')}>Active {!loading && !error && active.length}</button><button type="button" aria-pressed={view === 'history'} onClick={() => setView('history')}>History {!loading && !error && updates.length}</button></div><label>Project<select value={project} onChange={event => setProject(event.currentTarget.value)}><option value="all">All projects</option>{Object.values(state.projects).map(item => <option key={item.id} value={item.id}>{item.name}{item.archivedAt ? ' (archived)' : ''}</option>)}</select></label></div>
    {error ? <div class="field-panel" role="status"><p>{error}</p><button class="secondary-button" onClick={() => setRetry(value => value + 1)}>Try again</button></div> : loading ? <div class="field-panel"><p>Loading monitoring history…</p></div> : selected.length ? <MonitoringPanel state={state} updates={selected} history={view === 'history'} /> : <div class="field-empty"><WorkIcon name={view === 'active' ? 'check' : 'signal'} /><h3>{view === 'active' ? 'No active monitoring.' : 'No monitoring history yet.'}</h3><p>{view === 'active' ? 'Completed checks remain in History.' : 'Agent-reported monitoring checks appear here.'}</p></div>}
  </div>;
}
