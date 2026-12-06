// 1. Subtle 3D Particle Glow Background (Three.js)
function init3DBackground() {
  const canvas = document.getElementById('bg-3d-canvas');
  if (!canvas || typeof THREE === 'undefined') return;

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(60, window.innerWidth / window.innerHeight, 0.1, 1000);
  camera.position.z = 5;

  const renderer = new THREE.WebGLRenderer({ canvas: canvas, alpha: true, antialias: true });
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));

  const orbGeo = new THREE.IcosahedronGeometry(1.5, 2);
  const orbMat = new THREE.MeshBasicMaterial({
    color: 0xa855f7,
    wireframe: true,
    transparent: true,
    opacity: 0.18
  });
  const aiOrb = new THREE.Mesh(orbGeo, orbMat);
  aiOrb.position.set(0.8, 0.6, 0);
  scene.add(aiOrb);

  const particlesGeo = new THREE.BufferGeometry();
  const count = 140;
  const positions = new Float32Array(count * 3);
  for (let i = 0; i < count * 3; i++) {
    positions[i] = (Math.random() - 0.5) * 10;
  }
  particlesGeo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  const particlesMat = new THREE.PointsMaterial({
    color: 0xf4a28c,
    size: 0.045,
    transparent: true,
    opacity: 0.55
  });
  const particles = new THREE.Points(particlesGeo, particlesMat);
  scene.add(particles);

  let targetX = 0.8;
  let targetY = 0.6;
  window.addEventListener('pointermove', (e) => {
    targetX = 0.8 + (e.clientX / window.innerWidth - 0.5) * 0.6;
    targetY = 0.6 - (e.clientY / window.innerHeight - 0.5) * 0.6;
  });

  function animate() {
    requestAnimationFrame(animate);
    aiOrb.rotation.y += 0.0025;
    aiOrb.rotation.x += 0.001;
    particles.rotation.y += 0.0006;

    aiOrb.position.x += (targetX - aiOrb.position.x) * 0.05;
    aiOrb.position.y += (targetY - aiOrb.position.y) * 0.05;

    renderer.render(scene, camera);
  }
  animate();

  window.addEventListener('resize', () => {
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight);
  });
}

// 2. API Key Management (Supports AIza... and AQ... keys)
function getGeminiKey() {
  return localStorage.getItem('lifepix_gemini_key') || '';
}

function saveGeminiKey() {
  const keyInput = document.getElementById('gemini-key-input');
  const statusMsg = document.getElementById('note-status');
  const val = keyInput ? keyInput.value.trim() : '';

  if (!val || val.length < 20) {
    if (statusMsg) statusMsg.textContent = '⚠️ Valid Gemini API Key paste karein.';
    return;
  }

  localStorage.setItem('lifepix_gemini_key', val);
  keyInput.value = '';
  if (statusMsg) statusMsg.textContent = '✅ API Key device mein securely save ho gayi!';
  switchTab('notes');
}

function clearGeminiKey() {
  localStorage.removeItem('lifepix_gemini_key');
  switchTab('notes');
}

