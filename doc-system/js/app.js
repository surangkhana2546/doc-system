// ===== MAIN APP =====
let currentSession = null;
let currentPage = 'dashboard';
let sidebarOpen = true;
let pendingFiles = [];
let editDocId = null;
let editDestId = null;

// ===== INIT =====
document.addEventListener('DOMContentLoaded', () => {
  currentSession = AuthSystem.requireAuth();
  if (!currentSession) return;
  initApp();
});

function initApp() {
  renderUserInfo();
  renderSidebar();
  updateLogoFromSettings();
  navigateTo('dashboard');
  updateExpiredBadge();
}

function renderUserInfo() {
  const s = currentSession;
  document.getElementById('userAvatar').textContent = s.name.charAt(0);
  document.getElementById('userName').textContent = s.name;
  const roleMap = { admin: 'ผู้ดูแลระบบ', manager: 'หัวหน้างาน', staff: 'เจ้าหน้าที่' };
  document.getElementById('userRole').textContent = `${roleMap[s.role]} | ${s.dept}`;
  document.getElementById('headerUser').textContent = s.name;
  document.getElementById('headerRole').textContent = roleMap[s.role];
}

function renderSidebar() {
  const s = currentSession;
  const adminNav = document.getElementById('adminNav');
  if (adminNav) adminNav.style.display = (s.role === 'admin' || s.role === 'manager') ? 'block' : 'none';
}

function updateLogoFromSettings() {
  const settings = DocSystem.getSettings();
  if (settings.logoUrl) {
    document.querySelectorAll('.sidebar-logo, .app-logo-img').forEach(el => el.src = settings.logoUrl);
  }
  document.getElementById('orgNameDisplay').textContent = settings.orgName;
  document.getElementById('deptNameDisplay').textContent = settings.deptName;
}

// ===== SIDEBAR TOGGLE =====
function toggleSidebar() {
  const sb = document.getElementById('sidebar');
  const mc = document.getElementById('mainContent');
  const overlay = document.getElementById('sidebarOverlay');
  if (window.innerWidth <= 768) {
    sb.classList.toggle('open');
    overlay.style.display = sb.classList.contains('open') ? 'block' : 'none';
  } else {
    sidebarOpen = !sidebarOpen;
    sb.classList.toggle('collapsed', !sidebarOpen);
    mc.classList.toggle('full', !sidebarOpen);
  }
}

function closeSidebarMobile() {
  document.getElementById('sidebar').classList.remove('open');
  document.getElementById('sidebarOverlay').style.display = 'none';
}

// ===== NAVIGATION =====
function navigateTo(page) {
  currentPage = page;
  document.querySelectorAll('.nav-item').forEach(el => {
    el.classList.toggle('active', el.dataset.page === page);
  });
  const title = { dashboard: 'หน้าหลัก', documents: 'จัดการเอกสาร', upload: 'นำเข้าเอกสาร', expiry: 'เอกสารหมดอายุ', destroyed: 'บัญชีเอกสารทำลาย', users: 'จัดการผู้ใช้งาน', requests: 'คำขออนุมัติ', settings: 'ตั้งค่าระบบ' };
  document.getElementById('pageTitle').textContent = title[page] || page;
  renderPage(page);
  if (window.innerWidth <= 768) closeSidebarMobile();
}

function renderPage(page) {
  const content = document.getElementById('pageContent');
  switch (page) {
    case 'dashboard': content.innerHTML = renderDashboard(); break;
    case 'documents': content.innerHTML = renderDocuments(); bindDocEvents(); break;
    case 'upload': content.innerHTML = renderUpload(); bindUploadEvents(); break;
    case 'expiry': content.innerHTML = renderExpiry(); break;
    case 'destroyed': content.innerHTML = renderDestroyed(); bindDestroyedEvents(); break;
    case 'users': content.innerHTML = renderUsers(); bindUserEvents(); break;
    case 'requests': content.innerHTML = renderRequests(); bindRequestEvents(); break;
    case 'settings': content.innerHTML = renderSettings(); bindSettingsEvents(); break;
    default: content.innerHTML = '<div class="empty-state"><i class="fas fa-question-circle"></i><p>ไม่พบหน้าที่ต้องการ</p></div>';
  }
}

function updateExpiredBadge() {
  const stats = DocSystem.getStats();
  const badge = document.getElementById('expiryBadge');
  if (badge) { badge.textContent = stats.expired; badge.style.display = stats.expired > 0 ? 'inline' : 'none'; }
  const reqBadge = document.getElementById('reqBadge');
  if (reqBadge) {
    const pending = AuthSystem.getRequests().filter(r => r.status === 'pending').length;
    reqBadge.textContent = pending; reqBadge.style.display = pending > 0 ? 'inline' : 'none';
  }
}

