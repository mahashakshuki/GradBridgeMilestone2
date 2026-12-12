const assert = require('node:assert/strict');
const { randomBytes, randomUUID } = require('node:crypto');
const { once } = require('node:events');
const { before, after, test } = require('node:test');
const { Pool } = require('pg');
const { createApp } = require('../app');
const { migrate } = require('../migrate');

const database = process.env.GRADBRIDGE_TEST_DB;
let db;
let server;
let base;
const run = randomUUID();
const accounts = {};
const password = randomBytes(24).toString('hex') + 'A1';
const profile = { major: 'Computer Science', gpa: 3.5, interests: ['AI'], preferredCountries: ['Canada'], budget: 20000 };
const listing = {
  title: 'Synthetic Data Science ' + run, field: 'Computer Science', country: 'Canada', city: 'Toronto',
  tuition: 18000, minGpa: 3.3, languageReq: null, degreeType: 'MSc', tags: ['AI'],
  deadline: new Date(Date.now() + 90 * 86400000).toISOString().slice(0, 10), durationMonths: 12,
  description: 'Synthetic graduate listing for repeatable API verification.',
};

before(async () => {
  assert.match(database || '', /^gradbridge_test(?:_\w+)?$/, 'Set GRADBRIDGE_TEST_DB to a dedicated gradbridge_test database.');
  db = new Pool({ database, host: process.env.PGHOST || '127.0.0.1', port: Number(process.env.PGPORT || 5433), user: process.env.PGUSER || 'postgres' });
  await db.query('CREATE TABLE IF NOT EXISTS public.migration_test_fixture (id uuid PRIMARY KEY)');
  await db.query('INSERT INTO public.migration_test_fixture VALUES ($1)', [run]);
  async function migrationTable() {
    const { rows: [state] } = await db.query("SELECT to_regclass('gradbridge.schema_migrations') AS name");
    return state.name;
  }
  const beforeInspection = await migrationTable();
  await migrate(db, { inspectOnly: true, log: { table() {} } });
  assert.equal(await migrationTable(), beforeInspection);
  await migrate(db, { log: { table() {} } });
  await migrate(db, { log: { table() {} } });
  assert.equal((await db.query('SELECT 1 FROM public.migration_test_fixture WHERE id = $1', [run])).rowCount, 1);
  server = createApp({
    db, secret: randomBytes(48).toString('hex'), origins: ['http://localhost:5173'],
    log: { info() {}, error(...args) { console.error(...args); } },
  }).listen(0, '127.0.0.1');
  await once(server, 'listening');
  base = 'http://127.0.0.1:' + server.address().port + '/api';
  for (const name of ['student', 'otherStudent', 'school', 'otherSchool']) {
    const role = name.toLowerCase().includes('school') ? 'school' : 'student';
    const email = name.toLowerCase() + '+' + run + '@example.test';
    const session = await call('/auth/register', {
      method: 'POST', status: 201, body: { email, name, password, role, schoolName: 'Synthetic University ' + name },
    });
    accounts[name] = session;
  }
});

after(async () => {
  if (server) await new Promise((resolve, reject) => server.close((error) => error ? reject(error) : resolve()));
  await db?.end();
});

async function call(path, { method = 'GET', body, token, status = 200, origin } = {}) {
  const response = await fetch(base + path, {
    method,
    headers: {
      ...(body ? { 'Content-Type': 'application/json' } : {}),
      ...(token ? { Authorization: 'Bearer ' + token } : {}),
      ...(origin ? { Origin: origin } : {}),
    },
    body: body ? JSON.stringify(body) : undefined,
  });
  const payload = await response.text();
  assert.equal(response.status, status, method + ' ' + path + ': ' + payload);
  return payload ? JSON.parse(payload) : null;
}

function as(name, path, options) {
  return call(path, { ...options, token: accounts[name].token });
}

async function publish() {
  return as('school', '/programs', { method: 'POST', body: listing, status: 201 });
}

test('database readiness and origin allowlist', async () => {
  assert.deepEqual(await call('/health', { origin: 'http://localhost:5173' }), { status: 'ok' });
  await call('/health', { origin: 'https://untrusted.example', status: 403 });
});