// 3. Smart Gemini Caller with Automatic Model Fallback
async function callGeminiWithFallback(apiKey, prompt) {
  const models = [
    'gemini-3.5-flash-lite',
    'gemini-2.5-flash-lite',
    'gemini-3-flash-preview'
  ];

  let lastError = 'AI request failed';

  for (const model of models) {
    try {
      const response = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(apiKey)}`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            contents: [{ parts: [{ text: prompt }] }]
          })
        }
      );

      const data = await response.json();

      if (response.ok) {
        const text = data?.candidates?.[0]?.content?.parts?.[0]?.text;
        if (text) return text;
      } else {
        lastError = data?.error?.message || `HTTP ${response.status}`;
      }
    } catch (e) {
      lastError = e.message;
    }
  }

  throw new Error(lastError);
}

// 4. AI Notes & Study Handler
async function runAINotesHelper(mode) {
  const apiKey = getGeminiKey();
  const titleInput = document.getElementById('note-title');
  const contentInput = document.getElementById('note-content');
  const statusMsg = document.getElementById('note-status');
  const aiOutputBox = document.getElementById('ai-output-box');

  if (!apiKey) {
    if (statusMsg) statusMsg.textContent = '⚠️ Pehle upar apni Gemini API Key save karein!';
    return;
  }

  const title = titleInput ? titleInput.value.trim() : '';
  const content = contentInput ? contentInput.value.trim() : '';
  const userText = content && title ? `Topic: ${title}\nDetails: ${content}` : (content || title);

  if (!userText) {
    if (statusMsg) statusMsg.textContent = '⚠️ Pehle koi topic ya note likhein.';
    return;
  }

  const prompt = mode === 'summary'
    ? `Summarize the following notes into clear, easy-to-remember bullet points in simple Hinglish (avoid markdown symbols like ** or ##):\n\n${userText}`
    : `Explain this study topic clearly with simple examples in easy Hinglish (avoid markdown symbols like ** or ##):\n\n${userText}`;

  if (statusMsg) statusMsg.textContent = '⏳ AI jawab taiyar kar raha hai...';
  if (aiOutputBox) {
    aiOutputBox.style.display = 'block';
    aiOutputBox.innerHTML = '<p style="font-size:0.82rem; color:#f4a28c;">✨ Generating AI response...</p>';
  }

  try {
    const aiText = await callGeminiWithFallback(apiKey, prompt);
    if (statusMsg) statusMsg.textContent = '✅ AI response ready!';

    if (aiOutputBox) {
      aiOutputBox.innerHTML = `
        <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:8px;">
          <strong style="font-size:0.85rem; color:#4ade80;">✨ AI Output</strong>
          <button onclick="applyAIResultToNote()" style="background:rgba(139,92,246,0.35); border:1px solid rgba(255,255,255,0.2); color:#fff; padding:4px 10px; border-radius:10px; font-size:0.72rem; cursor:pointer;">+ Note mein daalein</button>
        </div>
        <div id="ai-generated-text" style="font-size:0.82rem; line-height:1.55; color:#fff; white-space:pre-wrap;">${aiText}</div>
      `;
    }
  } catch (err) {
    if (statusMsg) statusMsg.textContent = '❌ Error: ' + err.message;
    if (aiOutputBox) aiOutputBox.style.display = 'none';
  }
}

function applyAIResultToNote() {
  const aiTextEl = document.getElementById('ai-generated-text');
  const contentInput = document.getElementById('note-content');
  const titleInput = document.getElementById('note-title');
  if (!aiTextEl || !contentInput) return;

  if (!titleInput.value.trim()) {
    titleInput.value = 'AI Study Note';
  }
  contentInput.value = contentInput.value.trim()
    ? contentInput.value.trim() + '\n\n--- AI Output ---\n' + aiTextEl.textContent
    : aiTextEl.textContent;
}

// 5. Local Notes Storage + PDF Download (Phone Storage)
function getSavedNotes() {
  try {
    return JSON.parse(localStorage.getItem('lifepix_notes') || '[]');
  } catch (e) {
    return [];
  }
}

function saveNewNote() {
  const titleInput = document.getElementById('note-title');
  const contentInput = document.getElementById('note-content');
  const statusMsg = document.getElementById('note-status');

  const title = titleInput ? titleInput.value.trim() : '';
  const content = contentInput ? contentInput.value.trim() : '';

  if (!title || !content) {
    if (statusMsg) statusMsg.textContent = '⚠️ Title aur Note dono likhein.';
    return;
  }

  const notes = getSavedNotes();
  notes.unshift({
    id: Date.now(),
    title: title,
    content: content,
    date: new Date().toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })
  });

  localStorage.setItem('lifepix_notes', JSON.stringify(notes));
  titleInput.value = '';
  contentInput.value = '';
  if (statusMsg) statusMsg.textContent = '✅ Note save ho gaya!';
  renderNotesList();
}

