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

// 2. API Key Management
function getGeminiKey() {
  return localStorage.getItem('lifepix_gemini_key') || '';
}

function saveGeminiKey(returnTab = 'notes') {
  const keyInput = document.getElementById('gemini-key-input');
  const statusMsg = document.getElementById('note-status') || document.getElementById('img-status');
  const val = keyInput ? keyInput.value.trim() : '';

  if (!val || val.length < 20) {
    if (statusMsg) statusMsg.textContent = '⚠️ Please paste a valid Gemini API Key.';
    return;
  }

  localStorage.setItem('lifepix_gemini_key', val);
  keyInput.value = '';
  switchTab(returnTab);
}

function clearGeminiKey(returnTab = 'notes') {
  localStorage.removeItem('lifepix_gemini_key');
  switchTab(returnTab);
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

// Helper: Generate Image as Base64 Data URL (so it saves in localStorage & embeds directly into PDF!)
async function fetchImageAsBase64(promptText, apiKey) {
  // 1. Try Gemini Imagen 3 first if API key is present
  if (apiKey) {
    try {
      const res = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/imagen-3.0-generate-002:predict?key=${encodeURIComponent(apiKey)}`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            instances: [{ prompt: promptText }],
            parameters: { sampleCount: 1 }
          })
        }
      );
      const data = await res.json();
      const b64 = data?.predictions?.[0]?.bytesBase64Encoded;
      if (res.ok && b64) {
        return `data:image/png;base64,${b64}`;
      }
    } catch (e) {
      // Fallback to Pollinations below
    }
  }

  // 2. Fallback: Fetch from Pollinations and convert Blob to compressed JPEG DataURL
  const seed = Math.floor(Math.random() * 999999);
  const url = `https://image.pollinations.ai/prompt/${encodeURIComponent(promptText)}?width=768&height=512&seed=${seed}&nologo=true`;

  const imgRes = await fetch(url);
  if (!imgRes.ok) throw new Error('Image generation failed');
  const blob = await imgRes.blob();

  return await new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => {
      // Compress via canvas so localStorage & PDF stay fast and light
      const tempImg = new Image();
      tempImg.onload = () => {
        const canvas = document.createElement('canvas');
        canvas.width = 768;
        canvas.height = 512;
        const ctx = canvas.getContext('2d');
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        ctx.drawImage(tempImg, 0, 0, canvas.width, canvas.height);
        resolve(canvas.toDataURL('image/jpeg', 0.85));
      };
      tempImg.onerror = () => resolve(reader.result);
      tempImg.src = reader.result;
    };
    reader.onerror = reject;
    reader.readAsDataURL(blob);
  });
}

// Track latest AI output & embedded image
let latestAIResponse = '';
let latestNoteImageBase64 = '';

// 4. AI Notes & Study Handler (Text + Real Embedded Diagram Image)
async function runAINotesHelper(mode) {
  const apiKey = getGeminiKey();
  const titleInput = document.getElementById('note-title');
  const contentInput = document.getElementById('note-content');
  const statusMsg = document.getElementById('note-status');
  const aiOutputBox = document.getElementById('ai-output-box');

  if (!apiKey) {
    if (statusMsg) statusMsg.textContent = '⚠️ Please save your Gemini API Key above first!';
    return;
  }

  const title = titleInput ? titleInput.value.trim() : '';
  const content = contentInput ? contentInput.value.trim() : '';
  const userText = content && title ? `Topic: ${title}\nInput: ${content}` : (content || title);

  if (!userText) {
    if (statusMsg) statusMsg.textContent = '⚠️ Please enter a topic or note first.';
    return;
  }

  const wantsImageOrDiagram = /diagram|image|photo|picture|chart|structure|cycle|draw|sketch|illustration/i.test(userText);

  const languageRule = 'CRITICAL INSTRUCTION: Respond strictly in the EXACT SAME language and script used by the user in their input (if English, respond 100% in standard English; if Hindi, respond in Hindi). Use clean plain text without markdown symbols like ** or ##.';

  const prompt = mode === 'summary'
    ? `${languageRule}\n\nSummarize the following notes into clear, well-structured bullet points:\n\n${userText}`
    : `${languageRule}\n\nExplain this study topic clearly with key points and simple examples:\n\n${userText}`;

  if (statusMsg) {
    statusMsg.textContent = wantsImageOrDiagram
      ? '⏳ Generating explanation + diagram image...'
      : '⏳ Generating AI response...';
  }
  if (aiOutputBox) {
    aiOutputBox.style.display = 'block';
    aiOutputBox.innerHTML = '<p style="font-size:0.82rem; color:#f4a28c;">✨ Creating your study note...</p>';
  }

  try {
    const cleanTopic = (title || content).replace(/explain|with|diagram|image|photo|what is/gi, '').trim() || (title || content);
    const imgPrompt = `Clean educational biology/science textbook diagram illustration of ${cleanTopic}, white clean background, clear visual parts, high resolution, educational chart`;

    const [aiText, imgDataUrl] = await Promise.all([
      callGeminiWithFallback(apiKey, prompt),
      wantsImageOrDiagram ? fetchImageAsBase64(imgPrompt, apiKey).catch(() => '') : Promise.resolve('')
    ]);

    latestAIResponse = aiText.replace(/```[\s\S]*?```/g, '').trim();
    latestNoteImageBase64 = imgDataUrl || '';

    if (!titleInput.value.trim()) {
      titleInput.value = content.slice(0, 40) || 'AI Study Note';
    }

    if (statusMsg) statusMsg.textContent = '✅ Ready! Tap Save Note or Direct PDF.';

    if (aiOutputBox) {
      aiOutputBox.innerHTML = `
        <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:10px; gap:8px;">
          <strong style="font-size:0.85rem; color:#4ade80;">✨ AI Output ${latestNoteImageBase64 ? '+ Image' : ''}</strong>
          <button onclick="downloadCurrentDraftPDF()" style="background:rgba(56,189,248,0.25); border:1px solid rgba(56,189,248,0.45); color:#7dd3fc; padding:5px 10px; border-radius:10px; font-size:0.74rem; cursor:pointer;">📄 Direct PDF</button>
        </div>
        ${latestNoteImageBase64 ? `<img src="${latestNoteImageBase64}" alt="Diagram" style="width:100%; border-radius:14px; margin-bottom:12px; display:block; border:1px solid rgba(255,255,255,0.15);" />` : ''}
        <div id="ai-generated-text" style="font-size:0.82rem; line-height:1.55; color:#fff; white-space:pre-wrap;">${latestAIResponse}</div>
      `;
    }
  } catch (err) {
    if (statusMsg) statusMsg.textContent = '❌ Error: ' + err.message;
    if (aiOutputBox) aiOutputBox.style.display = 'none';
  }
}

// 5. Local Notes Storage + Full Note Reader + Image-Embedded PDF Export
function getSavedNotes() {
  try {
    return JSON.parse(localStorage.getItem('lifepix_notes') || '[]');
  } catch (e) {
    return [];
  }
}

function buildFullNoteContent() {
  const contentInput = document.getElementById('note-content');
  const aiTextEl = document.getElementById('ai-generated-text');
  const userContent = contentInput ? contentInput.value.trim() : '';
  const aiContent = aiTextEl ? aiTextEl.textContent.trim() : latestAIResponse.trim();

  if (userContent && aiContent && !userContent.includes(aiContent)) {
    return `Question / Notes:\n${userContent}\n\nAI Explanation:\n${aiContent}`;
  }
  return aiContent || userContent;
}

function saveNewNote() {
  const titleInput = document.getElementById('note-title');
  const contentInput = document.getElementById('note-content');
  const statusMsg = document.getElementById('note-status');
  const aiOutputBox = document.getElementById('ai-output-box');

  const title = titleInput ? titleInput.value.trim() : '';
  const fullContent = buildFullNoteContent();

  if (!title || !fullContent) {
    if (statusMsg) statusMsg.textContent = '⚠️ Title and Note or AI Response are required.';
    return;
  }

  const notes = getSavedNotes();
  notes.unshift({
    id: Date.now(),
    title: title,
    content: fullContent,
    image: latestNoteImageBase64 || '',
    date: new Date().toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })
  });

  try {
    localStorage.setItem('lifepix_notes', JSON.stringify(notes));
  } catch (e) {
    // If storage quota is tight, keep recent 15 notes
    localStorage.setItem('lifepix_notes', JSON.stringify(notes.slice(0, 15)));
  }

  titleInput.value = '';
  contentInput.value = '';
  latestAIResponse = '';
  latestNoteImageBase64 = '';
  if (aiOutputBox) aiOutputBox.style.display = 'none';
  if (statusMsg) statusMsg.textContent = '✅ Full note (with image & text) saved!';
  renderNotesList();
}