test('registration hashes credentials and rejects case-insensitive duplicates', async () => {
  const { user } = accounts.student;
  assert.equal(user.password_hash, undefined);
  const { rows: [row] } = await db.query('SELECT password_hash FROM gradbridge.users WHERE id = $1', [user.id]);
  assert.match(row.password_hash, /^\$2[ab]\$12\$/);
  await call('/auth/register', {
    method: 'POST', status: 409, body: { ...user, email: user.email.toUpperCase(), password },
  });
});

test('login, current user, bad password, logout and token revocation', async () => {
  const { user } = accounts.student;
  await call('/auth/login', { method: 'POST', status: 401, body: { email: user.email, password: 'wrong' } });
  const { token } = await call('/auth/login', { method: 'POST', body: { email: user.email, password } });
  assert.deepEqual(await call('/auth/me', { token }), user);
  await call('/auth/logout', { token, method: 'POST', status: 204 });
  await call('/auth/me', { token, status: 401 });
  assert.deepEqual(await as('student', '/auth/me'), user);
});

test('rejects malformed and oversized JSON and hides unexpected paths', async () => {
  for (const [body, status] of [['{', 400], [JSON.stringify({ data: 'x'.repeat(33000) }), 413]]) {
    const response = await fetch(base + '/auth/login', {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body,
    });
    assert.equal(response.status, status);
    assert.equal(typeof (await response.json()).error, 'string');
  }
  await call('/missing', { status: 404 });
});

test('requires a valid JWT and the correct role', async () => {
  await call('/profile', { status: 401 });
  await call('/profile', { token: 'invalid', status: 401 });
  await as('school', '/profile', { status: 403 });
  await as('student', '/programs', { method: 'POST', body: listing, status: 403 });
});

test('schools create, read, edit, and archive their own programs only', async () => {
  const created = await publish();
  const path = '/programs/' + created.id;
  assert.equal(created.schoolId, accounts.school.user.id);
  assert.equal((await call(path)).title, listing.title);
  await as('otherSchool', path, { method: 'PUT', body: listing, status: 404 });
  await as('otherSchool', path, { method: 'DELETE', status: 404 });
  await as('school', path, { method: 'PUT', body: { ...listing, minGpa: 5 }, status: 400 });
  assert.equal((await as('school', path, { method: 'PUT', body: { ...listing, tuition: 12345 } })).tuition, 12345);
  await as('school', path, { method: 'DELETE', status: 204 });
  await call(path, { status: 404 });
});

test('student profiles persist, overwrite, and delete with per-student scope', async () => {
  assert.equal(await as('student', '/profile'), null);
  await as('student', '/profile', { method: 'PUT', body: { ...profile, studentId: accounts.otherStudent.user.id } });
  assert.equal(await as('otherStudent', '/profile'), null);
  assert.equal((await as('student', '/profile')).gpa, 3.5);
  await as('student', '/profile', { method: 'PUT', body: { ...profile, gpa: 3.9 } });
  assert.equal((await as('student', '/profile')).gpa, 3.9);
  await as('student', '/profile', { method: 'DELETE', status: 204 });
  assert.equal(await as('student', '/profile'), null);
});

test('saving is idempotent and private, and supports notes and removal', async () => {
  const created = await publish();
  const path = '/saved-programs/' + created.id;
  await as('student', path, { method: 'PUT', status: 201 });
  await as('student', path, { method: 'PUT', status: 204 });
  await as('otherStudent', path, { status: 404 });
  await as('otherStudent', path, { method: 'PATCH', body: { note: 'Foreign note' }, status: 404 });
  await as('otherStudent', path, { method: 'DELETE', status: 204 });
  const item = await as('student', path, { method: 'PATCH', body: { note: 'Shortlist' } });
  assert.equal(item.note, 'Shortlist');
  assert.equal((await as('student', '/saved-programs')).length, 1);
  await as('student', path, { method: 'DELETE', status: 204 });
  assert.deepEqual(await as('student', '/saved-programs'), []);
});