// ===== DASHBOARD =====
function renderDashboard() {
  const stats = DocSystem.getStats();
  const settings = DocSystem.getSettings();
  const docs = DocSystem.getDocs().slice(-5).reverse();
  const today = new Date().toLocaleDateString('th-TH', { year: 'numeric', month: 'long', day: 'numeric', weekday: 'long' });
  return `
  <div class="print-header"><h2>รายงานระบบจัดการเอกสาร</h2><p>${settings.orgName} | ${settings.deptName}</p><p>วันที่พิมพ์: ${today}</p></div>
  <div class="stats-grid">
    <div class="stat-card"><div class="stat-icon blue"><i class="fas fa-folder-open"></i></div><div><div class="stat-val">${stats.total}</div><div class="stat-label">เอกสารทั้งหมด</div></div></div>
    <div class="stat-card"><div class="stat-icon gold"><i class="fas fa-file-alt"></i></div><div><div class="stat-val">${stats.internal}</div><div class="stat-label">หนังสือภายใน</div></div></div>
    <div class="stat-card"><div class="stat-icon green"><i class="fas fa-file-export"></i></div><div><div class="stat-val">${stats.external}</div><div class="stat-label">หนังสือภายนอก</div></div></div>
    <div class="stat-card"><div class="stat-icon red"><i class="fas fa-gavel"></i></div><div><div class="stat-val">${stats.court}</div><div class="stat-label">คำสั่งศาล</div></div></div>
    <div class="stat-card"><div class="stat-icon red"><i class="fas fa-exclamation-triangle"></i></div><div><div class="stat-val">${stats.expired}</div><div class="stat-label">เอกสารหมดอายุ</div></div></div>
    <div class="stat-card"><div class="stat-icon gold"><i class="fas fa-trash-alt"></i></div><div><div class="stat-val">${stats.destroyed}</div><div class="stat-label">เอกสารทำลายแล้ว</div></div></div>
  </div>
  ${stats.expired > 0 ? `<div class="alert alert-warning" style="margin-bottom:18px;"><i class="fas fa-bell"></i> มีเอกสาร <strong>${stats.expired} รายการ</strong> ที่ครบกำหนดอายุ 10 ปี และสามารถทำลายได้แล้ว <button class="btn-secondary btn-sm" style="margin-left:10px;" onclick="navigateTo('expiry')">ดูรายการ</button></div>` : ''}
  <div class="card">
    <div class="card-header"><h3><i class="fas fa-clock" style="color:var(--gold);margin-right:8px;"></i>เอกสารล่าสุด</h3><button class="btn-secondary btn-sm" onclick="navigateTo('documents')">ดูทั้งหมด</button></div>
    <div class="card-body" style="padding:0;">
      <div class="table-wrap"><table>
        <thead><tr><th>ชื่อไฟล์</th><th>ประเภท</th><th>วันที่เอกสาร</th><th>เจ้าของ</th><th>สถานะอายุ</th></tr></thead>
        <tbody>${docs.length ? docs.map(d => {
          const t = DocSystem.DOC_TYPES[d.type] || {};
          const exp = DocSystem.getExpiryStatus(d.docDate, DocSystem.getSettings().retentionYears);
          return `<tr><td><i class="fas fa-file-pdf fi-pdf" style="margin-right:6px;"></i>${d.filename || '-'}</td><td><span class="doc-type ${t.cls||''}">${t.label||d.type}</span></td><td>${d.docDate||'-'}</td><td>${d.owner||'-'}</td><td><span class="expiry-${exp.status}">${exp.label}</span></td></tr>`;
        }).join('') : '<tr><td colspan="5" class="empty-state" style="padding:30px;">ยังไม่มีเอกสารในระบบ</td></tr>'}</tbody>
      </table></div>
    </div>
  </div>`;
}

// ===== DOCUMENTS =====
function renderDocuments(query, type, year) {
  const docs = DocSystem.searchDocs(query, type, year);
  const settings = DocSystem.getSettings();
  const canEdit = currentSession.role !== 'staff';
  return `
  <div class="page-header no-print">
    <div class="page-title">รายการเอกสารทั้งหมด <small>รวม ${docs.length} รายการ</small></div>
    <div class="page-actions">
      <button class="btn-gold" onclick="navigateTo('upload')"><i class="fas fa-plus"></i> นำเข้าเอกสาร</button>
      <button class="btn-secondary" onclick="printPage()"><i class="fas fa-print"></i> พิมพ์</button>
    </div>
  </div>
  <div class="card">
    <div class="card-body">
      <div class="search-bar">
        <input type="text" id="docSearch" placeholder="ค้นหาชื่อไฟล์, เลขที่, เรื่อง..." value="${query||''}">
        <select id="docType"><option value="">-- ประเภทเอกสาร --</option>${Object.entries(DocSystem.DOC_TYPES).map(([k,v])=>`<option value="${k}" ${type===k?'selected':''}>${v.label}</option>`).join('')}</select>
        <input type="number" id="docYear" placeholder="ปี พ.ศ." value="${year||''}" style="width:110px;flex:none;">
        <button class="btn-primary" onclick="filterDocs()"><i class="fas fa-search"></i> ค้นหา</button>
        <button class="btn-secondary" onclick="renderPage('documents')"><i class="fas fa-times"></i></button>
      </div>
      <div class="table-wrap"><table>
        <thead><tr><th>#</th><th>ชื่อไฟล์</th><th>ประเภท</th><th>เลขที่</th><th>วันที่เอกสาร</th><th>เรื่อง</th><th>เจ้าของ</th><th>อายุ</th><th>ไฟล์</th><th class="no-print">จัดการ</th></tr></thead>
        <tbody>${docs.length ? docs.map((d,i) => {
          const t = DocSystem.DOC_TYPES[d.type]||{};
          const exp = DocSystem.getExpiryStatus(d.docDate, settings.retentionYears);
          const hasFile = d.fileData && d.fileType;
          return `<tr>
            <td>${i+1}</td>
            <td style="font-size:0.82rem;max-width:180px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;" title="${d.filename}">${d.filename||'-'}</td>
            <td><span class="doc-type ${t.cls||''}">${t.label||d.type}</span></td>
            <td>${d.docNumber||'-'}</td>
            <td>${d.docDate||'-'}</td>
            <td style="max-width:150px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${d.subject||'-'}</td>
            <td>${d.owner||'-'}</td>
            <td><span class="expiry-${exp.status}" title="${d.docDate}">${exp.label}</span></td>
            <td class="no-print">${hasFile ? `<button class="btn-secondary btn-sm" onclick="viewFile(${d.id})"><i class="fas fa-eye"></i></button>` : '<span style="color:var(--gray-300);">-</span>'}</td>
            <td class="td-actions no-print">
              <button class="btn-secondary btn-sm" onclick="viewDocDetail(${d.id})" title="รายละเอียด"><i class="fas fa-eye"></i></button>
              ${canEdit||d.ownerId===currentSession.userId ? `<button class="btn-primary btn-sm" onclick="openEditDoc(${d.id})" title="แก้ไข"><i class="fas fa-edit"></i></button>` : ''}
              ${canEdit ? `<button class="btn-danger btn-sm" onclick="deleteDoc(${d.id})" title="ลบ"><i class="fas fa-trash"></i></button>` : ''}
            </td>
          </tr>`;
        }).join('') : '<tr><td colspan="10"><div class="empty-state"><i class="fas fa-folder-open"></i><p>ไม่พบเอกสารที่ค้นหา</p></div></td></tr>'}</tbody>
      </table></div>
    </div>
  </div>`;
}

