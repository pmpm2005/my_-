const { sendJson, hashPassword } = require('../lib/server-utils');
const { requireRole } = require('../middleware/auth');
const { getDb } = require('../db/connection');

const isAdmin = requireRole('admin');
const isAdminOrSup = requireRole('admin', 'supervisor');

// ─── Workers ───────────────────────────────────────────────────────────────

const workerRoutes = [
  {
    method: 'GET',
    path: '/api/workers',
    handler: async (req, res) => {
      if (!isAdminOrSup(req, res)) return;
      const db = getDb();
      const { role, active } = req.query;
      let sql = 'SELECT id, username, name, phone, department, role, hire_date, is_active, created_at FROM users WHERE 1=1';
      const params = [];
      if (role) { sql += ' AND role = ?'; params.push(role); }
      if (active !== undefined) { sql += ' AND is_active = ?'; params.push(active === '1' ? 1 : 0); }
      sql += ' ORDER BY name';
      sendJson(res, 200, { workers: db.prepare(sql).all(...params) });
    }
  },
  {
    method: 'POST',
    path: '/api/workers',
    handler: async (req, res) => {
      if (!isAdmin(req, res)) return;
      const { username, password, name, phone, department, role, hire_date } = req.body || {};
      if (!username || !password || !name)
        return sendJson(res, 400, { error: '아이디, 비밀번호, 이름은 필수입니다.' });
      if (!['admin', 'supervisor', 'worker'].includes(role))
        return sendJson(res, 400, { error: '유효하지 않은 역할입니다.' });
      const db = getDb();
      try {
        const result = db.prepare(
          'INSERT INTO users (username, password_hash, name, phone, department, role, hire_date) VALUES (?, ?, ?, ?, ?, ?, ?)'
        ).run(username, hashPassword(password), name, phone || null, department || null, role, hire_date || null);
        sendJson(res, 201, { id: result.lastInsertRowid, message: '근로자가 등록되었습니다.' });
      } catch (e) {
        if (e.message.includes('UNIQUE')) return sendJson(res, 409, { error: '이미 사용 중인 아이디입니다.' });
        throw e;
      }
    }
  },
  {
    method: 'GET',
    path: '/api/workers/:id',
    handler: async (req, res) => {
      if (!isAdminOrSup(req, res)) return;
      const db = getDb();
      const user = db.prepare(
        'SELECT id, username, name, phone, department, role, hire_date, is_active, created_at FROM users WHERE id = ?'
      ).get(req.params.id);
      if (!user) return sendJson(res, 404, { error: '근로자를 찾을 수 없습니다.' });
      sendJson(res, 200, { worker: user });
    }
  },
  {
    method: 'PUT',
    path: '/api/workers/:id',
    handler: async (req, res) => {
      if (!isAdmin(req, res)) return;
      const { name, phone, department, role, hire_date, password } = req.body || {};
      const db = getDb();
      const user = db.prepare('SELECT id FROM users WHERE id = ?').get(req.params.id);
      if (!user) return sendJson(res, 404, { error: '근로자를 찾을 수 없습니다.' });

      const fields = [];
      const vals = [];
      if (name) { fields.push('name = ?'); vals.push(name); }
      if (phone !== undefined) { fields.push('phone = ?'); vals.push(phone); }
      if (department !== undefined) { fields.push('department = ?'); vals.push(department); }
      if (role && ['admin', 'supervisor', 'worker'].includes(role)) { fields.push('role = ?'); vals.push(role); }
      if (hire_date !== undefined) { fields.push('hire_date = ?'); vals.push(hire_date); }
      if (password) { fields.push('password_hash = ?'); vals.push(hashPassword(password)); }

      if (!fields.length) return sendJson(res, 400, { error: '변경할 내용이 없습니다.' });
      vals.push(req.params.id);
      db.prepare(`UPDATE users SET ${fields.join(', ')} WHERE id = ?`).run(...vals);
      sendJson(res, 200, { message: '수정되었습니다.' });
    }
  },
  {
    method: 'PUT',
    path: '/api/workers/:id/deactivate',
    handler: async (req, res) => {
      if (!isAdmin(req, res)) return;
      const db = getDb();
      db.prepare('UPDATE users SET is_active = 0 WHERE id = ?').run(req.params.id);
      sendJson(res, 200, { message: '비활성화되었습니다.' });
    }
  },
  {
    method: 'PUT',
    path: '/api/workers/:id/activate',
    handler: async (req, res) => {
      if (!isAdmin(req, res)) return;
      const db = getDb();
      db.prepare('UPDATE users SET is_active = 1 WHERE id = ?').run(req.params.id);
      sendJson(res, 200, { message: '활성화되었습니다.' });
    }
  }
];