test('inquiry creation, editing, reply and deletion enforce both ownership scopes', async () => {
  const created = await publish();
  const body = { programId: created.id, topic: 'Other', subject: 'Program query', message: 'I would like to learn about this program.' };
  const inquiry = await as('student', '/inquiries', { method: 'POST', body, status: 201 });
  const path = '/inquiries/' + inquiry.id;
  await as('otherStudent', path, { status: 404 });
  assert.deepEqual(await as('otherSchool', '/inquiries'), []);
  assert.equal((await as('school', '/inquiries'))[0].id, inquiry.id);
  const reply = { reply: 'Please see the admissions timetable.' };
  await as('otherSchool', path + '/reply', { method: 'PATCH', body: reply, status: 404 });
  await as('otherStudent', path, { method: 'DELETE', status: 404 });
  const updated = await as('student', path, { method: 'PUT', body: { ...body, subject: 'Revised question' } });
  assert.equal(updated.subject, 'Revised question');
  await as('school', path + '/reply', { method: 'PATCH', body: reply, status: 204 });
  assert.equal((await as('student', path)).status, 'Answered');
  await as('student', path, { method: 'PUT', body, status: 404 });
  await as('student', path, { method: 'DELETE', status: 204 });
  await as('school', path, { status: 404 });
});

test('matching uses persisted profile and supplies ranked scores and explanations', async () => {
  assert.deepEqual(await as('student', '/matches'), []);
  await as('student', '/profile', { method: 'PUT', body: profile });
  const created = await publish();
  const matches = await as('student', '/matches');
  const match = matches.find(({ program }) => program.id === created.id);
  assert.equal(match.score, 100);
  assert.equal(match.closed, false);
  assert.deepEqual(match.breakdown, { field: 35, gpa: 25, language: 15, location: 10, budget: 10, deadline: 5 });
  assert.ok(match.reasons.length > 0);
  assert.deepEqual(match.gaps, []);
  assert.ok(matches.every((entry, index) => !index || entry.score <= matches[index - 1].score));
  await as('school', '/matches', { status: 403 });
});

test('readiness is authenticated, private, persistent and simulation is non-mutating', async () => {
  const created = await as('school', '/programs', { method: 'POST', status: 201, body: { ...listing, languageReq: { ielts: 7, toefl: 95 } } });
  const path = '/programs/' + created.id + '/readiness';
  await call(path, { status: 401 });
  await as('school', path, { status: 403 });
  await as('student', '/profile', { method: 'PUT', body: { ...profile, ielts: 6.5 } });
  const before = await as('student', path);
  assert.equal(before.criteria.find(c => c.key === 'language').status, 'not_met');
  const other = await as('otherStudent', path + '?studentId=' + accounts.student.user.id);
  assert.equal(other.criteria.find(c => c.key === 'language').status, 'unknown');
  const scenario = await as('student', path + '/simulate', { method: 'POST', body: { ielts: 7 } });
  assert.equal(scenario.criteria.find(c => c.key === 'language').status, 'met');
  assert.ok(scenario.score > before.score);
  assert.equal((await as('student', '/profile')).ielts, 6.5);
  await as('student', path + '/simulate', { method: 'POST', body: { gpa: 5 }, status: 400 });
  await as('student', path + '/simulate', { method: 'POST', body: { studentId: accounts.otherStudent.user.id }, status: 400 });
  await call(path + '/simulate', { method: 'POST', body: { ielts: 7 }, status: 401 });
  const { rows: [snapshot] } = await db.query('SELECT result FROM gradbridge.readiness_results WHERE student_id = $1 AND program_id = $2', [accounts.student.user.id, created.id]);
  assert.equal(snapshot.result.criteria.find(c => c.key === 'language').status, 'not_met');
  await as('student', '/profile', { method: 'DELETE', status: 204 });
  assert.equal((await db.query('SELECT 1 FROM gradbridge.readiness_results WHERE student_id = $1', [accounts.student.user.id])).rowCount, 0);
  await as('school', '/programs/' + created.id, { method: 'DELETE', status: 204 });
  await as('student', path, { status: 404 });
});

test('comparison preserves selected order and reports missing data', async () => {
  const first = await publish();
  const second = await publish();
  const compare = '/programs/compare?ids=';
  await db.query("UPDATE gradbridge.programs SET details = details - 'tuition' WHERE id = $1", [first.id]);
  await call(compare + first.id + ',' + second.id, { status: 401 });
  await as('student', compare + first.id + ',' + first.id.toUpperCase(), { status: 400 });
  await as('student', compare + first.id + ',' + randomUUID(), { status: 404 });
  await as('student', '/profile', { method: 'PUT', body: profile });
  const result = await as('student', compare + second.id + ',' + first.id);
  assert.deepEqual(result.items.map(({ program }) => program.id), [second.id, first.id]);
  assert.equal(result.items[1].program.tuition, undefined);
  assert.equal(result.items[1].match.breakdown.budget, 0);
  assert.equal(result.weights.budget, 10);
});