function bindDocEvents() {}

function filterDocs() {
  const q = document.getElementById('docSearch').value;
  const t = document.getElementById('docType').value;
  const y = document.getElementById('docYear').value;
  document.getElementById('pageContent').innerHTML = renderDocuments(q, t, y);
  bindDocEvents();
}

function viewDocDetail(id) {
  const doc = DocSystem.getDocs().find(d => d.id === id);
  if (!doc) return;
  const t = DocSystem.DOC_TYPES[doc.type]||{};
  const exp = DocSystem.getExpiryStatus(doc.docDate, DocSystem.getSettings().retentionYears);
  showModal('รายละเอียดเอกสาร', `
    <div class="form-grid" style="gap:12px;">
      <div><b>ชื่อไฟล์:</b><br><span style="font-size:0.85rem;word-break:break-all;">${doc.filename}</span></div>
      <div><b>ประเภท:</b><br><span class="doc-type ${t.cls}">${t.label}</span></div>
      <div><b>เลขที่เอกสาร:</b><br>${doc.docNumber||'-'}</div>
      <div><b>วันที่เอกสาร:</b><br>${doc.docDate||'-'}</div>
      <div class="form-span2"><b>เรื่อง:</b><br>${doc.subject||'-'}</div>
      <div><b>เจ้าของ:</b><br>${doc.owner||'-'}</div>
      <div><b>สถานะอายุ:</b><br><span class="expiry-${exp.status}">${exp.label}</span></div>
      <div><b>หมายเหตุ:</b><br>${doc.note||'-'}</div>
      <div><b>วันที่นำเข้า:</b><br>${doc.createdAt ? new Date(doc.createdAt).toLocaleDateString('th-TH') : '-'}</div>
      ${doc.fileData ? `<div class="form-span2"><button class="btn-primary" onclick="viewFile(${id})"><i class="fas fa-eye"></i> ดูไฟล์</button></div>` : ''}
    </div>
  `, null, false);
}

function openEditDoc(id) {
  editDocId = id;
  const doc = DocSystem.getDocs().find(d => d.id === id);
  if (!doc) return;
  showModal('แก้ไขเอกสาร', `
    <div class="form-grid">
      <div class="form-group form-span2"><label>ชื่อไฟล์ (อัตโนมัติ)</label><input type="text" id="eDocFilename" value="${doc.filename}" readonly style="background:var(--gray-100)"></div>
      <div class="form-group"><label>ประเภทเอกสาร</label><select id="eDocType">${Object.entries(DocSystem.DOC_TYPES).map(([k,v])=>`<option value="${k}" ${doc.type===k?'selected':''}>${v.label}</option>`).join('')}</select></div>
      <div class="form-group"><label>เลขที่เอกสาร</label><input type="text" id="eDocNumber" value="${doc.docNumber||''}"></div>
      <div class="form-group"><label>วันที่เอกสาร</label><input type="date" id="eDocDate" value="${doc.docDate||''}"></div>
      <div class="form-group form-span2"><label>เรื่อง</label><input type="text" id="eDocSubject" value="${doc.subject||''}"></div>
      <div class="form-group form-span2"><label>หมายเหตุ</label><textarea id="eDocNote" rows="2">${doc.note||''}</textarea></div>
    </div>
  `, saveEditDoc);
}

function saveEditDoc() {
  const doc = DocSystem.getDocs().find(d => d.id === editDocId);
  if (!doc) return;
  const type = document.getElementById('eDocType').value;
  const number = document.getElementById('eDocNumber').value.trim();
  const date = document.getElementById('eDocDate').value;
  const subject = document.getElementById('eDocSubject').value.trim();
  const note = document.getElementById('eDocNote').value.trim();
  const newFilename = DocSystem.generateFilename(type, number, date, doc.owner);
  DocSystem.updateDoc(editDocId, { type, docNumber: number, docDate: date, subject, note, filename: newFilename });
  closeModal();
  showToast('แก้ไขเอกสารเรียบร้อยแล้ว', 'success');
  renderPage('documents');
}

function deleteDoc(id) {
  if (!confirm('ต้องการลบเอกสารนี้ออกจากระบบหรือไม่?')) return;
  DocSystem.deleteDoc(id);
  showToast('ลบเอกสารเรียบร้อยแล้ว', 'success');
  renderPage('documents');
  updateExpiredBadge();
}

function viewFile(id) {
  const doc = DocSystem.getDocs().find(d => d.id === id);
  if (!doc || !doc.fileData) return;
  if (doc.fileType && doc.fileType.startsWith('image/')) {
    const overlay = document.createElement('div');
    overlay.className = 'img-viewer-overlay';
    overlay.innerHTML = `<img src="${doc.fileData}" alt="${doc.filename}"><button class="img-viewer-close" onclick="this.parentElement.remove()"><i class="fas fa-times"></i></button>`;
    overlay.onclick = e => { if (e.target === overlay) overlay.remove(); };
    document.body.appendChild(overlay);
  } else {
    const a = document.createElement('a'); a.href = doc.fileData; a.download = doc.fileName || doc.filename; a.click();
  }
}

