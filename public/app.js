const state = {
  locations: [],
  serverTypes: [],
  sshKeys: [],
  imagesByType: { system: null, snapshot: null },
  selected: {
    location: null,
    serverType: null,
    imageType: 'system',
    image: null,
    sshKeys: new Set(),
  },
};

const el = (id) => document.getElementById(id);

async function fetchJSON(url, options) {
  const res = await fetch(url, options);
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const message = data.error?.message || data.error || data.message || `Request failed (${res.status})`;
    throw new Error(message);
  }
  return data;
}

function setConnectionStatus(stateName, label) {
  const wrap = el('connectionStatus');
  wrap.innerHTML = `<span class="dot dot--${stateName}"></span><span>${label}</span>`;
}

/* ---------------- Locations ---------------- */

function renderLocations() {
  const grid = el('locationGrid');
  if (state.locations.length === 0) {
    grid.innerHTML = '<p class="empty-note">No locations available right now.</p>';
    return;
  }
  grid.dataset.state = 'ready';
  grid.innerHTML = '';
  state.locations.forEach((loc) => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'tile';
    btn.dataset.locationId = loc.id;
    btn.innerHTML = `
      <div class="tile__title">${loc.city}, ${loc.country}</div>
      <div class="tile__sub">${loc.name}</div>
    `;
    btn.addEventListener('click', () => selectLocation(loc));
    grid.appendChild(btn);
  });
}

function selectLocation(loc) {
  state.selected.location = loc;
  document.querySelectorAll('#locationGrid .tile').forEach((t) => {
    t.classList.toggle('is-selected', Number(t.dataset.locationId) === loc.id);
  });
  el('locationMeta').textContent = loc.description || '';
  renderServerTypes();
}

/* ---------------- Server types ---------------- */

function priceForLocation(serverType, locationName) {
  const entry = serverType.prices?.find((p) => p.location === locationName);
  if (!entry) return null;
  return Number(entry.price_monthly.gross).toFixed(2);
}

function renderServerTypes() {
  const list = el('serverTypeList');
  const meta = el('serverTypeMeta');
  const loc = state.selected.location;

  if (!loc) {
    list.dataset.state = 'empty';
    list.innerHTML = '<p class="empty-note">Select a location to see available plans.</p>';
    meta.textContent = 'Choose a location first';
    return;
  }

  const available = state.serverTypes.filter((st) =>
    st.prices?.some((p) => p.location === loc.name)
  );

  if (available.length === 0) {
    list.dataset.state = 'empty';
    list.innerHTML = '<p class="empty-note">No server types found for this location.</p>';
    meta.textContent = '';
    return;
  }

  meta.textContent = `${available.length} available in ${loc.city}`;
  list.dataset.state = 'ready';
  list.innerHTML = '';

  available
    .sort((a, b) => Number(priceForLocation(a, loc.name)) - Number(priceForLocation(b, loc.name)))
    .forEach((st) => {
      const price = priceForLocation(st, loc.name);
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'type-card';
      btn.dataset.typeId = st.id;
      btn.innerHTML = `
        <div class="type-card__left">
          <div class="type-card__name">${st.name}</div>
          <div class="type-card__specs">${st.cores} vCPU · ${st.memory} GB RAM · ${st.disk} GB disk</div>
        </div>
        <div class="type-card__price">€${price}<span> /mo</span></div>
      `;
      btn.addEventListener('click', () => selectServerType(st));
      list.appendChild(btn);
    });
}

function selectServerType(st) {
  state.selected.serverType = st;
  document.querySelectorAll('#serverTypeList .type-card').forEach((c) => {
    c.classList.toggle('is-selected', c.dataset.typeId === String(st.id));
  });
  updatePriceSummary();
}

function updatePriceSummary() {
  const { serverType, location } = state.selected;
  const wrap = el('priceSummary');
  if (!serverType || !location) {
    wrap.hidden = true;
    return;
  }
  const price = priceForLocation(serverType, location.name);
  el('priceValue').textContent = `€${price}`;
  wrap.hidden = false;
}

/* ---------------- Images ---------------- */

async function loadImages(type) {
  const select = el('imageSelect');
  if (state.imagesByType[type]) {
    renderImageOptions(type);
    return;
  }
  select.innerHTML = '<option value="" disabled selected>Loading images…</option>';
  try {
    const images = await fetchJSON(`/api/images?type=${type}`);
    state.imagesByType[type] = images;
    renderImageOptions(type);
  } catch (err) {
    select.innerHTML = `<option value="" disabled selected>Couldn't load images</option>`;
  }
}

