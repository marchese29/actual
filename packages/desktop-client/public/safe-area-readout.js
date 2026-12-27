// TEMPORARY (marchese fork): shows what a touch screen reports for its safe
// areas. Tap to hide. Remove once the outer-screen layout is settled. A file
// rather than an inline script, because the server's CSP forbids inline ones.
(function () {
  if (!window.matchMedia('(pointer: coarse)').matches) return;
  var probe = document.createElement('div');
  probe.style.cssText =
    'position:fixed;visibility:hidden;pointer-events:none;top:0;left:0;' +
    'padding:env(safe-area-inset-top) env(safe-area-inset-right) env(safe-area-inset-bottom) env(safe-area-inset-left)';
  var badge = document.createElement('div');
  badge.style.cssText =
    'position:fixed;z-index:2147483647;left:50%;top:50%;transform:translate(-50%,-50%);' +
    'background:rgba(0,0,0,.85);color:#0f0;font:12px/1.4 monospace;padding:8px 10px;' +
    'border-radius:6px;white-space:pre;pointer-events:auto';
  badge.id = 'safe-area-readout';
  badge.onclick = function () {
    badge.remove();
    probe.remove();
  };
  function update() {
    var s = getComputedStyle(probe);
    var vv = window.visualViewport;
    badge.textContent =
      'safe top ' + s.paddingTop + ' right ' + s.paddingRight +
      '\nsafe bottom ' + s.paddingBottom + ' left ' + s.paddingLeft +
      '\ninner ' + innerWidth + 'x' + innerHeight +
      (vv
        ? '  vv ' + Math.round(vv.width) + 'x' + Math.round(vv.height) + ' @' + Math.round(vv.offsetTop)
        : '') +
      '\nscreen ' + screen.width + 'x' + screen.height + '  dpr ' + devicePixelRatio +
      '\nstandalone ' + (matchMedia('(display-mode: standalone)').matches || !!navigator.standalone) +
      '  orient ' + (screen.orientation ? screen.orientation.type : window.orientation) +
      '\n(tap to hide)';
  }
  document.body.appendChild(probe);
  document.body.appendChild(badge);
  update();
  window.addEventListener('resize', function () {
    setTimeout(update, 300);
  });
})();
