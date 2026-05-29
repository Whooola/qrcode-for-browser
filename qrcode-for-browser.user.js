// ==UserScript==
// @name         选中文本转二维码
// @namespace    https://github.com/moletato/qrcode-for-browser
// @version      1.2.0
// @description  选中文本右键/双击Ctrl生成二维码；无选中文本双击Ctrl调起摄像头扫描二维码
// @author       moletato
// @match        *://*/*
// @grant        GM_addStyle
// @require      https://cdn.jsdelivr.net/npm/qrcode-generator@1.4.4/qrcode.js
// @require      https://cdn.jsdelivr.net/npm/jsqr@1.4.0/dist/jsQR.js
// @run-at       document-end
// ==/UserScript==

(function () {
  'use strict';

  const MAX_LENGTH = 2000;

  // 自托管 scanner-helper.html 的 HTTPS 地址，用于在 HTTP 页面中启用扫码功能。
  // 将 scanner-helper.html 部署到任意 HTTPS 服务器（如 GitHub Pages）后，替换此 URL。
  const SCANNER_HELPER_URL = '';

  // ---- styles ----
  GM_addStyle(`
    .qrcb-menu {
      position: fixed;
      z-index: 2147483647;
      min-width: 180px;
      background: #fff;
      border: 1px solid #d0d0d0;
      border-radius: 6px;
      box-shadow: 0 4px 16px rgba(0,0,0,.16);
      padding: 4px 0;
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif;
      font-size: 14px;
      color: #1a1a1a;
      user-select: none;
    }
    .qrcb-menu-item {
      display: flex;
      align-items: center;
      gap: 10px;
      padding: 8px 16px;
      cursor: pointer;
      line-height: 1.4;
    }
    .qrcb-menu-item:hover {
      background: #f0f0f0;
    }
    .qrcb-menu-item:active {
      background: #e0e0e0;
    }
    .qrcb-menu-icon {
      width: 18px;
      text-align: center;
      flex-shrink: 0;
      font-size: 15px;
    }
    .qrcb-divider {
      height: 1px;
      background: #e8e8e8;
      margin: 4px 8px;
    }
    .qrcb-backdrop {
      position: fixed;
      inset: 0;
      z-index: 2147483646;
      background: rgba(0,0,0,.42);
      display: flex;
      align-items: center;
      justify-content: center;
      animation: qrcb-fadein .15s ease;
    }
    .qrcb-modal {
      background: #fff;
      border-radius: 12px;
      box-shadow: 0 8px 32px rgba(0,0,0,.24);
      padding: 28px 32px 24px;
      max-width: 360px;
      width: 90vw;
      text-align: center;
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif;
      position: relative;
      animation: qrcb-slideup .2s ease;
    }
    .qrcb-close {
      position: absolute;
      top: 8px;
      right: 12px;
      width: 32px;
      height: 32px;
      border: none;
      background: none;
      font-size: 20px;
      cursor: pointer;
      color: #888;
      border-radius: 6px;
      display: flex;
      align-items: center;
      justify-content: center;
      line-height: 1;
    }
    .qrcb-close:hover {
      background: #f0f0f0;
      color: #333;
    }
    .qrcb-qr-wrapper {
      display: inline-block;
      padding: 12px;
      background: #fff;
      border: 1px solid #e8e8e8;
      border-radius: 8px;
      margin: 8px 0 16px;
    }
    .qrcb-qr-wrapper img {
      display: block;
      max-width: 100%;
      height: auto;
    }
    .qrcb-text-preview {
      font-size: 13px;
      color: #666;
      word-break: break-all;
      max-height: 48px;
      overflow: hidden;
      text-overflow: ellipsis;
      line-height: 1.5;
      margin-bottom: 4px;
    }
    .qrcb-text-label {
      font-size: 11px;
      color: #aaa;
      margin-bottom: 12px;
    }
    .qrcb-error {
      color: #d32f2f;
      font-size: 14px;
      padding: 16px;
    }

    /* ---- scanner ---- */
    .qrcb-scanner-modal {
      max-width: 400px;
      padding: 20px 24px 20px;
    }
    .qrcb-scanner-video-wrap {
      position: relative;
      width: 100%;
      border-radius: 8px;
      overflow: hidden;
      background: #000;
      margin-bottom: 14px;
    }
    .qrcb-scanner-video-wrap video {
      display: block;
      width: 100%;
      height: auto;
      object-fit: cover;
      transform: scaleX(-1);
    }
    .qrcb-scan-overlay {
      position: absolute;
      inset: 0;
      display: flex;
      align-items: center;
      justify-content: center;
      pointer-events: none;
    }
    .qrcb-scan-zone {
      width: 65%;
      aspect-ratio: 1;
      position: relative;
    }
    /* corner brackets */
    .qrcb-scan-zone::before,
    .qrcb-scan-zone::after {
      content: '';
      position: absolute;
      width: 24px;
      height: 24px;
    }
    .qrcb-scan-zone::before {
      top: 0; left: 0;
      border-top: 3px solid #4caf50;
      border-left: 3px solid #4caf50;
      border-radius: 4px 0 0 0;
    }
    .qrcb-scan-zone::after {
      top: 0; right: 0;
      border-top: 3px solid #4caf50;
      border-right: 3px solid #4caf50;
      border-radius: 0 4px 0 0;
    }
    .qrcb-scan-zone-inner {
      position: absolute;
      bottom: 0;
      width: 100%;
    }
    .qrcb-scan-zone-inner::before,
    .qrcb-scan-zone-inner::after {
      content: '';
      position: absolute;
      width: 24px;
      height: 24px;
      bottom: 0;
    }
    .qrcb-scan-zone-inner::before {
      left: 0;
      border-bottom: 3px solid #4caf50;
      border-left: 3px solid #4caf50;
      border-radius: 0 0 0 4px;
    }
    .qrcb-scan-zone-inner::after {
      right: 0;
      border-bottom: 3px solid #4caf50;
      border-right: 3px solid #4caf50;
      border-radius: 0 0 4px 0;
    }
    .qrcb-scanner-hint {
      font-size: 13px;
      color: #888;
      margin-bottom: 8px;
    }

    /* ---- scan result ---- */
    .qrcb-result-icon {
      font-size: 36px;
      margin-bottom: 8px;
    }
    .qrcb-result-content {
      background: #f5f5f5;
      border-radius: 8px;
      padding: 14px;
      font-size: 14px;
      word-break: break-all;
      text-align: left;
      max-height: 160px;
      overflow-y: auto;
      line-height: 1.5;
      margin-bottom: 16px;
      white-space: pre-wrap;
      user-select: all;
    }
    .qrcb-result-content a {
      color: #1976d2;
      word-break: break-all;
    }
    .qrcb-btn {
      display: inline-block;
      padding: 8px 24px;
      background: #1976d2;
      color: #fff;
      border: none;
      border-radius: 6px;
      font-size: 14px;
      cursor: pointer;
      font-family: inherit;
      transition: background .15s;
    }
    .qrcb-btn:hover {
      background: #1565c0;
    }
    .qrcb-btn:active {
      background: #0d47a1;
    }

    @keyframes qrcb-fadein {
      from { opacity: 0; }
      to   { opacity: 1; }
    }
    @keyframes qrcb-slideup {
      from { opacity: 0; transform: translateY(12px); }
      to   { opacity: 1; transform: translateY(0); }
    }
  `);

  // ---- DOM helpers ----
  const $ = (sel, ctx) => (ctx || document).querySelector(sel);

  function removeEl(el) {
    if (el && el.parentNode) el.parentNode.removeChild(el);
  }

  // ---- Unified modal state ----
  let activeBackdrop = null;
  let activeCleanup = null;

  function closeActiveModal() {
    if (activeCleanup) {
      activeCleanup();
      activeCleanup = null;
    }
    if (activeBackdrop) {
      removeEl(activeBackdrop);
      activeBackdrop = null;
    }
  }

  // ---- Context Menu ----
  let menuEl = null;
  let menuSelectedText = '';

  function showContextMenu(x, y, text) {
    hideContextMenu();

    menuSelectedText = text;
    menuEl = document.createElement('div');
    menuEl.className = 'qrcb-menu';
    menuEl.innerHTML = `
      <div class="qrcb-menu-item" data-action="copy">
        <span class="qrcb-menu-icon">📋</span>复制
      </div>
      <div class="qrcb-divider"></div>
      <div class="qrcb-menu-item" data-action="qrcode">
        <span class="qrcb-menu-icon">🔳</span>转换为二维码
      </div>
    `;

    menuEl.addEventListener('click', e => {
      const item = e.target.closest('[data-action]');
      if (!item) return;
      const action = item.dataset.action;
      if (action === 'qrcode') {
        showQRModal(menuSelectedText);
      } else if (action === 'copy') {
        copyText(menuSelectedText);
      }
      hideContextMenu();
    });

    document.body.appendChild(menuEl);

    const rect = menuEl.getBoundingClientRect();
    if (x + rect.width > window.innerWidth) x = window.innerWidth - rect.width - 6;
    if (y + rect.height > window.innerHeight) y = window.innerHeight - rect.height - 6;
    if (x < 2) x = 2;
    if (y < 2) y = 2;

    menuEl.style.left = x + 'px';
    menuEl.style.top = y + 'px';
  }

  function hideContextMenu() {
    if (menuEl) {
      removeEl(menuEl);
      menuEl = null;
    }
    menuSelectedText = '';
  }

  // ---- QR code modal ----
  function showQRModal(text) {
    closeActiveModal();

    const truncated = text.length > MAX_LENGTH ? text.slice(0, MAX_LENGTH) : text;
    const isTruncated = text.length > MAX_LENGTH;

    activeBackdrop = document.createElement('div');
    activeBackdrop.className = 'qrcb-backdrop';
    document.body.appendChild(activeBackdrop);

    const modal = document.createElement('div');
    modal.className = 'qrcb-modal';
    activeBackdrop.appendChild(modal);

    const closeBtn = document.createElement('button');
    closeBtn.className = 'qrcb-close';
    closeBtn.textContent = '✕';
    closeBtn.addEventListener('click', closeActiveModal);
    modal.appendChild(closeBtn);

    const wrapper = document.createElement('div');
    wrapper.className = 'qrcb-qr-wrapper';

    if (typeof qrcode === 'function') {
      try {
        const qr = qrcode(0, 'M');
        qr.addData(truncated);
        qr.make();
        wrapper.innerHTML = qr.createImgTag(7, 3);
      } catch (_err) {
        wrapper.innerHTML = '<div class="qrcb-error">二维码生成失败</div>';
      }
    } else {
      wrapper.innerHTML = '<div class="qrcb-error">二维码库加载失败，请检查网络后刷新页面</div>';
    }
    modal.appendChild(wrapper);

    const preview = document.createElement('div');
    preview.className = 'qrcb-text-preview';
    preview.textContent = truncated;
    modal.appendChild(preview);

    const label = document.createElement('div');
    label.className = 'qrcb-text-label';
    label.textContent = isTruncated
      ? '已截断（' + text.length + ' → ' + MAX_LENGTH + ' 字符）'
      : text.length + ' 个字符';
    modal.appendChild(label);

    activeBackdrop.addEventListener('click', e => {
      if (e.target === activeBackdrop) closeActiveModal();
    });
  }

  // ---- Scanner ----
  let scannerStream = null;
  let scanRafId = null;
  let scannerPopup = null;

  async function showScanner() {
    closeActiveModal();

    activeBackdrop = document.createElement('div');
    activeBackdrop.className = 'qrcb-backdrop';
    document.body.appendChild(activeBackdrop);

    const modal = document.createElement('div');
    modal.className = 'qrcb-modal qrcb-scanner-modal';
    activeBackdrop.appendChild(modal);

    const closeBtn = document.createElement('button');
    closeBtn.className = 'qrcb-close';
    closeBtn.textContent = '✕';
    closeBtn.addEventListener('click', closeActiveModal);
    modal.appendChild(closeBtn);

    const videoWrap = document.createElement('div');
    videoWrap.className = 'qrcb-scanner-video-wrap';
    modal.appendChild(videoWrap);

    const video = document.createElement('video');
    video.setAttribute('autoplay', '');
    video.setAttribute('playsinline', '');
    videoWrap.appendChild(video);

    const overlay = document.createElement('div');
    overlay.className = 'qrcb-scan-overlay';
    videoWrap.appendChild(overlay);

    const scanZone = document.createElement('div');
    scanZone.className = 'qrcb-scan-zone';
    const scanZoneInner = document.createElement('div');
    scanZoneInner.className = 'qrcb-scan-zone-inner';
    scanZone.appendChild(scanZoneInner);
    overlay.appendChild(scanZone);

    const hint = document.createElement('div');
    hint.className = 'qrcb-scanner-hint';
    hint.textContent = '将二维码对准框内';
    modal.appendChild(hint);

    activeBackdrop.addEventListener('click', e => {
      if (e.target === activeBackdrop) closeActiveModal();
    });

    let stream;
    try {
      stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'environment' }
      });
    } catch (err) {
      if (!window.isSecureContext && SCANNER_HELPER_URL) {
        openScannerPopup();
        return;
      }
      if (err.name === 'NotAllowedError' || err.name === 'PermissionDeniedError') {
        if (!window.isSecureContext) {
          showScannerError('当前页面不支持摄像头（浏览器安全限制）。<br><small>请切换到 HTTPS 网站使用扫码功能，<br>或配置 SCANNER_HELPER_URL 启用跨域扫码。</small>');
        } else {
          showScannerError('摄像头权限被拒绝，请在浏览器设置中允许摄像头访问。');
        }
      } else if (err.name === 'NotFoundError') {
        showScannerError('未检测到摄像头设备。');
      } else {
        if (!window.isSecureContext && !SCANNER_HELPER_URL) {
          showScannerError('当前页面不支持摄像头（浏览器安全限制）。<br><small>请切换到 HTTPS 网站使用扫码功能。</small>');
        } else {
          showScannerError('无法打开摄像头：' + err.message);
        }
      }
      return;
    }

    scannerStream = stream;
    video.srcObject = stream;
    await video.play();

    const canvas = document.createElement('canvas');
    const ctx = canvas.getContext('2d');

    function scan() {
      if (!activeBackdrop || !scannerStream) return;

      if (video.videoWidth === 0) {
        scanRafId = requestAnimationFrame(scan);
        return;
      }

      canvas.width = video.videoWidth;
      canvas.height = video.videoHeight;
      ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
      const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);

      if (typeof jsQR !== 'undefined') {
        const result = jsQR(imageData.data, canvas.width, canvas.height, {
          inversionAttempts: 'dontInvert'
        });
        if (result) {
          onScanSuccess(result.data);
          return;
        }
      }

      scanRafId = requestAnimationFrame(scan);
    }

    activeCleanup = () => {
      if (scanRafId) {
        cancelAnimationFrame(scanRafId);
        scanRafId = null;
      }
      if (scannerStream) {
        scannerStream.getTracks().forEach(t => t.stop());
        scannerStream = null;
      }
    };

    scanRafId = requestAnimationFrame(scan);
  }

  function onScanSuccess(text) {
    // stop camera but keep the backdrop
    if (scanRafId) {
      cancelAnimationFrame(scanRafId);
      scanRafId = null;
    }
    if (scannerStream) {
      scannerStream.getTracks().forEach(t => t.stop());
      scannerStream = null;
    }
    activeCleanup = null;

    // swap scanner content for result
    const modal = activeBackdrop.querySelector('.qrcb-modal');
    modal.className = 'qrcb-modal';

    const isUrl = /^https?:\/\/.+/i.test(text);
    const displayText = text.length > 2000 ? text.slice(0, 2000) + '\n…' : text;

    modal.innerHTML = `
      <button class="qrcb-close">✕</button>
      <div style="font-size:14px;color:#333;margin-bottom:12px;">扫描成功</div>
      <div class="qrcb-result-content">${escapeHTML(displayText)}</div>
      <button class="qrcb-btn" id="qrcb-copy-result">复制内容</button>
    `;

    modal.querySelector('.qrcb-close').addEventListener('click', closeActiveModal);
    modal.querySelector('#qrcb-copy-result').addEventListener('click', () => {
      copyText(text);
      const btn = modal.querySelector('#qrcb-copy-result');
      btn.textContent = '已复制';
      btn.style.background = '#4caf50';
    });

    // make URLs clickable
    if (isUrl) {
      const contentEl = modal.querySelector('.qrcb-result-content');
      contentEl.innerHTML = '<a href="' + escapeAttr(text) + '" target="_blank" rel="noopener">' + escapeHTML(text) + '</a>';
    }
  }

  function showScannerError(msg) {
    // close camera if active
    if (scanRafId) {
      cancelAnimationFrame(scanRafId);
      scanRafId = null;
    }
    if (scannerStream) {
      scannerStream.getTracks().forEach(t => t.stop());
      scannerStream = null;
    }
    activeCleanup = null;

    // swap content for error
    const modal = activeBackdrop.querySelector('.qrcb-modal');
    modal.className = 'qrcb-modal';

    modal.innerHTML = `
      <button class="qrcb-close">✕</button>
      <div style="font-size:36px;margin-bottom:8px;">⚠</div>
      <div class="qrcb-error">${msg}</div>
    `;

    modal.querySelector('.qrcb-close').addEventListener('click', closeActiveModal);
  }

  function openScannerPopup() {
    // close the backdrop we just created (getUserMedia failed)
    closeActiveModal();

    var w = 420;
    var h = 520;
    var left = (screen.width - w) / 2;
    var top = (screen.height - h) / 2;
    scannerPopup = window.open(
      SCANNER_HELPER_URL,
      'qrcb-scanner',
      'width=' + w + ',height=' + h + ',left=' + left + ',top=' + top + ',menubar=no,toolbar=no,status=no'
    );
    if (!scannerPopup) {
      showErrorModal('弹窗被浏览器拦截，请允许本站弹窗后重试。');
    }
  }

  window.addEventListener('message', function (e) {
    if (e.data && e.data.type === 'qrcb-scan-result') {
      if (scannerPopup) {
        scannerPopup.close();
        scannerPopup = null;
      }
      showScanResultModal(e.data.text);
    }
  });

  function showScanResultModal(text) {
    closeActiveModal();

    var isUrl = /^https?:\/\/.+/i.test(text);
    var displayText = text.length > 2000 ? text.slice(0, 2000) + '\n…' : text;

    activeBackdrop = document.createElement('div');
    activeBackdrop.className = 'qrcb-backdrop';
    document.body.appendChild(activeBackdrop);

    var modal = document.createElement('div');
    modal.className = 'qrcb-modal';
    modal.innerHTML = '<button class="qrcb-close">✕</button>' +
      '<div class="qrcb-result-icon">✅</div>' +
      '<div style="font-size:14px;color:#333;margin-bottom:12px;">扫描成功</div>' +
      '<div class="qrcb-result-content">' + (isUrl ? '<a href="' + escapeAttr(text) + '" target="_blank" rel="noopener">' + escapeHTML(displayText) + '</a>' : escapeHTML(displayText)) + '</div>' +
      '<button class="qrcb-btn" id="qrcb-copy-result">复制内容</button>';

    activeBackdrop.appendChild(modal);

    modal.querySelector('.qrcb-close').addEventListener('click', closeActiveModal);
    modal.querySelector('#qrcb-copy-result').addEventListener('click', function () {
      copyText(text);
      var btn = modal.querySelector('#qrcb-copy-result');
      btn.textContent = '已复制';
      btn.style.background = '#4caf50';
    });

    activeBackdrop.addEventListener('click', function (e) {
      if (e.target === activeBackdrop) closeActiveModal();
    });
  }

  function showErrorModal(msg) {
    closeActiveModal();

    activeBackdrop = document.createElement('div');
    activeBackdrop.className = 'qrcb-backdrop';
    document.body.appendChild(activeBackdrop);

    const modal = document.createElement('div');
    modal.className = 'qrcb-modal';
    modal.innerHTML = `
      <button class="qrcb-close">✕</button>
      <div style="font-size:36px;margin-bottom:8px;">⚠</div>
      <div class="qrcb-error">${msg}</div>
    `;
    activeBackdrop.appendChild(modal);

    modal.querySelector('.qrcb-close').addEventListener('click', closeActiveModal);
    activeBackdrop.addEventListener('click', e => {
      if (e.target === activeBackdrop) closeActiveModal();
    });
  }

  // ---- Utilities ----
  function copyText(text) {
    navigator.clipboard.writeText(text).catch(() => {
      const ta = document.createElement('textarea');
      ta.value = text;
      ta.style.position = 'fixed';
      ta.style.left = '-9999px';
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      document.body.removeChild(ta);
    });
  }

  function escapeHTML(str) {
    const div = document.createElement('div');
    div.appendChild(document.createTextNode(str));
    return div.innerHTML;
  }

  function escapeAttr(str) {
    return str.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  }

  // ---- Double-Ctrl detection ----
  let lastCtrlTime = 0;
  const DOUBLE_CTRL_THRESHOLD = 500;

  // ---- Events ----
  document.addEventListener('contextmenu', e => {
    const text = window.getSelection().toString().trim();
    if (text) {
      e.preventDefault();
      e.stopPropagation();
      showContextMenu(e.clientX, e.clientY, text);
    } else {
      hideContextMenu();
    }
  });

  document.addEventListener('click', e => {
    if (menuEl && !menuEl.contains(e.target)) {
      hideContextMenu();
    }
  });

  document.addEventListener('keydown', e => {
    if (e.key === 'Escape') {
      hideContextMenu();
      closeActiveModal();
      return;
    }

    if (e.key === 'Control' && !e.repeat) {
      const now = Date.now();
      if (now - lastCtrlTime <= DOUBLE_CTRL_THRESHOLD) {
        if (activeBackdrop) {
          closeActiveModal();
        } else {
          const text = window.getSelection().toString().trim();
          if (text) {
            hideContextMenu();
            showQRModal(text);
          } else {
            showScanner();
          }
        }
        lastCtrlTime = 0;
      } else {
        lastCtrlTime = now;
      }
    } else {
      lastCtrlTime = 0;
    }
  });

  // close menu on scroll
  window.addEventListener('scroll', hideContextMenu, { passive: true });
})();
