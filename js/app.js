/* ═══════════════════════════════════════════════════════════════════
   Deborah Lynn Designs — Dashboard App
   Vanilla JS, no frameworks, localStorage for leads
═══════════════════════════════════════════════════════════════════ */

const WP_API = 'https://deborahrucci.decoratingden.com/wp-json/wp/v2/posts?per_page=10&_embed';
const WP_AUTH = btoa('deborahrucci:4oZt 7rut uKxE C8iE DhVx SKyk');
const LEADS_KEY = 'decden_leads_v1';

/* ── Navigation ──────────────────────────────────────────────────── */
const navBtns  = document.querySelectorAll('.nav-btn');
const sections = document.querySelectorAll('.section');

function showSection(id) {
  sections.forEach(s => s.classList.toggle('active', s.id === id));
  navBtns.forEach(b => b.classList.toggle('active', b.dataset.section === id));
  if (id === 'blog' && !window._blogLoaded) loadBlog();
}

navBtns.forEach(btn => {
  btn.addEventListener('click', () => showSection(btn.dataset.section));
});

/* ── Toast ───────────────────────────────────────────────────────── */
function toast(msg, ms = 2800) {
  const c = document.getElementById('toasts');
  const el = document.createElement('div');
  el.className = 'toast';
  el.textContent = msg;
  c.appendChild(el);
  setTimeout(() => el.remove(), ms);
}

/* ════════════════════════════════════════════════════════════════════
   BLOG PIPELINE
════════════════════════════════════════════════════════════════════ */
async function loadBlog() {
  window._blogLoaded = true;
  const container = document.getElementById('pipeline-content');

  container.innerHTML = `
    <div class="pipeline-loading">
      <div class="spinner"></div>
      <span>Fetching posts…</span>
    </div>`;

  let posts = [];

  try {
    // Fetch published (public)
    const pubRes = await fetch(WP_API);
    if (pubRes.ok) {
      posts = await pubRes.json();
    }
  } catch (e) {
    // Network error
  }

  // Try fetching drafts with auth
  let drafts = [];
  try {
    const draftRes = await fetch(
      'https://deborahrucci.decoratingden.com/wp-json/wp/v2/posts?per_page=20&status=draft&_embed',
      { headers: { 'Authorization': `Basic ${WP_AUTH}` } }
    );
    if (draftRes.ok) {
      drafts = await draftRes.json();
    }
  } catch (e) { /* ignore */ }

  // Combine & deduplicate
  const seen = new Set();
  const allPosts = [...posts, ...drafts].filter(p => {
    if (seen.has(p.id)) return false;
    seen.add(p.id);
    return true;
  });

  if (allPosts.length === 0) {
    container.innerHTML = `
      <div class="error-msg">
        Could not reach the WordPress API. Check your network or CORS settings.
      </div>`;
    return;
  }

  const published = allPosts.filter(p => p.status === 'publish');
  const draftList = allPosts.filter(p => p.status === 'draft');

  // "Ideas" are drafts with no content yet or a special tag (we use draft with very short content)
  const ideas     = draftList.filter(p => stripHtml(p.content.rendered).length < 200);
  const realDrafts = draftList.filter(p => stripHtml(p.content.rendered).length >= 200);

  // Update stats
  document.getElementById('stat-published').textContent = published.length;
  document.getElementById('stat-drafts').textContent    = realDrafts.length;
  document.getElementById('stat-ideas').textContent     = ideas.length;

  container.innerHTML = `
    <div class="pipeline-cols">
      ${buildCol('Published', 'published', published)}
      ${buildCol('Draft', 'draft', realDrafts)}
      ${buildCol('Idea', 'idea', ideas)}
    </div>`;
}

function buildCol(label, cls, posts) {
  return `
    <div class="pipeline-col">
      <div class="col-header">
        <span class="col-dot ${cls}"></span>
        <span class="col-label">${label}</span>
        <span class="col-count">${posts.length}</span>
      </div>
      <div class="post-list">
        ${posts.length === 0 ? emptyState(cls) : posts.map(postCard).join('')}
      </div>
    </div>`;
}

