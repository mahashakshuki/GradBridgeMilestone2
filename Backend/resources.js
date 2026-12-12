const { installApplicationAgent } = require('./application-agent');
const { installSchoolPhotos } = require('./school-photos');
const { installStudentFeatures, scenarioChanges } = require('./student-features');
const v = require('./validation');

function found(result, message = 'Resource not found.') {
  if (!result.rowCount) throw new v.HttpError(404, message);
  return result.rows[0];
}

function programView(row) {
  return {
    ...row.details,
    id: row.id,
    schoolId: row.school_id,
    school: { id: row.school_id, name: row.school_name, hasPhoto: Boolean(row.has_school_photo) },
  };
}

function inquiryView(row) {
  return {
    ...row.details,
    id: row.id,
    programId: row.program_id,
    studentId: row.student_id,
    studentName: row.student_name,
    program: row.archived_at ? null : { id: row.program_id, title: row.program_title },
    date: row.created_at,
    reply: row.reply,
    status: row.reply === null ? 'Sent' : 'Answered',
  };
}

const programs = `
  SELECT p.*, u.school_name, u.school_photo IS NOT NULL AS has_school_photo FROM gradbridge.programs p JOIN gradbridge.users u ON u.id = p.school_id
  WHERE p.archived_at IS NULL
`;
const inquiries = `
  SELECT i.*, u.name AS student_name, p.details->>'title' AS program_title, p.archived_at
  FROM gradbridge.inquiries i JOIN gradbridge.programs p ON p.id = i.program_id
    JOIN gradbridge.users u ON u.id = i.student_id
  WHERE i.deleted_at IS NULL AND
    (($2 = 'student' AND i.student_id = $1) OR ($2 = 'school' AND p.school_id = $1))
`;
const saved = `
  SELECT s.program_id AS "programId", s.date_saved AS "dateSaved", s.note
  FROM gradbridge.saved_programs s JOIN gradbridge.programs p ON p.id = s.program_id
  WHERE s.student_id = $1 AND p.archived_at IS NULL
`;

