const authScreen = document.querySelector('.auth-screen');
const authGridFx = document.querySelector('.auth-grid-fx');
const authPassword = document.querySelector('.auth-password input');
const authPasswordToggle = document.querySelector('.auth-password-toggle');
const authForm = document.querySelector('.auth-form');
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
const GRID_RIPPLE_STEP_MS = 58;
const GRID_RIPPLE_RADIUS = 6;
const RIPPLE_SOUND_LEVEL = .065;
const authHoverGridCell = document.createElement('span');
authHoverGridCell.className = 'grid-fx-cell is-grid-gray auth-grid-ripple';
authGridFx?.append(authHoverGridCell);
let authHoverFrame = 0;
let clickAudio;

function loginGridCellAt(clientX, clientY) {
  if (!authScreen) return null;
  const size = parseFloat(getComputedStyle(authScreen).getPropertyValue('--auth-grid-size')) || 60;
  const wrapOffset = value => ((value % size) + size) % size;
  // CSS background-position percentages are resolved against the space left
  // after subtracting one tile. Mirror that calculation so this overlay's
  // edges land on the painted grid lines instead of half a cell away.
  const offsetX = wrapOffset(innerWidth / 2 - size);
  const offsetY = wrapOffset(innerHeight / 2 - size);
  const column = Math.floor((clientX - offsetX) / size);
  const row = Math.floor((clientY - offsetY) / size);
  return {
    column, row, size, offsetX, offsetY,
    left:offsetX + column * size,
    top:offsetY + row * size
  };
}

function positionLoginGridCell(element, cell) {
  element.style.left = `${cell.left}px`;
  element.style.top = `${cell.top}px`;
  element.style.width = `${cell.size}px`;
  element.style.height = `${cell.size}px`;
}

function createTokBuffer(audio) {
  const duration = .012;
  const buffer = audio.createBuffer(1, Math.ceil(audio.sampleRate * duration), audio.sampleRate);
  const samples = buffer.getChannelData(0);
  for (let i = 0; i < samples.length; i++) {
    const t = i / audio.sampleRate;
    samples[i] = (Math.random() * 2 - 1) * Math.exp(-t * 320);
  }
  return buffer;
}

function scheduleTok(audio, buffer, start, level = RIPPLE_SOUND_LEVEL) {
  [
    { frequency:1320, gain:.38 },
    { frequency:1040, gain:1 }
  ].forEach(band => {
    const source = audio.createBufferSource();
    const filter = audio.createBiquadFilter();
    const gain = audio.createGain();
    source.buffer = buffer;
    filter.type = 'bandpass';
    filter.frequency.value = band.frequency;
    filter.Q.value = .9;
    gain.gain.value = level * band.gain;
    source.connect(filter).connect(gain).connect(audio.destination);
    source.start(start);
  });
}

function playRippleWave(rings) {
  if (!rings.length || document.hidden) return;
  const AudioEngine = window.AudioContext || window.webkitAudioContext;
  if (!AudioEngine) return;
  clickAudio ||= new AudioEngine();

  const sound = () => {
    const now = clickAudio.currentTime + .004;
    const buffer = createTokBuffer(clickAudio);
    scheduleTok(clickAudio, buffer, now);
    rings.filter(distance => distance > 0).forEach(distance => {
      const start = now + distance * GRID_RIPPLE_STEP_MS / 1000;
      const tap = clickAudio.createBufferSource();
      const filter = clickAudio.createBiquadFilter();
      const gain = clickAudio.createGain();
      tap.buffer = buffer;
      filter.type = 'bandpass';
      filter.frequency.value = 1040;
      filter.Q.value = .9;
      gain.gain.setValueAtTime(.0001, start);
      gain.gain.exponentialRampToValueAtTime(
        RIPPLE_SOUND_LEVEL * Math.max(.32, 1 - distance * .11),
        start + .001
      );
      gain.gain.exponentialRampToValueAtTime(.0001, start + .013);
      tap.connect(filter).connect(gain).connect(clickAudio.destination);
      tap.start(start);
    });
  };

  if (clickAudio.state === 'suspended') clickAudio.resume().then(sound).catch(() => {});
  else sound();
}

function pulseLoginGrid(clientX, clientY) {
  if (!authScreen || !authGridFx) return;
  const origin = loginGridCellAt(clientX, clientY);
  if (!origin) return;
  const { size, offsetX, offsetY, column:originColumn, row:originRow } = origin;
  const radius = reducedMotion.matches ? 0 : GRID_RIPPLE_RADIUS;
  const audibleRings = new Set();

  for (let column = originColumn - radius; column <= originColumn + radius; column++) {
    for (let row = originRow - radius; row <= originRow + radius; row++) {
      const distance = Math.abs(column - originColumn) + Math.abs(row - originRow);
      if (distance > radius) continue;
      const left = offsetX + column * size;
      const top = offsetY + row * size;
      if (left >= innerWidth || top >= innerHeight || left + size <= 0 || top + size <= 0) continue;
      const cell = document.createElement('span');
      cell.className = 'grid-ripple-cell is-grid-gray auth-grid-ripple';
      cell.style.cssText = `left:${left}px;top:${top}px;width:${size}px;height:${size}px;--ripple-delay:${distance * GRID_RIPPLE_STEP_MS}ms`;
      authGridFx.append(cell);
      setTimeout(() => cell.remove(), 850 + distance * GRID_RIPPLE_STEP_MS);
      audibleRings.add(distance);
    }
  }

  playRippleWave([...audibleRings].sort((a, b) => a - b));
}

authScreen?.addEventListener('pointermove', event => {
  if (event.pointerType && event.pointerType !== 'mouse' && event.pointerType !== 'pen') return;
  cancelAnimationFrame(authHoverFrame);
  authHoverFrame = requestAnimationFrame(() => {
    if (event.target !== authScreen) {
      authHoverGridCell.classList.remove('is-visible');
      return;
    }
    const cell = loginGridCellAt(event.clientX, event.clientY);
    if (!cell) return;
    positionLoginGridCell(authHoverGridCell, cell);
    authHoverGridCell.classList.add('is-visible');
  });
});
authScreen?.addEventListener('pointerleave', () => authHoverGridCell.classList.remove('is-visible'));

authScreen?.addEventListener('click', event => {
  if (event.target === authScreen) pulseLoginGrid(event.clientX, event.clientY);
});

authPasswordToggle?.addEventListener('click', () => {
  if (!authPassword) return;
  const show = authPassword.type === 'password';
  authPassword.type = show ? 'text' : 'password';
  authPasswordToggle.setAttribute('aria-label', show ? 'Hide password' : 'Show password');
  authPassword.focus({ preventScroll:true });
});

authForm?.addEventListener('submit', event => event.preventDefault());
document.querySelectorAll('a[href="#"]').forEach(link => link.addEventListener('click', event => event.preventDefault()));
setTimeout(() => document.querySelector('input[type="email"]')?.focus({ preventScroll:true }), reducedMotion.matches ? 0 : 250);
