const assert = require('node:assert/strict');
const { test } = require('node:test');

const engine = import('../../src/utils/matching.js');
const today = new Date('2026-11-21T21:00:00Z');
const program = {
  title: 'Data Science', field: 'Computer Science', minGpa: 3.2,
  languageReq: { ielts: 7, toefl: 95 }, country: 'Canada',
  tuition: 12000, deadline: '2026-12-21', tags: ['AI'],
};
const profile = {
  major: 'Computer Science', gpa: 3.2, ielts: 7, interests: ['AI'],
  preferredCountries: ['Canada'], budget: 12000,
};

const cases = [
  ['perfect fit totals 100 at exactly 30 days', {}, {}, 'deadline', 5, 100],
  ['interest-only match awards 21', { major: 'Biology' }, {}, 'field', 21],
  ['unrelated field awards zero', { major: 'Biology', interests: [] }, {}, 'field', 0],
  ['exactly 0.2 below minimum GPA earns partial credit', { gpa: 3 }, {}, 'gpa', 13],
  ['GPA just outside the partial band earns zero', { gpa: 2.99 }, {}, 'gpa', 0],
  ['missing GPA earns zero', { gpa: null }, {}, 'gpa', 0],
  ['TOEFL qualifies despite a low IELTS score', { ielts: 5, toefl: 95 }, {}, 'language', 15],
  ['missing tests fail a required minimum', { ielts: '', toefl: null }, {}, 'language', 0],
  ['English test waiver gives full credit', { ielts: null }, { languageReq: null }, 'language', 15],
  ['no preferred countries gives full credit', { preferredCountries: [] }, {}, 'location', 10],
  ['country outside preference earns zero', { preferredCountries: ['Germany'] }, {}, 'location', 0],
  ['tuition exactly 20 percent over budget earns partial credit', { budget: 10000 }, {}, 'budget', 5],
  ['tuition above the partial budget band earns zero', { budget: 10000 }, { tuition: 12001 }, 'budget', 0],
  ['no budget gives full credit', { budget: '' }, {}, 'budget', 10],
  ['same-day deadline earns near-deadline credit', {}, { deadline: '2026-11-21' }, 'deadline', 2],
  ['29 days earns near-deadline credit', {}, { deadline: '2026-12-20' }, 'deadline', 2],
  ['elapsed deadline earns zero', {}, { deadline: '2026-11-20' }, 'deadline', 0],
  ['invalid calendar dates earn zero', {}, { deadline: '2026-11-31' }, 'deadline', 0],
];

for (const [name, profileChanges, programChanges, criterion, points, total] of cases) {
  test(name, async () => {
    const { scoreProgram } = await engine;
    const result = scoreProgram({ ...profile, ...profileChanges }, { ...program, ...programChanges }, today);
    assert.equal(result.breakdown[criterion], points);
    assert.equal(result.score, Object.values(result.breakdown).reduce((a, b) => a + b));
    if (total !== undefined) assert.equal(result.score, total);
  });
}

test('ranking is descending, ties keep input order, and elapsed listings are marked', async () => {
  const { rankPrograms } = await engine;
  const rank = rankPrograms(profile, [
    { ...program, title: 'Closed', deadline: '2026-11-20' },
    { ...program, title: 'First' },
    { ...program, title: 'Second' },
  ], today);
  assert.deepEqual(rank.map((entry) => entry.program.title), ['First', 'Second', 'Closed']);
  assert.equal(rank[2].closed, true);
  assert.ok(rank[2].gaps.some((gap) => gap.includes('has passed')));
  assert.deepEqual(rankPrograms(profile, [], today), []);
});

test('simulation improves a below-minimum GPA and preserves inputs', async () => {
  const { rankPrograms } = await engine;
  const starting = Object.freeze({ ...profile, gpa: 2.8 });
  const listings = Object.freeze([Object.freeze(program)]);
  const [baseline] = rankPrograms(starting, listings, today);
  const [scenario] = rankPrograms({ ...starting, gpa: 3.2 }, listings, today);
  assert.equal(scenario.score - baseline.score, 25);
  assert.equal(starting.gpa, 2.8);
});