function postCard(post) {
  const title   = post.title.rendered;
  const date    = fmtDate(post.date);
  const excerpt = stripHtml(post.excerpt.rendered).slice(0, 120);
  const url     = post.link;
  const thumb   = post._embedded?.['wp:featuredmedia']?.[0]?.source_url;

  return `
    <div class="post-card" onclick="window.open('${url}','_blank')">
      ${thumb ? `<img src="${escAttr(thumb)}" alt="" class="post-thumb" loading="lazy">` : ''}
      <div class="post-title">${title}</div>
      <div class="post-meta">
        <span>${date}</span>
      </div>
      ${excerpt ? `<div class="post-excerpt">${excerpt}…</div>` : ''}
      <a href="${escAttr(url)}" class="post-link" onclick="event.stopPropagation()" target="_blank" rel="noopener">View post ↗</a>
    </div>`;
}

function emptyState(type) {
  const msgs = {
    published: { icon: '✦', text: 'Nothing published yet — the stage is empty.' },
    draft:     { icon: '◇', text: 'No drafts in progress.' },
    idea:      { icon: '○', text: 'Inspiration is on its way.' }
  };
  const { icon, text } = msgs[type] || { icon: '·', text: 'Nothing here yet.' };
  return `
    <div class="empty-state">
      <div class="empty-state-icon">${icon}</div>
      <div class="empty-state-text">${text}</div>
    </div>`;
}

/* ════════════════════════════════════════════════════════════════════
   LEADS
════════════════════════════════════════════════════════════════════ */
let leads = JSON.parse(localStorage.getItem(LEADS_KEY) || '[]');

function saveLeads() {
  localStorage.setItem(LEADS_KEY, JSON.stringify(leads));
}

function renderLeads() {
  const grid = document.getElementById('leads-grid');

  // Stats
  document.getElementById('stat-leads-total').textContent    = leads.length;
  document.getElementById('stat-leads-new').textContent      = leads.filter(l => l.status === 'new').length;
  document.getElementById('stat-leads-booked').textContent   = leads.filter(l => l.status === 'consult-booked').length;
  document.getElementById('stat-leads-closed').textContent   = leads.filter(l => l.status === 'closed').length;

  if (leads.length === 0) {
    grid.innerHTML = `
      <div style="grid-column:1/-1; text-align:center; padding:3rem 0; color:var(--mid);">
        <div style="font-size:2rem; opacity:.3; margin-bottom:.75rem;">◇</div>
        <div style="font-family:var(--font-display);font-style:italic;font-size:1.1rem;opacity:.7;">
          No inquiries tracked yet — add your first lead.
        </div>
      </div>`;
    return;
  }

  grid.innerHTML = leads.map((lead, idx) => `
    <div class="lead-card" data-status="${esc(lead.status)}">
      <div class="lead-name">${esc(lead.name)}</div>
      <div class="lead-contact">${esc(lead.contact)}</div>
      <div class="lead-meta">
        <span class="badge badge-source">${esc(lead.source)}</span>
        <span class="badge badge-status">${formatStatus(lead.status)}</span>
      </div>
      ${lead.notes ? `<div class="lead-notes">${esc(lead.notes)}</div>` : ''}
      <div class="lead-footer">
        <span class="lead-date">${fmtDate(lead.date)}</span>
        <div class="lead-actions">
          <select class="status-select" data-idx="${idx}" title="Update status">
            ${['new','contacted','consult-booked','closed'].map(s =>
              `<option value="${s}"${lead.status===s?' selected':''}>${formatStatus(s)}</option>`
            ).join('')}
          </select>
          <button class="icon-btn" data-delete="${idx}" title="Delete">✕</button>
        </div>
      </div>
    </div>`).join('');

  // Status change
  grid.querySelectorAll('.status-select').forEach(sel => {
    sel.addEventListener('change', e => {
      leads[+e.target.dataset.idx].status = e.target.value;
      saveLeads(); renderLeads();
      toast('Status updated');
    });
  });

  // Delete
  grid.querySelectorAll('[data-delete]').forEach(btn => {
    btn.addEventListener('click', e => {
      const idx = +e.currentTarget.dataset.delete;
      if (!confirm(`Remove ${leads[idx].name}?`)) return;
      leads.splice(idx, 1);
      saveLeads(); renderLeads();
      toast('Lead removed');
    });
  });
}

