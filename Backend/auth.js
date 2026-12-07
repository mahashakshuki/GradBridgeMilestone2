const { randomUUID } = require('node:crypto');
const bcrypt = require('bcrypt');
const jwt = require('jsonwebtoken');
const { HttpError, credentials } = require('./validation');

const tokenOptions = { algorithm: 'HS256', issuer: 'gradbridge', audience: 'gradbridge-api' };
const passwordCost = 12;
const lifetime = 60 * 60;

function publicUser(row) {
  const user = { id: row.id, name: row.name, email: row.email, role: row.role };
  if (row.role === 'school') {
    Object.assign(user, { schoolId: row.id, schoolName: row.school_name, hasSchoolPhoto: Boolean(row.has_school_photo) });
  }
  return user;
}

function installAuth(app, db, secret) {
  async function issue(client, row) {
    const sid = randomUUID();
    const token = jwt.sign({}, secret, { ...tokenOptions, subject: row.id, jwtid: sid, expiresIn: lifetime });
    const { exp } = jwt.decode(token);
    await client.query('INSERT INTO gradbridge.sessions (id, user_id, expires_at) VALUES ($1, $2, to_timestamp($3))', [sid, row.id, exp]);
    return { user: publicUser(row), token };
  }

  function authorize(role) {
    return async (req, res, next) => {
      const header = req.get('authorization') || '';
      let payload;
      try {
        payload = jwt.verify(header.match(/^Bearer (\S+)$/i)?.[1], secret, {
          algorithms: [tokenOptions.algorithm], issuer: tokenOptions.issuer, audience: tokenOptions.audience,
        });
      } catch {
        throw new HttpError(401, 'Sign in to continue.');
      }
      const { rows: [row] } = await db.query(`
        SELECT u.id, u.name, u.email, u.role, u.school_name, u.school_photo IS NOT NULL AS has_school_photo
        FROM gradbridge.sessions s JOIN gradbridge.users u ON u.id = s.user_id
        WHERE s.id = $1 AND s.user_id = $2 AND s.expires_at > now()
      `, [payload.jti, payload.sub]);
      if (!row) throw new HttpError(401, 'Session has expired or been revoked.');
      if (role && row.role !== role) throw new HttpError(403, 'This action is unavailable for your role.');
      req.user = publicUser(row);
      req.sessionId = payload.jti;
      res.set('Cache-Control', 'no-store');
      next();
    };
  }

  app.post('/api/auth/register', async (req, res) => {
    const input = credentials(req.body, true);
    const hash = await bcrypt.hash(input.password, passwordCost);
    const client = await db.connect();
    try {
      await client.query('BEGIN');
      const { rows: [row] } = await client.query(`
        INSERT INTO gradbridge.users (name, email, password_hash, role, school_name)
        VALUES ($1, $2, $3, $4, $5) ON CONFLICT (email) DO NOTHING
        RETURNING id, name, email, role, school_name
      `, [input.name, input.email, hash, input.role, input.schoolName]);
      if (!row) throw new HttpError(409, 'An account with this email already exists.');
      const session = await issue(client, row);
      await client.query('COMMIT');
      res.set('Cache-Control', 'no-store').status(201).json(session);
    } catch (error) {
      await client.query('ROLLBACK');
      throw error;
    } finally {
      client.release();
    }
  });

  let dummyHash;
  app.post('/api/auth/login', async (req, res) => {
    const { email, password } = credentials(req.body);
    const { rows: [row] } = await db.query(`
      SELECT id, name, email, role, school_name, password_hash, school_photo IS NOT NULL AS has_school_photo
      FROM gradbridge.users WHERE email = $1
    `, [email]);
    const canLogin = row && row.password_hash !== '!';
    const hash = canLogin ? row.password_hash : await (dummyHash ||= bcrypt.hash(randomUUID(), passwordCost));
    if (!await bcrypt.compare(password, hash) || !canLogin) throw new HttpError(401, 'Email or password is incorrect.');
    res.set('Cache-Control', 'no-store').json(await issue(db, row));
  });

  app.get('/api/auth/me', authorize(), (req, res) => res.json(req.user));
  app.post('/api/auth/logout', authorize(), async (req, res) => {
    await db.query('DELETE FROM gradbridge.sessions WHERE id = $1 AND user_id = $2', [req.sessionId, req.user.id]);
    res.status(204).end();
  });
  return authorize;
}

module.exports = { installAuth };