function downloadNoteAsPDF(id) {
  const note = getSavedNotes().find((n) => n.id === id);
  if (!note) return;

  if (!window.jspdf || !window.jspdf.jsPDF) {
    alert('PDF tool load ho raha hai, 2 second baad dobara try karein.');
    return;
  }

  const { jsPDF } = window.jspdf;
  const doc = new jsPDF();

  doc.setFontSize(16);
  doc.text(note.title, 15, 20);

  doc.setFontSize(10);
  doc.setTextColor(120);
  doc.text(`LIFEPIX-AI Note • ${note.date}`, 15, 28);

  doc.setFontSize(11);
  doc.setTextColor(20);
  const lines = doc.splitTextToSize(note.content, 180);
  let y = 40;

  lines.forEach((line) => {
    if (y > 280) {
      doc.addPage();
      y = 20;
    }
    doc.text(line, 15, y);
    y += 7;
  });

  const safeName = note.title.replace(/[^a-z0-9]/gi, '_').toLowerCase() || 'lifepix_note';
  doc.save(`${safeName}.pdf`);
}

function deleteNote(id) {
  const updated = getSavedNotes().filter((n) => n.id !== id);
  localStorage.setItem('lifepix_notes', JSON.stringify(updated));
  renderNotesList();
}

function renderNotesList() {
  const listEl = document.getElementById('notes-list-container');
  if (!listEl) return;

  const notes = getSavedNotes();
  if (notes.length === 0) {
    listEl.innerHTML = '<p style="font-size:0.8rem; color:rgba(255,255,255,0.55); padding:8px 0;">Abhi koi note save nahi hai. Upar apna pehla note likhein!</p>';
    return;
  }

  listEl.innerHTML = notes.map((note) => `
    <div class="list-item" style="flex-direction:column; align-items:flex-start; gap:8px;">
      <div style="display:flex; justify-content:space-between; width:100%; align-items:center; gap:6px;">
        <h5 style="font-size:0.92rem;">📝 ${note.title}</h5>
        <div style="display:flex; align-items:center; gap:6px; flex-shrink:0;">
          <button onclick="downloadNoteAsPDF(${note.id})" style="background:rgba(56,189,248,0.22); border:1px solid rgba(56,189,248,0.4); color:#7dd3fc; padding:4px 8px; border-radius:8px; font-size:0.7rem; cursor:pointer;">📄 PDF</button>
          <button onclick="deleteNote(${note.id})" style="background:rgba(239,68,68,0.2); border:none; color:#fca5a5; padding:4px 8px; border-radius:8px; font-size:0.7rem; cursor:pointer;">Delete</button>
        </div>
      </div>
      <p style="font-size:0.8rem; color:rgba(255,255,255,0.75); line-height:1.4; white-space:pre-wrap;">${note.content}</p>
    </div>
  `).join('');
}

// 6. Screens Data
const homeHTML = `
  <div class="hero-title-row">
    <h1>Your AI Creative<br>Journey Starts Up</h1>
    <button class="circle-icon-btn search-btn" onclick="switchTab('notes')">🔍</button>
  </div>

  <div class="quick-pills">
    <button class="pill-btn" onclick="switchTab('notes')">📝 AI Notes (Live)</button>
    <button class="pill-btn" onclick="switchTab('video')">🎬 Generate Video</button>
    <button class="pill-btn" onclick="switchTab('image')">🖼️ Generate Image</button>
    <button class="pill-btn" onclick="switchTab('voice')">🎙️ AI Voice</button>
  </div>

  <div class="section-header">
    <h3>Start Creating</h3>
    <span class="beta-tag">Phase 2 AI Live</span>
  </div>

  <div class="featured-card" onclick="switchTab('video')">
    <div class="featured-top">
      <span class="glass-icon">🎬</span>
      <span class="arrow-circle">↗</span>
    </div>
    <div class="wave-visual"></div>
    <div class="featured-text">
      <h4>AI Video Studio (~15s)</h4>
      <p>Text-to-Video & Photo-to-Video (UI Preview)</p>
    </div>
  </div>

  <div class="studio-grid">
    <div class="studio-card" onclick="switchTab('image')">
      <div class="card-top">
        <span class="glass-icon">🖼️</span>
        <span class="arrow-circle">↗</span>
      </div>
      <h4>Image Studio</h4>
      <p>UI Preview • Phase 3</p>
    </div>

    <div class="studio-card active-next" onclick="switchTab('notes')">
      <div class="card-top">
        <span class="glass-icon">📝</span>
        <span class="arrow-circle">↗</span>
      </div>
      <h4>AI Notes & Study</h4>
      <p>AI + PDF Save • Tap to Open</p>
    </div>
  </div>

  <div class="section-header">
    <h3>More AI Tools</h3>
    <span class="see-all" onclick="switchTab('creations')">Saved</span>
  </div>

  <div class="recent-list">
    <div class="list-item" onclick="switchTab('voice')">
      <div class="list-left">
        <span class="list-icon purple">🎙️</span>
        <div>
          <h5>AI Voice & Vision</h5>
          <p>Voice assistant & photo analysis (Preview)</p>
        </div>
      </div>
      <span class="arrow-circle">↗</span>
    </div>

    <div class="list-item" onclick="switchTab('docs')">
      <div class="list-left">
        <span class="list-icon blue">📄</span>
        <div>
          <h5>Documents & Assistant</h5>
          <p>Smart summaries & daily tasks (Preview)</p>
        </div>
      </div>
      <span class="arrow-circle">↗</span>
    </div>
  </div>
`;