function generatePDFFile(title, dateStr, content, imageDataUrl = '') {
  if (!window.jspdf || !window.jspdf.jsPDF) {
    alert('PDF generator is loading, please try again in 2 seconds.');
    return;
  }

  const { jsPDF } = window.jspdf;
  const doc = new jsPDF();

  // Title
  doc.setFontSize(16);
  doc.setTextColor(20);
  const titleLines = doc.splitTextToSize(title, 180);
  doc.text(titleLines, 15, 20);

  let y = 20 + titleLines.length * 7;
  doc.setFontSize(10);
  doc.setTextColor(110);
  doc.text(`LIFEPIX-AI Study Note • ${dateStr}`, 15, y);
  y += 8;

  // Embed Image directly inside the PDF if available
  if (imageDataUrl && imageDataUrl.startsWith('data:image')) {
    try {
      const format = imageDataUrl.includes('image/png') ? 'PNG' : 'JPEG';
      doc.addImage(imageDataUrl, format, 15, y, 165, 110);
      y += 118;
    } catch (e) {
      // Continue with text if image embed fails
    }
  }

  // Body Text
  doc.setFontSize(11);
  doc.setTextColor(30);
  const cleanText = content.replace(/[^\x09\x0A\x0D\x20-\x7E]/g, '');
  const lines = doc.splitTextToSize(cleanText || content, 180);

  lines.forEach((line) => {
    if (y > 280) {
      doc.addPage();
      y = 20;
    }
    doc.text(line, 15, y);
    y += 6.5;
  });

  const safeName = title.replace(/[^a-z0-9]/gi, '_').toLowerCase() || 'lifepix_note';
  doc.save(`${safeName}.pdf`);
}