test('catalog simulation changes readiness exactly at the minimum without saving', async () => {
  const created = await as('school', '/programs', {
    method: 'POST', status: 201, body: { ...listing, languageReq: { ielts: 7, toefl: 95 } },
  });
  await as('student', '/profile', { method: 'PUT', body: { ...profile, ielts: 6.5 } });
  const simulate = (body, status = 200) => as('student', '/matches/simulate', { method: 'POST', body, status });
  await simulate({ gpa: 4.1 }, 400);
  const unchanged = await simulate({});
  assert.ok(unchanged.every((entry) => entry.newRank === entry.oldRank && entry.score === entry.oldScore));
  const scenario = await simulate({ ielts: 7 });
  const match = scenario.find(({ program }) => program.id === created.id);
  assert.equal(match.score - match.oldScore, 15);
  assert.equal(match.changedCriteria[0].previousStatus, 'not_met');
  assert.equal(match.changedCriteria[0].status, 'met');
  assert.deepEqual(await simulate({ ielts: 7 }), scenario);
  assert.equal((await as('student', '/profile')).ielts, 6.5);
});

test('advisor cites selected programs and cannot explain fabricated listings', async () => {
  const program = await publish();
  const ask = (message, programIds = []) => as('student', '/advisor/chat', { method: 'POST', body: { message, programIds } });
  const result = await ask('Why is this a good fit?', [program.id]);
  assert.deepEqual(result.items.map(({ id }) => id), [program.id]);
  assert.equal(result.items[0].match.score, 100);
  assert.deepEqual((await ask('Why is Fictitious University recommended?')).items, []);
  assert.deepEqual((await ask('Why is this a good fit?', [randomUUID()])).items, []);
  assert.deepEqual((await ask('What if IELTS is 10?')).items, []);
  await call('/advisor/chat', { method: 'POST', body: { message: 'Top matches' }, status: 401 });
});

test('tracker orders urgent dates and isolates task CRUD by student and saved program', async () => {
  const dueToday = new Date().toISOString().slice(0, 10);
  const first = await as('school', '/programs', { method: 'POST', status: 201, body: { ...listing, deadline: dueToday } });
  const second = await publish();
  const unknown = await publish();
  const overdue = await publish();
  await db.query("UPDATE gradbridge.programs SET details = details - 'deadline' WHERE id = $1", [unknown.id]);
  await db.query("UPDATE gradbridge.programs SET details = jsonb_set(details, '{deadline}', to_jsonb('2000-01-01'::text)) WHERE id = $1", [overdue.id]);
  const add = '/tracker/programs/' + first.id + '/tasks';
  const savedPath = '/saved-programs/' + first.id;
  const overview = () => as('student', '/tracker/overview');
  await as('student', add, { method: 'POST', body: { title: 'Send transcript' }, status: 404 });
  for (const { id } of [first, second, unknown, overdue]) {
    await as('student', '/saved-programs/' + id, { method: 'PUT', status: 201 });
  }
  await as('otherStudent', savedPath, { method: 'PUT', status: 201 });
  const initial = await overview();
  assert.deepEqual(initial.items.map((entry) => entry.status), ['urgent', 'upcoming', 'overdue', 'unknown']);
  assert.equal(initial.items[0].days, 0);
  const task = await as('student', add, { method: 'POST', body: { title: 'Send transcript' }, status: 201 });
  const taskPath = '/tracker/tasks/' + task.id;
  await as('otherStudent', taskPath, { method: 'PATCH', body: { completed: true }, status: 404 });
  await as('otherStudent', taskPath, { method: 'DELETE', status: 404 });
  assert.deepEqual((await as('otherStudent', '/tracker/overview')).items[0].tasks, []);
  await as('student', taskPath, { method: 'PATCH', body: { title: 'Upload transcript', completed: true } });
  assert.equal((await overview()).items.at(-1).status, 'completed');
  await as('student', savedPath, { method: 'DELETE', status: 204 });
  assert.ok(!(await overview()).items.some(({ id }) => id === first.id));
  await as('student', savedPath, { method: 'PUT', status: 201 });
  assert.equal((await overview()).items.at(-1).tasks[0].title, 'Upload transcript');
  await as('student', taskPath, { method: 'DELETE', status: 204 });
  assert.equal((await overview()).items[0].status, 'urgent');
});

