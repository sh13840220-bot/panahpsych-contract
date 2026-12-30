function loadPanah({ mirror, hosts, scripts, styles, preload }) {
  const preferred = hosts.includes(location.hostname) ? mirror : '';
  const ready = new Promise(resolve => document.addEventListener('DOMContentLoaded', resolve, { once: true }));
  const supportsPreload = document.createElement('link').relList.supports('modulepreload');
  const route = '';
  const extra = preload[route] || [];

  function link(origin, path, rel) {
    return new Promise((resolve, reject) => {
      const tag = document.createElement('link');
      tag.rel = rel;
      tag.crossOrigin = 'anonymous';
      tag.referrerPolicy = 'no-referrer';
      tag.href = origin + path;
      tag.onload = () => resolve(tag);
      tag.onerror = reject;
      document.head.appendChild(tag);
    });
  }

  // Race downloads only. Starting React twice would duplicate auth and form listeners.
  async function prepare(origin) {
    const required = styles.map(path => link(origin, path, 'stylesheet'));
    if (supportsPreload) {
      for (const path of scripts) required.push(link(origin, path, 'modulepreload'));
      for (const path of extra) {
        if (!scripts.includes(path)) link(origin, path, 'modulepreload').catch(() => {});
      }
    }
    await Promise.all(required);
    return origin;
  }

  async function boot() {
    const primary = prepare(preferred);
    let origin = '';
    if (preferred) {
      let timer;
      const backup = new Promise((resolve, reject) => {
        function start() {
          if (!timer) return;
          clearTimeout(timer);
          timer = 0;
          prepare('').then(resolve, reject);
        }
        timer = setTimeout(start, 3000);
        primary.catch(start);
      });
      try {
        origin = await Promise.any([primary, backup]);
      } finally {
        clearTimeout(timer);
        timer = 0;
      }
    } else {
      await primary;
    }
    await ready;
    document.documentElement.dataset.assets = origin;
    await import(origin + scripts[0]);
  }

  let notice;
  function retry() {
    if (!document.body) { ready.then(retry); return; }
    if (notice) return;
    notice = document.createElement('button');
    notice.type = 'button';
    notice.textContent = 'بارگذاری طول کشید. تلاش دوباره';
    notice.style.cssText = 'position:fixed;inset:auto 50% 24px auto;transform:translateX(50%);z-index:9999;background:#20301e;color:white;font:inherit;border:0;border-radius:20px;padding:12px 20px;cursor:pointer';
    notice.onclick = () => location.reload();
    document.body.appendChild(notice);
  }
  const slow = setTimeout(retry, 12000);
  boot().then(() => { clearTimeout(slow); notice?.remove(); }, retry);
}