function getNotesScreenHTML() {
  const hasKey = Boolean(getGeminiKey());
  return `
    <div class="section-header">
      <h3>📝 AI Notes & Study</h3>
      ${hasKey
        ? `<span onclick="clearGeminiKey()" class="beta-tag" style="color:#4ade80; cursor:pointer;">AI Connected (Reset)</span>`
        : `<span class="beta-tag" style="color:#f4a28c;">Setup Key</span>`}
    </div>

    ${!hasKey ? `
      <div class="studio-card" style="margin-bottom:14px; border-color:rgba(244,162,140,0.5);">
        <p style="font-size:0.8rem; margin-bottom:8px; color:#fff;">🔑 Apni Gemini API Key dalein (sirf aapke device mein save hogi):</p>
        <div style="display:flex; gap:8px;">
          <input id="gemini-key-input" type="password" placeholder="Paste Gemini API Key..." style="flex:1; padding:9px 12px; border-radius:12px; border:1px solid rgba(255,255,255,0.2); background:rgba(0,0,0,0.35); color:#fff; font-size:0.82rem; outline:none;" />
          <button onclick="saveGeminiKey()" style="padding:9px 14px; border-radius:12px; border:none; background:#8b5cf6; color:#fff; font-weight:600; font-size:0.8rem; cursor:pointer;">Save Key</button>
        </div>
      </div>
    ` : ''}

    <div class="studio-card active-next" style="margin-bottom:16px;">
      <input id="note-title" type="text" placeholder="Topic ya Note ka Title likhein..." style="width:100%; padding:10px 12px; border-radius:12px; border:1px solid rgba(255,255,255,0.15); background:rgba(0,0,0,0.3); color:#fff; font-size:0.9rem; margin-bottom:10px; outline:none;" />
      <textarea id="note-content" rows="4" placeholder="Apne notes likhein ya koi study question poochein..." style="width:100%; padding:10px 12px; border-radius:12px; border:1px solid rgba(255,255,255,0.15); background:rgba(0,0,0,0.3); color:#fff; font-size:0.85rem; margin-bottom:10px; outline:none; resize:vertical;"></textarea>
      
      <div style="display:flex; gap:8px; flex-wrap:wrap; margin-bottom:10px;">
        <button onclick="runAINotesHelper('summary')" style="flex:1; padding:10px; border-radius:14px; border:1px solid rgba(255,255,255,0.18); background:rgba(139,92,246,0.28); color:#fff; font-weight:600; font-size:0.8rem; cursor:pointer;">✨ AI Summary</button>
        <button onclick="runAINotesHelper('explain')" style="flex:1; padding:10px; border-radius:14px; border:1px solid rgba(255,255,255,0.18); background:rgba(236,72,153,0.25); color:#fff; font-weight:600; font-size:0.8rem; cursor:pointer;">🧠 Explain Topic</button>
      </div>

      <button onclick="saveNewNote()" style="width:100%; padding:11px; border-radius:14px; border:none; background:linear-gradient(135deg, #8b5cf6, #ec4899); color:#fff; font-weight:600; font-size:0.85rem; cursor:pointer; margin-bottom:8px;">💾 Save Note</button>
      <p id="note-status" style="font-size:0.78rem; color:#f4a28c;"></p>
    </div>

    <div id="ai-output-box" class="studio-card" style="display:none; margin-bottom:16px; border-color:rgba(74,222,128,0.4);"></div>

    <div class="section-header">
      <h3>Saved Notes</h3>
    </div>
    <div id="notes-list-container" class="recent-list"></div>
  `;
}

