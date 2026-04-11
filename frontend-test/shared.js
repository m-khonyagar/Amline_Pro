// shared.js - توابع مشترک همه پنل‌ها
const API = 'http://localhost:8000/api/v1';

const state = {
  token: localStorage.getItem('amline_token') || '',
  user: JSON.parse(localStorage.getItem('amline_user') || 'null'),
};

async function api(method, path, body = null, raw = false) {
  const opts = {
    method,
    headers: { 'Content-Type': 'application/json' },
  };
  if (state.token) opts.headers['Authorization'] = `Bearer ${state.token}`;
  if (body) opts.body = JSON.stringify(body);
  const r = await fetch(API + path, opts);
  if (raw) return r;
  const data = await r.json();
  if (!r.ok) throw new Error(data.detail || data.message || JSON.stringify(data));
  return data;
}

function setToken(token, user) {
  state.token = token;
  state.user = user;
  localStorage.setItem('amline_token', token);
  localStorage.setItem('amline_user', JSON.stringify(user));
}

function logout() {
  localStorage.removeItem('amline_token');
  localStorage.removeItem('amline_user');
  location.href = 'index.html';
}

function toast(msg, type = 'success') {
  const el = document.createElement('div');
  const colors = { success: 'bg-green-500', error: 'bg-red-500', info: 'bg-blue-500', warn: 'bg-yellow-500' };
  el.className = `fixed top-4 left-1/2 -translate-x-1/2 z-50 px-6 py-3 rounded-xl text-white text-sm font-medium shadow-xl ${colors[type] || colors.info} transition-all`;
  el.textContent = msg;
  document.body.appendChild(el);
  setTimeout(() => el.remove(), 3000);
}

function fmt(n) {
  if (!n && n !== 0) return '—';
  return Number(n).toLocaleString('fa-IR') + ' ریال';
}

function fmtDate(d) {
  if (!d) return '—';
  return new Date(d).toLocaleDateString('fa-IR');
}

function badge(text, color = 'gray') {
  const colors = {
    green: 'bg-green-100 text-green-700',
    red: 'bg-red-100 text-red-700',
    yellow: 'bg-yellow-100 text-yellow-700',
    blue: 'bg-blue-100 text-blue-700',
    gray: 'bg-gray-100 text-gray-700',
    purple: 'bg-purple-100 text-purple-700',
  };
  return `<span class="inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium ${colors[color] || colors.gray}">${text}</span>`;
}

function statusBadge(status) {
  const map = {
    draft: ['پیش‌نویس', 'gray'],
    pending: ['در انتظار', 'yellow'],
    active: ['فعال', 'green'],
    signed: ['امضا شده', 'blue'],
    completed: ['تکمیل', 'green'],
    cancelled: ['لغو', 'red'],
    rejected: ['رد شده', 'red'],
    open: ['باز', 'blue'],
    resolved: ['حل شده', 'green'],
    closed: ['بسته', 'gray'],
  };
  const [label, color] = map[status] || [status, 'gray'];
  return badge(label, color);
}

// Login Modal
function showLoginModal(onSuccess) {
  const modal = document.createElement('div');
  modal.className = 'fixed inset-0 bg-black/60 backdrop-blur-sm z-50 flex items-center justify-center p-4';
  modal.innerHTML = `
    <div class="bg-white rounded-2xl shadow-2xl w-full max-w-sm p-8">
      <div class="text-center mb-6">
        <div class="text-4xl mb-2">🔐</div>
        <h2 class="text-xl font-bold text-slate-800">ورود به سیستم</h2>
        <p class="text-slate-500 text-sm mt-1">شماره موبایل خود را وارد کنید</p>
      </div>
      <div id="login-step1">
        <input id="login-mobile" type="tel" placeholder="09xxxxxxxxx" maxlength="11"
          class="w-full border border-slate-200 rounded-xl px-4 py-3 text-center text-lg tracking-widest mb-4 focus:outline-none focus:ring-2 focus:ring-teal-500">
        <button id="btn-send-otp" class="w-full bg-teal-600 text-white rounded-xl py-3 font-bold hover:bg-teal-700 transition">ارسال کد تأیید</button>
      </div>
      <div id="login-step2" class="hidden">
        <p class="text-center text-sm text-slate-500 mb-4">کد ۶ رقمی ارسال شده را وارد کنید</p>
        <input id="login-otp" type="tel" placeholder="------" maxlength="6"
          class="w-full border border-slate-200 rounded-xl px-4 py-3 text-center text-2xl tracking-widest mb-4 focus:outline-none focus:ring-2 focus:ring-teal-500">
        <button id="btn-verify-otp" class="w-full bg-teal-600 text-white rounded-xl py-3 font-bold hover:bg-teal-700 transition">تأیید و ورود</button>
        <button id="btn-resend" class="w-full mt-2 text-slate-500 text-sm hover:text-teal-600">ارسال مجدد</button>
      </div>
      <div id="login-error" class="mt-3 text-red-500 text-sm text-center hidden"></div>
    </div>
  `;
  document.body.appendChild(modal);

  let mobile = '';
  document.getElementById('btn-send-otp').onclick = async () => {
    mobile = document.getElementById('login-mobile').value.trim();
    if (!/^09\d{9}$/.test(mobile)) {
      document.getElementById('login-error').textContent = 'شماره موبایل نامعتبر است';
      document.getElementById('login-error').classList.remove('hidden');
      return;
    }
    try {
      await api('POST', '/auth/send-otp', { mobile });
      document.getElementById('login-step1').classList.add('hidden');
      document.getElementById('login-step2').classList.remove('hidden');
      document.getElementById('login-error').classList.add('hidden');
    } catch(e) {
      document.getElementById('login-error').textContent = e.message;
      document.getElementById('login-error').classList.remove('hidden');
    }
  };

  document.getElementById('btn-verify-otp').onclick = async () => {
    const code = document.getElementById('login-otp').value.trim();
    try {
      const r = await api('POST', '/auth/verify-otp', { mobile, code });
      const user = await api('GET', '/auth/me', null);
      setToken(r.access_token, user);
      modal.remove();
      onSuccess(user);
    } catch(e) {
      document.getElementById('login-error').textContent = e.message;
      document.getElementById('login-error').classList.remove('hidden');
    }
  };

  document.getElementById('btn-resend').onclick = async () => {
    document.getElementById('login-step1').classList.remove('hidden');
    document.getElementById('login-step2').classList.add('hidden');
  };
}