function downloadCurrentDraftPDF() {
  const titleInput = document.getElementById('note-title');
  const title = (titleInput && titleInput.value.trim()) || 'LIFEPIX_AI_Note';
  const fullContent = buildFullNoteContent();
  if (!fullContent) return;
  const today = new Date().toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });
  generatePDFFile(title, today, fullContent, latestNoteImageBase64);
}

function downloadNoteAsPDF(id, event) {
  if (event) event.stopPropagation();
  const note = getSavedNotes().find((n) => n.id === id);
  if (!note) return;
  generatePDFFile(note.title, note.date, note.content, note.image || '');
}

function deleteNote(id, event) {
  if (event) event.stopPropagation();
  const updated = getSavedNotes().filter((n) => n.id !== id);
  localStorage.setItem('lifepix_notes', JSON.stringify(updated));
  closeNoteModal();
  renderNotesList();
}

function openNoteModal(id) {
  const note = getSavedNotes().find((n) => n.id === id);
  if (!note) return;

  let modal = document.getElementById('note-reader-modal');
  if (!modal) {
    modal = document.createElement('div');
    modal.id = 'note-reader-modal';
    modal.style.cssText = 'position:fixed; inset:0; background:rgba(8,6,14,0.88); backdrop-filter:blur(14px); z-index:99; display:flex; align-items:center; justify-content:center; padding:18px;';
    document.body.appendChild(modal);
  }

  modal.innerHTML = `
    <div style="background:#181424; border:1px solid rgba(255,255,255,0.16); border-radius:22px; width:100%; max-width:440px; max-height:84vh; display:flex; flex-direction:column; padding:18px; box-shadow:0 20px 50px rgba(0,0,0,0.7);">
      <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:10px; gap:8px;">
        <h3 style="font-size:1.05rem; color:#fff;">📝 ${note.title}</h3>
        <button onclick="closeNoteModal()" style="background:rgba(255,255,255,0.1); border:none; color:#fff; width:32px; height:32px; border-radius:50%; font-size:1rem; cursor:pointer;">✕</button>
      </div>
      <span style="font-size:0.72rem; color:#f4a28c; margin-bottom:12px;">Saved on ${note.date}</span>
      <div style="overflow-y:auto; flex:1; font-size:0.85rem; line-height:1.55; color:rgba(255,255,255,0.9); white-space:pre-wrap; padding-right:4px; margin-bottom:14px;">
        ${note.image ? `<img src="${note.image}" style="width:100%; border-radius:12px; margin-bottom:12px; display:block;" />` : ''}
        ${note.content}
      </div>
      <div style="display:flex; gap:8px;">
        <button onclick="downloadNoteAsPDF(${note.id})" style="flex:1; padding:10px; border-radius:12px; border:none; background:linear-gradient(135deg, #38bdf8, #8b5cf6); color:#fff; font-weight:600; font-size:0.82rem; cursor:pointer;">📄 Download PDF</button>
        <button onclick="deleteNote(${note.id})" style="padding:10px 14px; border-radius:12px; border:none; background:rgba(239,68,68,0.25); color:#fca5a5; font-size:0.82rem; cursor:pointer;">Delete</button>
      </div>
    </div>
  `;
  modal.style.display = 'flex';
}