// ===== UPLOAD =====
function renderUpload() {
  return `
  <div class="page-header no-print">
    <div class="page-title">นำเข้าเอกสารใหม่<small>อัปโหลดและจัดหมวดหมู่เอกสาร</small></div>
  </div>
  <div style="display:grid;grid-template-columns:1fr 1fr;gap:20px;flex-wrap:wrap;">
    <div>
      <div class="card" style="margin-bottom:16px;">
        <div class="card-header"><h3><i class="fas fa-upload" style="color:var(--gold);margin-right:8px;"></i>อัปโหลดไฟล์</h3></div>
        <div class="card-body">
          <div class="dropzone" id="dropzone" onclick="document.getElementById('fileInput').click()">
            <i class="fas fa-cloud-upload-alt"></i>
            <p><strong>คลิกหรือลากไฟล์มาวางที่นี่</strong></p>
            <p>รองรับ PDF, JPG, PNG, DOCX (สูงสุด 10 MB)</p>
          </div>
          <input type="file" id="fileInput" multiple accept=".pdf,.jpg,.jpeg,.png,.docx" style="display:none">
          <div class="file-preview-wrap" id="filePreviewWrap"></div>
        </div>
      </div>
    </div>
    <div>
      <div class="card">
        <div class="card-header"><h3><i class="fas fa-tag" style="color:var(--navy);margin-right:8px;"></i>ข้อมูลเอกสาร</h3></div>
        <div class="card-body">
          <div class="form-group">
            <label>ประเภทเอกสาร <span style="color:red">*</span></label>
            <select id="upDocType" onchange="updateFilenamePreview()">
              <option value="">-- เลือกประเภท --</option>
              ${Object.entries(DocSystem.DOC_TYPES).map(([k,v])=>`<option value="${k}">${v.label}</option>`).join('')}
            </select>
          </div>
          <div class="form-group">
            <label>เลขที่เอกสาร <span style="color:red">*</span></label>
            <input type="text" id="upDocNumber" placeholder="เช่น 001/2567" oninput="updateFilenamePreview()">
          </div>
          <div class="form-group">
            <label>วันที่เอกสาร <span style="color:red">*</span></label>
            <input type="date" id="upDocDate" oninput="updateFilenamePreview()">
          </div>
          <div class="form-group">
            <label>เรื่อง</label>
            <input type="text" id="upDocSubject" placeholder="หัวเรื่องเอกสาร">
          </div>
          <div class="form-group">
            <label>หมายเหตุ</label>
            <textarea id="upDocNote" rows="2" placeholder="หมายเหตุเพิ่มเติม"></textarea>
          </div>
          <div class="form-group" style="background:var(--gray-50);border:1.5px solid var(--gray-200);border-radius:8px;padding:12px;">
            <label style="color:var(--navy);"><i class="fas fa-magic"></i> ชื่อไฟล์ที่จะถูกตั้งให้อัตโนมัติ:</label>
            <p id="filenamePreview" style="font-family:monospace;font-size:0.85rem;color:var(--navy);margin-top:6px;word-break:break-all;">กรอกข้อมูลด้านบนเพื่อดูตัวอย่าง</p>
          </div>
          <div id="uploadError" class="alert alert-error" style="display:none"></div>
          <button class="btn-primary full" onclick="submitUpload()"><i class="fas fa-save"></i> บันทึกเอกสาร</button>
        </div>
      </div>
    </div>
  </div>`;
}

function bindUploadEvents() {
  const dz = document.getElementById('dropzone');
  const fi = document.getElementById('fileInput');
  dz.addEventListener('dragover', e => { e.preventDefault(); dz.classList.add('dragover'); });
  dz.addEventListener('dragleave', () => dz.classList.remove('dragover'));
  dz.addEventListener('drop', e => { e.preventDefault(); dz.classList.remove('dragover'); handleFiles(e.dataTransfer.files); });
  fi.addEventListener('change', () => handleFiles(fi.files));
  // Set today's date default
  const today = new Date().toISOString().split('T')[0];
  document.getElementById('upDocDate').value = today;
  updateFilenamePreview();
}

function handleFiles(files) {
  for (const f of files) {
    if (f.size > 10 * 1024 * 1024) { showToast(`ไฟล์ ${f.name} ใหญ่เกิน 10 MB`, 'error'); continue; }
    const reader = new FileReader();
    reader.onload = e => {
      pendingFiles.push({ name: f.name, type: f.type, data: e.target.result });
      renderFilePreviews();
    };
    reader.readAsDataURL(f);
  }
}

function renderFilePreviews() {
  const wrap = document.getElementById('filePreviewWrap');
  if (!wrap) return;
  wrap.innerHTML = pendingFiles.map((f, i) => {
    const isImg = f.type.startsWith('image/');
    return `<div class="file-thumb" onclick="previewPendingFile(${i})">
      ${isImg ? `<img src="${f.data}" alt="${f.name}">` : `<div class="file-icon"><i class="fas fa-file-pdf fi-pdf"></i></div>`}
      <p title="${f.name}">${f.name}</p>
      <button class="file-remove" onclick="removePendingFile(event,${i})"><i class="fas fa-times"></i></button>
    </div>`;
  }).join('');
}

function previewPendingFile(i) {
  const f = pendingFiles[i];
  if (f.type.startsWith('image/')) {
    const overlay = document.createElement('div');
    overlay.className = 'img-viewer-overlay';
    overlay.innerHTML = `<img src="${f.data}" alt="${f.name}"><button class="img-viewer-close" onclick="this.parentElement.remove()"><i class="fas fa-times"></i></button>`;
    overlay.onclick = e => { if (e.target === overlay) overlay.remove(); };
    document.body.appendChild(overlay);
  }
}

function removePendingFile(e, i) {
  e.stopPropagation();
  pendingFiles.splice(i, 1);
  renderFilePreviews();
}

function updateFilenamePreview() {
  const type = document.getElementById('upDocType')?.value;
  const number = document.getElementById('upDocNumber')?.value || '';
  const date = document.getElementById('upDocDate')?.value || '';
  const prev = document.getElementById('filenamePreview');
  if (!prev) return;
  if (!type || !number || !date) { prev.textContent = 'กรอกข้อมูลด้านบนเพื่อดูตัวอย่าง'; return; }
  prev.textContent = DocSystem.generateFilename(type, number, date, currentSession.name) + '.pdf';
}

function submitUpload() {
  const type = document.getElementById('upDocType').value;
  const number = document.getElementById('upDocNumber').value.trim();
  const date = document.getElementById('upDocDate').value;
  const subject = document.getElementById('upDocSubject').value.trim();
  const note = document.getElementById('upDocNote').value.trim();
  const err = document.getElementById('uploadError');
  err.style.display = 'none';
  if (!type) { err.style.display = 'block'; err.textContent = 'กรุณาเลือกประเภทเอกสาร'; return; }
  if (!number) { err.style.display = 'block'; err.textContent = 'กรุณากรอกเลขที่เอกสาร'; return; }
  if (!date) { err.style.display = 'block'; err.textContent = 'กรุณาระบุวันที่เอกสาร'; return; }
  const fileData = pendingFiles.length > 0 ? pendingFiles[0].data : null;
  const fileType = pendingFiles.length > 0 ? pendingFiles[0].type : null;
  const fileName = pendingFiles.length > 0 ? pendingFiles[0].name : null;
  DocSystem.addDoc({ type, docNumber: number, docDate: date, subject, note, fileData, fileType, fileName }, currentSession);
  pendingFiles = [];
  showToast('บันทึกเอกสารเรียบร้อยแล้ว', 'success');
  updateExpiredBadge();
  navigateTo('documents');
}

