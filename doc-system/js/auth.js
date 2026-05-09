// ===== AUTH SYSTEM =====
const AuthSystem = (() => {
  const USERS_KEY = 'docSys_users';
  const SESSION_KEY = 'docSys_session';
  const REQ_KEY = 'docSys_requests';

  // Default users
  const defaultUsers = [
    { id: 1, username: 'admin', password: 'admin123', name: 'ผู้ดูแลระบบ', role: 'admin', dept: 'ฝ่ายไอที', active: true, created: '2567-01-01' },
    { id: 2, username: 'manager', password: 'manager123', name: 'นายสมชาย ใจดี', role: 'manager', dept: 'ฝ่ายกฎหมาย', active: true, created: '2567-01-01' },
    { id: 3, username: 'staff1', password: 'staff123', name: 'นางสาวสมหญิง รักงาน', role: 'staff', dept: 'ฝ่ายกฎหมาย', active: true, created: '2567-01-01' },
  ];

  function getUsers() {
    const d = localStorage.getItem(USERS_KEY);
    if (!d) { localStorage.setItem(USERS_KEY, JSON.stringify(defaultUsers)); return defaultUsers; }
    return JSON.parse(d);
  }
  function saveUsers(users) { localStorage.setItem(USERS_KEY, JSON.stringify(users)); }

  function getRequests() {
    const d = localStorage.getItem(REQ_KEY);
    return d ? JSON.parse(d) : [];
  }
  function saveRequests(reqs) { localStorage.setItem(REQ_KEY, JSON.stringify(reqs)); }

  function login(username, password) {
    const users = getUsers();
    const user = users.find(u => u.username === username && u.password === password);
    if (!user) return { success: false, message: 'ชื่อผู้ใช้งานหรือรหัสผ่านไม่ถูกต้อง' };
    if (!user.active) return { success: false, message: 'บัญชีผู้ใช้งานนี้ถูกระงับ กรุณาติดต่อผู้ดูแลระบบ' };
    const session = { userId: user.id, username: user.username, name: user.name, role: user.role, dept: user.dept, loginTime: new Date().toISOString() };
    sessionStorage.setItem(SESSION_KEY, JSON.stringify(session));
    return { success: true, user: session };
  }

  function logout() {
    sessionStorage.removeItem(SESSION_KEY);
    window.location.href = 'index.html';
  }

  function getSession() {
    const d = sessionStorage.getItem(SESSION_KEY);
    return d ? JSON.parse(d) : null;
  }

  function requireAuth() {
    const s = getSession();
    if (!s) { window.location.href = 'index.html'; return null; }
    return s;
  }

  function registerRequest(name, username, password, dept) {
    const users = getUsers();
    if (users.find(u => u.username === username)) return { success: false, message: 'ชื่อผู้ใช้งานนี้มีอยู่แล้วในระบบ' };
    const reqs = getRequests();
    if (reqs.find(r => r.username === username && r.status === 'pending')) return { success: false, message: 'มีคำขอลงทะเบียนรออนุมัติอยู่แล้ว' };
    reqs.push({ id: Date.now(), name, username, password, dept, status: 'pending', requestDate: new Date().toISOString() });
    saveRequests(reqs);
    return { success: true, message: 'ส่งคำขอลงทะเบียนเรียบร้อยแล้ว รอการอนุมัติจากผู้ดูแลระบบ' };
  }

  function forgotPassword(username, newPassword) {
    const users = getUsers();
    const user = users.find(u => u.username === username);
    if (!user) return { success: false, message: 'ไม่พบชื่อผู้ใช้งานในระบบ' };
    const reqs = getRequests();
    reqs.push({ id: Date.now(), type: 'reset', userId: user.id, username, newPassword, status: 'pending', requestDate: new Date().toISOString() });
    saveRequests(reqs);
    return { success: true, message: 'ส่งคำขอรีเซ็ตรหัสผ่านแล้ว รอการอนุมัติจากผู้ดูแลระบบ' };
  }

  function approveRegister(reqId) {
    const reqs = getRequests();
    const req = reqs.find(r => r.id === reqId);
    if (!req) return false;
    const users = getUsers();
    users.push({ id: Date.now(), username: req.username, password: req.password, name: req.name, role: 'staff', dept: req.dept, active: true, created: new Date().toISOString().split('T')[0] });
    saveUsers(users);
    req.status = 'approved';
    saveRequests(reqs);
    return true;
  }

  function approveReset(reqId) {
    const reqs = getRequests();
    const req = reqs.find(r => r.id === reqId);
    if (!req) return false;
    const users = getUsers();
    const user = users.find(u => u.id === req.userId);
    if (user) user.password = req.newPassword;
    saveUsers(users);
    req.status = 'approved';
    saveRequests(reqs);
    return true;
  }

  function rejectRequest(reqId) {
    const reqs = getRequests();
    const req = reqs.find(r => r.id === reqId);
    if (req) req.status = 'rejected';
    saveRequests(reqs);
  }

  function addUser(name, username, password, role, dept) {
    const users = getUsers();
    if (users.find(u => u.username === username)) return { success: false, message: 'ชื่อผู้ใช้งานนี้มีอยู่แล้ว' };
    users.push({ id: Date.now(), username, password, name, role, dept, active: true, created: new Date().toISOString().split('T')[0] });
    saveUsers(users);
    return { success: true };
  }

  function updateUser(id, data) {
    const users = getUsers();
    const idx = users.findIndex(u => u.id === id);
    if (idx < 0) return false;
    users[idx] = { ...users[idx], ...data };
    saveUsers(users);
    return true;
  }

  function deleteUser(id) {
    let users = getUsers();
    users = users.filter(u => u.id !== id);
    saveUsers(users);
  }

  function toggleUser(id) {
    const users = getUsers();
    const u = users.find(u => u.id === id);
    if (u) u.active = !u.active;
    saveUsers(users);
  }

  return { login, logout, getSession, requireAuth, registerRequest, forgotPassword, approveRegister, approveReset, rejectRequest, addUser, updateUser, deleteUser, toggleUser, getUsers, getRequests };
})();