function closeNoteModal() {
  const modal = document.getElementById('note-reader-modal');
  if (modal) modal.style.display = 'none';
}

function renderNotesList() {
  const listEl = document.getElementById('notes-list-container');
  if (!listEl) return;

  const notes = getSavedNotes();
  if (notes.length === 0) {
    listEl.innerHTML = '<p style="font-size:0.8rem; color:rgba(255,255,255,0.55); padding:8px 0;">No saved notes yet. Write or generate your first note above!</p>';
    return;
  }

  listEl.innerHTML = notes.map((note) => `
    <div class="list-item" onclick="openNoteModal(${note.id})" style="flex-direction:column; align-items:flex-start; gap:8px;">
      <div style="display:flex; justify-content:space-between; width:100%; align-items:center; gap:6px;">
        <h5 style="font-size:0.92rem;">📝 ${note.title} ${note.image ? '🖼️' : ''}</h5>
        <div style="display:flex; align-items:center; gap:6px; flex-shrink:0;">
          <button onclick="downloadNoteAsPDF(${note.id}, event)" style="background:rgba(56,189,248,0.22); border:1px solid rgba(56,189,248,0.4); color:#7dd3fc; padding:4px 8px; border-radius:8px; font-size:0.7rem; cursor:pointer;">📄 PDF</button>
          <button onclick="deleteNote(${note.id}, event)" style="background:rgba(239,68,68,0.2); border:none; color:#fca5a5; padding:4px 8px; border-radius:8px; font-size:0.7rem; cursor:pointer;">Delete</button>
        </div>
      </div>
      <p style="font-size:0.78rem; color:rgba(255,255,255,0.72); line-height:1.4; display:-webkit-box; -webkit-line-clamp:2; -webkit-box-orient:vertical; overflow:hidden;">${note.content}</p>
      <span style="font-size:0.68rem; color:#f4a28c;">Tap to read full note ${note.image ? '& image ' : ''}↗</span>
    </div>
  `).join('');
}

// 6. Phase 3: AI Image Studio (Text to Image + Gallery Download)
let currentGeneratedImageUrl = '';

