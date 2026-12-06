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

  // Soft 3D Wireframe Orb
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

  // Floating Ambient Particles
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

// 2. Screens Data
const homeHTML = `
  <div class="hero-title-row">
    <h1>Your AI Creative<br>Journey Starts Up</h1>
    <button class="circle-icon-btn search-btn" onclick="switchTab('notes')">🔍</button>
  </div>

  <div class="quick-pills">
    <button class="pill-btn" onclick="switchTab('video')">🎬 Generate Video</button>
    <button class="pill-btn" onclick="switchTab('image')">🖼️ Generate Image</button>
    <button class="pill-btn" onclick="switchTab('notes')">📝 AI Notes</button>
    <button class="pill-btn" onclick="switchTab('voice')">🎙️ AI Voice</button>
  </div>

  <div class="section-header">
    <h3>Start Creating</h3>
    <span class="beta-tag">UI Preview</span>
  </div>

  <div class="featured-card" onclick="switchTab('video')">
    <div class="featured-top">
      <span class="glass-icon">🎬</span>
      <span class="arrow-circle">↗</span>
    </div>
    <div class="wave-visual"></div>
    <div class="featured-text">
      <h4>AI Video Studio (~15s)</h4>
      <p>Text-to-Video & Photo-to-Video</p>
    </div>
  </div>

  <div class="studio-grid">
    <div class="studio-card" onclick="switchTab('image')">
      <div class="card-top">
        <span class="glass-icon">🖼️</span>
        <span class="arrow-circle">↗</span>
      </div>
      <h4>Image Studio</h4>
      <p>Create Stunning Visuals</p>
    </div>

    <div class="studio-card active-next" onclick="switchTab('notes')">
      <div class="card-top">
        <span class="glass-icon">📝</span>
        <span class="arrow-circle">↗</span>
      </div>
      <h4>AI Notes & Study</h4>
      <p>Next Feature Build</p>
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
  notes: `
    <div class="studio-card active-next" style="margin-bottom:16px;">
      <div class="card-top">
        <span class="glass-icon">📝</span>
        <span class="beta-tag">Next Build • Phase 2</span>
      </div>
      <h4>AI Notes & Study</h4>
      <p>Agle step mein hum is feature ko poori tarah working banayenge!</p>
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
    <div class="studio-card" style="margin-bottom:16px;">
      <div class="card-top">
        <span class="glass-icon">📁</span>
        <span class="beta-tag">Storage • Phase 5</span>
      </div>
      <h4>My Creations</h4>
      <p>Aapke saved notes, images aur videos yahan dikhenge.</p>
    </div>
    <button class="pill-btn" onclick="switchTab('home')">← Back to Home</button>
  `
};

function switchTab(target) {
  const mainScreen = document.getElementById('main-screen');
  if (!mainScreen) return;

  mainScreen.innerHTML = target === 'home' ? homeHTML : (otherScreens[target] || homeHTML);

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
