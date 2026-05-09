// ===== DOCUMENT SYSTEM =====
const DocSystem = (() => {
  const DOCS_KEY = 'docSys_documents';
  const DEST_KEY = 'docSys_destroyed';
  const SETTINGS_KEY = 'docSys_settings';

  const DOC_TYPES = {
    internal: { label: 'หนังสือภายใน', prefix: 'ภน', cls: 'type-internal' },
    external: { label: 'หนังสือภายนอก', prefix: 'ภน', cls: 'type-external' },
    court:    { label: 'คำสั่งศาล',      prefix: 'ศล', cls: 'type-court' },
    attach:   { label: 'เอกสารประกอบ',   prefix: 'ปก', cls: 'type-attach' },
  };

  function defaultSettings() {
    return { orgName: 'สรรพากรพื้นที่', deptName: 'ฝ่ายกฎหมาย', retentionYears: 10, logoUrl: '' };
  }

  function getSettings() {
    const d = localStorage.getItem(SETTINGS_KEY);
    return d ? { ...defaultSettings(), ...JSON.parse(d) } : defaultSettings();
  }
  function saveSettings(s) { localStorage.setItem(SETTINGS_KEY, JSON.stringify(s)); }

  function getDocs() {
    const d = localStorage.getItem(DOCS_KEY);
    return d ? JSON.parse(d) : [];
  }
  function saveDocs(docs) { localStorage.setItem(DOCS_KEY, JSON.stringify(docs)); }

  function getDestroyed() {
    const d = localStorage.getItem(DEST_KEY);
    return d ? JSON.parse(d) : [];
  }
  function saveDestroyed(items) { localStorage.setItem(DEST_KEY, JSON.stringify(items)); }

  // Generate filename: TYPE_NUMBER_DATE_OWNER
  function generateFilename(type, number, date, ownerName) {
    const t = DOC_TYPES[type];
    const prefix = t ? t.prefix : 'เอก';
    const d = date.replace(/-/g, '');
    const safeName = ownerName.replace(/\s+/g, '_').replace(/[^\u0E00-\u0E7FA-Za-z0-9_]/g, '');
    return `${prefix}_${number}_${d}_${safeName}`;
  }

  // Check expiry
  function getExpiryStatus(docDate, retentionYears) {
    if (!docDate) return { status: 'ok', label: '-', years: 0 };
    const created = new Date(docDate);
    const now = new Date();
    const diffMs = now - created;
    const diffYears = diffMs / (1000 * 60 * 60 * 24 * 365.25);
    const yearsLeft = retentionYears - diffYears;
    if (yearsLeft <= 0) return { status: 'danger', label: 'ทำลายได้', years: Math.abs(Math.floor(diffYears)) };
    if (yearsLeft < 1) return { status: 'warning', label: `เหลือ < 1 ปี`, years: Math.floor(diffYears) };
    return { status: 'ok', label: `อีก ${Math.ceil(yearsLeft)} ปี`, years: Math.floor(diffYears) };
  }

  // Add document
  function addDoc(data, session) {
    const docs = getDocs();
    const settings = getSettings();
    const id = Date.now();
    const filename = generateFilename(data.type, data.docNumber, data.docDate, session.name);
    const doc = {
      id, filename, ...data,
      owner: session.name, ownerId: session.userId,
      createdAt: new Date().toISOString(),
      fileData: data.fileData || null,
      fileType: data.fileType || null,
      fileName: data.fileName || null,
    };
    docs.push(doc);
    saveDocs(docs);
    return doc;
  }

  function updateDoc(id, data) {
    const docs = getDocs();
    const idx = docs.findIndex(d => d.id === id);
    if (idx < 0) return false;
    docs[idx] = { ...docs[idx], ...data };
    saveDocs(docs);
    return true;
  }

  function deleteDoc(id) {
    let docs = getDocs();
    docs = docs.filter(d => d.id !== id);
    saveDocs(docs);
  }

  // Search docs
  function searchDocs(query, type, year) {
    let docs = getDocs();
    if (type) docs = docs.filter(d => d.type === type);
    if (year) docs = docs.filter(d => d.docDate && d.docDate.startsWith(String(year)));
    if (query) {
      const q = query.toLowerCase();
      docs = docs.filter(d =>
        (d.filename || '').toLowerCase().includes(q) ||
        (d.subject || '').toLowerCase().includes(q) ||
        (d.owner || '').toLowerCase().includes(q) ||
        (d.docNumber || '').toLowerCase().includes(q)
      );
    }
    return docs;
  }

  // Add destroyed document record
  function addDestroyed(data, session) {
    const items = getDestroyed();
    const item = { id: Date.now(), ...data, destroyedBy: session.name, destroyedAt: new Date().toISOString() };
    items.push(item);
    saveDestroyed(items);
    return item;
  }

  function updateDestroyed(id, data) {
    const items = getDestroyed();
    const idx = items.findIndex(i => i.id === id);
    if (idx < 0) return false;
    items[idx] = { ...items[idx], ...data };
    saveDestroyed(items);
    return true;
  }

  function deleteDestroyed(id) {
    let items = getDestroyed();
    items = items.filter(i => i.id !== id);
    saveDestroyed(items);
  }

  function searchDestroyed(query, year) {
    let items = getDestroyed();
    if (year) items = items.filter(i => i.destroyYear === String(year) || (i.destroyedAt && i.destroyedAt.startsWith(String(year))));
    if (query) {
      const q = query.toLowerCase();
      items = items.filter(i =>
        (i.docName || '').toLowerCase().includes(q) ||
        (i.docNumber || '').toLowerCase().includes(q) ||
        (i.destroyedBy || '').toLowerCase().includes(q)
      );
    }
    return items;
  }

  // Stats
  function getStats() {
    const docs = getDocs();
    const settings = getSettings();
    const now = new Date();
    let expiredCount = 0;
    docs.forEach(d => {
      if (d.docDate) {
        const s = getExpiryStatus(d.docDate, settings.retentionYears);
        if (s.status === 'danger') expiredCount++;
      }
    });
    return {
      total: docs.length,
      internal: docs.filter(d => d.type === 'internal').length,
      external: docs.filter(d => d.type === 'external').length,
      court: docs.filter(d => d.type === 'court').length,
      attach: docs.filter(d => d.type === 'attach').length,
      expired: expiredCount,
      destroyed: getDestroyed().length,
    };
  }

  return { DOC_TYPES, getDocs, saveDocs, getDestroyed, saveDestroyed, getSettings, saveSettings, addDoc, updateDoc, deleteDoc, searchDocs, addDestroyed, updateDestroyed, deleteDestroyed, searchDestroyed, generateFilename, getExpiryStatus, getStats };
})();