test('campus photo is public, shared by a school’s listings and editable only by its owner', async () => {
  const first = await publish();
  const second = await publish();
  const owner = accounts.school.user.id;
  const other = accounts.otherSchool.user.id;
  const mutation = '/schools/me/photo';
  const path = '/schools/' + owner + '/photo';
  const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+a3f0AAAAASUVORK5CYII=', 'base64');
  const put = (role, image = png, type = 'image/png') => fetch(base + mutation, {
    method: 'PUT',
    body: image,
    headers: {
      'Content-Type': type,
      ...(role && { Authorization: 'Bearer ' + accounts[role].token }),
    },
  });

  assert.equal((await fetch(base + path)).status, 404);
  assert.equal((await put(null)).status, 401);
  assert.equal((await put('student')).status, 403);
  assert.equal((await put('school', Buffer.from('not a photo'))).status, 400);
  assert.equal((await put('school', png, 'image/svg+xml')).status, 400);
  assert.equal((await put('school', Buffer.alloc(2 * 1024 * 1024 + 1))).status, 413);
  assert.equal((await put('school')).status, 204);
  assert.equal((await as('school', '/auth/me')).hasSchoolPhoto, true);
  assert.equal((await call('/programs/' + first.id)).school.hasPhoto, true);
  assert.equal((await call('/programs')).find((program) => program.id === second.id).school.hasPhoto, true);
  const response = await fetch(base + path);
  assert.equal(response.status, 200);
  assert.equal(response.headers.get('content-type'), 'image/png');
  assert.deepEqual(Buffer.from(await response.arrayBuffer()), png);

  await as('otherSchool', mutation, { method: 'DELETE', status: 204 });
  assert.equal((await fetch(base + '/schools/' + other + '/photo')).status, 404);
  assert.equal((await fetch(base + path)).status, 200);
  await as('school', mutation, { method: 'DELETE', status: 204 });
  assert.equal((await fetch(base + path)).status, 404);
  assert.equal((await call('/programs/' + first.id)).school.hasPhoto, false);
});

test('official catalog programs can be saved, but inquiries and account logins use official channels', async () => {
  const programs = (await call('/programs')).filter((program) => program.catalog);
  assert.equal(programs.length, 4);
  assert.equal(new Set(programs.map((program) => program.catalog.campus)).size, 4);
  for (const program of programs) {
    assert.equal(new URL(program.catalog.url).protocol, 'https:');
    assert.equal(program.tuition, undefined);
  }
  const washington = programs.find((program) => program.catalog.campus === 'washington');
  assert.equal(washington.minGpa, 3);
  assert.equal(washington.deadline, '2027-01-19');
  await call('/auth/login', {
    method: 'POST', body: { email: 'washington@catalog.gradbridge.example', password }, status: 401,
  });
  const path = '/saved-programs/' + washington.id;
  await as('student', path, { method: 'PUT', status: 201 });
  assert.equal((await as('student', path)).programId, washington.id);
  await as('student', path, { method: 'DELETE', status: 204 });
  const rejected = await as('student', '/inquiries', {
    method: 'POST', status: 404,
    body: { programId: washington.id, topic: 'Other', subject: 'Official listing question', message: 'Where can I find the official application details?' },
  });
  assert.match(rejected.error, /official university page/);
  assert.ok((await as('student', '/matches')).some((match) => match.program.id === washington.id));
});

test('all six demo schools and their twelve programs are available in the public catalog', async () => {
  const fixtures = await import('../../src/data/mockPrograms.js');
  const programs = (await call('/programs')).filter((program) => program.demoCatalog);
  assert.deepEqual([...new Set(programs.map((program) => program.school.name))].sort(),
    fixtures.MOCK_SCHOOLS.map((school) => school.name).sort());
  assert.deepEqual(programs.map((program) => program.title).sort(),
    fixtures.MOCK_PROGRAMS.map((program) => program.title).sort());
  const example = programs[0];
  assert.equal((await call('/programs/' + example.id)).demoCatalog, true);
  await as('student', '/inquiries', {
    method: 'POST', status: 404,
    body: { programId: example.id, topic: 'Other', subject: 'Demo listing question', message: 'Where can I find the application details?' },
  });
});

