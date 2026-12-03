const PREFIX = 'placetrack_';

export const STORAGE_KEYS = {
  THEME: `${PREFIX}theme`,
  PROFILE: `${PREFIX}profile`,
  SETTINGS: `${PREFIX}settings`,
  APPLICATIONS: `${PREFIX}applications`,
  EVENTS: `${PREFIX}events`,
  PREP_TOPICS: `${PREFIX}prep_topics`,
  STUDY_SESSIONS: `${PREFIX}study_sessions`,
  MOCK_INTERVIEWS: `${PREFIX}mock_interviews`,
  RESUMES: `${PREFIX}resumes`,
  INITIALIZED: `${PREFIX}initialized`,
};

export function readStorage(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    if (raw === null) return fallback;
    const parsed = JSON.parse(raw);
    return parsed === null || parsed === undefined ? fallback : parsed;
  } catch {
    return fallback;
  }
}

export function writeStorage(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
    return true;
  } catch {
    return false;
  }
}

// IndexedDB for Resume binary files
const DB_NAME = 'PlaceTrackDB';
const DB_VERSION = 1;
const RESUME_STORE = 'resumes';

function openDB() {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('IndexedDB is not supported in this browser.'));
      return;
    }
    const request = indexedDB.open(DB_NAME, DB_VERSION);
    request.onupgradeneeded = (event) => {
      const db = event.target.result;
      if (!db.objectStoreNames.contains(RESUME_STORE)) {
        db.createObjectStore(RESUME_STORE, { keyPath: 'id' });
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

export async function saveResumeBlob(id, file) {
  const db = await openDB();
  const arrayBuffer = await file.arrayBuffer();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(RESUME_STORE, 'readwrite');
    const store = tx.objectStore(RESUME_STORE);
    store.put({
      id,
      fileName: file.name,
      mimeType: file.type || 'application/pdf',
      size: file.size,
      data: arrayBuffer,
      updatedAt: new Date().toISOString(),
    });
    tx.oncomplete = () => resolve(true);
    tx.onerror = () => reject(tx.error);
  });
}

export async function getResumeBlob(id) {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(RESUME_STORE, 'readonly');
    const store = tx.objectStore(RESUME_STORE);
    const req = store.get(id);
    req.onsuccess = () => {
      const record = req.result;
      if (!record) {
        resolve(null);
        return;
      }
      const blob = new Blob([record.data], { type: record.mimeType || 'application/pdf' });
      resolve({ ...record, blob });
    };
    req.onerror = () => reject(req.error);
  });
}

export async function getAllResumeBlobs() {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(RESUME_STORE, 'readonly');
    const store = tx.objectStore(RESUME_STORE);
    const req = store.getAll();
    req.onsuccess = () => {
      const records = Array.isArray(req.result) ? req.result : [];
      resolve(
        records.map((record) => ({
          id: record.id,
          fileName: record.fileName || '',
          mimeType: record.mimeType || 'application/pdf',
          size:
            typeof record.size === 'number'
              ? record.size
              : record.data?.byteLength ?? 0,
          updatedAt: record.updatedAt || '',
        }))
      );
    };
    req.onerror = () => reject(req.error);
  });
}

export async function deleteResumeBlob(id) {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(RESUME_STORE, 'readwrite');
    const store = tx.objectStore(RESUME_STORE);
    store.delete(id);
    tx.oncomplete = () => resolve(true);
    tx.onerror = () => reject(tx.error);
  });
}

export async function clearAllResumeBlobs() {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(RESUME_STORE, 'readwrite');
    const store = tx.objectStore(RESUME_STORE);
    store.clear();
    tx.oncomplete = () => resolve(true);
    tx.onerror = () => reject(tx.error);
  });
}

