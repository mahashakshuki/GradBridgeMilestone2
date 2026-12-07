const v = require('./validation');

const taskColumns = 't.id, t.title, t.completed';
const activeTask = `
  t.student_id = $1 AND t.id = $2 AND EXISTS (
    SELECT 1 FROM gradbridge.saved_programs s JOIN gradbridge.programs p ON p.id = s.program_id
    WHERE s.student_id = t.student_id AND s.program_id = t.program_id AND p.archived_at IS NULL
  )
`;

function requireRow(result) {
  if (!result.rowCount) throw new v.HttpError(404, 'The saved program or task is unavailable.');
  return result.rows[0];
}

function installTracker(app, db, student) {
  app.get('/api/tracker/overview', student, async (req, res) => {
    const { rows } = await db.query(`
      SELECT p.id, p.details, COALESCE((
        SELECT jsonb_agg(jsonb_build_object('id', t.id, 'title', t.title, 'completed', t.completed)
          ORDER BY t.created_at, t.id)
        FROM gradbridge.application_tasks t
        WHERE t.student_id = s.student_id AND t.program_id = s.program_id
      ), '[]'::jsonb) AS tasks
      FROM gradbridge.saved_programs s
      JOIN gradbridge.programs p ON p.id = s.program_id
      WHERE s.student_id = $1 AND p.archived_at IS NULL
      ORDER BY p.details->>'title', p.id
    `, [req.user.id]);
    const { daysUntil } = await import('../src/utils/matching.js');
    const today = new Date();
    const items = rows.map(({ id, details, tasks }) => {
      const days = daysUntil(details.deadline, today);
      const complete = tasks.length > 0 && tasks.every((task) => task.completed);
      const status = complete ? 'completed' : !Number.isFinite(days) ? 'unknown' :
        days < 0 ? 'overdue' : days <= 7 ? 'urgent' : 'upcoming';
      const suggestions = ['Review and submit the application'];
      if (details.languageReq?.ielts != null || details.languageReq?.toefl != null) {
        suggestions.unshift('Prepare proof of English proficiency');
      }
      if (details.minGpa != null) suggestions.unshift('Prepare academic transcripts');
      return { id, title: details.title, deadline: details.deadline ?? null, days, status, tasks, suggestions };
    });
    const priority = ['urgent', 'upcoming', 'overdue', 'unknown', 'completed'];
    items.sort((a, b) => priority.indexOf(a.status) - priority.indexOf(b.status) || a.days - b.days);
    res.json({ items, evaluatedOn: today.toISOString().slice(0, 10) });
  });

  app.post('/api/tracker/programs/:id/tasks', student, async (req, res) => {
    const title = v.text(v.object(req.body).title, 'task title');
    const row = requireRow(await db.query(`
      INSERT INTO gradbridge.application_tasks (student_id, program_id, title)
      SELECT s.student_id, s.program_id, $3 FROM gradbridge.saved_programs s
      JOIN gradbridge.programs p ON p.id = s.program_id
      WHERE s.student_id = $1 AND s.program_id = $2 AND p.archived_at IS NULL
      FOR SHARE OF s, p
      RETURNING id, title, completed
    `, [req.user.id, v.id(req.params.id), title]));
    res.status(201).json(row);
  });

  app.patch('/api/tracker/tasks/:id', student, async (req, res) => {
    const body = v.object(req.body);
    const title = Object.hasOwn(body, 'title') ? v.text(body.title, 'task title') : null;
    const completed = Object.hasOwn(body, 'completed') ? body.completed : null;
    if ((Object.hasOwn(body, 'completed') && typeof completed !== 'boolean') ||
      (title === null && completed === null)) throw new v.HttpError(400, 'Invalid task update.');
    res.json(requireRow(await db.query(`
      UPDATE gradbridge.application_tasks t
      SET title = COALESCE($3, t.title), completed = COALESCE($4, t.completed)
      WHERE ${activeTask}
      RETURNING ${taskColumns}
    `, [req.user.id, v.id(req.params.id), title, completed])));
  });

  app.delete('/api/tracker/tasks/:id', student, async (req, res) => {
    requireRow(await db.query(`
      DELETE FROM gradbridge.application_tasks t WHERE ${activeTask} RETURNING t.id
    `, [req.user.id, v.id(req.params.id)]));
    res.status(204).end();
  });
}

module.exports = { installTracker };
