const { sendJson } = require('../lib/server-utils');

function requireLogin(req, res) {
  if (!req.session) {
    sendJson(res, 401, { error: '로그인이 필요합니다.' });
    return false;
  }
  return true;
}

function requireRole(...roles) {
  return function (req, res) {
    if (!requireLogin(req, res)) return false;
    if (!roles.includes(req.session.role)) {
      sendJson(res, 403, { error: '권한이 없습니다.' });
      return false;
    }
    return true;
  };
}

module.exports = { requireLogin, requireRole };