async function generateAIImage() {
  const promptInput = document.getElementById('img-prompt');
  const styleSelect = document.getElementById('img-style');
  const statusMsg = document.getElementById('img-status');
  const previewBox = document.getElementById('img-preview-box');
  const apiKey = getGeminiKey();

  const rawPrompt = promptInput ? promptInput.value.trim() : '';
  if (!rawPrompt) {
    if (statusMsg) statusMsg.textContent = '⚠️ Please describe the image you want to create.';
    return;
  }

  const style = styleSelect ? styleSelect.value : 'Photorealistic';
  const fullPrompt = `${rawPrompt}, ${style} style, ultra detailed, high resolution, cinematic lighting`;

  if (statusMsg) statusMsg.textContent = '⏳ Creating your AI image...';
  if (previewBox) {
    previewBox.style.display = 'block';
    previewBox.innerHTML = '<p style="font-size:0.82rem; color:#f4a28c; text-align:center; padding:24px 0;">🎨 Generating HD artwork...</p>';
  }

  try {
    const dataUrl = await fetchImageAsBase64(fullPrompt, apiKey);
    currentGeneratedImageUrl = dataUrl;
    if (statusMsg) statusMsg.textContent = '✅ Image ready! Tap Save to Gallery.';
    if (previewBox) {
      previewBox.innerHTML = `
        <img src="${dataUrl}" alt="AI Generated" style="width:100%; border-radius:16px; display:block; margin-bottom:12px;" />
        <div style="display:flex; gap:8px;">
          <button onclick="downloadGeneratedImage()" style="flex:1; padding:11px; border-radius:14px; border:none; background:linear-gradient(135deg, #38bdf8, #8b5cf6); color:#fff; font-weight:600; font-size:0.84rem; cursor:pointer;">⬇️ Save to Gallery</button>
          <button onclick="saveImageToCreations('${rawPrompt.replace(/'/g, '')}')" style="padding:11px 14px; border-radius:14px; border:1px solid rgba(255,255,255,0.2); background:rgba(255,255,255,0.08); color:#fff; font-size:0.8rem; cursor:pointer;">📁 Save</button>
        </div>
      `;
    }
  } catch (err) {
    if (statusMsg) statusMsg.textContent = '❌ Could not generate image. Please try again.';
    if (previewBox) previewBox.style.display = 'none';
  }
}

function downloadGeneratedImage() {
  if (!currentGeneratedImageUrl) return;
  const a = document.createElement('a');
  a.href = currentGeneratedImageUrl;
  a.download = `LIFEPIX_AI_${Date.now()}.jpg`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
}

function saveImageToCreations(promptText) {
  if (!currentGeneratedImageUrl) return;
  const savedImgs = JSON.parse(localStorage.getItem('lifepix_images') || '[]');
  savedImgs.unshift({
    id: Date.now(),
    prompt: promptText || 'AI Artwork',
    url: currentGeneratedImageUrl,
    date: new Date().toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })
  });
  localStorage.setItem('lifepix_images', JSON.stringify(savedImgs.slice(0, 15)));
  const statusMsg = document.getElementById('img-status');
  if (statusMsg) statusMsg.textContent = '✅ Saved in Creations tab!';
}

function renderSavedImages() {
  const container = document.getElementById('images-list-container');
  if (!container) return;
  const imgs = JSON.parse(localStorage.getItem('lifepix_images') || '[]');
  if (imgs.length === 0) {
    container.innerHTML = '<p style="font-size:0.8rem; color:rgba(255,255,255,0.55); padding:6px 0;">No saved AI images yet.</p>';
    return;
  }
  container.innerHTML = `<div class="studio-grid">${imgs.map((item) => `
    <div class="studio-card" style="padding:10px;">
      <img src="${item.url}" style="width:100%; border-radius:12px; margin-bottom:8px; display:block;" />
      <p style="font-size:0.75rem; color:#fff; white-space:nowrap; overflow:hidden; text-overflow:ellipsis;">${item.prompt}</p>
      <span style="font-size:0.68rem; color:#f4a28c;">${item.date}</span>
    </div>
  `).join('')}</div>`;
}