/* Lead modal */
const modal = document.getElementById('lead-modal');
const form  = document.getElementById('lead-form');

document.getElementById('add-lead-btn').addEventListener('click', () => {
  form.reset();
  modal.classList.add('open');
});

document.getElementById('modal-close').addEventListener('click', closeModal);
modal.addEventListener('click', e => { if (e.target === modal) closeModal(); });

function closeModal() { modal.classList.remove('open'); }

form.addEventListener('submit', e => {
  e.preventDefault();
  const fd = new FormData(form);
  leads.unshift({
    id:      Date.now().toString(36),
    name:    fd.get('name').trim(),
    contact: fd.get('contact').trim(),
    source:  fd.get('source'),
    date:    fd.get('date') || new Date().toISOString().split('T')[0],
    status:  fd.get('status'),
    notes:   fd.get('notes').trim()
  });
  saveLeads(); renderLeads();
  closeModal();
  toast('Lead added ✓');
});

/* ════════════════════════════════════════════════════════════════════
   AGENTS
════════════════════════════════════════════════════════════════════ */
const AGENTS = [
  { icon: '✍️', name: 'Blogger',   role: 'Content & Blog Writing',   tasks: 'Drafting posts, SEO copy' },
  { icon: '📣', name: 'Marketing', role: 'Brand & Campaign Strategy', tasks: 'Email campaigns, promotions' },
  { icon: '📱', name: 'Social',    role: 'Social Media Management',   tasks: 'Instagram, Pinterest, posts' },
  { icon: '🤝', name: 'Client',    role: 'Client Relations',          tasks: 'Inquiry follow-ups, proposals' },
  { icon: '🛍️', name: 'Shopping',  role: 'Product Sourcing',          tasks: 'Furniture, décor procurement' }
];

function renderAgents() {
  document.getElementById('agents-grid').innerHTML = AGENTS.map(a => `
    <div class="agent-card">
      <span class="agent-icon">${a.icon}</span>
      <div class="agent-name">${a.name}</div>
      <div class="agent-role">${a.role}</div>
      <div class="agent-stat">
        <span class="stat-label">Last active</span>
        <span class="stat-val">—</span>
      </div>
      <div class="agent-stat">
        <span class="stat-label">Current task</span>
        <span class="stat-val">—</span>
      </div>
      <div class="agent-stat">
        <span class="stat-label">Speciality</span>
        <span class="stat-val">${a.tasks}</span>
      </div>
      <div class="agent-status-pill">
        <span class="status-dot"></span>
        Awaiting connection
      </div>
    </div>`).join('');
}

/* ════════════════════════════════════════════════════════════════════
   HELPERS
════════════════════════════════════════════════════════════════════ */
function stripHtml(html) {
  const d = document.createElement('div');
  d.innerHTML = html;
  return d.textContent || '';
}

function fmtDate(dateStr) {
  if (!dateStr) return '';
  const d = new Date(dateStr);
  return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
}

function esc(str = '') {
  return String(str)
    .replace(/&/g,'&amp;')
    .replace(/</g,'&lt;')
    .replace(/>/g,'&gt;')
    .replace(/"/g,'&quot;');
}

function escAttr(str = '') {
  return String(str).replace(/"/g, '&quot;').replace(/'/g, '&#x27;');
}

function formatStatus(s) {
  const map = {
    'new':            'New',
    'contacted':      'Contacted',
    'consult-booked': 'Consult Booked',
    'closed':         'Closed'
  };
  return map[s] || s;
}

/* ════════════════════════════════════════════════════════════════════
   INIT
════════════════════════════════════════════════════════════════════ */
renderAgents();
renderLeads();
showSection('blog');