const otherScreens = {
  video: `
    <div class="featured-card">
      <div class="featured-top">
        <span class="glass-icon">🎬</span>
        <span class="beta-tag" style="color:#fff;">UI Preview • Phase 4</span>
      </div>
      <div class="featured-text" style="margin-top:16px;">
        <h4>AI Video Studio (~15s)</h4>
        <p>Yahan Text-to-Video aur Photo-to-Video banega. Abhi video API connected nahi hai.</p>
      </div>
    </div>
    <button class="pill-btn" onclick="switchTab('home')">← Back to Home</button>
  `,
  image: `
    <div class="studio-card" style="margin-bottom:16px;">
      <div class="card-top">
        <span class="glass-icon">🖼️</span>
        <span class="beta-tag">UI Preview • Phase 3</span>
      </div>
      <h4>AI Image Studio</h4>
      <p>Text prompt se HD images generate karne ka feature Phase 3 mein connect hoga.</p>
    </div>
    <button class="pill-btn" onclick="switchTab('home')">← Back to Home</button>
  `,
  voice: `
    <div class="studio-card" style="margin-bottom:16px;">
      <div class="card-top">
        <span class="glass-icon">🎙️</span>
        <span class="beta-tag">UI Preview • Phase 6</span>
      </div>
      <h4>AI Voice & Vision</h4>
      <p>Voice assistant aur image understanding feature Phase 6 mein add hoga.</p>
    </div>
    <button class="pill-btn" onclick="switchTab('home')">← Back to Home</button>
  `,
  docs: `
    <div class="studio-card" style="margin-bottom:16px;">
      <div class="card-top">
        <span class="glass-icon">📄</span>
        <span class="beta-tag">UI Preview • Phase 6</span>
      </div>
      <h4>Documents & Assistant</h4>
      <p>PDF summaries aur personal assistant tools Phase 6 mein banenge.</p>
    </div>
    <button class="pill-btn" onclick="switchTab('home')">← Back to Home</button>
  `,
  creations: `
    <div class="section-header">
      <h3>📁 Saved Notes & Creations</h3>
    </div>
    <div id="notes-list-container" class="recent-list" style="margin-bottom:16px;"></div>
    <button class="pill-btn" onclick="switchTab('home')">← Back to Home</button>
  `
};

function switchTab(target) {
  const mainScreen = document.getElementById('main-screen');
  if (!mainScreen) return;

  if (target === 'home') {
    mainScreen.innerHTML = homeHTML;
  } else if (target === 'notes') {
    mainScreen.innerHTML = getNotesScreenHTML();
    renderNotesList();
  } else if (target === 'creations') {
    mainScreen.innerHTML = otherScreens.creations;
    renderNotesList();
  } else {
    mainScreen.innerHTML = otherScreens[target] || homeHTML;
  }

  document.querySelectorAll('.dock-btn').forEach((btn) => {
    btn.classList.toggle('active', btn.dataset.target === target);
  });
}

// App Start
document.addEventListener('DOMContentLoaded', () => {
  init3DBackground();

  document.querySelectorAll('.dock-btn').forEach((btn) => {
    btn.addEventListener('click', () => switchTab(btn.dataset.target));
  });
});