// 7. Screens Data
const homeHTML = `
  <div class="hero-title-row">
    <h1>Your AI Creative<br>Journey Starts Up</h1>
    <button class="circle-icon-btn search-btn" onclick="switchTab('notes')">🔍</button>
  </div>

  <div class="quick-pills">
    <button class="pill-btn" onclick="switchTab('image')">🖼️ Generate Image</button>
    <button class="pill-btn" onclick="switchTab('notes')">📝 AI Notes + Image PDF</button>
    <button class="pill-btn" onclick="switchTab('video')">🎬 Generate Video</button>
    <button class="pill-btn" onclick="switchTab('voice')">🎙️ AI Voice</button>
  </div>

  <div class="section-header">
    <h3>Start Creating</h3>
    <span class="beta-tag">Phase 3 Live</span>
  </div>

  <div class="featured-card" onclick="switchTab('video')">
    <div class="featured-top">
      <span class="glass-icon">🎬</span>
      <span class="arrow-circle">↗</span>
    </div>
    <div class="wave-visual"></div>
    <div class="featured-text">
      <h4>AI Video Studio (~15s)</h4>
      <p>Text-to-Video & Photo-to-Video (UI Preview • Phase 4)</p>
    </div>
  </div>

  <div class="studio-grid">
    <div class="studio-card active-next" onclick="switchTab('image')">
      <div class="card-top">
        <span class="glass-icon">🖼️</span>
        <span class="arrow-circle">↗</span>
      </div>
      <h4>Image Studio</h4>
      <p>Live • Text to HD Image</p>
    </div>

    <div class="studio-card active-next" onclick="switchTab('notes')">
      <div class="card-top">
        <span class="glass-icon">📝</span>
        <span class="arrow-circle">↗</span>
      </div>
      <h4>AI Notes & Study</h4>
      <p>Live • Image + PDF</p>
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
        ? `<span onclick="clearGeminiKey('notes')" class="beta-tag" style="color:#4ade80; cursor:pointer;">AI Connected (Reset)</span>`
        : `<span class="beta-tag" style="color:#f4a28c;">Setup Key</span>`}
    </div>

    ${!hasKey ? `
      <div class="studio-card" style="margin-bottom:14px; border-color:rgba(244,162,140,0.5);">
        <p style="font-size:0.8rem; margin-bottom:8px; color:#fff;">🔑 Enter your Gemini API Key (stored locally on your device):</p>
        <div style="display:flex; gap:8px;">
          <input id="gemini-key-input" type="password" placeholder="Paste Gemini API Key..." style="flex:1; padding:9px 12px; border-radius:12px; border:1px solid rgba(255,255,255,0.2); background:rgba(0,0,0,0.35); color:#fff; font-size:0.82rem; outline:none;" />
          <button onclick="saveGeminiKey('notes')" style="padding:9px 14px; border-radius:12px; border:none; background:#8b5cf6; color:#fff; font-weight:600; font-size:0.8rem; cursor:pointer;">Save Key</button>
        </div>
      </div>
    ` : ''}

    <div class="studio-card active-next" style="margin-bottom:16px;">
      <input id="note-title" type="text" placeholder="Enter topic or note title..." style="width:100%; padding:10px 12px; border-radius:12px; border:1px solid rgba(255,255,255,0.15); background:rgba(0,0,0,0.3); color:#fff; font-size:0.9rem; margin-bottom:10px; outline:none;" />
      <textarea id="note-content" rows="4" placeholder="Ask a question (add 'with diagram' or 'with image' to embed image in PDF)..." style="width:100%; padding:10px 12px; border-radius:12px; border:1px solid rgba(255,255,255,0.15); background:rgba(0,0,0,0.3); color:#fff; font-size:0.85rem; margin-bottom:10px; outline:none; resize:vertical;"></textarea>
      
      <div style="display:flex; gap:8px; flex-wrap:wrap; margin-bottom:10px;">
        <button onclick="runAINotesHelper('summary')" style="flex:1; padding:10px; border-radius:14px; border:1px solid rgba(255,255,255,0.18); background:rgba(139,92,246,0.28); color:#fff; font-weight:600; font-size:0.8rem; cursor:pointer;">✨ AI Summary</button>
        <button onclick="runAINotesHelper('explain')" style="flex:1; padding:10px; border-radius:14px; border:1px solid rgba(255,255,255,0.18); background:rgba(236,72,153,0.25); color:#fff; font-weight:600; font-size:0.8rem; cursor:pointer;">🧠 Explain Topic</button>
      </div>

      <button onclick="saveNewNote()" style="width:100%; padding:11px; border-radius:14px; border:none; background:linear-gradient(135deg, #8b5cf6, #ec4899); color:#fff; font-weight:600; font-size:0.85rem; cursor:pointer; margin-bottom:8px;">💾 Save Note (with Image & Text)</button>
      <p id="note-status" style="font-size:0.78rem; color:#f4a28c;"></p>
    </div>

    <div id="ai-output-box" class="studio-card" style="display:none; margin-bottom:16px; border-color:rgba(74,222,128,0.4);"></div>

    <div class="section-header">
      <h3>Saved Notes</h3>
    </div>
    <div id="notes-list-container" class="recent-list"></div>
  `;
}