// ===== EXPIRY =====
function renderExpiry() {
  const settings = DocSystem.getSettings();
  const docs = DocSystem.getDocs().filter(d => {
    if (!d.docDate) return false;
    const exp = DocSystem.getExpiryStatus(d.docDate, settings.retentionYears);
    return exp.status === 'danger' || exp.status === 'warning';
  });
  return `
  <div class="page-header no-print">
    <div class="page-title">เอกสารหมดอายุ / ใกล้หมดอายุ<small>เอกสารที่เก็บครบ ${settings.retentionYears} ปีขึ้นไป</small></div>
    <div class="page-actions"><button class="btn-secondary" onclick="printPage()"><i class="fas fa-print"></i> พิมพ์</button></div>
  </div>
  ${docs.filter(d=>DocSystem.getExpiryStatus(d.docDate,settings.retentionYears).status==='danger').length>0?`<div class="alert alert-error" style="margin-bottom:16px;"><i class="fas fa-exclamation-triangle"></i> พบเอกสารที่สามารถทำลายได้ ${docs.filter(d=>DocSystem.getExpiryStatus(d.docDate,settings.retentionYears).status==='danger').length} รายการ</div>`:''}
  <div class="card"><div class="card-body" style="padding:0;">
    <div class="table-wrap"><table>
      <thead><tr><th>#</th><th>ชื่อไฟล์</th><th>ประเภท</th><th>วันที่เอกสาร</th><th>อายุ (ปี)</th><th>สถานะ</th><th class="no-print">จัดการ</th></tr></thead>
      <tbody>${docs.length ? docs.map((d,i) => {
        const t = DocSystem.DOC_TYPES[d.type]||{};
        const exp = DocSystem.getExpiryStatus(d.docDate, settings.retentionYears);
        return `<tr>
          <td>${i+1}</td>
          <td style="font-size:0.82rem;">${d.filename||'-'}</td>
          <td><span class="doc-type ${t.cls||''}">${t.label||d.type}</span></td>
          <td>${d.docDate||'-'}</td>
          <td>${exp.years}</td>
          <td><span class="status ${exp.status==='danger'?'status-danger':'status-warning'}">${exp.label}</span></td>
          <td class="td-actions no-print">
            ${exp.status==='danger'?`<button class="btn-gold btn-sm" onclick="markDestroyed(${d.id})"><i class="fas fa-trash-alt"></i> บันทึกทำลาย</button>`:''}
          </td>
        </tr>`;
      }).join('') : '<tr><td colspan="7"><div class="empty-state"><i class="fas fa-check-circle" style="color:var(--green);"></i><p>ไม่มีเอกสารหมดอายุในขณะนี้</p></div></td></tr>'}</tbody>
    </table></div>
  </div></div>`;
}

function markDestroyed(id) {
  const doc = DocSystem.getDocs().find(d => d.id === id);
  if (!doc) return;
  showModal('บันทึกทำลายเอกสาร', `
    <div class="alert alert-warning"><i class="fas fa-exclamation-triangle"></i> เมื่อบันทึกทำลายแล้ว เอกสารนี้จะถูกย้ายไปยังบัญชีเอกสารทำลาย</div>
    <div class="form-group"><label>ชื่อเอกสาร</label><input type="text" id="destDocName" value="${doc.filename}"></div>
    <div class="form-group"><label>เลขที่เอกสาร</label><input type="text" id="destDocNumber" value="${doc.docNumber||''}"></div>
    <div class="form-group"><label>ปีที่ทำลาย (พ.ศ.)</label><input type="text" id="destYear" value="${new Date().getFullYear()+543}"></div>
    <div class="form-group"><label>เหตุผล/หมายเหตุ</label><textarea id="destNote" rows="2">เอกสารครบอายุ ${DocSystem.getSettings().retentionYears} ปี</textarea></div>
  `, () => {
    DocSystem.addDestroyed({ docName: document.getElementById('destDocName').value, docNumber: document.getElementById('destDocNumber').value, destroyYear: document.getElementById('destYear').value, note: document.getElementById('destNote').value, originalType: doc.type }, currentSession);
    DocSystem.deleteDoc(id);
    closeModal(); showToast('บันทึกทำลายเอกสารเรียบร้อยแล้ว', 'success');
    updateExpiredBadge(); renderPage('expiry');
  });
}

// ===== DESTROYED =====
function renderDestroyed(query, year) {
  const items = DocSystem.searchDestroyed(query, year);
  const canEdit = currentSession.role !== 'staff';
  return `
  <div class="page-header no-print">
    <div class="page-title">บัญชีรายชื่อเอกสารทำลาย<small>รวม ${items.length} รายการ</small></div>
    <div class="page-actions">
      ${canEdit?`<button class="btn-gold" onclick="openAddDestroyed()"><i class="fas fa-plus"></i> เพิ่มรายการ</button>`:''}
      <button class="btn-secondary" onclick="printPage()"><i class="fas fa-print"></i> พิมพ์</button>
    </div>
  </div>
  <div class="card"><div class="card-body">
    <div class="search-bar">
      <input type="text" id="destSearch" placeholder="ค้นหาชื่อเอกสาร, เลขที่..." value="${query||''}">
      <input type="text" id="destYear" placeholder="ปี พ.ศ. เช่น 2567" value="${year||''}" style="width:140px;flex:none;">
      <button class="btn-primary" onclick="filterDestroyed()"><i class="fas fa-search"></i> ค้นหา</button>
      <button class="btn-secondary" onclick="renderPage('destroyed')"><i class="fas fa-times"></i></button>
    </div>
    <div class="table-wrap"><table>
      <thead><tr><th>#</th><th>ชื่อเอกสาร</th><th>เลขที่</th><th>ปีที่ทำลาย</th><th>ผู้บันทึก</th><th>วันที่บันทึก</th><th>หมายเหตุ</th><th class="no-print">จัดการ</th></tr></thead>
      <tbody>${items.length ? items.map((item,i) => `<tr>
        <td>${i+1}</td>
        <td>${item.docName||'-'}</td>
        <td>${item.docNumber||'-'}</td>
        <td>${item.destroyYear||'-'}</td>
        <td>${item.destroyedBy||'-'}</td>
        <td>${item.destroyedAt ? new Date(item.destroyedAt).toLocaleDateString('th-TH') : '-'}</td>
        <td>${item.note||'-'}</td>
        <td class="td-actions no-print">
          ${canEdit?`<button class="btn-primary btn-sm" onclick="openEditDestroyed(${item.id})"><i class="fas fa-edit"></i></button><button class="btn-danger btn-sm" onclick="deleteDestroyed(${item.id})"><i class="fas fa-trash"></i></button>`:''}
        </td>
      </tr>`).join('') : '<tr><td colspan="8"><div class="empty-state"><i class="fas fa-trash-alt"></i><p>ยังไม่มีรายการเอกสารทำลาย</p></div></td></tr>'}</tbody>
    </table></div>
  </div></div>`;
}