function installResources(app, db, authorize) {
  const student = authorize('student');
  const school = authorize('school');
  const account = authorize();
  installSchoolPhotos(app, db, school);

  async function listPrograms(ids = null) {
    const where = ids ? ' AND p.id = ANY($1::uuid[])' : '';
    const result = await db.query(programs + where + " ORDER BY p.details->>'title', p.id", ids ? [ids] : []);
    return result.rows.map(programView);
  }

  async function getProfile(studentId) {
    const { rows: [row] } = await db.query(
      'SELECT details FROM gradbridge.student_profiles WHERE student_id = $1', [studentId]);
    return row?.details ?? null;
  }

  app.get('/api/programs', async (req, res) => {
    res.json(await listPrograms());
  });
  installStudentFeatures(app, db, student, listPrograms, getProfile);
  installApplicationAgent(app, db, student, school, getProfile);
  app.get('/api/programs/:id', async (req, res) => {
    const result = await db.query(programs + ' AND p.id = $1', [v.id(req.params.id)]);
    res.json(programView(found(result, 'NOT_FOUND')));
  });
  // Read only the authenticated student's profile; never take a student ID from the client.
  async function readiness(req, res, simulate = false) {
    const programId = v.id(req.params.id);
    const row = found(await db.query(programs + ' AND p.id = $1', [programId]), 'NOT_FOUND');
    const { rows: [savedProfile] } = await db.query(
      'SELECT details FROM gradbridge.student_profiles WHERE student_id = $1', [req.user.id]);
    let profile = savedProfile?.details ?? {};
    if (simulate) profile = { ...profile, ...scenarioChanges(req.body) };
    const { evaluateEligibility } = await import('./readiness.mjs');
    const result = evaluateEligibility(profile, row.details);
    if (!simulate && savedProfile) {
      // Store only the latest actual evaluation; scenarios never persist.
      await db.query(`
        INSERT INTO gradbridge.readiness_results (student_id, program_id, result)
        SELECT student_id, $2, $3 FROM gradbridge.student_profiles WHERE student_id = $1
        ON CONFLICT (student_id, program_id) DO UPDATE SET result = EXCLUDED.result, evaluated_at = now()
      `, [req.user.id, programId, result]);
    }
    res.json({ ...result, programId, simulated: simulate, hasProfile: Boolean(savedProfile) });
  }
  app.get('/api/programs/:id/readiness', student, (req, res) => readiness(req, res));
  app.post('/api/programs/:id/readiness/simulate', student, (req, res) => readiness(req, res, true));

  app.post('/api/programs', school, async (req, res) => {
    const { rows: [row] } = await db.query(`
      INSERT INTO gradbridge.programs (school_id, details) VALUES ($1, $2) RETURNING *
    `, [req.user.id, v.program(req.body)]);
    res.status(201).json(programView({ ...row, school_name: req.user.schoolName, has_school_photo: req.user.hasSchoolPhoto }));
  });
  app.put('/api/programs/:id', school, async (req, res) => {
    const row = found(await db.query(`
      UPDATE gradbridge.programs SET details = $3
      WHERE id = $1 AND school_id = $2 AND archived_at IS NULL RETURNING *
    `, [v.id(req.params.id), req.user.id, v.program(req.body)]));
    res.json(programView({ ...row, school_name: req.user.schoolName, has_school_photo: req.user.hasSchoolPhoto }));
  });
  app.delete('/api/programs/:id', school, async (req, res) => {
    found(await db.query(`
      UPDATE gradbridge.programs SET archived_at = now()
      WHERE id = $1 AND school_id = $2 AND archived_at IS NULL RETURNING id
    `, [v.id(req.params.id), req.user.id]));
    res.status(204).end();
  });

  app.get('/api/profile', student, async (req, res) => {
    const { rows: [row] } = await db.query('SELECT details FROM gradbridge.student_profiles WHERE student_id = $1', [req.user.id]);
    res.json(row?.details ?? null);
  });
  app.put('/api/profile', student, async (req, res) => {
    const details = v.profile(req.body);
    await db.query(`
      INSERT INTO gradbridge.student_profiles (student_id, details) VALUES ($1, $2)
      ON CONFLICT (student_id) DO UPDATE SET details = EXCLUDED.details
    `, [req.user.id, details]);
    res.json(details);
  });
  app.delete('/api/profile', student, async (req, res) => {
    await db.query('DELETE FROM gradbridge.student_profiles WHERE student_id = $1', [req.user.id]);
    res.status(204).end();
  });

  app.get('/api/saved-programs', student, async (req, res) => {
    const result = await db.query(saved + ' ORDER BY s.date_saved DESC, s.program_id', [req.user.id]);
    res.json(result.rows);
  });
  app.get('/api/saved-programs/:id', student, async (req, res) => {
    res.json(found(await db.query(saved + ' AND s.program_id = $2', [req.user.id, v.id(req.params.id)])));
  });
  app.put('/api/saved-programs/:id', student, async (req, res) => {
    const result = await db.query(`
      INSERT INTO gradbridge.saved_programs (student_id, program_id)
      SELECT $1, id FROM gradbridge.programs WHERE id = $2 AND archived_at IS NULL FOR SHARE
      ON CONFLICT (student_id, program_id) DO NOTHING
    `, [req.user.id, v.id(req.params.id)]);
    if (!result.rowCount) found(await db.query(saved + ' AND s.program_id = $2', [req.user.id, req.params.id]));
    res.status(result.rowCount ? 201 : 204).end();
  });
  app.patch('/api/saved-programs/:id', student, async (req, res) => {
    const { note } = v.object(req.body);
    const row = found(await db.query(`
      UPDATE gradbridge.saved_programs s SET note = $3 FROM gradbridge.programs p
      WHERE s.student_id = $1 AND s.program_id = $2 AND p.id = s.program_id AND p.archived_at IS NULL
      RETURNING s.program_id AS "programId", s.date_saved AS "dateSaved", s.note
    `, [req.user.id, v.id(req.params.id), v.text(note, 'note', 0, 500)]));
    res.json(row);
  });
  app.delete('/api/saved-programs/:id', student, async (req, res) => {
    await db.query('DELETE FROM gradbridge.saved_programs WHERE student_id = $1 AND program_id = $2', [req.user.id, v.id(req.params.id)]);
    res.status(204).end();
  });

  app.get('/api/inquiries', account, async (req, res) => {
    const result = await db.query(inquiries + ' ORDER BY i.created_at DESC, i.id', [req.user.id, req.user.role]);
    res.json(result.rows.map(inquiryView));
  });
  app.get('/api/inquiries/:id', account, async (req, res) => {
    const result = await db.query(inquiries + ' AND i.id = $3', [req.user.id, req.user.role, v.id(req.params.id)]);
    res.json(inquiryView(found(result)));
  });
  app.post('/api/inquiries', student, async (req, res) => {
    const details = v.inquiry(req.body);
    const row = found(await db.query(`
      INSERT INTO gradbridge.inquiries (student_id, program_id, details)
      SELECT $1, id, $3 FROM gradbridge.programs WHERE id = $2 AND archived_at IS NULL AND NOT (details ?| ARRAY['catalog', 'demoCatalog']) FOR SHARE
      RETURNING *
    `, [req.user.id, v.id(req.body.programId), details]), 'Inquiry unavailable. Use the official university page for externally sourced listings.');
    res.status(201).json({ ...details, id: row.id, programId: row.program_id, studentId: req.user.id,
      studentName: req.user.name, date: row.created_at, status: 'Sent', reply: null });
  });
  app.put('/api/inquiries/:id', student, async (req, res) => {
    const row = found(await db.query(`
      UPDATE gradbridge.inquiries SET details = $3
      WHERE id = $1 AND student_id = $2 AND deleted_at IS NULL AND reply IS NULL RETURNING *
    `, [v.id(req.params.id), req.user.id, v.inquiry(req.body)]));
    res.json({ ...row.details, id: row.id, programId: row.program_id, studentId: req.user.id,
      studentName: req.user.name, date: row.created_at, status: 'Sent', reply: null });
  });
  app.patch('/api/inquiries/:id/reply', school, async (req, res) => {
    const reply = v.text(v.object(req.body).reply, 'reply', 10, 2000);
    found(await db.query(`
      UPDATE gradbridge.inquiries i SET reply = $3 FROM gradbridge.programs p
      WHERE i.id = $1 AND p.id = i.program_id AND p.school_id = $2 AND i.deleted_at IS NULL
      RETURNING i.id
    `, [v.id(req.params.id), req.user.id, reply]));
    res.status(204).end();
  });
  app.delete('/api/inquiries/:id', student, async (req, res) => {
    found(await db.query(`
      UPDATE gradbridge.inquiries SET deleted_at = now()
      WHERE id = $1 AND student_id = $2 AND deleted_at IS NULL RETURNING id
    `, [v.id(req.params.id), req.user.id]));
    res.status(204).end();
  });

  app.get('/api/matches', student, async (req, res) => {
    const profile = await getProfile(req.user.id);
    const { rankPrograms } = await import('../src/utils/matching.js');
    res.json(profile ? rankPrograms(profile, await listPrograms()) : []);
  });
}

module.exports = { installResources };
