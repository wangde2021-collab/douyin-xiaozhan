// 云存档模块：统一通过 dy.loadArchive / dy.saveArchive 读写进度，不直接碰 localStorage
const SAVE_COOLDOWN_MS = 3200;

export function createCloudProgress(getSnapshot, mergeRestore) {
  let loaded = false;
  let dirty = false;
  let saving = false;
  let lastSaveAt = 0;
  let retryTimer = null;
  let urgentFlush = false;

  async function start() {
    if (typeof dy === 'undefined' || typeof dy.loadArchive !== 'function') {
      loaded = true;
      return;
    }
    try {
      const res = await dy.loadArchive();
      if (res && res.ok) {
        if (res.exist && res.data) {
          const parsed = JSON.parse(res.data);
          mergeRestore(parsed);
        }
        loaded = true;
        if (dirty) scheduleSave();
      }
    } catch (_e) {
      // 读档失败时留在内存中运行，等回到前台重试，不覆盖已有云档
    }
  }

  function scheduleSave() {
    if (!loaded || saving) return;
    if (typeof dy === 'undefined' || typeof dy.saveArchive !== 'function') return;
    const now = Date.now();
    const wait = Math.max(0, lastSaveAt + SAVE_COOLDOWN_MS - now);
    if (wait > 0) {
      if (retryTimer === null) {
        retryTimer = setTimeout(() => {
          retryTimer = null;
          void flush();
        }, wait);
      }
      return;
    }
    void flush();
  }

  async function flush() {
    if (!loaded || !dirty || saving) return;
    if (typeof dy === 'undefined' || typeof dy.saveArchive !== 'function') return;
    saving = true;
    dirty = false;
    urgentFlush = false;
    lastSaveAt = Date.now();
    try {
      const payload = JSON.stringify(getSnapshot());
      const res = await dy.saveArchive(payload);
      if (!res || !res.ok) {
        dirty = true;
      }
    } catch (_e) {
      dirty = true;
    } finally {
      saving = false;
      if (dirty) {
        if (urgentFlush) void flush();
        else scheduleSave();
      }
    }
  }

  function changed() {
    dirty = true;
    scheduleSave();
  }

  function flushNow(forceDirty = false) {
    if (forceDirty) dirty = true;
    if (!dirty) return;
    urgentFlush = true;
    if (retryTimer !== null) {
      clearTimeout(retryTimer);
      retryTimer = null;
    }
    if (!loaded || saving) return;
    void flush();
  }

  return { start, changed, flushNow };
}