function bindDestroyedEvents() {}

function filterDestroyed() {
  const q = document.getElementById('destSearch').value;
  const y = document.getElementById('destYear').value;
  document.getElementById('pageContent').innerHTML = renderDestroyed(q, y);
  bindDestroyedEvents();
}

function openAddDestroyed() {
  editDestId = null;
  showModal('เพิ่มรายการเอกสารทำลาย', `
    <div class="form-grid">
      <div class="form-group form-span2"><label>ชื่อเอกสาร <span style="color:red">*</span></label><input type="text" id="deName" placeholder="ชื่อเอกสาร"></div>
      <div class="form-group"><label>เลขที่เอกสาร</label><input type="text" id="deNumber" placeholder="เลขที่"></div>
      <div class="form-group"><label>ปี พ.ศ. ที่ทำลาย</label><input type="text" id="deYear" value="${new Date().getFullYear()+543}"></div>
      <div class="form-group form-span2"><label>หมายเหตุ</label><textarea id="deNote" rows="2"></textarea></div>
    </div>
  `, saveAddDestroyed);
}

function saveAddDestroyed() {
  const name = document.getElementById('deName').value.trim();
  if (!name) { showToast('กรุณากรอกชื่อเอกสาร', 'error'); return; }
  DocSystem.addDestroyed({ docName: name, docNumber: document.getElementById('deNumber').value, destroyYear: document.getElementById('deYear').value, note: document.getElementById('deNote').value }, currentSession);
  closeModal(); showToast('เพิ่มรายการเรียบร้อยแล้ว', 'success');
  updateExpiredBadge(); renderPage('destroyed');
}

function openEditDestroyed(id) {
  editDestId = id;
  const item = DocSystem.getDestroyed().find(i => i.id === id);
  if (!item) return;
  showModal('แก้ไขรายการเอกสารทำลาย', `
    <div class="form-grid">
      <div class="form-group form-span2"><label>ชื่อเอกสาร</label><input type="text" id="deName" value="${item.docName||''}"></div>
      <div class="form-group"><label>เลขที่เอกสาร</label><input type="text" id="deNumber" value="${item.docNumber||''}"></div>
      <div class="form-group"><label>ปี พ.ศ. ที่ทำลาย</label><input type="text" id="deYear" value="${item.destroyYear||''}"></div>
      <div class="form-group form-span2"><label>หมายเหตุ</label><textarea id="deNote" rows="2">${item.note||''}</textarea></div>
    </div>
  `, saveEditDestroyed);
}

function saveEditDestroyed() {
  DocSystem.updateDestroyed(editDestId, { docName: document.getElementById('deName').value, docNumber: document.getElementById('deNumber').value, destroyYear: document.getElementById('deYear').value, note: document.getElementById('deNote').value });
  closeModal(); showToast('แก้ไขเรียบร้อยแล้ว', 'success'); renderPage('destroyed');
}

function deleteDestroyed(id) {
  if (!confirm('ต้องการลบรายการนี้หรือไม่?')) return;
  DocSystem.deleteDestroyed(id); showToast('ลบรายการเรียบร้อยแล้ว', 'success');
  updateExpiredBadge(); renderPage('destroyed');
}

// ===== USERS =====
function renderUsers() {
  if (currentSession.role === 'staff') return '<div class="empty-state"><i class="fas fa-lock"></i><p>คุณไม่มีสิทธิ์เข้าถึงส่วนนี้</p></div>';
  const users = AuthSystem.getUsers();
  return `
  <div class="page-header no-print">
    <div class="page-title">จัดการผู้ใช้งาน<small>รวม ${users.length} บัญชี</small></div>
    <div class="page-actions"><button class="btn-gold" onclick="openAddUser()"><i class="fas fa-user-plus"></i> เพิ่มผู้ใช้งาน</button></div>
  </div>
  <div class="card"><div class="card-body" style="padding:0;">
    <div class="table-wrap"><table>
      <thead><tr><th>#</th><th>ชื่อ-นามสกุล</th><th>ชื่อผู้ใช้</th><th>บทบาท</th><th>แผนก</th><th>สถานะ</th><th>วันที่สร้าง</th><th class="no-print">จัดการ</th></tr></thead>
      <tbody>${users.map((u,i) => `<tr>
        <td>${i+1}</td>
        <td>${u.name}</td>
        <td><code>${u.username}</code></td>
        <td><span class="role-${u.role}">${{admin:'ผู้ดูแลระบบ',manager:'หัวหน้างาน',staff:'เจ้าหน้าที่'}[u.role]||u.role}</span></td>
        <td>${u.dept||'-'}</td>
        <td><span class="status ${u.active?'status-active':'status-gray'}">${u.active?'ใช้งาน':'ระงับ'}</span></td>
        <td>${u.created||'-'}</td>
        <td class="td-actions no-print">
          <button class="btn-primary btn-sm" onclick="openEditUser(${u.id})"><i class="fas fa-edit"></i></button>
          <button class="btn-secondary btn-sm" onclick="toggleUser(${u.id})" title="${u.active?'ระงับ':'เปิดใช้'}"><i class="fas fa-${u.active?'ban':'check'}"></i></button>
          ${u.id!==currentSession.userId?`<button class="btn-danger btn-sm" onclick="deleteUser(${u.id})"><i class="fas fa-trash"></i></button>`:''}
        </td>
      </tr>`).join('')}</tbody>
    </table></div>
  </div></div>`;
}

