/* Web-preview fallback bridge when running outside Douyin host container.
 * Official `douyin-interact-bridge-cli check/pack` replaces this file with the host SDK runtime.
 */
(function () {
  if (typeof window === 'undefined' || window.dy) return;

  var params = new URLSearchParams(window.location.search || '');
  var currentScene = params.get('scene') === 'detail' ? 'detail' : 'feed';
  var visible = true;
  var lifecycleListeners = [];
  var safeListeners = [];
  var archiveMemory = '';

  function buildSnapshot() {
    var w = Math.max(320, window.innerWidth || 390);
    var h = Math.max(480, window.innerHeight || 844);
    if (currentScene === 'detail') {
      return {
        safeArea: { left: 12, top: Math.round(h * 0.08), right: w - 12, bottom: h - 24 },
        avoidAreas: [
          { left: 0, top: 0, right: w, bottom: Math.round(h * 0.08) },
          { left: w - 44, top: 0, right: w, bottom: h },
          { left: 0, top: h - 24, right: w, bottom: h }
        ]
      };
    }
    return {
      safeArea: { left: 12, top: Math.round(h * 0.065), right: w - 12, bottom: h - 18 },
      avoidAreas: [
        { left: 0, top: 0, right: w, bottom: Math.round(h * 0.065) },
        { left: Math.round(w * 0.84), top: Math.round(h * 0.25), right: w, bottom: Math.round(h * 0.85) },
        { left: 0, top: Math.round(h * 0.77), right: w, bottom: h }
      ]
    };
  }

  function emitLifecycle() {
    var state = { visible: visible, scene: currentScene, showOptions: {} };
    for (var i = 0; i < lifecycleListeners.length; i++) {
      try { lifecycleListeners[i](state); } catch (_e) {}
    }
  }

  function emitSafeArea() {
    var snap = buildSnapshot();
    for (var i = 0; i < safeListeners.length; i++) {
      try { safeListeners[i](snap); } catch (_e) {}
    }
  }

  // Lightweight host simulator overlay buttons (non-intrusive, only in standalone web preview)
  function mountHostPreviewControls() {
    if (!document.body || document.getElementById('__dy_host_preview_bar')) return;
    var wrap = document.createElement('div');
    wrap.id = '__dy_host_preview_bar';
    wrap.style.cssText = 'position:fixed;left:50%;bottom:8px;transform:translateX(-50%);z-index:9999;display:flex;gap:8px;font-family:sans-serif;';

    var btn = document.createElement('button');
    btn.style.cssText = 'padding:6px 16px;border-radius:999px;border:1px solid rgba(255,255,255,0.35);background:rgba(15,23,42,0.88);color:#fff;font-size:12px;font-weight:700;cursor:pointer;box-shadow:0 4px 12px rgba(0,0,0,0.35);';
    function syncLabel() {
      btn.textContent = currentScene === 'feed' ? '进入详情 ›' : '‹ 返回推荐流 Feed';
    }
    syncLabel();
    btn.addEventListener('click', function () {
      currentScene = currentScene === 'feed' ? 'detail' : 'feed';
      syncLabel();
      emitSafeArea();
      emitLifecycle();
    });
    wrap.appendChild(btn);
    document.body.appendChild(wrap);
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', mountHostPreviewControls);
  } else {
    setTimeout(mountHostPreviewControls, 0);
  }

  document.addEventListener('visibilitychange', function () {
    visible = !document.hidden;
    emitLifecycle();
  });

  window.dy = {
    deferFeedReady: function () {
      return function () {};
    },
    watchSafeArea: function (fn) {
      if (typeof fn === 'function') {
        safeListeners.push(fn);
        fn(buildSnapshot());
      }
      return {
        supportsChanges: false,
        unsubscribe: function () {
          var idx = safeListeners.indexOf(fn);
          if (idx >= 0) safeListeners.splice(idx, 1);
        }
      };
    },
    refreshSafeArea: function () {
      return buildSnapshot();
    },
    getSafeArea: function () {
      return buildSnapshot().safeArea;
    },
    onLifecycleChange: function (fn) {
      if (typeof fn === 'function') {
        lifecycleListeners.push(fn);
        fn({ visible: visible, scene: currentScene, showOptions: {} });
      }
      return function () {
        var idx = lifecycleListeners.indexOf(fn);
        if (idx >= 0) lifecycleListeners.splice(idx, 1);
      };
    },
    loadArchive: function () {
      return Promise.resolve({ ok: true, exist: Boolean(archiveMemory), data: archiveMemory });
    },
    saveArchive: function (text) {
      archiveMemory = String(text || '');
      return Promise.resolve({ ok: true });
    },
    vibrateShort: function () {},
    loadFont: function () {
      return '';
    },
    enterDetail: function () {
      currentScene = 'detail';
      emitSafeArea();
      emitLifecycle();
      return Promise.resolve({ ok: true });
    }
  };
})();
