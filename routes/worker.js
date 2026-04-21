const { sendJson } = require('../lib/server-utils');
const { getDb } = require('../db/connection');
const { requireRole } = require('../middleware/auth');

const isAdminOrSup = requireRole('admin', 'supervisor');

module.exports = [
  // Check orientation status
  {
    method: 'GET',
    path: '/api/orientation/status',
    handler: async (req, res) => {
      if (!req.session) return sendJson(res, 401, { error: '인증이 필요합니다.' });
      const db = getDb();
      const ori = db.prepare(
        'SELECT * FROM orientation_records WHERE worker_id = ?'
      ).get(req.session.userId);
      sendJson(res, 200, { orientation: ori || null, done: ori?.status === 'completed' });
    }
  },
  // Complete orientation (worker self-completes)
  {
    method: 'POST',
    path: '/api/orientation/complete',
    handler: async (req, res) => {
      if (!req.session) return sendJson(res, 401, { error: '인증이 필요합니다.' });
      const { content_id } = req.body || {};
      const db = getDb();
      const existing = db.prepare(
        'SELECT id, status FROM orientation_records WHERE worker_id = ?'
      ).get(req.session.userId);

      if (existing?.status === 'completed')
        return sendJson(res, 200, { message: '이미 이수 완료된 교육입니다.', alreadyDone: true });

      if (existing) {
        db.prepare(
          "UPDATE orientation_records SET status = 'completed', completed_at = datetime('now','localtime'), content_id = ? WHERE worker_id = ?"
        ).run(content_id || null, req.session.userId);
      } else {
        db.prepare(
          "INSERT INTO orientation_records (worker_id, content_id, started_at, completed_at, status) VALUES (?, ?, datetime('now','localtime'), datetime('now','localtime'), 'completed')"
        ).run(req.session.userId, content_id || null);
      }
      sendJson(res, 200, { message: '신규 교육 이수가 완료되었습니다.' });
    }
  },
  // Admin/supervisor marks orientation for a worker
  {
    method: 'POST',
    path: '/api/orientation/mark',
    handler: async (req, res) => {
      if (!isAdminOrSup(req, res)) return;
      const { worker_id, content_id } = req.body || {};
      if (!worker_id) return sendJson(res, 400, { error: '근로자를 선택하세요.' });
      const db = getDb();
      const existing = db.prepare(
        'SELECT id FROM orientation_records WHERE worker_id = ?'
      ).get(worker_id);
      if (existing) {
        db.prepare(
          "UPDATE orientation_records SET status = 'completed', completed_at = datetime('now','localtime'), content_id = ? WHERE worker_id = ?"
        ).run(content_id || null, worker_id);
      } else {
        db.prepare(
          "INSERT INTO orientation_records (worker_id, content_id, started_at, completed_at, status) VALUES (?, ?, datetime('now','localtime'), datetime('now','localtime'), 'completed')"
        ).run(worker_id, content_id || null);
      }
      sendJson(res, 200, { message: '신규 교육 이수 처리가 완료되었습니다.' });
    }
  },
  // Mark certificate as printed
  {
    method: 'POST',
    path: '/api/orientation/print',
    handler: async (req, res) => {
      if (!req.session) return sendJson(res, 401, { error: '인증이 필요합니다.' });
      const workerId = req.session.role === 'worker' ? req.session.userId : (req.body?.worker_id || req.session.userId);
      const db = getDb();
      db.prepare(
        "UPDATE orientation_records SET certificate_printed_at = datetime('now','localtime') WHERE worker_id = ?"
      ).run(workerId);
      sendJson(res, 200, { message: '이수증이 발급되었습니다.' });
    }
  },
  // Worker dashboard stats
  {
    method: 'GET',
    path: '/api/worker/dashboard',
    handler: async (req, res) => {
      if (!req.session) return sendJson(res, 401, { error: '인증이 필요합니다.' });
      const workerId = req.session.userId;
      const db = getDb();

      const totalMinutes = db.prepare(`
        SELECT COALESCE(SUM(duration_minutes), 0) as total
        FROM education_records WHERE worker_id = ? AND status = 'completed'
      `).get(workerId)?.total || 0;

      const thisMonth = new Date().toISOString().slice(0, 7);
      const monthCount = db.prepare(`
        SELECT COUNT(*) as cnt FROM education_records er
        JOIN tbm_sessions ts ON ts.id = er.session_id
        WHERE er.worker_id = ? AND er.status = 'completed'
        AND ts.session_date LIKE ?
      `).get(workerId, `${thisMonth}%`)?.cnt || 0;

      const recent = db.prepare(`
        SELECT er.completed_at, er.duration_minutes, ts.session_date, ts.location, ec.title
        FROM education_records er
        JOIN tbm_sessions ts ON ts.id = er.session_id
        LEFT JOIN education_contents ec ON ec.id = ts.content_id
        WHERE er.worker_id = ? AND er.status = 'completed'
        ORDER BY er.completed_at DESC LIMIT 5
      `).all(workerId);

      const orientation = db.prepare(
        'SELECT status, completed_at FROM orientation_records WHERE worker_id = ?'
      ).get(workerId);

      sendJson(res, 200, {
        totalMinutes,
        totalHours: Math.floor(totalMinutes / 60),
        monthCount,
        recent,
        orientationDone: orientation?.status === 'completed',
        orientationDate: orientation?.completed_at || null
      });
    }
  },
  // Worker's own education history
  {
    method: 'GET',
    path: '/api/worker/hours',
    handler: async (req, res) => {
      if (!req.session) return sendJson(res, 401, { error: '인증이 필요합니다.' });
      const workerId = req.session.userId;
      const db = getDb();
      const records = db.prepare(`
        SELECT er.id, er.completed_at, er.duration_minutes, er.status,
               ts.session_date, ts.location, ec.title as content_title
        FROM education_records er
        JOIN tbm_sessions ts ON ts.id = er.session_id
        LEFT JOIN education_contents ec ON ec.id = ts.content_id
        WHERE er.worker_id = ?
        ORDER BY ts.session_date DESC
      `).all(workerId);
      const total = records.filter(r => r.status === 'completed')
        .reduce((s, r) => s + (r.duration_minutes || 10), 0);
      sendJson(res, 200, { records, totalMinutes: total });
    }
  }
];