function bindUserEvents() {}

function openAddUser() {
  showModal('เพิ่มผู้ใช้งานใหม่', `
    <div class="form-grid">
      <div class="form-group form-span2"><label>ชื่อ-นามสกุล <span style="color:red">*</span></label><input type="text" id="uName" placeholder="ชื่อ-นามสกุล"></div>
      <div class="form-group"><label>ชื่อผู้ใช้งาน <span style="color:red">*</span></label><input type="text" id="uUsername" placeholder="username"></div>
      <div class="form-group"><label>รหัสผ่าน <span style="color:red">*</span></label><input type="password" id="uPass" placeholder="รหัสผ่าน"></div>
      <div class="form-group"><label>บทบาท</label><select id="uRole"><option value="staff">เจ้าหน้าที่</option><option value="manager">หัวหน้างาน</option><option value="admin">ผู้ดูแลระบบ</option></select></div>
      <div class="form-group"><label>แผนก</label><input type="text" id="uDept" placeholder="ชื่อแผนก"></div>
    </div>
  `, saveAddUser);
}

function saveAddUser() {
  const name = document.getElementById('uName').value.trim();
  const username = document.getElementById('uUsername').value.trim();
  const pass = document.getElementById('uPass').value;
  const role = document.getElementById('uRole').value;
  const dept = document.getElementById('uDept').value.trim();
  if (!name || !username || !pass) { showToast('กรุณากรอกข้อมูลให้ครบ', 'error'); return; }
  const r = AuthSystem.addUser(name, username, pass, role, dept);
  if (!r.success) { showToast(r.message, 'error'); return; }
  closeModal(); showToast('เพิ่มผู้ใช้งานเรียบร้อยแล้ว', 'success'); renderPage('users');
}

function openEditUser(id) {
  const u = AuthSystem.getUsers().find(u => u.id === id);
  if (!u) return;
  showModal('แก้ไขผู้ใช้งาน', `
    <div class="form-grid">
      <div class="form-group form-span2"><label>ชื่อ-นามสกุล</label><input type="text" id="uName" value="${u.name}"></div>
      <div class="form-group"><label>บทบาท</label><select id="uRole"><option value="staff" ${u.role==='staff'?'selected':''}>เจ้าหน้าที่</option><option value="manager" ${u.role==='manager'?'selected':''}>หัวหน้างาน</option><option value="admin" ${u.role==='admin'?'selected':''}>ผู้ดูแลระบบ</option></select></div>
      <div class="form-group"><label>แผนก</label><input type="text" id="uDept" value="${u.dept||''}"></div>
      <div class="form-group form-span2"><label>รหัสผ่านใหม่ (เว้นว่างไว้หากไม่ต้องการเปลี่ยน)</label><input type="password" id="uPass" placeholder="รหัสผ่านใหม่"></div>
    </div>
  `, () => {
    const data = { name: document.getElementById('uName').value, role: document.getElementById('uRole').value, dept: document.getElementById('uDept').value };
    const np = document.getElementById('uPass').value;
    if (np) data.password = np;
    AuthSystem.updateUser(id, data);
    closeModal(); showToast('แก้ไขข้อมูลผู้ใช้เรียบร้อยแล้ว', 'success'); renderPage('users');
  });
}

function toggleUser(id) {
  AuthSystem.toggleUser(id);
  showToast('เปลี่ยนสถานะบัญชีแล้ว', 'success'); renderPage('users');
}

function deleteUser(id) {
  if (!confirm('ต้องการลบบัญชีนี้หรือไม่?')) return;
  AuthSystem.deleteUser(id); showToast('ลบบัญชีเรียบร้อยแล้ว', 'success'); renderPage('users');
}

// ===== REQUESTS =====
function renderRequests() {
  if (currentSession.role === 'staff') return '<div class="empty-state"><i class="fas fa-lock"></i><p>คุณไม่มีสิทธิ์เข้าถึงส่วนนี้</p></div>';
  const reqs = AuthSystem.getRequests().filter(r => r.status === 'pending');
  return `
  <div class="page-header"><div class="page-title">คำขออนุมัติ<small>${reqs.length} รายการรออนุมัติ</small></div></div>
  <div class="card"><div class="card-body" style="padding:0;">
    <div class="table-wrap"><table>
      <thead><tr><th>#</th><th>ประเภท</th><th>ชื่อ</th><th>ชื่อผู้ใช้</th><th>แผนก</th><th>วันที่ขอ</th><th>จัดการ</th></tr></thead>
      <tbody>${reqs.length ? reqs.map((r,i) => `<tr>
        <td>${i+1}</td>
        <td><span class="status status-pending">${r.type==='reset'?'รีเซ็ตรหัสผ่าน':'ลงทะเบียน'}</span></td>
        <td>${r.name||'-'}</td>
        <td>${r.username}</td>
        <td>${r.dept||'-'}</td>
        <td>${new Date(r.requestDate).toLocaleDateString('th-TH')}</td>
        <td class="td-actions">
          <button class="btn-gold btn-sm" onclick="approveReq(${r.id},'${r.type||'register'}')"><i class="fas fa-check"></i> อนุมัติ</button>
          <button class="btn-danger btn-sm" onclick="rejectReq(${r.id})"><i class="fas fa-times"></i> ปฏิเสธ</button>
        </td>
      </tr>`).join('') : '<tr><td colspan="7"><div class="empty-state"><i class="fas fa-check-circle" style="color:var(--green);"></i><p>ไม่มีคำขอรออนุมัติ</p></div></td></tr>'}</tbody>
    </table></div>
  </div></div>`;
}

