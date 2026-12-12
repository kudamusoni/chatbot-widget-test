(function () {
  var STORAGE_KEY = 'zivo-test-client-id';
  var DEFAULT_CLIENT_ID = '01a26079-945a-712e-8b16-47a3df904980';
  var PRESETS = [
    { client_id: DEFAULT_CLIENT_ID, name: 'Staging Acceptance' }
  ];
  var UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

  function validClientId(value) {
    return typeof value === 'string' && UUID.test(value.trim());
  }

  function nameFor(clientId) {
    for (var i = 0; i < PRESETS.length; i++) {
      if (PRESETS[i].client_id === clientId) return PRESETS[i].name;
    }
    return clientId;
  }

  function storedClientId() {
    try {
      var value = window.localStorage.getItem(STORAGE_KEY);
      return validClientId(value) ? value.trim() : null;
    } catch (error) {
      return null;
    }
  }

  function requestedClientId() {
    var params = new URLSearchParams(window.location.search);
    var value = params.get('client_id');
    if (!validClientId(value)) return null;
    var clientId = value.trim();
    try {
      window.localStorage.setItem(STORAGE_KEY, clientId);
    } catch (error) {
      // Storage may be unavailable in a restricted browser; the query still works for this page.
    }
    params.delete('client_id');
    var query = params.toString();
    window.history.replaceState({}, '', window.location.pathname + (query ? '?' + query : '') + window.location.hash);
    return clientId;
  }

  var selected = requestedClientId() || storedClientId() || DEFAULT_CLIENT_ID;

  function addBanner() {
    if (document.querySelector('[data-test-client-banner]')) return;
    var banner = document.createElement('aside');
    banner.setAttribute('data-test-client-banner', '');
    banner.style.cssText = 'display:flex;flex-wrap:wrap;gap:8px 16px;align-items:center;padding:8px 16px;background:#f1f4f8;color:#172033;font:14px system-ui,sans-serif';

    var label = document.createElement('span');
    label.textContent = 'Staging test · ';
    var name = document.createElement('strong');
    name.textContent = nameFor(selected);
    label.appendChild(name);
    banner.appendChild(label);

    var link = document.createElement('a');
    link.href = '/client.html';
    link.textContent = 'Change test client';
    banner.appendChild(link);

    document.body.insertBefore(banner, document.body.firstChild);
  }

  function loadWidget() {
    if (!document.getElementById('saleroom-app')) return;
    if (document.querySelector('script[data-test-client-widget]')) return;
    var script = document.createElement('script');
    script.src = 'https://dashboard-stage.zivo.one/widget/embed.js';
    script.defer = true;
    script.setAttribute('data-auto-init', '');
    script.setAttribute('data-client-id', selected);
    script.setAttribute('data-api-url', 'https://api-stage.zivo.one');
    script.setAttribute('data-widget-security-version', '1');
    script.setAttribute('data-test-client-widget', '');
    document.body.appendChild(script);
  }

  addBanner();
  loadWidget();
})();
