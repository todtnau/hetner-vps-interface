import express from 'express';
import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

const HETZNER_API = 'https://api.hetzner.cloud/v1';
const TOKEN = process.env.HETZNER_API_TOKEN;

function hetznerFetch(endpoint, options = {}) {
  return fetch(`${HETZNER_API}${endpoint}`, {
    ...options,
    headers: {
      Authorization: `Bearer ${TOKEN}`,
      'Content-Type': 'application/json',
      ...(options.headers || {}),
    },
  });
}

// Block all /api routes with a clear error if no token is configured,
// instead of failing confusingly later.
app.use('/api', (req, res, next) => {
  if (!TOKEN) {
    return res.status(500).json({
      error: 'HETZNER_API_TOKEN is not configured. Set it in the environment and restart the app.',
    });
  }
  next();
});

app.get('/api/locations', async (req, res) => {
  try {
    const r = await hetznerFetch('/locations');
    const data = await r.json();
    if (!r.ok) return res.status(r.status).json(data);
    res.json(data.locations);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.get('/api/server-types', async (req, res) => {
  try {
    const r = await hetznerFetch('/server_types?per_page=50');
    const data = await r.json();
    if (!r.ok) return res.status(r.status).json(data);
    res.json(data.server_types);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.get('/api/ssh-keys', async (req, res) => {
  try {
    const r = await hetznerFetch('/ssh_keys?per_page=50');
    const data = await r.json();
    if (!r.ok) return res.status(r.status).json(data);
    res.json(data.ssh_keys);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// type=system -> standard OS images, type=snapshot -> user snapshots
app.get('/api/images', async (req, res) => {
  const type = req.query.type === 'snapshot' ? 'snapshot' : 'system';
  try {
    const r = await hetznerFetch(
      `/images?type=${type}&status=available&per_page=50&sort=created:desc`
    );
    const data = await r.json();
    if (!r.ok) return res.status(r.status).json(data);
    res.json(data.images);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/servers', async (req, res) => {
  const { name, server_type, location, image, ssh_keys } = req.body;
  if (!name || !server_type || !location || !image) {
    return res
      .status(400)
      .json({ error: 'name, server_type, location, and image are all required.' });
  }
  try {
    const r = await hetznerFetch('/servers', {
      method: 'POST',
      body: JSON.stringify({
        name,
        server_type,
        location,
        image,
        ssh_keys: Array.isArray(ssh_keys) ? ssh_keys : [],
        start_after_create: true,
      }),
    });
    const data = await r.json();
    if (!r.ok) return res.status(r.status).json(data);
    res.json(data);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.get('/api/health', (req, res) => res.json({ ok: true }));

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => console.log(`Hetzner VPS manager listening on port ${PORT}`));