function bindRequestEvents() {}

function approveReq(id, type) {
  if (type === 'reset') AuthSystem.approveReset(id);
  else AuthSystem.approveRegister(id);
  showToast('อนุมัติคำขอเรียบร้อยแล้ว', 'success');
  updateExpiredBadge(); renderPage('requests');
}

function rejectReq(id) {
  if (!confirm('ต้องการปฏิเสธคำขอนี้หรือไม่?')) return;
  AuthSystem.rejectRequest(id);
  showToast('ปฏิเสธคำขอแล้ว', 'success');
  updateExpiredBadge(); renderPage('requests');
}

// ===== SETTINGS =====
function renderSettings() {
  if (currentSession.role !== 'admin' && currentSession.role !== 'manager') return '<div class="empty-state"><i class="fas fa-lock"></i><p>คุณไม่มีสิทธิ์เข้าถึงส่วนนี้</p></div>';
  const s = DocSystem.getSettings();
  return `
  <div class="page-header"><div class="page-title">ตั้งค่าระบบ</div></div>
  <div style="display:grid;grid-template-columns:1fr 1fr;gap:20px;">
    <div class="card">
      <div class="card-header"><h3><i class="fas fa-building" style="color:var(--gold);margin-right:8px;"></i>ข้อมูลหน่วยงาน</h3></div>
      <div class="card-body">
        <div class="form-group"><label>ชื่อหน่วยงาน</label><input type="text" id="setOrg" value="${s.orgName}"></div>
        <div class="form-group"><label>ชื่อแผนก</label><input type="text" id="setDept" value="${s.deptName}"></div>
        <div class="form-group"><label>อายุเอกสาร (ปี)</label><input type="number" id="setRetention" value="${s.retentionYears}" min="1" max="99"></div>
        <button class="btn-primary" onclick="saveOrgSettings()"><i class="fas fa-save"></i> บันทึก</button>
      </div>
    </div>
    <div class="card">
      <div class="card-header"><h3><i class="fas fa-image" style="color:var(--navy);margin-right:8px;"></i>โลโก้หน่วยงาน</h3></div>
      <div class="card-body">
        <div class="logo-upload-area" onclick="document.getElementById('logoInput').click()">
          <img src="${s.logoUrl || 'https://upload.wikimedia.org/wikipedia/commons/thumb/3/3d/Emblem_of_Thailand.svg/200px-Emblem_of_Thailand.svg.png'}" alt="Logo" class="current-logo" id="logoPreview">
          <p style="color:var(--gray-400);font-size:0.88rem;margin-top:8px;">คลิกเพื่อเปลี่ยนโลโก้</p>
        </div>
        <input type="file" id="logoInput" accept="image/*" style="display:none" onchange="previewLogo(event)">
        <button class="btn-primary full" style="margin-top:12px;" onclick="saveLogo()"><i class="fas fa-save"></i> บันทึกโลโก้</button>
      </div>
    </div>
  </div>`;
}

function bindSettingsEvents() {}

let newLogoData = null;
function previewLogo(e) {
  const file = e.target.files[0];
  if (!file) return;
  const reader = new FileReader();
  reader.onload = ev => { newLogoData = ev.target.result; document.getElementById('logoPreview').src = newLogoData; };
  reader.readAsDataURL(file);
}

function saveLogo() {
  if (!newLogoData) { showToast('กรุณาเลือกไฟล์โลโก้ก่อน', 'error'); return; }
  const s = DocSystem.getSettings();
  s.logoUrl = newLogoData;
  DocSystem.saveSettings(s);
  updateLogoFromSettings();
  showToast('บันทึกโลโก้เรียบร้อยแล้ว', 'success');
}

function saveOrgSettings() {
  const s = DocSystem.getSettings();
  s.orgName = document.getElementById('setOrg').value.trim();
  s.deptName = document.getElementById('setDept').value.trim();
  s.retentionYears = parseInt(document.getElementById('setRetention').value) || 10;
  DocSystem.saveSettings(s);
  updateLogoFromSettings();
  showToast('บันทึกตั้งค่าเรียบร้อยแล้ว', 'success');
}

// ===== MODAL =====
function showModal(title, body, onConfirm, showFooter = true) {
  const existing = document.getElementById('modalOverlay');
  if (existing) existing.remove();
  const overlay = document.createElement('div');
  overlay.className = 'modal-overlay'; overlay.id = 'modalOverlay';
  overlay.innerHTML = `
    <div class="modal-box">
      <div class="modal-header"><h3>${title}</h3><button class="modal-close" onclick="closeModal()"><i class="fas fa-times"></i></button></div>
      <div class="modal-body">${body}</div>
      ${showFooter ? `<div class="modal-footer">
        <button class="btn-secondary" onclick="closeModal()">ยกเลิก</button>
        ${onConfirm ? `<button class="btn-primary" onclick="(${onConfirm.toString()})()"><i class="fas fa-save"></i> บันทึก</button>` : ''}
      </div>` : ''}
    </div>`;
  document.body.appendChild(overlay);
  overlay.onclick = e => { if (e.target === overlay) closeModal(); };
}

function closeModal() {
  const m = document.getElementById('modalOverlay');
  if (m) m.remove();
}

// ===== TOAST =====
function showToast(msg, type = 'success') {
  let container = document.getElementById('toastContainer');
  if (!container) { container = document.createElement('div'); container.id = 'toastContainer'; container.className = 'toast-container'; document.body.appendChild(container); }
  const toast = document.createElement('div');
  toast.className = `toast ${type}`;
  const icons = { success: 'check-circle', error: 'times-circle', warning: 'exclamation-triangle' };
  toast.innerHTML = `<i class="fas fa-${icons[type]||'info-circle'}" style="color:${type==='success'?'var(--green)':type==='error'?'var(--red)':'var(--gold)'}"></i><span>${msg}</span>`;
  container.appendChild(toast);
  setTimeout(() => { toast.style.opacity = '0'; toast.style.transform = 'translateX(30px)'; toast.style.transition = '0.3s'; setTimeout(() => toast.remove(), 300); }, 3000);
}

// ===== PRINT =====
function printPage() { window.print(); }