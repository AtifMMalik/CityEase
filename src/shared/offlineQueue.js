const QUEUE_KEY = 'cityease_offline_report_queue_v1';

function fileToDataUrl(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve({ name: file.name, type: file.type, dataUrl: reader.result });
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}

function dataUrlToFile(item) {
  const [meta, base64] = item.dataUrl.split(',');
  const mime = (meta.match(/:(.*?);/) || [])[1] || item.type || 'image/jpeg';
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
  return new File([bytes], item.name || 'photo.jpg', { type: mime });
}

export function getOfflineQueue() {
  try {
    const raw = localStorage.getItem(QUEUE_KEY);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

function saveOfflineQueue(items) {
  try {
    localStorage.setItem(QUEUE_KEY, JSON.stringify(items));
  } catch {
    // storage quota guard
  }
}

export async function enqueueOfflineReport(fields, files = []) {
  const encodedFiles = [];
  for (const f of files.slice(0, 3)) {
    if (f.size <= 4 * 1024 * 1024) {
      encodedFiles.push(await fileToDataUrl(f));
    }
  }
  const entry = {
    localId: `offline-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    createdAt: new Date().toISOString(),
    fields,
    files: encodedFiles,
    status: 'pending',
    error: null,
  };
  const queue = getOfflineQueue();
  queue.unshift(entry);
  saveOfflineQueue(queue);
  window.dispatchEvent(new CustomEvent('cityease:queue-updated'));
  return entry;
}

export function removeOfflineReport(localId) {
  const next = getOfflineQueue().filter((q) => q.localId !== localId);
  saveOfflineQueue(next);
  window.dispatchEvent(new CustomEvent('cityease:queue-updated'));
}

export function buildFormDataFromQueued(entry) {
  const fd = new FormData();
  for (const [k, v] of Object.entries(entry.fields || {})) {
    if (v !== undefined && v !== null && v !== '') fd.append(k, String(v));
  }
  for (const f of entry.files || []) {
    fd.append('media', dataUrlToFile(f));
  }
  return fd;
}
