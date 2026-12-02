export type IconName = 'overview' | 'projects' | 'missions' | 'tasks' | 'board' | 'tree' | 'insights' | 'agents' | 'archive' | 'settings' | 'attention' | 'arrow' | 'check' | 'search' | 'signal';

/** Angine's node-and-connector family. All icons share a 24-unit drawing grid. */
export function WorkIcon({ name, className = '' }: { name: IconName; className?: string }) {
  const paths: Record<IconName, preact.ComponentChildren> = {
    overview: <><rect x="3" y="4" width="7" height="7" rx="2" /><path d="M14 4h7M14 8h5M3 16h18M3 20h12" /><circle class="icon-node" cx="20" cy="20" r="1" /></>,
    projects: <><path d="M3 8V6a2 2 0 0 1 2-2h5l3 4h6a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8Z" /><path d="M7 12v5h9" /><circle class="icon-node" cx="16" cy="12" r="1.5" /><path d="M16 14v3" /></>,
    missions: <><circle cx="6" cy="5" r="2" /><path d="M6 7v10h10M6 11h10" /><circle class="icon-node" cx="18" cy="11" r="2" /><circle cx="18" cy="17" r="2" /></>,
    tasks: <><rect x="4" y="3" width="16" height="18" rx="3" /><path d="m8 9 2 2 5-5M8 16h5" /><circle class="icon-node" cx="17" cy="16" r="1" /></>,
    board: <><rect x="3" y="4" width="18" height="16" rx="3" /><path d="M9 4v16M15 4v16M5.5 8h1M11.5 12h1M17.5 8h1" /></>,
    tree: <><rect x="9" y="2" width="6" height="5" rx="1.5" /><path d="M12 7v5M5 16v-4h14v4" /><rect x="2" y="16" width="6" height="5" rx="1.5" /><rect x="16" y="16" width="6" height="5" rx="1.5" /></>,
    insights: <><path d="M3 4v16h18M7 15v-4M12 15V7M17 15v-6" /><circle class="icon-node" cx="17" cy="5" r="1.5" /></>,
    agents: <><circle cx="12" cy="8" r="4" /><path d="M5 21v-2a7 7 0 0 1 14 0v2M3 6v5M21 6v5M9 8h.01M15 8h.01" /><path class="icon-signal" d="M10 17h4" /></>,
    archive: <><rect x="3" y="3" width="18" height="5" rx="1.5" /><path d="M5 8v11a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8M9 12h6M12 12v4" /></>,
    settings: <><path d="M4 7h16M4 17h16" /><circle cx="9" cy="7" r="3" fill="var(--field-surface,white)" /><circle cx="15" cy="17" r="3" fill="var(--field-surface,white)" /></>,
    attention: <><path d="M12 3 2 20h20L12 3ZM12 9v5" /><circle class="icon-node" cx="12" cy="17" r=".8" /></>,
    arrow: <><path d="M5 18 18 5M7 5h11v11" /></>,
    check: <><circle cx="12" cy="12" r="9" /><path class="icon-check" d="m7.5 12 3 3 6-6" /></>,
    search: <><circle cx="10" cy="10" r="6.5" /><path d="m15 15 6 6" /></>,
    signal: <><circle class="icon-node" cx="5" cy="12" r="2" /><path d="M9 12h4M15 6a8 8 0 0 1 0 12M19 3a12 12 0 0 1 0 18" /></>
  };
  return <svg class={`work-icon ${className}`} width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">{paths[name]}</svg>;
}

export function ProjectGlyph({ seed }: { seed: string }) {
  const number = [...seed].reduce((sum, char) => sum + char.charCodeAt(0), 0);
  return <svg class="project-glyph" width="28" height="28" viewBox="0 0 32 32" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" aria-hidden="true">
    <path d={number % 2 ? 'M8 7v18M8 16h16M24 7v18' : 'M8 8h16M16 8v16M8 24h16'} />
    <circle cx={number % 2 ? 8 : 16} cy="8" r="3" fill="currentColor" stroke="none" />
    <rect x={number % 3 ? 20 : 5} y="21" width="6" height="6" rx={number % 3 ? 1.5 : 3} fill="currentColor" stroke="none" />
    <circle cx="24" cy="8" r="2.5" />
  </svg>;
}