function renderImageOptions(type) {
  const select = el('imageSelect');
  const images = state.imagesByType[type] || [];

  if (images.length === 0) {
    const message = type === 'snapshot' ? 'No snapshots found in your account' : 'No images found';
    select.innerHTML = `<option value="" disabled selected>${message}</option>`;
    state.selected.image = null;
    return;
  }

  select.innerHTML = '<option value="" disabled selected>Choose an image…</option>';
  images.forEach((img) => {
    const opt = document.createElement('option');
    opt.value = img.id;
    opt.textContent =
      type === 'snapshot'
        ? `${img.description || 'Snapshot'} — ${new Date(img.created).toLocaleDateString()} (${img.disk_size} GB)`
        : `${img.name || img.description}`;
    select.appendChild(opt);
  });
}

function setupImageControls() {
  document.querySelectorAll('.segmented__btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('.segmented__btn').forEach((b) => {
        b.classList.toggle('is-active', b === btn);
        b.setAttribute('aria-selected', b === btn ? 'true' : 'false');
      });
      state.selected.imageType = btn.dataset.imageType;
      state.selected.image = null;
      loadImages(btn.dataset.imageType);
    });
  });

  el('imageSelect').addEventListener('change', (e) => {
    state.selected.image = e.target.value;
  });
}

/* ---------------- SSH keys ---------------- */

function renderSSHKeys() {
  const list = el('sshKeyList');
  if (state.sshKeys.length === 0) {
    list.dataset.state = 'empty';
    list.innerHTML = '<p class="empty-note">No SSH keys found in your Hetzner account.</p>';
    el('sshKeyMeta').textContent = '';
    return;
  }
  list.dataset.state = 'ready';
  list.innerHTML = '';
  el('sshKeyMeta').textContent = `${state.sshKeys.length} on file`;

  state.sshKeys.forEach((key) => {
    const row = document.createElement('label');
    row.className = 'key-row';
    row.innerHTML = `
      <input type="checkbox" value="${key.id}" />
      <span class="key-row__name">${key.name}</span>
      <span class="key-row__fingerprint">${key.fingerprint}</span>
    `;
    const checkbox = row.querySelector('input');
    checkbox.addEventListener('change', () => {
      row.classList.toggle('is-checked', checkbox.checked);
      if (checkbox.checked) state.selected.sshKeys.add(key.id);
      else state.selected.sshKeys.delete(key.id);
    });
    list.appendChild(row);
  });
}

/* ---------------- Result panel ---------------- */

function renderResult(kind, payload) {
  const panel = el('resultPanel');
  panel.hidden = false;
  panel.className = `result result--${kind}`;

  if (kind === 'success') {
    const { server } = payload;
    const ip = server?.public_net?.ipv4?.ip || 'assigning…';
    panel.innerHTML = `
      <h3>Server created</h3>
      <dl>
        <dt>Name</dt><dd>${server.name}</dd>
        <dt>Status</dt><dd>${server.status}</dd>
        <dt>IPv4</dt><dd>${ip}</dd>
        <dt>Server ID</dt><dd>${server.id}</dd>
      </dl>
      ${payload.root_password ? `<p class="hint" style="margin-top:14px">Root password (shown once): <strong>${payload.root_password}</strong></p>` : ''}
    `;
  } else {
    panel.innerHTML = `<h3>Couldn't create the server</h3><p class="hint">${payload}</p>`;
  }
  panel.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
}

/* ---------------- Form submit ---------------- */

function setupForm() {
  el('createForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    const { serverType, location, image } = state.selected;
    const name = el('serverName').value.trim();

    if (!name || !serverType || !location || !image) {
      renderResult('error', 'Fill in a name, location, server type, and image before creating the server.');
      return;
    }

    const btn = el('submitBtn');
    btn.disabled = true;
    el('submitLabel').textContent = 'Creating…';

    try {
      const data = await fetchJSON('/api/servers', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name,
          server_type: serverType.id,
          location: location.name,
          image,
          ssh_keys: Array.from(state.selected.sshKeys),
        }),
      });
      renderResult('success', data);
    } catch (err) {
      renderResult('error', err.message);
    } finally {
      btn.disabled = false;
      el('submitLabel').textContent = 'Create server';
    }
  });
}

/* ---------------- Init ---------------- */

async function init() {
  setupImageControls();
  setupForm();

  try {
    const [locations, serverTypes, sshKeys] = await Promise.all([
      fetchJSON('/api/locations'),
      fetchJSON('/api/server-types'),
      fetchJSON('/api/ssh-keys'),
    ]);

    state.locations = locations;
    state.serverTypes = serverTypes;
    state.sshKeys = sshKeys;

    renderLocations();
    renderSSHKeys();
    await loadImages('system');

    setConnectionStatus('ok', 'Connected');
  } catch (err) {
    setConnectionStatus('error', err.message);
    el('locationGrid').innerHTML = `<p class="empty-note">Couldn't load locations: ${err.message}</p>`;
  }
}

init();
