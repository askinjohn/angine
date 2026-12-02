import test from 'node:test';
import assert from 'node:assert/strict';
import { accomplishments } from '../dist/src/accomplishments.js';

const now = new Date(2026, 11, 2, 12).getTime();
const recent = new Date(2026, 11, 1, 12).toISOString();
const old = new Date(2026, 9, 1, 12).toISOString();
const filters = { days: 0, project: 'all', agent: 'all', includeArchived: false };
const state = () => ({
  projects: { p: { id: 'p', name: 'App' } },
  missions: { m: { id: 'm', projectId: 'p', name: 'Improve checkout', status: 'completed', completedAt: recent } },
  tasks: { t: { id: 't', projectId: 'p', missionId: 'm', title: 'Validate payment', status: 'completed', completedAt: recent, updatedBy: 'claude' } },
  projectAliases: {}
});

test('accomplishments count unique task IDs and preserve project-mission grouping', () => {
  const current = state();
  current.tasks.duplicate = current.tasks.t;
  const result = accomplishments(current, filters, now);
  assert.deepEqual(result.totals, { projects: 1, missions: 1, tasks: 1 });
  assert.equal(result.projects[0].missions[0].tasks[0].title, 'Validate payment');
});

test('reopened tasks do not count as completed accomplishments', () => {
  const current = state();
  current.tasks.t.status = 'in_progress';
  current.missions.m.status = 'running';
  assert.deepEqual(accomplishments(current, filters, now).totals, { projects: 0, missions: 0, tasks: 0 });
});

test('completed tasks from a running mission remain visible without calling the mission complete', () => {
  const current = state();
  current.missions.m.status = 'running';
  assert.deepEqual(accomplishments(current, filters, now).totals, { projects: 1, missions: 0, tasks: 1 });
});

test('date filters use completion dates rather than recent metadata changes', () => {
  const current = state();
  current.tasks.t.completedAt = old;
  current.tasks.t.updatedAt = recent;
  current.missions.m.completedAt = old;
  assert.deepEqual(accomplishments(current, { ...filters, days: 7 }, now).totals, { projects: 0, missions: 0, tasks: 0 });
  assert.equal(accomplishments(current, filters, now).totals.tasks, 1);
});

test('undated legacy completions are included in all time but not invented for a date range', () => {
  const current = state();
  delete current.tasks.t.completedAt;
  delete current.missions.m.completedAt;
  assert.equal(accomplishments(current, filters, now).totals.tasks, 1);
  assert.equal(accomplishments(current, { ...filters, days: 7 }, now).totals.tasks, 0);
});

test('archive inclusion is explicit and restores completed history to the summary', () => {
  const current = state();
  current.projects.p.archivedAt = recent;
  assert.equal(accomplishments(current, filters, now).totals.projects, 0);
  assert.equal(accomplishments(current, { ...filters, includeArchived: true }, now).totals.tasks, 1);
  delete current.projects.p.archivedAt;
  current.missions.m.archivedAt = recent;
  assert.equal(accomplishments(current, filters, now).totals.tasks, 0);
});

test('agent filters count only tasks last reported by that agent, while preserving mission context', () => {
  const current = state();
  current.tasks.other = { ...current.tasks.t, id: 'other', updatedBy: 'codex' };
  const result = accomplishments(current, { ...filters, agent: 'codex' }, now);
  assert.equal(result.totals.tasks, 1);
  assert.equal(result.totals.missions, 1);
  assert.deepEqual(result.projects[0].missions[0].agents, ['claude', 'codex']);
  assert.equal(accomplishments(current, { ...filters, agent: 'grok' }, now).totals.projects, 0);
});

test('canonical worktree aliases produce one project journey', () => {
  const current = state();
  current.projects.old = { id: 'old', name: 'App worktree' };
  current.projectAliases.old = 'p';
  current.missions.m.projectId = 'old';
  const result = accomplishments(current, filters, now);
  assert.equal(result.totals.projects, 1);
  assert.equal(result.projects[0].project.id, 'p');
  assert.equal(accomplishments(current, { ...filters, project: 'old' }, now).totals.tasks, 1);
});
