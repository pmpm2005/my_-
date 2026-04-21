const { sendJson, parseCookies, verifyPassword } = require('../lib/server-utils');
const { createSession, destroySession } = require('../lib/session');
const { getDb } = require('../db/connection');

module.exports = [
  {
    method: 'POST',
    path: '/api/auth/login',
    handler: async (req, res) => {
      const { username, password } = req.body || {};
      if (!username || !password)
        return sendJson(res, 400, { error: '아이디와 비밀번호를 입력하세요.' });

      const db = getDb();
      const user = db.prepare('SELECT * FROM users WHERE username = ? AND is_active = 1').get(username);

      if (!user || !verifyPassword(password, user.password_hash))
        return sendJson(res, 401, { error: '아이디 또는 비밀번호가 올바르지 않습니다.' });

      // Check orientation status for workers
      let orientationDone = true;
      if (user.role === 'worker') {
        const ori = db.prepare(
          "SELECT status FROM orientation_records WHERE worker_id = ? AND status = 'completed'"
        ).get(user.id);
        orientationDone = !!ori;
      }

      const token = createSession({
        userId: user.id,
        role: user.role,
        name: user.name,
        username: user.username
      });

      res.setHeader('Set-Cookie', `session=${token}; HttpOnly; SameSite=Lax; Path=/; Max-Age=28800`);
      sendJson(res, 200, {
        user: { id: user.id, name: user.name, role: user.role, username: user.username },
        orientationDone
      });
    }
  },
  {
    method: 'POST',
    path: '/api/auth/logout',
    handler: async (req, res) => {
      destroySession(parseCookies(req).session);
      res.setHeader('Set-Cookie', 'session=; HttpOnly; SameSite=Lax; Path=/; Max-Age=0');
      sendJson(res, 200, { message: '로그아웃 되었습니다.' });
    }
  },
  {
    method: 'GET',
    path: '/api/auth/me',
    handler: async (req, res) => {
      if (!req.session) return sendJson(res, 401, { error: '인증이 필요합니다.' });
      sendJson(res, 200, { user: req.session });
    }
  }
];
