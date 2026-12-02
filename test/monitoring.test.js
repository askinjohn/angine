import test from 'node:test';
import assert from 'node:assert/strict';
import { activeMonitoring, latestMonitoring } from '../dist/src/monitoring.js';

const state = { projects: { p: {} }, missions: { m: {}, other: {} } };
const update = (id, status, time, missionId = 'm') => ({ id, phase: 'monitoring', projectId: 'p', missionId, status, reportedAt: time });

test('completed checks replace previous active updates for the same mission', () => {
  const first = update('first', 'in_progress', '2026-12-02T09:00:00Z');
  const done = update('done', 'completed', '2026-12-02T10:00:00Z');
  assert.deepEqual(activeMonitoring(state, [first, done, first]), []);
  assert.deepEqual(latestMonitoring([done, first]), [done]);
});

test('blocked and failed checks remain active while unrelated scopes stay separate', () => {
  const blocked = update('blocked', 'blocked', '2026-12-02T09:00:00Z');
  const failed = update('failed', 'failed', '2026-12-02T10:00:00Z', 'other');
  const project = { ...update('project', 'in_progress', '2026-12-02T11:00:00Z'), missionId: undefined };
  assert.deepEqual(activeMonitoring(state, [blocked, failed, project]).map(item => item.id), ['project', 'failed', 'blocked']);
});

test('a new active check can reopen a completed monitoring target', () => {
  const done = update('done', 'completed', '2026-12-02T09:00:00Z');
  const next = update('next', 'in_progress', '2026-12-02T10:00:00Z');
  assert.deepEqual(activeMonitoring(state, [done, next]), [next]);
});

test('archived work and non-monitoring updates are excluded from active monitoring', () => {
  const check = update('check', 'in_progress', '2026-12-02T09:00:00Z');
  assert.deepEqual(activeMonitoring({ ...state, missions: { m: { archivedAt: 'now' } } }, [check]), []);
  assert.deepEqual(activeMonitoring({ ...state, projects: { p: { archivedAt: 'now' } } }, [check]), []);
  assert.deepEqual(latestMonitoring([{ ...check, phase: 'implementation' }]), []);
});

test('event order resolves checks recorded in the same millisecond', () => {
  const first = update('first', 'in_progress', '2026-12-02T09:00:00Z');
  const done = update('done', 'completed', first.reportedAt);
  assert.deepEqual(activeMonitoring(state, [first, done]), []);
});
