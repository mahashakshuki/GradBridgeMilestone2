const assert = require('node:assert/strict');
const { test } = require('node:test');
const engine = import('../readiness.mjs');
const today = new Date('2026-12-06T12:00:00Z');
const profile = { major: 'Computer Science', gpa: 3.2, ielts: 6.5, budget: 12000 };
const program = { field: 'Computer Science', minGpa: 3.2, languageReq: { ielts: 7, toefl: 95 }, tuition: 12000, deadline: '2027-01-10' };
const result = async (p = {}, q = {}) => (await engine).evaluateEligibility({ ...profile, ...p }, { ...program, ...q }, today);
const status = (r, key) => r.criteria.find((c) => c.key === key).status;

test('exact thresholds pass and improving IELTS changes readiness from 83 to 100', async () => {
  const before = await result();
  const after = await result({ ielts: 7 });
  assert.equal(before.score, 83);
  assert.equal(after.score, 100);
  assert.equal(status(before, 'gpa'), 'met');
  assert.equal(status(before, 'budget'), 'met');
  assert.equal(status(before, 'language'), 'not_met');
  assert.equal(status(after, 'language'), 'met');
  assert.match(before.actions[0].text, /improve by 0.5/);
  assert.equal(profile.ielts, 6.5);
});
test('missing and invalid inputs are unknown, excluded from the denominator', async () => {
  const r = await result({ gpa: 5, ielts: null, budget: null }, { deadline: null });
  for (const key of ['gpa', 'language', 'budget', 'deadline']) assert.equal(status(r, key), 'unknown');
  assert.equal(r.score, 100);
  assert.equal(r.coverage, 39);
  assert.deepEqual(r.gaps, []);
  const empty = (await engine).evaluateEligibility({}, {}, today);
  assert.equal(empty.score, null);
  assert.equal(empty.coverage, 0);
  assert.ok(empty.criteria.every(c => c.status === 'unknown'));
});
test('explicit waiver, alternative TOEFL, incomplete test records and zero budget', async () => {
  assert.equal(status(await result({ toefl: 95 }), 'language'), 'met');
  assert.equal(status(await result({ ielts: null }, { languageReq: null }), 'language'), 'met');
  assert.equal(status(await result({}, { languageReq: undefined }), 'language'), 'unknown');
  assert.equal(status(await result({}, { languageReq: { ielts: 7 } }), 'language'), 'unknown');
  assert.equal(status(await result({ budget: 0 }), 'budget'), 'not_met');
  assert.equal(status(await result({ budget: 0 }, { tuition: 0 }), 'budget'), 'met');
});
test('deadline is inclusive; invalid and expired dates are distinguished', async () => {
  assert.equal(status(await result({}, { deadline: '2026-12-06' }), 'deadline'), 'met');
  assert.equal(status(await result({}, { deadline: '2026-12-05' }), 'deadline'), 'not_met');
  assert.equal(status(await result({}, { deadline: '2026-11-31' }), 'deadline'), 'unknown');
});
test('field mismatch is planning only and score is reproducible', async () => {
  const r = await result({ major: 'Biology' });
  assert.equal(status(r, 'field'), 'not_met');
  assert.equal(r.criteria.find(c => c.key === 'field').kind, 'planning');
  assert.deepEqual(r, await result({ major: 'Biology' }));
});
