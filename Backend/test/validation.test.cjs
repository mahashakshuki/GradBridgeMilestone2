const assert = require('node:assert/strict');
const { test } = require('node:test');
const v = require('../validation');

test('registration normalizes email and excludes a student school name', () => {
  const input = v.credentials({
    name: ' Test Student ', email: ' TEST@EXAMPLE.COM ', password: 'Synthetic47', role: 'student', schoolName: 'Ignored',
  }, true);
  assert.equal(input.email, 'test@example.com');
  assert.equal(input.name, 'Test Student');
  assert.equal(input.schoolName, null);
});

test('rejects privileged role and passwords exceeding bcrypt byte limit', () => {
  const input = { name: 'Student', email: 'test@example.com', password: 'Synthetic47', role: 'admin' };
  assert.throws(() => v.credentials(input, true), /Invalid role/);
  assert.throws(() => v.credentials({ ...input, password: 'é'.repeat(37) }), /Invalid password/);
});

test('profile keeps zero values and strips submitted identity', () => {
  const input = { studentId: 'ignored', major: 'Science', gpa: '0', ielts: '', budget: 0, interests: ['AI', 'AI'], preferredCountries: [] };
  assert.deepEqual(v.profile(input), {
    major: 'Science', gpa: 0, ielts: null, toefl: null, budget: 0, interests: ['AI'], preferredCountries: [],
  });
  assert.throws(() => v.profile({ ...input, gpa: true }), /Invalid GPA/);
  assert.throws(() => v.profile({ ...input, gpa: '4.01' }), /Invalid GPA/);
});

test('rejects non-calendar dates and invalid IDs before database use', () => {
  assert.throws(() => v.program({ deadline: '2099-02-30' }), /Invalid deadline/);
  assert.throws(() => v.id("1' OR '1'='1"), /Invalid ID/);
});

test('enforces inquiry topic and minimum length', () => {
  assert.throws(() => v.inquiry({ topic: 'Unexpected' }), /Invalid topic/);
  assert.throws(() => v.inquiry({ topic: 'Other', subject: 'Valid subject', message: 'Short' }), /Invalid message/);
});
