const path = require('path');
const fs = require('fs');
const { sendJson, saveBase64File } = require('../lib/server-utils');
const { requireRole } = require('../middleware/auth');
const { getDb } = require('../db/connection');

const isAdminOrSup = requireRole('admin', 'supervisor');
const PHOTOS_DIR = path.join(__dirname, '..', 'uploads', 'photos');

module.exports = [
  // Today's sessions (workers need this)
  {
    method: 'GET',
    path: '/api/sessions/today',
    handler: async (req, res) => {
      if (!req.session) return sendJson(res, 401, { error: '인증이 필요합니다.' });
      const db = getDb();
      const today = new Date().toISOString().slice(0, 10);
      const sessions = db.prepare(`
        SELECT ts.*, u.name as supervisor_name, ec.title as content_title, ec.content, ec.duration_minutes
        FROM tbm_sessions ts
        LEFT JOIN users u ON u.id = ts.supervisor_id
        LEFT JOIN education_contents ec ON ec.id = ts.content_id
        WHERE ts.session_date = ? AND ts.status = 'open'
        ORDER BY ts.created_at DESC
      `).all(today);
      // If worker, attach their attendance status
      if (req.session.role === 'worker') {
        for (const s of sessions) {
          const rec = db.prepare(
            'SELECT status FROM education_records WHERE session_id = ? AND worker_id = ?'
          ).get(s.id, req.session.userId);
          s.myStatus = rec ? rec.status : null;
        }
      }
      sendJson(res, 200, { sessions });
    }
  },
  // List all sessions
  {
    method: 'GET',
    path: '/api/sessions',
    handler: async (req, res) => {
      if (!isAdminOrSup(req, res)) return;
      const db = getDb();
      const { date, status } = req.query;
      let sql = `SELECT ts.*, u.name as supervisor_name, ec.title as content_title,
                   (SELECT COUNT(*) FROM education_records er WHERE er.session_id = ts.id AND er.status = 'completed') as attendee_count
                 FROM tbm_sessions ts
                 LEFT JOIN users u ON u.id = ts.supervisor_id
                 LEFT JOIN education_contents ec ON ec.id = ts.content_id
                 WHERE 1=1`;
      const params = [];
      if (date) { sql += ' AND ts.session_date = ?'; params.push(date); }
      if (status) { sql += ' AND ts.status = ?'; params.push(status); }
      sql += ' ORDER BY ts.session_date DESC, ts.created_at DESC';
      sendJson(res, 200, { sessions: db.prepare(sql).all(...params) });
    }
  },
  // Create session
  {
    method: 'POST',
    path: '/api/sessions',
    handler: async (req, res) => {
      if (!isAdminOrSup(req, res)) return;
      const { session_date, content_id, location } = req.body || {};
      if (!session_date) return sendJson(res, 400, { error: '교육 날짜는 필수입니다.' });
      const db = getDb();
      const result = db.prepare(
        'INSERT INTO tbm_sessions (session_date, supervisor_id, content_id, location) VALUES (?, ?, ?, ?)'
      ).run(session_date, req.session.userId, content_id || null, location || null);
      sendJson(res, 201, { id: result.lastInsertRowid, message: 'TBM 세션이 생성되었습니다.' });
    }
  },
  // Get session detail
  {
    method: 'GET',
    path: '/api/sessions/:id',
    handler: async (req, res) => {
      if (!req.session) return sendJson(res, 401, { error: '인증이 필요합니다.' });
      const db = getDb();
      const session = db.prepare(`
        SELECT ts.*, u.name as supervisor_name, ec.title as content_title, ec.content, ec.duration_minutes
        FROM tbm_sessions ts
        LEFT JOIN users u ON u.id = ts.supervisor_id
        LEFT JOIN education_contents ec ON ec.id = ts.content_id
        WHERE ts.id = ?
      `).get(req.params.id);
      if (!session) return sendJson(res, 404, { error: '세션을 찾을 수 없습니다.' });

      const attendees = db.prepare(`
        SELECT er.*, u.name, u.department
        FROM education_records er
        JOIN users u ON u.id = er.worker_id
        WHERE er.session_id = ?
        ORDER BY u.name
      `).all(req.params.id);

      const photos = db.prepare(
        'SELECT * FROM session_photos WHERE session_id = ? ORDER BY uploaded_at'
      ).all(req.params.id);

      sendJson(res, 200, { session, attendees, photos });
    }
  },
  // Update session (report, status, location)
  {
    method: 'PUT',
    path: '/api/sessions/:id',
    handler: async (req, res) => {
      if (!isAdminOrSup(req, res)) return;
      const db = getDb();
      const s = db.prepare('SELECT * FROM tbm_sessions WHERE id = ?').get(req.params.id);
      if (!s) return sendJson(res, 404, { error: '세션을 찾을 수 없습니다.' });
      const { report_text, status, location, content_id } = req.body || {};
      const fields = [];
      const vals = [];
      if (report_text !== undefined) { fields.push('report_text = ?'); vals.push(report_text); }
      if (status && ['open', 'closed'].includes(status)) { fields.push('status = ?'); vals.push(status); }
      if (location !== undefined) { fields.push('location = ?'); vals.push(location); }
      if (content_id) { fields.push('content_id = ?'); vals.push(content_id); }
      if (!fields.length) return sendJson(res, 400, { error: '변경할 내용이 없습니다.' });
      vals.push(req.params.id);
      db.prepare(`UPDATE tbm_sessions SET ${fields.join(', ')} WHERE id = ?`).run(...vals);
      sendJson(res, 200, { message: '수정되었습니다.' });
    }
  },
  // Upload photo (base64 JSON)
  {
    method: 'POST',
    path: '/api/sessions/:id/photo',
    handler: async (req, res) => {
      if (!isAdminOrSup(req, res)) return;
      const { photo, original_name } = req.body || {};
      if (!photo) return sendJson(res, 400, { error: '사진 데이터가 없습니다.' });
      const db = getDb();
      const s = db.prepare('SELECT id FROM tbm_sessions WHERE id = ?').get(req.params.id);
      if (!s) return sendJson(res, 404, { error: '세션을 찾을 수 없습니다.' });
      const filename = saveBase64File(photo, PHOTOS_DIR);
      const result = db.prepare(
        'INSERT INTO session_photos (session_id, uploaded_by, file_path, original_name) VALUES (?, ?, ?, ?)'
      ).run(req.params.id, req.session.userId, filename, original_name || filename);
      sendJson(res, 201, { id: result.lastInsertRowid, filename, message: '사진이 등록되었습니다.' });
    }
  },
  // Delete photo
  {
    method: 'DELETE',
    path: '/api/sessions/:id/photos/:photoId',
    handler: async (req, res) => {
      if (!isAdminOrSup(req, res)) return;
      const db = getDb();
      const photo = db.prepare(
        'SELECT * FROM session_photos WHERE id = ? AND session_id = ?'
      ).get(req.params.photoId, req.params.id);
      if (!photo) return sendJson(res, 404, { error: '사진을 찾을 수 없습니다.' });
      // Delete file
      try { fs.unlinkSync(path.join(PHOTOS_DIR, photo.file_path)); } catch {}
      db.prepare('DELETE FROM session_photos WHERE id = ?').run(req.params.photoId);
      sendJson(res, 200, { message: '삭제되었습니다.' });
    }
  },
  // Mark attendance (supervisor marks workers, or worker self-attends)
  {
    method: 'POST',
    path: '/api/sessions/:id/attend',
    handler: async (req, res) => {
      if (!req.session) return sendJson(res, 401, { error: '인증이 필요합니다.' });
      const db = getDb();
      const s = db.prepare("SELECT * FROM tbm_sessions WHERE id = ? AND status = 'open'").get(req.params.id);
      if (!s) return sendJson(res, 404, { error: '진행 중인 세션이 없습니다.' });

      let workerIds;
      if (req.session.role === 'worker') {
        workerIds = [req.session.userId];
      } else {
        workerIds = req.body.worker_ids || [];
        if (!workerIds.length) return sendJson(res, 400, { error: '근로자를 선택하세요.' });
      }

      const insert = db.prepare(`
        INSERT OR IGNORE INTO education_records (session_id, worker_id, started_at, duration_minutes, status)
        VALUES (?, ?, datetime('now','localtime'), ?, 'incomplete')
      `);
      for (const wid of workerIds) {
        insert.run(req.params.id, wid, s.content_id ? null : 10);
      }
      sendJson(res, 200, { message: '출석이 등록되었습니다.' });
    }
  },
  // Complete attendance (worker completes TBM after timer)
  {
    method: 'POST',
    path: '/api/sessions/:id/complete',
    handler: async (req, res) => {
      if (!req.session) return sendJson(res, 401, { error: '인증이 필요합니다.' });
      const db = getDb();
      const s = db.prepare('SELECT * FROM tbm_sessions WHERE id = ?').get(req.params.id);
      if (!s) return sendJson(res, 404, { error: '세션을 찾을 수 없습니다.' });

      let targetId = req.session.userId;
      if (req.session.role !== 'worker' && req.body.worker_id) {
        targetId = req.body.worker_id;
      }

      // Get content duration
      let duration = 10;
      if (s.content_id) {
        const ec = db.prepare('SELECT duration_minutes FROM education_contents WHERE id = ?').get(s.content_id);
        if (ec) duration = ec.duration_minutes;
      }

      const existing = db.prepare(
        'SELECT id FROM education_records WHERE session_id = ? AND worker_id = ?'
      ).get(req.params.id, targetId);

      if (existing) {
        db.prepare(`
          UPDATE education_records SET status = 'completed', completed_at = datetime('now','localtime'), duration_minutes = ?
          WHERE session_id = ? AND worker_id = ?
        `).run(duration, req.params.id, targetId);
      } else {
        db.prepare(`
          INSERT INTO education_records (session_id, worker_id, started_at, completed_at, duration_minutes, status)
          VALUES (?, ?, datetime('now','localtime'), datetime('now','localtime'), ?, 'completed')
        `).run(req.params.id, targetId, duration);
      }
      sendJson(res, 200, { message: '교육 이수가 완료되었습니다.', duration });
    }
  },
  // Get attendees for a session
  {
    method: 'GET',
    path: '/api/sessions/:id/attendees',
    handler: async (req, res) => {
      if (!req.session) return sendJson(res, 401, { error: '인증이 필요합니다.' });
      const db = getDb();
      const attendees = db.prepare(`
        SELECT er.*, u.name, u.department
        FROM education_records er
        JOIN users u ON u.id = er.worker_id
        WHERE er.session_id = ?
        ORDER BY u.name
      `).all(req.params.id);
      sendJson(res, 200, { attendees });
    }
  }
];
