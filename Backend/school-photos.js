const express = require('express');
const { id, HttpError } = require('./validation');

const pngHeader = Buffer.from('89504e470d0a1a0a', 'hex');
const isPhoto = {
  'image/jpeg': (data) => data.length > 3 && data[0] === 0xff && data[1] === 0xd8 && data[2] === 0xff,
  'image/png': (data) => data.length > 8 && data.subarray(0, 8).equals(pngHeader),
  'image/webp': (data) => data.length > 12 && data.toString('ascii', 0, 4) === 'RIFF' && data.toString('ascii', 8, 12) === 'WEBP',
};

function installSchoolPhotos(app, db, school) {
  app.get('/api/schools/:id/photo', async (req, res) => {
    const { rows: [row] } = await db.query(`
      SELECT school_photo, school_photo_type FROM gradbridge.users
      WHERE id = $1 AND role = 'school' AND school_photo IS NOT NULL
    `, [id(req.params.id)]);
    if (!row) throw new HttpError(404, 'Campus photo unavailable.');
    res.set({
      'Cache-Control': 'public, no-cache',
      'X-Content-Type-Options': 'nosniff',
      'Content-Security-Policy': "default-src 'none'; sandbox",
    }).type(row.school_photo_type).send(row.school_photo);
  });

  app.put('/api/schools/me/photo', school,
    express.raw({ type: Object.keys(isPhoto), limit: '2mb', inflate: false }),
    async (req, res) => {
      const type = req.is(Object.keys(isPhoto));
      if (!type || !Buffer.isBuffer(req.body) || !isPhoto[type](req.body)) {
        throw new HttpError(400, 'Choose a valid JPEG, PNG or WebP photo.');
      }
      await db.query(`
        UPDATE gradbridge.users SET school_photo = $2, school_photo_type = $3
        WHERE id = $1
      `, [req.user.id, req.body, type]);
      res.status(204).end();
    });

  app.delete('/api/schools/me/photo', school, async (req, res) => {
    await db.query(`
      UPDATE gradbridge.users SET school_photo = NULL, school_photo_type = NULL WHERE id = $1
    `, [req.user.id]);
    res.status(204).end();
  });
}

module.exports = { installSchoolPhotos };
