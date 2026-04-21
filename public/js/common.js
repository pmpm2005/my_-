// Common utilities for all pages

const ROLE_LABELS = { admin: '관리자', supervisor: '관리감독자', worker: '근로자' };
const ROLE_COLORS = { admin: 'badge-purple', supervisor: 'badge-blue', worker: 'badge-green' };

function getUser() {
  try { return JSON.parse(localStorage.getItem('user')); } catch { return null; }
}

async function api(url, options = {}) {
  const res = await fetch(url, {
    headers: { 'Content-Type': 'application/json', ...options.headers },
    ...options
  });
  if (res.status === 401) { location.href = '/'; return; }
  return res.json();
}

async function apiPost(url, body) {
  return api(url, { method: 'POST', body: JSON.stringify(body) });
}

async function apiPut(url, body) {
  return api(url, { method: 'PUT', body: JSON.stringify(body) });
}

async function apiDelete(url) {
  return api(url, { method: 'DELETE' });
}

async function logout() {
  await fetch('/api/auth/logout', { method: 'POST' });
  localStorage.clear();
  location.href = '/';
}

function showAlert(id, msg, type = 'success') {
  const el = document.getElementById(id);
  if (!el) return;
  el.textContent = msg;
  el.className = `alert alert-${type}`;
  setTimeout(() => { el.className = 'alert hidden'; }, 4000);
}

function escHtml(str) {
  return String(str || '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
}

function fmtDate(d) {
  if (!d) return '-';
  return new Date(d).toLocaleDateString('ko-KR');
}

function fmtDateTime(d) {
  if (!d) return '-';
  return new Date(d).toLocaleString('ko-KR', {month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit'});
}

// Sidebar navigation by role
const NAV_ITEMS = {
  admin: [
    { section: '관리' },
    { href: '/admin/', icon: '📊', label: '대시보드' },
    { href: '/admin/workers.html', icon: '👷', label: '근로자 관리' },
    { href: '/admin/education.html', icon: '📚', label: '교육 내용 관리' },
    { section: '운영' },
    { href: '/admin/sessions.html', icon: '📋', label: 'TBM 세션 관리' },
    { href: '/admin/reports.html', icon: '📈', label: '교육시간·보고서' },
  ],
  supervisor: [
    { section: '관리' },
    { href: '/admin/', icon: '📊', label: '대시보드' },
    { section: '운영' },
    { href: '/admin/sessions.html', icon: '📋', label: 'TBM 세션 관리' },
    { href: '/admin/reports.html', icon: '📈', label: '교육시간·보고서' },
  ],
  worker: [
    { section: '나의 교육' },
    { href: '/worker/', icon: '🏠', label: '홈' },
    { href: '/worker/tbm.html', icon: '📋', label: '오늘의 TBM' },
    { href: '/worker/hours.html', icon: '⏱️', label: '교육 이력' },
    { href: '/worker/orientation.html', icon: '🎓', label: '신규 교육' },
  ]
};

function buildSidebar(role) {
  const nav = document.getElementById('sidebarNav');
  if (!nav) return;
  const items = NAV_ITEMS[role] || [];
  const currentPath = location.pathname;
  nav.innerHTML = items.map(item => {
    if (item.section) return `<div class="nav-section">${item.section}</div>`;
    const active = currentPath === item.href || (currentPath.endsWith('/') && item.href + '' === currentPath) ? 'active' : '';
    return `<a href="${item.href}" class="nav-link ${active}"><span class="icon">${item.icon}</span>${item.label}</a>`;
  }).join('');
}

function initPage(allowedRoles) {
  const user = getUser();
  if (!user) { location.href = '/'; return; }
  if (allowedRoles && !allowedRoles.includes(user.role)) {
    location.href = user.role === 'worker' ? '/worker/' : '/admin/';
    return;
  }
  const nameEl = document.getElementById('sidebarName');
  const roleEl = document.getElementById('sidebarRole');
  if (nameEl) nameEl.textContent = user.name;
  if (roleEl) { roleEl.textContent = ROLE_LABELS[user.role] || user.role; roleEl.className = `role-badge ${ROLE_COLORS[user.role]||''}`; }
  buildSidebar(user.role);

  // Verify session still valid
  fetch('/api/auth/me').then(r => { if (!r.ok) { localStorage.clear(); location.href = '/'; }});
}

// Tab switching utility
function initTabs(containerSelector) {
  const container = document.querySelector(containerSelector) || document;
  container.querySelectorAll('.tab-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      const target = btn.dataset.tab;
      container.querySelectorAll('.tab-btn').forEach(b => b.classList.remove('active'));
      container.querySelectorAll('.tab-content').forEach(c => c.classList.remove('active'));
      btn.classList.add('active');
      const tc = container.querySelector(`#${target}`);
      if (tc) tc.classList.add('active');
    });
  });
}

// Confirm dialog helper
function confirmAction(msg) {
  return window.confirm(msg);
}