test('Autopilot uses opt-in programs, persists receipts, isolates schools and blocks duplicates', async () => {
  const keys = ['AGENT_ENABLED','AGENT_DEMO_EMAILS','AI_PROVIDER','GEMINI_MODEL','GEMINI_API_KEY','RESEND_API_KEY','EMAIL_FROM'];
  const old = Object.fromEntries(keys.map(k=>[k,process.env[k]]));
  const originalFetch=global.fetch;
  try {
    process.env.AGENT_ENABLED='false';
    assert.equal((await as('student','/agent/status')).enabled,false);
    await as('student','/agent/runs',{method:'POST',body:{},status:403});
    process.env.AGENT_ENABLED='true';
    process.env.AGENT_DEMO_EMAILS=['student','school','otherSchool'].map(n=>accounts[n].user.email).join(',');
    process.env.AI_PROVIDER='gemini';
    process.env.GEMINI_MODEL='mock-tool-model';
    process.env.GEMINI_API_KEY='fake-test-key';
    process.env.RESEND_API_KEY='fake-test-key';
    process.env.EMAIL_FROM='sender@example.test';
    const program=await publish();
    await as('student','/profile',{method:'PUT',body:profile});
    const path='/agent/school/programs/'+program.id;
    await as('otherSchool',path,{method:'PUT',body:{enabled:true},status:404});
    await as('student',path,{method:'PUT',body:{enabled:true},status:403});
    await as('school',path,{method:'PUT',body:{enabled:true}});
    await as('otherStudent','/agent/runs',{method:'POST',body:{},status:403});
    await as('student','/agent/runs',{method:'POST',body:{consent:false,limit:1,budget:20000,minimum:80},status:400});
    let emails=0,modelCalls=0;
    global.fetch=async(url,options)=>{
      if(String(url).startsWith('https://generativelanguage.googleapis.com/')){
        modelCalls++;
        const body=JSON.parse(options.body);
        const candidates=body.contents.at(-1).parts[0].functionResponse?.response?.candidates;
        const part=candidates ? (candidates.length ? {functionCall:{name:'submit_applications',args:{ids:[candidates[0].id]}}}:{text:'No eligible candidates'}) : {functionCall:{name:'list_candidates',args:{}}};
        if(candidates?.length) assert.equal(candidates[0].id,program.id);
        assert.ok(!options.body.includes(accounts.student.user.email));
        return {ok:true,json:async()=>({candidates:[{content:{role:'model',parts:[part]}}]})};
      }
      if(String(url)==='https://api.resend.com/emails'){
        emails++;
        const body=JSON.parse(options.body);
        assert.deepEqual(body.to,[accounts.student.user.email]);
        assert.match(body.text,/not external university submissions/);
        assert.ok(options.headers['Idempotency-Key']);
        return {ok:true,json:async()=>({id:'mock-email-id'})};
      }
      if(String(url).startsWith(base))return originalFetch(url,options);
      throw new Error('Unexpected external fetch during test');
    };
    const body={consent:true,limit:1,budget:20000,minimum:80};
    const result=await as('student','/agent/runs',{method:'POST',body});
    assert.equal(result.status,'completed');
    assert.equal(result.applications.length,1);
    assert.equal(result.email_status,'accepted_by_provider');
    const receipt=result.applications[0].id;
    assert.equal((await as('school','/agent/school')).applications.some(a=>a.id===receipt),true);
    assert.equal((await as('otherSchool','/agent/school')).applications.some(a=>a.id===receipt),false);
    assert.deepEqual(await as('otherStudent','/agent/runs'),[]);
    assert.equal((await as('student','/agent/runs'))[0].applications[0].id,receipt);
    await as('student','/agent/runs',{method:'POST',body,status:429});
    await db.query("UPDATE gradbridge.agent_runs SET created_at=now()-interval '2 minutes' WHERE id=$1",[result.id]);
    const duplicate=await as('student','/agent/runs',{method:'POST',body});
    assert.equal(duplicate.applications.length,0);
    assert.equal(emails,1);
    assert.equal(modelCalls,4);
    assert.equal((await db.query('SELECT count(*)::int AS n FROM gradbridge.agent_applications WHERE student_id=$1 AND program_id=$2',[accounts.student.user.id,program.id])).rows[0].n,1);
  } finally {
    global.fetch=originalFetch;
    for(const k of keys) {if(old[k]===undefined)delete process.env[k];else process.env[k]=old[k];}
  }
});