// ─── Education Contents ─────────────────────────────────────────────────────

const educationRoutes = [
  {
    method: 'GET',
    path: '/api/education',
    handler: async (req, res) => {
      if (!req.session) return sendJson(res, 401, { error: '인증이 필요합니다.' });
      const db = getDb();
      const { type } = req.query;
      let sql = `SELECT e.*, u.name as created_by_name FROM education_contents e
                 LEFT JOIN users u ON u.id = e.created_by WHERE e.is_active = 1`;
      const params = [];
      if (type) { sql += ' AND e.type = ?'; params.push(type); }
      sql += ' ORDER BY e.created_at DESC';
      sendJson(res, 200, { contents: db.prepare(sql).all(...params) });
    }
  },
  {
    method: 'POST',
    path: '/api/education',
    handler: async (req, res) => {
      if (!isAdmin(req, res)) return;
      const { title, content, type, duration_minutes } = req.body || {};
      if (!title || !content || !type)
        return sendJson(res, 400, { error: '제목, 내용, 유형은 필수입니다.' });
      if (!['tbm', 'orientation'].includes(type))
        return sendJson(res, 400, { error: '유형은 tbm 또는 orientation이어야 합니다.' });
      const db = getDb();
      const result = db.prepare(
        'INSERT INTO education_contents (title, content, type, duration_minutes, created_by) VALUES (?, ?, ?, ?, ?)'
      ).run(title, content, type, duration_minutes || 10, req.session.userId);
      sendJson(res, 201, { id: result.lastInsertRowid, message: '교육 내용이 등록되었습니다.' });
    }
  },
  {
    method: 'GET',
    path: '/api/education/:id',
    handler: async (req, res) => {
      if (!req.session) return sendJson(res, 401, { error: '인증이 필요합니다.' });
      const db = getDb();
      const c = db.prepare('SELECT * FROM education_contents WHERE id = ? AND is_active = 1').get(req.params.id);
      if (!c) return sendJson(res, 404, { error: '교육 내용을 찾을 수 없습니다.' });
      sendJson(res, 200, { content: c });
    }
  },
  {
    method: 'PUT',
    path: '/api/education/:id',
    handler: async (req, res) => {
      if (!isAdmin(req, res)) return;
      const { title, content, duration_minutes } = req.body || {};
      const db = getDb();
      const c = db.prepare('SELECT id FROM education_contents WHERE id = ? AND is_active = 1').get(req.params.id);
      if (!c) return sendJson(res, 404, { error: '교육 내용을 찾을 수 없습니다.' });
      const fields = [];
      const vals = [];
      if (title) { fields.push('title = ?'); vals.push(title); }
      if (content) { fields.push('content = ?'); vals.push(content); }
      if (duration_minutes) { fields.push('duration_minutes = ?'); vals.push(duration_minutes); }
      if (!fields.length) return sendJson(res, 400, { error: '변경할 내용이 없습니다.' });
      vals.push(req.params.id);
      db.prepare(`UPDATE education_contents SET ${fields.join(', ')} WHERE id = ?`).run(...vals);
      sendJson(res, 200, { message: '수정되었습니다.' });
    }
  },
  {
    method: 'DELETE',
    path: '/api/education/:id',
    handler: async (req, res) => {
      if (!isAdmin(req, res)) return;
      const db = getDb();
      db.prepare('UPDATE education_contents SET is_active = 0 WHERE id = ?').run(req.params.id);
      sendJson(res, 200, { message: '삭제되었습니다.' });
    }
  }
];

// ─── Reports ────────────────────────────────────────────────────────────────