function getImageScreenHTML() {
  return `
    <div class="section-header">
      <h3>🖼️ AI Image Studio</h3>
      <span class="beta-tag" style="color:#4ade80;">Studio Live</span>
    </div>

    <div class="studio-card active-next" style="margin-bottom:16px;">
      <textarea id="img-prompt" rows="3" placeholder="Describe the image you want (e.g., Futuristic neon city at sunset, 8k)..." style="width:100%; padding:10px 12px; border-radius:12px; border:1px solid rgba(255,255,255,0.15); background:rgba(0,0,0,0.3); color:#fff; font-size:0.85rem; margin-bottom:10px; outline:none; resize:vertical;"></textarea>
      
      <select id="img-style" style="width:100%; padding:10px 12px; border-radius:12px; border:1px solid rgba(255,255,255,0.15); background:#181424; color:#fff; font-size:0.85rem; margin-bottom:12px; outline:none;">
        <option value="Photorealistic">📸 Photorealistic</option>
        <option value="3D Digital Art">🧊 3D Digital Art</option>
        <option value="Anime Illustration">🎌 Anime Illustration</option>
        <option value="Cyberpunk Neon">🌆 Cyberpunk Neon</option>
        <option value="Clean Vector Logo">🎯 Clean Vector Logo / Poster</option>
      </select>

      <button onclick="generateAIImage()" style="width:100%; padding:12px; border-radius:14px; border:none; background:linear-gradient(135deg, #f4a28c, #8b5cf6); color:#fff; font-weight:700; font-size:0.88rem; cursor:pointer; margin-bottom:8px;">✨ Generate AI Image</button>
      <p id="img-status" style="font-size:0.78rem; color:#f4a28c;"></p>
    </div>

    <div id="img-preview-box" class="studio-card" style="display:none; margin-bottom:16px;"></div>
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
        <p>Text-to-Video & Photo-to-Video will be built in Phase 4. Video API is not connected yet.</p>
      </div>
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
      <p>Voice assistant and image understanding features will be added in Phase 6.</p>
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
      <p>PDF summaries and personal assistant tools will be built in Phase 6.</p>
    </div>
    <button class="pill-btn" onclick="switchTab('home')">← Back to Home</button>
  `,
  creations: `
    <div class="section-header">
      <h3>🖼️ Saved AI Images</h3>
    </div>
    <div id="images-list-container" style="margin-bottom:18px;"></div>
    <div class="section-header">
      <h3>📝 Saved Notes & Images</h3>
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
  } else if (target === 'image') {
    mainScreen.innerHTML = getImageScreenHTML();
  } else if (target === 'creations') {
    mainScreen.innerHTML = otherScreens.creations;
    renderSavedImages();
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
