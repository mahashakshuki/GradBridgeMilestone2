const bcrypt = require('bcrypt');
const { createPool } = require('./config/db');
const { credentials, profile, program } = require('./validation');

// With --if-missing (used on the hosted server at every start), the script
// skips quietly when SEED_PASSWORD is unset or the demo accounts exist.
const ifMissing = process.argv.includes('--if-missing');

async function seed() {
  const password = process.env.SEED_PASSWORD;
  if (ifMissing && !password) return console.info('SEED_PASSWORD is not set. Skipping demo accounts.');
  const users = [
    { name: 'Synthetic Student', email: 'student@demo.example', role: 'student' },
    { name: 'Synthetic School', email: 'school@demo.example', role: 'school', schoolName: 'Synthetic Northbridge University' },
  ].map((user) => credentials({ ...user, password }, true));
  const db = createPool();
  try {
    const client = await db.connect();
    try {
      await client.query('BEGIN');
      await client.query('SELECT pg_advisory_xact_lock(142360502)');
      const existing = await client.query('SELECT 1 FROM gradbridge.users WHERE email = ANY($1::text[])', [users.map((user) => user.email)]);
      if (existing.rowCount && ifMissing) {
        await client.query('ROLLBACK');
        return console.info('Demo accounts already exist.');
      }
      if (existing.rowCount) throw new Error('A seed account already exists. Seed made no changes.');
      const ids = {};
      for (const user of users) {
        const hash = await bcrypt.hash(user.password, 12);
        const result = await client.query(`
          INSERT INTO gradbridge.users (name, email, role, password_hash, school_name)
          VALUES ($1, $2, $3, $4, $5) RETURNING id
        `, [user.name, user.email, user.role, hash, user.schoolName]);
        ids[user.role] = result.rows[0].id;
      }
      const studentProfile = profile({
        major: 'Computer Science', gpa: 3.5, ielts: 7, interests: ['Machine Learning'],
        preferredCountries: ['Canada'], budget: 20000,
      });
      await client.query('INSERT INTO gradbridge.student_profiles (student_id, details) VALUES ($1, $2)', [ids.student, studentProfile]);
      const deadline = new Date(Date.now() + 90 * 86400000).toISOString().slice(0, 10);
      for (const [title, tuition, minGpa] of [['MSc Data Science', 18000, 3.3], ['MSc Applied Computing', 23000, 3.6]]) {
        const listing = program({
          title, tuition, minGpa, deadline, field: 'Computer Science', degreeType: 'MSc',
          country: 'Canada', city: 'Toronto', durationMonths: 12, languageReq: { ielts: 6.5, toefl: 90 },
          tags: ['Machine Learning'], description: 'Synthetic listing for exploring the GradBridge student matching and inquiries workflows.',
        });
        await client.query('INSERT INTO gradbridge.programs (school_id, details) VALUES ($1, $2)', [ids.school, listing]);
      }
      await client.query('COMMIT');
      console.info('Created synthetic student, school, student profile, and two programs.');
    } catch (error) {
      await client.query('ROLLBACK');
      throw error;
    } finally {
      client.release();
    }
  } finally {
    await db.end();
  }
}

seed().catch((error) => {
  console.error(error.code ? `Seed failed (${error.code}).` : error.message);
  process.exitCode = 1;
});