const reportRoutes = [
  {
    method: 'GET',
    path: '/api/reports/hours',
    handler: async (req, res) => {
      if (!isAdminOrSup(req, res)) return;
      const db = getDb();
      const { start, end } = req.query;
      let sql = `SELECT u.id, u.name, u.department,
                   COUNT(er.id) as session_count,
                   COALESCE(SUM(er.duration_minutes), 0) as total_minutes
                 FROM users u
                 LEFT JOIN education_records er ON er.worker_id = u.id AND er.status = 'completed'`;
      const params = [];
      if (start) { sql += ' AND date(er.completed_at) >= ?'; params.push(start); }
      if (end) { sql += ' AND date(er.completed_at) <= ?'; params.push(end); }
      sql += " WHERE u.role = 'worker' AND u.is_active = 1 GROUP BY u.id ORDER BY u.name";
      // Fix: JOIN before WHERE
      sql = `SELECT u.id, u.name, u.department,
               COUNT(er.id) as session_count,
               COALESCE(SUM(er.duration_minutes), 0) as total_minutes
             FROM users u
             LEFT JOIN education_records er ON er.worker_id = u.id AND er.status = 'completed'
             WHERE u.role = 'worker' AND u.is_active = 1
             GROUP BY u.id ORDER BY u.name`;
      sendJson(res, 200, { hours: db.prepare(sql).all() });
    }
  },
  {
    method: 'GET',
    path: '/api/reports/worker/:id',
    handler: async (req, res) => {
      if (!req.session) return sendJson(res, 401, { error: '인증이 필요합니다.' });
      const targetId = parseInt(req.params.id);
      if (req.session.role === 'worker' && req.session.userId !== targetId)
        return sendJson(res, 403, { error: '권한이 없습니다.' });
      const db = getDb();
      const worker = db.prepare(
        'SELECT id, name, department, hire_date FROM users WHERE id = ?'
      ).get(targetId);
      if (!worker) return sendJson(res, 404, { error: '근로자를 찾을 수 없습니다.' });
      const records = db.prepare(`
        SELECT er.*, ts.session_date, ts.location, ec.title as content_title
        FROM education_records er
        JOIN tbm_sessions ts ON ts.id = er.session_id
        LEFT JOIN education_contents ec ON ec.id = ts.content_id
        WHERE er.worker_id = ? ORDER BY er.completed_at DESC
      `).all(targetId);
      const orientation = db.prepare(`
        SELECT ori.*, ec.title as content_title
        FROM orientation_records ori
        LEFT JOIN education_contents ec ON ec.id = ori.content_id
        WHERE ori.worker_id = ?
      `).get(targetId);
      const totalMinutes = records
        .filter(r => r.status === 'completed')
        .reduce((s, r) => s + (r.duration_minutes || 10), 0);
      sendJson(res, 200, { worker, records, orientation: orientation || null, totalMinutes });
    }
  },
  {
    method: 'GET',
    path: '/api/reports/sessions',
    handler: async (req, res) => {
      if (!isAdminOrSup(req, res)) return;
      const db = getDb();
      const { start, end } = req.query;
      let sql = `SELECT ts.*, u.name as supervisor_name, ec.title as content_title,
                   COUNT(er.id) as attendee_count,
                   (SELECT COUNT(*) FROM session_photos sp WHERE sp.session_id = ts.id) as photo_count
                 FROM tbm_sessions ts
                 LEFT JOIN users u ON u.id = ts.supervisor_id
                 LEFT JOIN education_contents ec ON ec.id = ts.content_id
                 LEFT JOIN education_records er ON er.session_id = ts.id AND er.status = 'completed'
                 WHERE 1=1`;
      const params = [];
      if (start) { sql += ' AND ts.session_date >= ?'; params.push(start); }
      if (end) { sql += ' AND ts.session_date <= ?'; params.push(end); }
      sql += ' GROUP BY ts.id ORDER BY ts.session_date DESC, ts.created_at DESC';
      sendJson(res, 200, { sessions: db.prepare(sql).all(...params) });
    }
  },
  {
    method: 'GET',
    path: '/api/reports/orientation',
    handler: async (req, res) => {
      if (!isAdminOrSup(req, res)) return;
      const db = getDb();
      const pending = db.prepare(`
        SELECT u.id, u.name, u.department, u.hire_date
        FROM users u
        WHERE u.role = 'worker' AND u.is_active = 1
        AND u.id NOT IN (SELECT worker_id FROM orientation_records WHERE status = 'completed')
        ORDER BY u.hire_date DESC
      `).all();
      const completed = db.prepare(`
        SELECT u.id, u.name, u.department, ori.completed_at, ori.certificate_printed_at
        FROM orientation_records ori
        JOIN users u ON u.id = ori.worker_id
        WHERE ori.status = 'completed'
        ORDER BY ori.completed_at DESC
      `).all();
      sendJson(res, 200, { pending, completed });
    }
  }
];

module.exports = [...workerRoutes, ...educationRoutes, ...reportRoutes];
