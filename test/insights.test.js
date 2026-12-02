import test from 'node:test';
import assert from 'node:assert/strict';
import { workInsights } from '../dist/src/insights.js';

const state = () => ({ projects: { p: { id: 'p' } }, missions: { m: { id: 'm', projectId: 'p' } }, tasks: {}, sessions: {}, projectAliases: {} });
const event = (seq, status, timestamp = '2026-12-01T12:00:00Z', extra = {}) => ({
  seq, type: seq === 1 ? 'task.created' : 'task.status_changed', timestamp,
  payload: { id: 't', projectId: 'p', missionId: 'm', status, updatedBy: 'codex', ...extra }
});
const options = { days: 7, offset: 0 };
const now = Date.parse('2026-12-02T12:00:00Z');

test('insights count transitions once, ignoring note changes and repeated snapshots', () => {
  const result = workInsights(state(), [
    event(1, 'todo'), event(2, 'in_progress'), event(3, 'in_progress'),
    { ...event(4, 'completed'), type: 'task.updated' }, event(5, 'completed')
  ], options, now);
  assert.equal(result.days.length, 7);
  assert.deepEqual(result.totals, { started: 1, completed: 1, blocked: 0, failed: 0 });
  assert.deepEqual(result.agents, [{ agent: 'codex', completed: 1 }]);
});

test('history before the date window establishes status without counting repeated completions', () => {
  const result = workInsights(state(), [event(1, 'completed', '2026-10-01T12:00:00Z'), event(2, 'completed')], options, now);
  assert.equal(result.totals.completed, 0);
});

test('a reopened task completed again is a new completion transition', () => {
  const result = workInsights(state(), [event(1, 'completed'), event(2, 'in_progress'), event(3, 'completed')], options, now);
  assert.equal(result.totals.completed, 2);
  assert.equal(result.totals.started, 1);
});

test('viewer timezone offset places transitions on the correct local date across UTC midnight', () => {
  const result = workInsights(state(), [event(1, 'completed', '2026-12-01T20:00:00Z')], { days: 7, offset: -330 }, now);
  assert.equal(result.days.find(day => day.date === '2026-12-02').completed, 1);
  assert.equal(result.days.find(day => day.date === '2026-12-01').completed, 0);
});

test('project and agent filters attribute transitions to the reporter at the time', () => {
  const history = [event(1, 'in_progress'), event(2, 'completed', undefined, { updatedBy: 'claude' })];
  assert.equal(workInsights(state(), history, { ...options, projects: ['p'], agent: 'codex' }, now).totals.completed, 0);
  assert.equal(workInsights(state(), history, { ...options, projects: ['p'], agent: 'claude' }, now).totals.completed, 1);
  assert.equal(workInsights(state(), history, { ...options, projects: [] }, now).totals.completed, 0);
});

test('archived projects and missions are excluded', () => {
  const current = state();
  current.projects.p.archivedAt = '2026-12-02T00:00:00Z';
  assert.equal(workInsights(current, [event(1, 'completed')], options, now).totals.completed, 0);
  delete current.projects.p.archivedAt;
  current.missions.m.archivedAt = '2026-12-02T00:00:00Z';
  assert.equal(workInsights(current, [event(1, 'completed')], options, now).totals.completed, 0);
});

test('merged worktrees and legacy task IDs resolve to the current project', () => {
  const current = state();
  current.tasks.t = { id: 't', projectId: 'p', missionId: 'm' };
  const result = workInsights(current, [event(1, 'completed', undefined, { projectId: 'old-worktree' })], { ...options, projects: ['p'] }, now);
  assert.equal(result.totals.completed, 1);
});

test('blocked and failed counts represent transitions rather than current outstanding totals', () => {
  const result = workInsights(state(), [event(1, 'blocked'), event(2, 'blocked'), event(3, 'in_progress'), event(4, 'failed'), event(5, 'completed')], options, now);
  assert.deepEqual(result.totals, { started: 1, completed: 1, blocked: 1, failed: 1 });
});

test('IANA timezone uses historical daylight-saving offsets for each report', () => {
  const history = [
    event(1, 'completed', '2026-10-31T04:30:00Z'),
    event(2, 'completed', '2026-11-02T04:30:00Z', { id: 'other' })
  ];
  const result = workInsights(state(), history, { days: 7, offset: 300, timezone: 'America/New_York' }, Date.parse('2026-11-03T12:00:00Z'));
  assert.equal(result.days.find(day => day.date === '2026-10-31').completed, 1);
  assert.equal(result.days.find(day => day.date === '2026-11-01').completed, 1);
  assert.equal(result.days.find(day => day.date === '2026-11-02').completed, 0);
});

test('profile filters select the session that reported the transition', () => {
  const current = state();
  current.sessions.work = { profileId: 'work-profile' };
  current.sessions.personal = { profileId: 'personal-profile' };
  const history = [event(1, 'completed', undefined, { updatedBySessionId: 'work' }), event(2, 'completed', undefined, { id: 'other', updatedBySessionId: 'personal' })];
  assert.equal(workInsights(current, history, { ...options, profile: 'work-profile' }, now).totals.completed, 1);
  assert.equal(workInsights(current, history, { ...options, profile: 'unknown' }, now).totals.completed, 0);
});
