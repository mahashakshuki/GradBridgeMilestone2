const v = require('./validation');
const { installTracker } = require('./tracker');

function scenarioChanges(body) {
  const allowed = { gpa: 4, ielts: 9, budget: 200000 };
  for (const [key, value] of Object.entries(v.object(body))) {
    if (!Object.hasOwn(allowed, key)) throw new v.HttpError(400, 'Invalid scenario field.');
    if (value === null && key !== 'gpa') continue;
    if (typeof value !== 'number' || !Number.isFinite(value) || value < 0 || value > allowed[key]) {
      throw new v.HttpError(400, 'Invalid scenario ' + key + '.');
    }
  }
  return body;
}

function installStudentFeatures(app, db, student, listPrograms, getProfile) {
  app.get('/api/programs/compare', student, async (req, res) => {
    const ids = v.text(req.query.ids, 'comparison IDs', 1, 110).split(',').map((id) => v.id(id).toLowerCase());
    if (ids.length < 2 || ids.length > 3 || new Set(ids).size !== ids.length) {
      throw new v.HttpError(400, 'Select two or three different programs.');
    }
    const [list, profile] = await Promise.all([listPrograms(ids), getProfile(req.user.id)]);
    if (list.length !== ids.length) throw new v.HttpError(404, 'A selected program is unavailable.');
    const { scoreProgram, WEIGHTS } = await import('../src/utils/matching.js');
    const today = new Date();
    res.json({
      weights: WEIGHTS,
      items: ids.map((id) => {
        const program = list.find((item) => item.id === id);
        return { program, match: profile ? scoreProgram(profile, program, today) : null };
      }),
    });
  });

  app.post('/api/matches/simulate', student, async (req, res) => {
    const changes = scenarioChanges(req.body);
    const profile = await getProfile(req.user.id);
    if (!profile) throw new v.HttpError(400, 'Save your student profile before simulating.');
    const programs = await listPrograms();
    const { simulateMatches } = await import('./simulation.mjs');
    res.json(simulateMatches(profile, changes, programs));
  });

  app.post('/api/advisor/chat', student, async (req, res) => {
    const body = v.object(req.body);
    const message = v.text(body.message, 'message', 1, 500);
    const ids = body.programIds ?? [];
    if (!Array.isArray(ids) || ids.length > 3) throw new v.HttpError(400, 'Select up to three programs.');
    const selected = [...new Set(ids.map((id) => v.id(id).toLowerCase()))];
    const [programs, profile] = await Promise.all([listPrograms(), getProfile(req.user.id)]);
    const { answerQuestion } = await import('./advisor.mjs');
    res.json(answerQuestion(message, selected, programs, profile));
  });

  installTracker(app, db, student);
}

module.exports = { installStudentFeatures, scenarioChanges };
