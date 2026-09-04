/* Silver — the board is 1920x3450; scale the stage to whatever the viewport is. */

const root = document.documentElement;
const BOARD_W = 1920, BOARD_H = 8132;
const mobileLayout = matchMedia('(max-width: 767px)');
const tabletLayout = matchMedia('(min-width: 768px) and (max-width: 1199px)');

let SCALE = 1;                              // stage scale, needed to convert pointer px -> board px
const stage = document.querySelector('.stage');
const viewport = document.querySelector('.viewport');
const pagegrid = document.querySelector('.pagegrid');
const footerWordmark = document.querySelector('.f-giant');
const footerWordmarkText = footerWordmark?.querySelector('span');
const mobileHero = document.querySelector('.hero');
const mobileHeroGrid = document.querySelector('.hero-grid');
const mobileHeroPhone = document.querySelector('.phone');

function fitMobileHeroVisual() {
  if (!mobileHero || !mobileHeroGrid || !mobileHeroPhone) return;
  if (!mobileLayout.matches) {
    mobileHero.style.removeProperty('--mobile-hero-grid-top');
    return;
  }

  /* The copy height changes with viewport width. Measure the rendered phone,
     then begin the grid at the start of its top margin. This keeps the grid
     out of the copy while preserving a full visible grid gap above the phone. */
  const heroTop = mobileHero.getBoundingClientRect().top;
  const visualTop = mobileHeroPhone.getBoundingClientRect().top - heroTop;
  const visualGap = parseFloat(getComputedStyle(mobileHeroPhone).marginTop) || 0;
  const gridTop = Math.max(0, visualTop - visualGap);
  mobileHero.style.setProperty('--mobile-hero-grid-top', `${Math.round(gridTop)}px`);
}

function fitMobileFooterWordmark() {
  if (!footerWordmark || !footerWordmarkText) return;
  if (!mobileLayout.matches) {
    footerWordmark.style.removeProperty('font-size');
    return;
  }

  /* Fit with a proportional font-size change so glyph geometry is never
     stretched or skewed. Reset first so repeated resize passes stay stable. */
  footerWordmark.style.removeProperty('font-size');
  const baseSize = parseFloat(getComputedStyle(footerWordmark).fontSize);
  const naturalWidth = footerWordmarkText.getBoundingClientRect().width;
  const targetWidth = Math.max(0,footerWordmark.clientWidth - 2);
  if (baseSize > 0 && naturalWidth > 0 && targetWidth > 0) {
    footerWordmark.style.fontSize = `${baseSize * targetWidth / naturalWidth}px`;
  }
}

/* Mobile keeps the desktop grid language with two uninterrupted side rules.
   Horizontal rules are measured from the live, reflowed white sections so
   they continue through both gray gutters at the exact section edges. */
const mobileRuleLayer = document.createElement('div');
mobileRuleLayer.className = 'mobile-rule-layer';
mobileRuleLayer.setAttribute('aria-hidden','true');
for (const side of ['left','right']) {
  const rule = document.createElement('span');
  rule.className = `mobile-side-rule is-${side}`;
  mobileRuleLayer.append(rule);
}
stage.append(mobileRuleLayer);

const MOBILE_RULE_TARGET_SELECTOR = [
  '.stage > .hero',
  '.stage > .stats',
  '.stage > .easier',
  '.stage > .lovehead',
  '.stage > .sec-c',
  '.stage > .sec-a',
  '.stage > .sec-b',
  '.stage > .sec-d',
  '.stage > .sec-f',
  '.stage > .sec-e',
  '.stage > .sec-g'
].join(',');
let mobileRuleFrame = 0;

function syncMobileSectionRules() {
  cancelAnimationFrame(mobileRuleFrame);
  mobileRuleFrame = requestAnimationFrame(() => {
    mobileRuleFrame = 0;
    mobileRuleLayer.querySelectorAll('.mobile-content-rule').forEach(rule => rule.remove());
    if (!mobileLayout.matches) return;

    const stageRect = stage.getBoundingClientRect();
    const edges = new Set();
    document.querySelectorAll(MOBILE_RULE_TARGET_SELECTOR).forEach(section => {
      if (getComputedStyle(section).display === 'none') return;
      const rect = section.getBoundingClientRect();
      edges.add(Math.round(rect.top - stageRect.top));
      edges.add(Math.round(rect.bottom - stageRect.top));
    });

    const fragment = document.createDocumentFragment();
    [...edges].sort((a,b) => a - b).forEach(top => {
      const rule = document.createElement('span');
      rule.className = 'mobile-content-rule';
      rule.style.top = `${top}px`;
      fragment.append(rule);
    });
    mobileRuleLayer.append(fragment);
  });
}

/* The board itself is transformed to fit the window, so a fixed header must
   live outside it. Clone the visible nav into a fixed, equally scaled plate;
   the original remains in the board only as a layout source. */
const fixedHeader = document.createElement('header');
fixedHeader.className = 'fixed-header';
const fixedHeaderInner = document.createElement('div');
fixedHeaderInner.className = 'fixed-header-inner';
const fixedHeaderPlate = document.createElement('div');
fixedHeaderPlate.className = 'fixed-header-plate';
const fixedHeaderGutLeft = document.createElement('div');
fixedHeaderGutLeft.className = 'fixed-header-gut l';
const fixedHeaderGutRight = document.createElement('div');
fixedHeaderGutRight.className = 'fixed-header-gut r';

['.brand', '.seg', '.navbtns'].forEach(selector => {
  const source = document.querySelector(`.hero > ${selector}`);
  if (!source) return;
  fixedHeaderPlate.append(source.cloneNode(true));
  source.setAttribute('aria-hidden', 'true');
  source.querySelectorAll('a, button').forEach(control => control.tabIndex = -1);
});

fixedHeaderInner.append(fixedHeaderGutLeft, fixedHeaderGutRight, fixedHeaderPlate);
fixedHeader.append(fixedHeaderInner);
document.body.append(fixedHeader);

function fit() {
  const w = document.documentElement.clientWidth;
  // A tab that has not laid out yet (opened in the background, printing) reports
  // 0 here; scaling by 0 collapses the whole board and it never recovers.
  if (!w) return;
  if (mobileLayout.matches) {
    SCALE = 1;
    stage.style.removeProperty('transform');
    stage.style.removeProperty('height');
    viewport.style.removeProperty('height');
    pagegrid.style.removeProperty('height');
    pagegrid.style.removeProperty('--grid-line');
    pagegrid.style.removeProperty('background-size');
    pagegrid.style.removeProperty('background-position');
    fixedHeader.style.removeProperty('height');
    fixedHeader.style.removeProperty('--grid-line');
    fixedHeaderInner.style.removeProperty('transform');
    root.style.removeProperty('--fixed-header-h');
    root.style.removeProperty('--fixed-plate-left');
    root.style.removeProperty('--fixed-plate-width');
    fitMobileHeroVisual();
    fitMobileFooterWordmark();
    syncMobileSectionRules();
    return;
  }
  /* Tablets keep the desktop board intact, but expose one 76px grid column
     beside the 1616px white plate instead of desktop's two. Cropping one
     authored gutter column from each side preserves every desktop coordinate,
     separator and interaction without reflowing the composition. */
  const visibleBoardWidth = tabletLayout.matches ? BOARD_W - (2 * 76) : BOARD_W;
  const s = Math.min(1, w / visibleBoardWidth);
  const t = tabletLayout.matches
    ? -76 * s
    : (w - BOARD_W * s) / 2;                // desktop centres the complete board
  SCALE = s;

  // translate first, then scale about the top-left: a point p lands at t + s*p
  stage.style.transform = `translateX(${t}px) scale(${s})`;
  const boardHeight = root.dataset.mode === 'tpa'
    ? Math.max(760, window.innerHeight / s)
    : BOARD_H;
  root.style.setProperty('--tpa-pageh', `${boardHeight}px`);
  stage.style.height = `${boardHeight}px`;
  viewport.style.height = (boardHeight * s) + 'px';

  // extend the grid to the window edges, phase-locked to the board's squares
  const sq = 76 * s;
  pagegrid.style.height = (boardHeight * s) + 'px';
  pagegrid.style.setProperty('--grid-line', `${s}px`);
  pagegrid.style.backgroundSize = `${sq}px ${sq}px`;
  pagegrid.style.backgroundPosition = `${t}px 0`;

  // Keep the fixed header's bottom seam on a physical pixel. At scaled
  // viewport widths, 76*s is often fractional and softens the 1px rule.
  const dpr = window.devicePixelRatio || 1;
  const crispHeaderHeight = Math.round(76 * s * dpr) / dpr;
  const plateLeft = t + 152 * s;
  const plateWidth = 1616 * s;
  fixedHeader.style.height = `${crispHeaderHeight}px`;
  root.style.setProperty('--fixed-header-h', `${crispHeaderHeight}px`);
  root.style.setProperty('--fixed-plate-left', `${plateLeft}px`);
  root.style.setProperty('--fixed-plate-width', `${plateWidth}px`);
  fixedHeader.style.setProperty('--grid-line', `${s}px`);
  fixedHeaderInner.style.transform = `translateX(${t}px) scale(${s})`;
  fitMobileHeroVisual();
  fitMobileFooterWordmark();
  syncMobileSectionRules();
}
fit();
addEventListener('resize', fit);
addEventListener('load', fit);
document.fonts?.ready.then(fit);
// catches the first real layout in a tab that started at zero width
new ResizeObserver(fit).observe(document.documentElement);
new ResizeObserver(syncMobileSectionRules).observe(stage);
mobileLayout.addEventListener?.('change',syncMobileSectionRules);
tabletLayout.addEventListener?.('change',fit);

/* ── Interactive square grid ──────────────────────────────────────────────
   Gutters use 76px columns while the 1616px plate uses twenty-one 77px-ish
   columns (the final one closes at the plate edge). The overlay follows those
   authored boundaries, so hover and ripple cells never drift off the rules. */
const gridFxLayer = document.createElement('div');
gridFxLayer.className = 'grid-fx-layer';
gridFxLayer.setAttribute('aria-hidden', 'true');
stage.append(gridFxLayer);

const hoverGridCell = document.createElement('span');
hoverGridCell.className = 'grid-fx-cell';
gridFxLayer.append(hoverGridCell);

// Reuse a small set of compositor-animated cells for the cursor trail. This
// avoids allocating and removing DOM nodes on every crossed grid square.
const GRID_TRAIL_POOL_SIZE = 28;
const gridTrailCells = Array.from({ length:GRID_TRAIL_POOL_SIZE }, () => {
  const trailCell = document.createElement('span');
  trailCell.className = 'grid-trail-cell';
  gridFxLayer.insertBefore(trailCell,hoverGridCell);
  return trailCell;
});
let gridTrailCursor = 0;
let previousTrailCell = null;

const GRID_COLUMNS = (() => {
  const columns = [];
  for (let i = 0; i < 2; i++) columns.push({ left:i * 76, width:76 });
  for (let i = 0; i < 21; i++) {
    const left = 152 + i * 77;
    columns.push({ left, width:Math.min(77, 1768 - left) });
  }
  columns.push({ left:1768, width:76 }, { left:1844, width:76 });
  return columns;
})();

function gridCellAt(clientX, clientY) {
  const rect = stage.getBoundingClientRect();
  const x = (clientX - rect.left) / SCALE;
  const y = (clientY - rect.top) / SCALE;
  if (x < 0 || x >= BOARD_W || y < 0 || y >= BOARD_H) return null;
  const columnIndex = GRID_COLUMNS.findIndex(column => x >= column.left && x < column.left + column.width);
  if (columnIndex < 0) return null;
  return { columnIndex, rowIndex:Math.floor(y / 76) };
}

function gridCellBox(columnIndex, rowIndex) {
  const column = GRID_COLUMNS[columnIndex];
  if (!column || rowIndex < 0 || rowIndex * 76 >= BOARD_H) return null;
  return {
    left:column.left,
    top:rowIndex * 76,
    width:column.width,
    height:Math.min(76, BOARD_H - rowIndex * 76)
  };
}

function isExposedGridElement(element) {
  if (!element) return false;
  if (element.closest('.receipt-sheet,.receipt-slot')) return false;
  return Boolean(element.closest('.squares,.gut,.sec-g'));
}

function gridSurfaceForBox(box) {
  const rect = stage.getBoundingClientRect();
  const x = rect.left + (box.left + box.width / 2) * SCALE;
  const y = rect.top + (box.top + box.height / 2) * SCALE;
  // Look through receipts and other overlays so a drop can still pulse the
  // exposed grid surface underneath the card.
  const element = document.elementsFromPoint(x, y).find(isExposedGridElement);
  if (!isExposedGridElement(element)) return null;
  return element?.closest('.gut,.sec-g,.b7') ? 'gray' : 'white';
}

function setGridSurfaceTone(element, surface) {
  element.classList.toggle('is-grid-white', surface === 'white');
  element.classList.toggle('is-grid-gray', surface === 'gray');
}

function positionGridFxCell(element, box) {
  element.style.left = `${box.left}px`;
  element.style.top = `${box.top}px`;
  element.style.width = `${box.width}px`;
  element.style.height = `${box.height}px`;
}

function animateGridTrailCell(box,surface) {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const trailCell = gridTrailCells[gridTrailCursor++ % GRID_TRAIL_POOL_SIZE];
  trailCell.getAnimations().forEach(animation => animation.cancel());
  positionGridFxCell(trailCell,box);
  setGridSurfaceTone(trailCell,surface);
  trailCell.animate(
    [
      { opacity:.34,offset:0 },
      { opacity:.2,offset:.34 },
      { opacity:0,offset:1 }
    ],
    { duration:720,easing:'cubic-bezier(.16,1,.3,1)',fill:'both' }
  );
}

// Fill any cells skipped between pointer frames so a fast cursor still leaves
// one continuous stepped trail rather than a row of disconnected flashes.
function paintGridTrail(fromCell,toCell) {
  let columnIndex = fromCell?.columnIndex ?? toCell.columnIndex;
  let rowIndex = fromCell?.rowIndex ?? toCell.rowIndex;
  const columnStep = Math.sign(toCell.columnIndex - columnIndex);
  const rowStep = Math.sign(toCell.rowIndex - rowIndex);

  while (columnIndex !== toCell.columnIndex) {
    columnIndex += columnStep;
    const box = gridCellBox(columnIndex,rowIndex);
    const surface = box && gridSurfaceForBox(box);
    if (box && surface) animateGridTrailCell(box,surface);
  }
  while (rowIndex !== toCell.rowIndex) {
    rowIndex += rowStep;
    const box = gridCellBox(columnIndex,rowIndex);
    const surface = box && gridSurfaceForBox(box);
    if (box && surface) animateGridTrailCell(box,surface);
  }
}

let gridHoverFrame = 0;
stage.addEventListener('pointermove', event => {
  if (mobileLayout.matches) return;
  if (event.pointerType && event.pointerType !== 'mouse' && event.pointerType !== 'pen') return;
  cancelAnimationFrame(gridHoverFrame);
  gridHoverFrame = requestAnimationFrame(() => {
    const cell = gridCellAt(event.clientX, event.clientY);
    const box = cell && gridCellBox(cell.columnIndex, cell.rowIndex);
    const surface = box && gridSurfaceForBox(box);
    if (!box || !surface || !isExposedGridElement(event.target)) {
      hoverGridCell.classList.remove('is-visible');
      previousTrailCell = null;
      return;
    }
    if (!previousTrailCell ||
        previousTrailCell.columnIndex !== cell.columnIndex ||
        previousTrailCell.rowIndex !== cell.rowIndex) {
      paintGridTrail(previousTrailCell,cell);
      previousTrailCell = cell;
    }
    positionGridFxCell(hoverGridCell, box);
    setGridSurfaceTone(hoverGridCell, surface);
    hoverGridCell.classList.add('is-visible');
  });
});
stage.addEventListener('pointerleave', () => {
  hoverGridCell.classList.remove('is-visible');
  previousTrailCell = null;
});

const GRID_RIPPLE_STEP_MS = 58;
const GRID_RIPPLE_RADIUS = 6;

function pulseGridAt(clientX, clientY, resolvedOrigin = null, originTokAlreadyPlayed = false) {
  const origin = resolvedOrigin || gridCellAt(clientX, clientY);
  if (!origin) return;

  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const radius = reducedMotion ? 0 : GRID_RIPPLE_RADIUS;
  const visited = new Set();
  const audibleRings = new Set();
  const queue = [{ ...origin, distance:0 }];

  while (queue.length) {
    const { columnIndex, rowIndex, distance } = queue.shift();
    const key = `${columnIndex}:${rowIndex}`;
    if (visited.has(key) || distance > radius) continue;
    visited.add(key);

    const box = gridCellBox(columnIndex, rowIndex);
    const surface = box && gridSurfaceForBox(box);
    // Non-grid content is a hard barrier: do not paint it or enqueue cells
    // beyond it. This keeps waves inside contiguous white/gray grid regions.
    if (!box || !surface) continue;

    const pulse = document.createElement('span');
    pulse.className = 'grid-ripple-cell';
    setGridSurfaceTone(pulse, surface);
    pulse.style.setProperty('--ripple-delay', `${distance * GRID_RIPPLE_STEP_MS}ms`);
    positionGridFxCell(pulse, box);
    gridFxLayer.append(pulse);
    setTimeout(() => pulse.remove(), 850 + distance * GRID_RIPPLE_STEP_MS);
    audibleRings.add(distance);

    if (distance === radius) continue;
    queue.push(
      { columnIndex:columnIndex - 1, rowIndex, distance:distance + 1 },
      { columnIndex:columnIndex + 1, rowIndex, distance:distance + 1 },
      { columnIndex, rowIndex:rowIndex - 1, distance:distance + 1 },
      { columnIndex, rowIndex:rowIndex + 1, distance:distance + 1 },
    );
  }

  playRippleWave(
    [...audibleRings].sort((a, b) => a - b),
    !originTokAlreadyPlayed
  );
}

stage.addEventListener('click', event => {
  if (mobileLayout.matches) return;
  const onPrinterHousing = Boolean(event.target.closest?.('.receipt-slot'));
  if (!isExposedGridElement(event.target) && !onPrinterHousing) return;
  const origin = gridCellAt(event.clientX,event.clientY);
  const box = origin && gridCellBox(origin.columnIndex,origin.rowIndex);
  const surface = box && gridSurfaceForBox(box);
  if (!origin || !box || !surface) return;

  // A fast press can arrive before the pointermove rAF. Resolve the hover and
  // ripple from this one cell so the visible highlight can never sit a row
  // above or below the pulse origin.
  positionGridFxCell(hoverGridCell,box);
  setGridSurfaceTone(hoverGridCell,surface);
  hoverGridCell.classList.add('is-visible');
  pulseGridAt(event.clientX,event.clientY,origin,true);
});

/* ── Printed receipt CTA → sign-in surface ───────────────────────────────
   Let the existing grid wave acknowledge the click, glide the document back
   to its beginning, then raise a compact receipt form over a live gray grid. */
const authTrigger = document.querySelector('[data-auth-trigger]');
const authScreen = document.querySelector('.auth-screen');
const authReceipt = authScreen?.querySelector('.auth-receipt');
const authGridFx = authScreen?.querySelector('.auth-grid-fx');
const authClose = authScreen?.querySelector('.auth-close');
const authEmail = authScreen?.querySelector('input[type="email"]');
const authPassword = authScreen?.querySelector('input[type="password"]');
const authPasswordToggle = authScreen?.querySelector('.auth-password-toggle');
const authForm = authScreen?.querySelector('.auth-form');
const authReducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
const authHoverGridCell = document.createElement('span');
authHoverGridCell.className = 'grid-fx-cell is-grid-gray auth-grid-ripple';
authGridFx?.append(authHoverGridCell);
let authTimers = [];
let authOpening = false;
let authPreviousOverflow = '';
let authHoverFrame = 0;

function authDelay(callback, delay) {
  const timer = setTimeout(() => {
    authTimers = authTimers.filter(item => item !== timer);
    callback();
  }, delay);
  authTimers.push(timer);
}

function clearAuthTimers() {
  authTimers.forEach(clearTimeout);
  authTimers = [];
}

function authGridCellAt(clientX, clientY) {
  if (!authScreen) return null;
  const size = parseFloat(getComputedStyle(authScreen).getPropertyValue('--auth-grid-size')) || 76;
  const wrapOffset = value => ((value % size) + size) % size;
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

function positionAuthGridCell(element, cell) {
  element.style.left = `${cell.left}px`;
  element.style.top = `${cell.top}px`;
  element.style.width = `${cell.size}px`;
  element.style.height = `${cell.size}px`;
}

function pulseAuthGrid(clientX, clientY) {
  if (!authScreen || !authGridFx) return;
  const origin = authGridCellAt(clientX, clientY);
  if (!origin) return;
  const { size, offsetX, offsetY, column:originColumn, row:originRow } = origin;
  const radius = authReducedMotion.matches ? 0 : GRID_RIPPLE_RADIUS;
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
      cell.style.left = `${left}px`;
      cell.style.top = `${top}px`;
      cell.style.width = `${Math.min(size, innerWidth - left)}px`;
      cell.style.height = `${Math.min(size, innerHeight - top)}px`;
      cell.style.setProperty('--ripple-delay', `${distance * GRID_RIPPLE_STEP_MS}ms`);
      authGridFx.append(cell);
      setTimeout(() => cell.remove(), 850 + distance * GRID_RIPPLE_STEP_MS);
      audibleRings.add(distance);
    }
  }

  playRippleWave([...audibleRings].sort((a, b) => a - b));
}

function revealAuth() {
  if (!authScreen) return;
  authEmail?.blur();
  authPassword?.blur();
  if (window.silverScroll) window.silverScroll.to(0, { immediate:true });
  else window.scrollTo(0, 0);
  window.silverScroll?.pause();
  authScreen.hidden = false;
  authPreviousOverflow = root.style.overflow;
  root.style.overflow = 'hidden';
  requestAnimationFrame(() => requestAnimationFrame(() => {
    document.body.classList.add('auth-active');
    authScreen.classList.add('is-visible');
    authReceipt?.focus({ preventScroll:true });
    pulseAuthGrid(innerWidth / 2, innerHeight / 2);
  }));
}

function openAuth(event, { afterTear = false } = {}) {
  event?.preventDefault();
  if (!authScreen || authOpening || authScreen.classList.contains('is-visible')) return;
  authOpening = true;
  clearAuthTimers();
  primeRippleAudio();

  const rect = authTrigger?.getBoundingClientRect();
  if (rect && !afterTear) pulseGridAt(rect.left + rect.width / 2, rect.top + rect.height / 2);

  const quiet = authReducedMotion.matches;
  /* A completed tear already has a 1.22s gravity animation. Let the receipt
     nearly clear the viewport before dissolving the page, then overlap the
     last fraction of that fade with the auth receipt's gentle rise. */
  const fadeDelay = quiet ? 0 : afterTear ? 900 : 170;
  const revealDelay = quiet ? 0 : afterTear ? 1380 : 610;
  authDelay(() => {
    document.body.classList.add('auth-leaving');
    window.silverScroll
      ? window.silverScroll.to(0, { immediate:quiet })
      : window.scrollTo({ top:0, behavior:quiet ? 'auto' : 'smooth' });
  }, fadeDelay);
  authDelay(() => {
    revealAuth();
    authOpening = false;
  }, revealDelay);
}

function closeAuth() {
  if (!authScreen || authScreen.hidden) return;
  clearAuthTimers();
  authOpening = false;
  authScreen.classList.remove('is-visible');
  document.body.classList.remove('auth-active', 'auth-leaving');
  root.style.overflow = authPreviousOverflow;
  window.silverScroll?.resume();
  authDelay(() => {
    authScreen.hidden = true;
    authTrigger?.focus({ preventScroll:true });
  }, authReducedMotion.matches ? 0 : 440);
}

authTrigger?.addEventListener('click', openAuth);
authClose?.addEventListener('click', closeAuth);
authScreen?.addEventListener('pointermove', event => {
  if (event.pointerType && event.pointerType !== 'mouse' && event.pointerType !== 'pen') return;
  cancelAnimationFrame(authHoverFrame);
  authHoverFrame = requestAnimationFrame(() => {
    if (event.target !== authScreen) {
      authHoverGridCell.classList.remove('is-visible');
      return;
    }
    const cell = authGridCellAt(event.clientX, event.clientY);
    if (!cell) return;
    positionAuthGridCell(authHoverGridCell, cell);
    authHoverGridCell.classList.add('is-visible');
  });
});
authScreen?.addEventListener('pointerleave', () => authHoverGridCell.classList.remove('is-visible'));
authScreen?.addEventListener('click', event => {
  if (event.target === authScreen) pulseAuthGrid(event.clientX, event.clientY);
});
authForm?.addEventListener('submit', event => event.preventDefault());
authScreen?.querySelectorAll('a[href="#"]').forEach(link => link.addEventListener('click', event => event.preventDefault()));
authPasswordToggle?.addEventListener('click', () => {
  if (!authPassword) return;
  const show = authPassword.type === 'password';
  authPassword.type = show ? 'text' : 'password';
  authPasswordToggle.setAttribute('aria-label', show ? 'Hide password' : 'Show password');
  authPassword.focus({ preventScroll:true });
});
document.addEventListener('keydown', event => {
  if (event.key === 'Escape' && authScreen?.classList.contains('is-visible')) closeAuth();
});

/* Press F / Shift+F to audition site-wide faces. Google Fonts load only when
   selected; supplied local faces are bundled with the site. */
const HEADING_FONTS = [
  { name: 'Systemia', category: 'Sans', stack: '"Systemia", "Geist", "SF Pro", "SF Pro Display", "SF Pro Text", -apple-system, BlinkMacSystemFont, "Inter", sans-serif' },
  { name: 'Supreme', category: 'Sans', stack: '"Supreme", "Systemia", sans-serif' },
  { name: 'Futura', category: 'Geometric Sans', stack: '"Futura", "Systemia", sans-serif' },
  { name: 'Apfel Grotezk', category: 'Grotesk', stack: '"Apfel Grotezk", "Systemia", sans-serif' },
  { name: 'Amiamie', category: 'Sans', stack: '"Amiamie", "Systemia", sans-serif' },
  { name: 'Aktiv Grotesk', category: 'Grotesk', stack: '"Aktiv Grotesk", "Systemia", sans-serif' },
  { name: 'Geist', category: 'Sans', google: 'Geist' },
  { name: 'SF Pro', category: 'System Sans', stack: '-apple-system, BlinkMacSystemFont, "SF Pro Display", sans-serif' },
  { name: 'Inter', category: 'Sans', google: 'Inter' },
];
const fontToast = document.createElement('div');
fontToast.className = 'font-switch-toast';
fontToast.setAttribute('role', 'status');
fontToast.setAttribute('aria-live', 'polite');
document.body.append(fontToast);

let headingFontIndex = 0;
try { localStorage.removeItem('silver-heading-font'); } catch {}

function loadHeadingFont(font) {
  if (!font.google) return;
  const id = `heading-font-${font.google.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`;
  if (document.getElementById(id)) return;
  const link = document.createElement('link');
  link.id = id;
  link.rel = 'stylesheet';
  link.href = `https://fonts.googleapis.com/css2?family=${encodeURIComponent(font.google).replace(/%20/g, '+')}&display=swap`;
  document.head.append(link);
}

function applyHeadingFont(showToast = false) {
  const font = HEADING_FONTS[headingFontIndex];
  loadHeadingFont(font);
  const stack = font.stack || `"${font.google}", ${font.category === 'Serif' ? 'serif' : font.category === 'Mono' ? 'monospace' : 'sans-serif'}`;
  root.dataset.headingFont = font.name.toLowerCase().replace(/[^a-z0-9]+/g, '-');
  root.style.setProperty('--sans', stack);
  root.style.setProperty('--heading-font', stack);
  if (!showToast) return;
  fontToast.textContent = `${headingFontIndex + 1}/${HEADING_FONTS.length} · ${font.name} · ${font.category}`;
  fontToast.classList.remove('show');
  requestAnimationFrame(() => fontToast.classList.add('show'));
  clearTimeout(applyHeadingFont._timer);
  applyHeadingFont._timer = setTimeout(() => fontToast.classList.remove('show'), 1400);
}
applyHeadingFont();

document.addEventListener('keydown', event => {
  if (event.repeat || event.altKey || event.ctrlKey || event.metaKey) return;
  if (event.key.toLowerCase() !== 'f') return;
  if (event.target.closest('input, textarea, select, [contenteditable="true"]')) return;
  headingFontIndex = (headingFontIndex + (event.shiftKey ? -1 : 1) + HEADING_FONTS.length) % HEADING_FONTS.length;
  applyHeadingFont(true);
});

/* Consumer / TPA */
document.querySelectorAll('.seg-o').forEach(opt => {
  opt.addEventListener('click', () => {
    root.dataset.mode = opt.dataset.set;
    document.querySelectorAll('.seg-o').forEach(o => {
      const on = o === opt;
      o.classList.toggle('on', on);
      o.setAttribute('aria-selected', String(on));
    });
    fit();
    if (root.dataset.mode === 'tpa') {
      const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
      window.silverScroll
        ? window.silverScroll.to(0, { immediate:calm })
        : scrollTo({ top:0, behavior:calm ? 'auto' : 'smooth' });
    }
  });
});

/* ── Scroll-fed closing receipt ───────────────────────────────────────────
   Native on purpose: the print effect must still work if the optional Motion
   CDN is slow or blocked. The section's live viewport position is the source
   of truth, so fast scrolling and reverse scrolling both land correctly. */
const printScene = document.querySelector('.sec-g');
const printedReceipt = printScene?.querySelector('.receipt-sheet');
const printSlot = printScene?.querySelector('.receipt-slot');

if (printScene && printedReceipt) {
  const reducePrintMotion = matchMedia('(prefers-reduced-motion: reduce)');
  let printFrame = 0;
  let printSlotPageY = 0;

  const paintPrint = progress => {
    const hidden = (1 - progress) * 100;
    printedReceipt.style.transform = `translate3d(0, -${hidden}%, 0)`;
    printedReceipt.style.opacity = String(Math.min(1, progress * 7));
  };

  const renderPrint = () => {
    printFrame = 0;
    if (root.dataset.mode === 'tpa') {
      return;
    }

    if (reducePrintMotion.matches) {
      printedReceipt.style.transform = 'none';
      printedReceipt.style.opacity = '1';
      return;
    }

    const slotTop = printSlotPageY - scrollY;
    const start = innerHeight * 0.78;
    const end = innerHeight * 0.05;
    const raw = Math.min(1, Math.max(0, (start - slotTop) / (start - end)));
    paintPrint(raw * raw * (3 - 2 * raw));
  };

  const requestPrint = () => {
    if (!printFrame) printFrame = requestAnimationFrame(renderPrint);
  };

  const cachePrintMetrics = () => {
    const anchor = printSlot || printScene;
    printSlotPageY = anchor.getBoundingClientRect().top + scrollY;
    requestPrint();
  };

  addEventListener('scroll', requestPrint, { passive:true });
  addEventListener('resize', cachePrintMetrics);
  addEventListener('load', cachePrintMetrics);
  reducePrintMotion.addEventListener?.('change', requestPrint);
  cachePrintMetrics();
}

/* Paper-specific hover response. The sheet stays anchored in the printer
   mouth and bends as an S-curve: its upper plane comes toward the viewer while
   its lower plane recedes. This avoids rotating the receipt like a rigid card. */
const receiptPaper = printScene?.querySelector('.cta-receipt');
const receiptHoverArea = receiptPaper?.closest('.receipt-sheet');
const paperReduceMotion = matchMedia('(prefers-reduced-motion: reduce)');
const finePointer = matchMedia('(hover: hover) and (pointer: fine)');

if (receiptPaper && receiptHoverArea &&
    (finePointer.matches || mobileLayout.matches) && !paperReduceMotion.matches) {
  const receiptShadow = receiptPaper.closest('.receipt-shadow');
  const receiptPageCurl = receiptShadow?.querySelector('.receipt-page-curl');
  const curlState = {
    active:false, moved:false, pointerId:-1,
    startX:0, startY:0, startWidth:0,
    width:0, targetWidth:0,
    frame:0, progress:0, resetTimer:0, clickResetTimer:0,
    side:'right'
  };

  const clamp = (value, min, max) => Math.min(max,Math.max(min,value));
  const pageCurlHotWidth = rect => Math.min(56,rect.width * .06);
  const pageCurlLimits = () => ({
    width:receiptPaper.offsetWidth * .98,
    height:receiptPaper.offsetHeight
  });

  const receiptTearAudio = (() => {
    const AudioContextClass = window.AudioContext || window.webkitAudioContext;
    if (!AudioContextClass) {
      return { begin(){}, drag(){}, end(){} };
    }

    let context;
    let master;
    let noiseBuffer;
    let lastPull = 0;
    let lastGrainAt = 0;

    const ensureAudio = () => {
      if (!context) {
        context = new AudioContextClass();
        master = context.createGain();
        master.gain.value = .52;
        master.connect(context.destination);

        const duration = .65;
        noiseBuffer = context.createBuffer(1,Math.ceil(context.sampleRate * duration),context.sampleRate);
        const data = noiseBuffer.getChannelData(0);
        let fiber = 0;
        for (let index = 0; index < data.length; index++) {
          const white = Math.random() * 2 - 1;
          fiber = fiber * .91 + white * .09;
          const crack = Math.random() < .006 ? (Math.random() * 2 - 1) * 1.8 : 0;
          data[index] = white * .54 + fiber * .42 + crack;
        }
      }
      if (context.state === 'suspended') context.resume().catch(() => {});
    };

    const grain = (level,duration,brightness,side,delay = 0) => {
      if (!context || !noiseBuffer || document.hidden) return;
      const now = context.currentTime + delay;
      const source = context.createBufferSource();
      const highpass = context.createBiquadFilter();
      const lowpass = context.createBiquadFilter();
      const presence = context.createBiquadFilter();
      const gain = context.createGain();
      const panner = context.createStereoPanner?.();

      source.buffer = noiseBuffer;
      source.playbackRate.value = .78 + Math.random() * .56;
      highpass.type = 'highpass';
      highpass.frequency.value = 430 + Math.random() * 280;
      highpass.Q.value = .55;
      lowpass.type = 'lowpass';
      lowpass.frequency.value = brightness * (.82 + Math.random() * .28);
      lowpass.Q.value = .45;
      presence.type = 'peaking';
      presence.frequency.value = 1650 + Math.random() * 1050;
      presence.Q.value = .8;
      presence.gain.value = 3.5;

      source.connect(highpass);
      highpass.connect(lowpass);
      lowpass.connect(presence);
      presence.connect(gain);
      if (panner) {
        panner.pan.value = side === 'right' ? .22 : -.22;
        gain.connect(panner);
        panner.connect(master);
      } else {
        gain.connect(master);
      }

      gain.gain.setValueAtTime(.0001,now);
      gain.gain.exponentialRampToValueAtTime(Math.max(.001,level),now + .004);
      gain.gain.exponentialRampToValueAtTime(.0001,now + duration);
      const offset = Math.random() * Math.max(.01,noiseBuffer.duration - duration - .02);
      source.start(now,offset,duration + .015);
      source.stop(now + duration + .025);
    };

    return {
      begin(){
        ensureAudio();
        lastPull = 0;
        lastGrainAt = performance.now();
      },
      drag(pull,progress,side){
        if (!context) return;
        const now = performance.now();
        const advance = Math.max(0,pull - lastPull);
        const elapsed = Math.max(1,now - lastGrainAt);
        const speed = advance / elapsed;
        const spacing = clamp(46 - speed * 58,17,46);
        if (advance > 1.1 && elapsed >= spacing) {
          const level = clamp(.035 + speed * .22 + progress * .055,.035,.19);
          const duration = clamp(.032 + advance * .0015,.032,.075);
          grain(level,duration,5100 + progress * 1200,side);
          if (advance > 10 && Math.random() < .42) {
            grain(level * .52,duration * .62,3200,side,.012 + Math.random() * .014);
          }
          lastGrainAt = now;
        }
        lastPull = pull;
      },
      end(complete,side){
        if (!context || !complete) return;
        grain(.24,.105,5600,side);
        grain(.15,.072,3500,side,.024);
        grain(.075,.052,1900,side,.072);
      }
    };
  })();

  const topTearPoints = (width,progress,side) => {
    const left = width * .01;
    const right = width * .99;
    const amount = clamp(progress,0,1);
    if (amount <= .001) return [`${left.toFixed(2)}px 0px`,`${right.toFixed(2)}px 0px`];

    const tornWidth = (right - left) * amount;
    const teeth = Math.max(1,Math.round(tornWidth / 20));
    const halfTooth = tornWidth / (teeth * 2);
    const points = [];

    if (side === 'left') {
      for (let i = 0; i <= teeth * 2; i++) {
        points.push(`${(left + halfTooth * i).toFixed(2)}px ${i % 2 ? '10px' : '0px'}`);
      }
      if (amount < .999) points.push(`${right.toFixed(2)}px 0px`);
    } else {
      const start = right - tornWidth;
      if (amount < .999) points.push(`${left.toFixed(2)}px 0px`,`${start.toFixed(2)}px 0px`);
      for (let i = 0; i <= teeth * 2; i++) {
        points.push(`${(start + halfTooth * i).toFixed(2)}px ${i % 2 ? '10px' : '0px'}`);
      }
    }
    return points;
  };

  const clearPageCurl = () => {
    receiptPaper.style.removeProperty('clip-path');
    if (receiptPageCurl) receiptPageCurl.style.opacity = '0';
    dispatchEvent(new CustomEvent('silver:receipt-fold',{
      detail:{ visible:false }
    }));
    if (!curlState.active && !receiptShadow?.classList.contains('is-flung')) {
      printScene?.classList.remove('is-receipt-free');
    }
  };

  const renderDetachedTop = () => {
    /* The detached state owns a persistent two-sided tear mask. Remove the
       progressive inline clip so it cannot flatten or cover those top teeth. */
    receiptPaper.style.removeProperty('clip-path');
    if (receiptPageCurl) receiptPageCurl.style.opacity = '0';
    dispatchEvent(new CustomEvent('silver:receipt-fold',{
      detail:{ visible:false }
    }));
  };

  const renderPageCurl = foldWidth => {
    if (!receiptPageCurl || foldWidth < .6) {
      clearPageCurl();
      return;
    }
    const width = receiptPaper.offsetWidth;
    const height = receiptPaper.offsetHeight;
    const limits = pageCurlLimits();
    const cutWidth = clamp(foldWidth,1,limits.width);
    const foldX = curlState.side === 'right'
      ? width * .99 - cutWidth
      : width * .01 + cutWidth;
    /* Perspective shortens the turned mesh by a few pixels. Let the flat face
       continue underneath it so the hinge reads as a crease, never a gap. */
    const seamOverlap = clamp(2 + cutWidth * .06,2,6);

    if (curlState.side === 'right') {
      const flatEdge = Math.min(width * .99,foldX + seamOverlap);
      receiptPaper.style.clipPath = `polygon(${(width * .01).toFixed(2)}px 0px,${flatEdge.toFixed(2)}px 0px,${flatEdge.toFixed(2)}px ${height}px,${(width * .01).toFixed(2)}px ${height}px)`;
    } else {
      const flatEdge = Math.max(width * .01,foldX - seamOverlap);
      receiptPaper.style.clipPath = `polygon(${flatEdge.toFixed(2)}px 0px,${(width * .99).toFixed(2)}px 0px,${(width * .99).toFixed(2)}px ${height}px,${flatEdge.toFixed(2)}px ${height}px)`;
    }

    const progress = clamp(cutWidth / limits.width,0,1);
    receiptPageCurl.style.opacity = '1';
    dispatchEvent(new CustomEvent('silver:receipt-fold',{
      detail:{
        visible:true,
        width,height,
        side:curlState.side,
        foldX,foldWidth:cutWidth,
        progress,
        dragging:curlState.active
      }
    }));
  };

  const animatePageCurl = () => {
    curlState.frame = 0;
    const delta = curlState.targetWidth - curlState.width;
    curlState.width += delta * (curlState.active ? .58 : .46);
    renderPageCurl(curlState.width);

    const moving = Math.abs(delta) > .12;
    if (moving) curlState.frame = requestAnimationFrame(animatePageCurl);
    else if (curlState.targetWidth < .6) {
      curlState.width = 0;
      clearPageCurl();
    }
  };

  const requestPageCurl = () => {
    if (!curlState.frame) curlState.frame = requestAnimationFrame(animatePageCurl);
  };

  const pageCurlSideAt = (event,rect) => {
    const fromLeft = event.clientX - rect.left;
    const fromRight = rect.right - event.clientX;
    const hotWidth = pageCurlHotWidth(rect);
    if (fromLeft >= 0 && fromLeft <= hotWidth) return 'left';
    if (fromRight >= 0 && fromRight <= hotWidth) return 'right';
    return null;
  };

  const setPageCurlHover = (event,rect) => {
    const side = pageCurlSideAt(event,rect);
    if (!side) {
      receiptShadow?.classList.remove('is-page-curl-ready');
      curlState.targetWidth = 0;
      requestPageCurl();
      return false;
    }
    curlState.side = side;
    const fromSide = side === 'right' ? rect.right - event.clientX : event.clientX - rect.left;
    const strength = 1 - fromSide / pageCurlHotWidth(rect);
    curlState.targetWidth = 12 + strength * 28;
    receiptShadow?.classList.add('is-page-curl-ready');
    requestPageCurl();
    return true;
  };

  const beginPageCurl = (event,rect) => {
    clearTimeout(curlState.resetTimer);
    curlState.side = pageCurlSideAt(event,rect) || curlState.side;
    curlState.active = true;
    curlState.moved = false;
    curlState.pointerId = event.pointerId;
    curlState.startX = event.clientX;
    curlState.startY = event.clientY;
    curlState.startWidth = Math.max(12,curlState.width);
    curlState.progress = 0;
    receiptTearAudio.begin(curlState.side);
    receiptShadow?.classList.remove('is-top-torn');
    receiptShadow?.classList.add('is-top-tearing');
    receiptShadow?.classList.remove('is-page-curl-ready');
    receiptShadow?.classList.add('is-page-turning');
    printScene?.classList.add('is-receipt-free');
    receiptHoverArea.setPointerCapture(event.pointerId);
    curlState.targetWidth = curlState.startWidth;
    requestPageCurl();
  };

  const dragPageCurl = (event,rect) => {
    const scaleX = receiptPaper.offsetWidth / Math.max(1,rect.width);
    const pullX = Math.max(0,
      curlState.side === 'right'
        ? curlState.startX - event.clientX
        : event.clientX - curlState.startX
    ) * scaleX;
    const { width:maxWidth } = pageCurlLimits();
    curlState.targetWidth = clamp(
      curlState.startWidth + pullX,
      12,
      maxWidth
    );
    curlState.progress = clamp(curlState.targetWidth / maxWidth,0,1);
    receiptTearAudio.drag(pullX,curlState.progress,curlState.side);
    if (pullX > 6) curlState.moved = true;
    requestPageCurl();
  };

  const restoreReceipt = () => {
    if (!receiptShadow) return;
    receiptShadow.classList.add('is-restoring');
    receiptShadow.classList.remove(
      'is-flung','is-flung-left','is-flung-right','is-detached',
      'is-page-turning','is-page-curl-ready','is-top-tearing','is-top-torn'
    );
    curlState.active = false;
    curlState.progress = 0;
    curlState.targetWidth = 0;
    curlState.width = 0;
    clearPageCurl();
    printScene?.classList.remove('is-receipt-free');
    requestAnimationFrame(() => requestAnimationFrame(() => receiptShadow.classList.remove('is-restoring')));
  };

  const finishPageCurl = event => {
    if (!curlState.active || event.pointerId !== curlState.pointerId) return false;
    curlState.active = false;
    try { receiptHoverArea.releasePointerCapture(event.pointerId); } catch {}
    receiptShadow?.classList.remove('is-page-turning');
    clearTimeout(curlState.clickResetTimer);
    curlState.clickResetTimer = setTimeout(() => { curlState.moved = false; },0);
    const completeTear = event.type === 'pointerup' && curlState.moved && curlState.progress > .82;
    receiptTearAudio.end(completeTear,curlState.side);
    if (completeTear && receiptShadow) {
      if (curlState.frame) cancelAnimationFrame(curlState.frame);
      curlState.frame = 0;
      renderDetachedTop();
      receiptShadow.classList.add(
        'is-top-torn','is-detached','is-flung',
        curlState.side === 'right' ? 'is-flung-left' : 'is-flung-right'
      );
      clearTimeout(curlState.resetTimer);
      /* Let the gravity-driven fall finish before silently returning the sheet
         to the printer for the next interaction. */
      curlState.resetTimer = setTimeout(restoreReceipt,1260);
      openAuth(undefined,{ afterTear:true });
    } else {
      receiptShadow?.classList.remove('is-top-tearing','is-top-torn');
      curlState.targetWidth = 0;
      requestPageCurl();
    }
    return true;
  };

  receiptHoverArea.addEventListener('pointermove', event => {
    if (curlState.active) return;
    const rect = receiptPaper.getBoundingClientRect();
    setPageCurlHover(event,rect);
  }, { passive:true });

  receiptHoverArea.addEventListener('pointerleave', () => {
    if (curlState.active) return;
    receiptShadow?.classList.remove('is-page-curl-ready');
    curlState.targetWidth = 0;
    requestPageCurl();
  });

  receiptHoverArea.addEventListener('pointerdown', event => {
    if (event.button !== 0 || event.target.closest('a,button') ||
        receiptShadow?.classList.contains('is-flung')) return;
    const rect = receiptPaper.getBoundingClientRect();
    if (pageCurlSideAt(event,rect)) {
      beginPageCurl(event,rect);
    }
  });

  receiptHoverArea.addEventListener('pointermove', event => {
    if (curlState.active && event.pointerId === curlState.pointerId) {
      dragPageCurl(event,receiptPaper.getBoundingClientRect());
      event.preventDefault();
      return;
    }
  }, { passive:false });

  const finishPaperGesture = event => finishPageCurl(event);
  receiptHoverArea.addEventListener('pointerup', finishPaperGesture);
  receiptHoverArea.addEventListener('pointercancel', finishPaperGesture);
  // Capture release globally so a quick corner pull can finish even after the
  // pointer has moved beyond the receipt.
  addEventListener('pointerup',finishPaperGesture,{ capture:true });
  addEventListener('pointercancel',finishPaperGesture,{ capture:true });
  receiptHoverArea.addEventListener('lostpointercapture', event => {
    if (curlState.active) finishPageCurl(event);
  });
  receiptHoverArea.addEventListener('click', event => {
    if (!curlState.moved) return;
    event.preventDefault();
    event.stopPropagation();
    curlState.moved = false;
  }, true);
}

/* ── Floating design controls ───────────────────────────────────────────── */
const themeFab = document.querySelector('.theme-fab');
const themePopover = document.querySelector('.theme-popover');
const themeClose = document.querySelector('.theme-close');
const themeReset = document.querySelector('.theme-reset');
const themeInputs = [...document.querySelectorAll('[data-theme-var]')];
const themeDefaults = {
  '--bg':'#ededed',
  '--white':'#ffffff',
  '--outer-rule':'#d4d4d4',
  '--rule':'#e6e6e6',
  '--lime':'#ccf565',
  '--primary':'#080a0b',
  '--ink':'#171717',
  '--printer':'#d8d8d8',
  '--footer-wordmark':'#d1d1d1',
};

const setThemeToken = (name, value) => {
  root.style.setProperty(name, value);
  if (name === '--primary') {
    root.style.setProperty('--btn', value);
    const rgb = [1, 3, 5].map(i => parseInt(value.slice(i, i + 2), 16) / 255);
    const linear = rgb.map(channel => channel <= 0.03928 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4);
    const luminance = 0.2126 * linear[0] + 0.7152 * linear[1] + 0.0722 * linear[2];
    root.style.setProperty('--primary-ink', luminance > 0.46 ? '#171717' : '#ffffff');
  }
  const input = themeInputs.find(field => field.dataset.themeVar === name);
  if (input) input.value = value;
};

/* Theme auditions are intentionally session-only. Clear the older persisted
   format and explicitly overwrite browser-restored color input state so every
   refresh begins from the authored gray palette. */
try {
  localStorage.removeItem('silver-design-tokens');
  localStorage.removeItem('silver-theme');
} catch {}
Object.entries(themeDefaults).forEach(([name, value]) => setThemeToken(name, value));

const toggleThemePopover = force => {
  if (!themeFab || !themePopover) return;
  const open = force ?? themePopover.hidden;
  themePopover.hidden = !open;
  themeFab.setAttribute('aria-expanded', String(open));
  themeFab.setAttribute('aria-label', open ? 'Close design controls' : 'Open design controls');
  if (open) themeInputs[0]?.focus();
};

themeFab?.addEventListener('click', () => toggleThemePopover());
themeClose?.addEventListener('click', () => toggleThemePopover(false));
themeInputs.forEach(input => input.addEventListener('input', () => {
  setThemeToken(input.dataset.themeVar, input.value);
}));
themeReset?.addEventListener('click', () => {
  Object.entries(themeDefaults).forEach(([name, value]) => setThemeToken(name, value));
});
document.addEventListener('pointerdown', event => {
  if (themePopover?.hidden || themePopover?.contains(event.target) || themeFab?.contains(event.target)) return;
  toggleThemePopover(false);
});
document.addEventListener('keydown', event => {
  if (event.key === 'Escape' && themePopover && !themePopover.hidden) {
    toggleThemePopover(false);
    themeFab?.focus();
  }
});

/* ── The "how it works" video drives the stepper ──────────────────────────
   The lime chip follows the video: step 1, then 2, then 3. CUES are the points
   in the video where each step begins, as a fraction of its duration — even
   thirds by default. If the footage changes pace, edit these three numbers and
   nothing else needs to move. */
const CUES = [0, 1 / 3, 2 / 3];

const video = document.querySelector('.how');
const steps = [...document.querySelectorAll('.step')];

if (steps.length) {
  const chips = steps.map(s => s.querySelector('.n'));
  const setActive = (i, progress = 0) => {
    chips.forEach((c, k) => c.classList.toggle('on', k === i));
    steps.forEach((step, k) => {
      step.classList.toggle('is-active', k === i);
      step.setAttribute('aria-expanded', String(k === i));
      step.style.setProperty('--step-progress', k === i ? `${Math.max(0, Math.min(1, progress)) * 100}%` : '0%');
    });
  };

  const stepAt = t => {
    let i = 0;
    for (let k = 0; k < CUES.length; k++) if (t >= CUES[k]) i = k;
    return Math.min(i, steps.length - 1);
  };

  if (video) {
    // timeupdate only fires while playing, so seeked covers scrubbing and the
    // step-click jump while the video is paused or off-screen
    const sync = () => {
      if (!video.duration) return;
      const t = video.currentTime / video.duration;
      const i = stepAt(t);
      const end = CUES[i + 1] ?? 1;
      setActive(i, (t - CUES[i]) / (end - CUES[i]));
    };
    ['timeupdate', 'seeked', 'loadedmetadata'].forEach(e => video.addEventListener(e, sync));
    if ('requestVideoFrameCallback' in video) {
      const syncFrame = () => {
        sync();
        video.requestVideoFrameCallback(syncFrame);
      };
      video.requestVideoFrameCallback(syncFrame);
    }

    // jump to a step's moment in the video
    steps.forEach((step, i) => {
      step.tabIndex = 0;
      const seek = () => {
        if (!video.duration) return;
        video.currentTime = CUES[i] * video.duration + 0.05;
        video.play().catch(() => {});
      };
      step.addEventListener('click', seek);
      step.addEventListener('keydown', e => {
        if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); seek(); }
      });
    });

    // Only run while it is actually on screen, and never in a hidden tab.
    const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
    let visible = false;
    const update = () => {
      if (visible && !document.hidden && !calm) video.play().catch(() => {});
      else video.pause();
    };
    new IntersectionObserver(([e]) => { visible = e.isIntersecting; update(); },
                             { threshold: 0.3 }).observe(video);
    document.addEventListener('visibilitychange', update);

    // if the file never loads, the stepper still responds to hover
    video.addEventListener('error', () => {
      steps.forEach((step, i) => step.addEventListener('mouseenter', () => setActive(i)));
    }, { once: true });
  } else {
    steps.forEach((step, i) => step.addEventListener('mouseenter', () => setActive(i)));
  }
}


/* ── Draggable receipts ────────────────────────────────────────────────────
   The receipts sit in .cards, whose own origin is board (228, 2433). They may
   be dragged anywhere over the square grid band, and land on a grid crossing.
   Pointer deltas arrive in screen pixels, so every one is divided by SCALE to
   become board pixels — otherwise dragging drifts as the board scales down. */
const CARDS_X = 228, CARDS_Y = 2433;        // exactly 76px inside the plate
const FIELD = { l: 228, r: 1692, t: 2052, b: 2964 };   // preserve 76px side padding
const UX = 1616 / 21, UY = 76;              // column / row pitch
const GRID_X = 228, GRID_Y = 2052;          // receipt field's first snap line

const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));

function limits(card) {
  const { offsetLeft: left, offsetTop: top, offsetWidth: w, offsetHeight: h } = card;
  return {
    dxMin: FIELD.l - CARDS_X - left, dxMax: FIELD.r - CARDS_X - left - w,
    dyMin: FIELD.t - CARDS_Y - top,  dyMax: FIELD.b - CARDS_Y - top - h,
  };
}

function place(card, dx, dy) {
  const L = limits(card);
  card._dx = clamp(dx, L.dxMin, L.dxMax);
  card._dy = clamp(dy, L.dyMin, L.dyMax);
  card.style.setProperty('--dx', card._dx + 'px');
  card.style.setProperty('--dy', card._dy + 'px');
}

// nearest grid crossing to the card's current offset, as a dx/dy pair
function snapTarget(card) {
  const boardX = CARDS_X + card.offsetLeft + card._dx;
  const boardY = CARDS_Y + card.offsetTop + card._dy;
  const sx = GRID_X + Math.round((boardX - GRID_X) / UX) * UX;
  const sy = GRID_Y + Math.round((boardY - GRID_Y) / UY) * UY;
  const L = limits(card);
  return {
    dx: clamp(card._dx + (sx - boardX), L.dxMin, L.dxMax),
    dy: clamp(card._dy + (sy - boardY), L.dyMin, L.dyMax),
  };
}
function snap(card) { const t = snapTarget(card); place(card, t.dx, t.dy); }

let zTop = 30;   // NB: not `top` — window.top is a non-configurable global

document.querySelectorAll('.card').forEach(card => {
  card._dx = 0; card._dy = 0;

  card.addEventListener('pointerdown', e => {
    if (mobileLayout.matches) return;
    if (e.button !== 0) return;
    const x0 = e.clientX, y0 = e.clientY, dx0 = card._dx, dy0 = card._dy;
    let dragged = false;
    card.setPointerCapture(e.pointerId);
    card.classList.add('dragging');
    card.style.zIndex = ++zTop;

    const move = ev => {
      const moveX = ev.clientX - x0;
      const moveY = ev.clientY - y0;
      if (!dragged && Math.hypot(moveX, moveY) >= 4) dragged = true;
      place(card, dx0 + moveX / SCALE, dy0 + moveY / SCALE);
    };
    const finish = (ev, shouldPulse) => {
      card.removeEventListener('pointermove', move);
      card.removeEventListener('pointerup', up);
      card.removeEventListener('pointercancel', cancel);
      card.classList.remove('dragging');
      snap(card);
      if (shouldPulse && dragged) pulseGridAt(ev.clientX, ev.clientY);
    };
    const up = ev => finish(ev, true);
    const cancel = ev => finish(ev, false);
    card.addEventListener('pointermove', move);
    card.addEventListener('pointerup', up, { once: true });
    card.addEventListener('pointercancel', cancel, { once: true });
    e.preventDefault();
  });

  // one grid cell per arrow press, for anyone not using a pointer
  card.addEventListener('keydown', e => {
    if (mobileLayout.matches) return;
    const step = { ArrowLeft: [-UX, 0], ArrowRight: [UX, 0], ArrowUp: [0, -UY], ArrowDown: [0, UY] }[e.key];
    if (!step) return;
    card.style.zIndex = ++zTop;
    place(card, card._dx + step[0], card._dy + step[1]);
    snap(card);
    e.preventDefault();
  });
});


/* ── Grid guard ────────────────────────────────────────────────────────────
   The board's whole visual system is 1px rules on a 76px row / 77px column
   module. If any element lands on a fractional pixel, the browser rounds that
   element and the background gradient meant to sit under it independently, and
   the result is a doubled or offset line — the failure that kept reappearing.
   Fractions creep in from calc() divisions (calc(w/21)), flex `1fr` on an odd
   width, and percentage widths. This flags them at the source instead of
   leaving them to be spotted by eye in a screenshot. Local dev only. */
if (['localhost', '127.0.0.1'].includes(location.hostname)) {
  addEventListener('load', () => {
    if (mobileLayout.matches) return;
    const stageEl = document.querySelector('.stage');

    // Structural check first. Everything on the board must live inside .stage,
    // because that is the element the scale transform is on. A section placed
    // outside it renders at raw board size while the rest scales — invisible at
    // exactly 1920px wide, and badly offset at every other width.
    const orphans = [...document.querySelectorAll('.plate, .sec, .sec-g, .cards, .stats')]
      .filter(el => !stageEl.contains(el))
      .map(el => el.className || el.tagName);
    if (orphans.length) {
      console.error(`[grid] ${orphans.length} block(s) are outside .stage and will not ` +
                    `scale with the board:\n  ` + orphans.join('\n  '));
    }

    const stage = stageEl.getBoundingClientRect();
    const s = stage.width / BOARD_W;
    // Measure in BOARD coordinates, not screen ones. Below 1920 the stage is
    // scaled by a fraction, so every element sits on a fractional device pixel
    // and a screen-space check would flag the whole page on every load.
    const bx = v => (v - stage.left) / s;
    const off = v => Math.abs(v - Math.round(v)) > 0.02;
    const bad = [];
    // Only elements that actually paint a rule matter. A shrink-to-fit heading
    // ends on a fractional pixel because of text metrics, and that is fine —
    // flagging it would train us to ignore the warning.
    const paintsARule = cs =>
      cs.backgroundImage !== 'none' ||
      [cs.borderLeftWidth, cs.borderRightWidth, cs.borderTopWidth, cs.borderBottomWidth]
        .some(w => parseFloat(w) > 0);

    document.querySelectorAll('.stage *').forEach(el => {
      const cs = getComputedStyle(el);
      if (!paintsARule(cs)) return;
      const b = el.getBoundingClientRect();
      const l = bx(b.left), r = bx(b.right);
      if (off(l) || off(r)) bad.push(`${el.className || el.tagName}  ${l.toFixed(2)} → ${r.toFixed(2)}`);
    });
    if (bad.length) {
      console.warn(`[grid] ${bad.length} element(s) are off the pixel grid — ` +
                   `1px rules will render doubled or offset:\n  ` + bad.join('\n  '));
    }

    // The page keeps a one-column inset on both sides: every content block
    // lives in plate 77 → 1540, which is what .stats and .cards establish. A
    // block anchored to the plate edge instead reads as shoved to that side,
    // even though it is perfectly on the grid.
    const wide = [];
    document.querySelectorAll(
      '.stats, .cards, .lovehead, .easier > *, .sec > *, .sec-g > *'
    ).forEach(el => {
      // Right-side logo grids intentionally run to the plate edge.
      if (el.matches('.cellgrid.right')) return;
      const b = el.getBoundingClientRect();
      if (!b.width) return;
      const l = Math.round(bx(b.left)  - 152);
      const r = Math.round(bx(b.right) - 152);
      if (l < 76 || r > 1541) wide.push(`${el.className || el.tagName}  ${l} → ${r}`);
    });
    if (wide.length) {
      console.warn(`[grid] ${wide.length} block(s) break the 77 → 1540 measure — ` +
                   `the section will read as offset:\n  ` + wide.join('\n  '));
    }
  });
}


/* A brand logo swaps in for the wordmark only once its file actually loads, so
   an empty assets/logos/ folder degrades to clean type instead of broken images. */
document.querySelectorAll('.cellgrid .logo').forEach(img => {
  const show = () => img.closest('li').classList.add('has-logo');
  if (img.complete && img.naturalWidth) show();
  else img.addEventListener('load', show, { once: true });
});


/* Eligibility rows drive a three-shot product carousel beside them. Pointer
   and keyboard both count, so tabbing the list previews as well as hovering.

   The drift runs by default on whichever shot is showing — the first row's
   sunscreen until someone says otherwise — so the preview never sits on one
   frozen product waiting to be discovered. Hovering or tabbing a row only
   changes which shot is drifting. */
const shots = [...document.querySelectorAll('.preview-shot')];
if (shots.length) {
  const previewBox = document.querySelector('.preview');
  const previewCalm = matchMedia('(prefers-reduced-motion: reduce)');
  const CAROUSEL_SPEED = 64; // board pixels per second
  let carouselFrame = 0;
  let previewVisible = false;

  const stopCarousel = () => {
    cancelAnimationFrame(carouselFrame);
    carouselFrame = 0;
  };

  const startCarousel = shot => {
    stopCarousel();
    const frameStep = parseFloat(getComputedStyle(shot).getPropertyValue('--frame-step')) || 384;
    const loopDistance = frameStep * 3;
    // A second run of the three products sits after the originals, so resetting
    // by one run lands on an identical frame. Picking the offset up where it
    // was left means a pause never shows as a jump.
    let offset = parseFloat(shot.style.getPropertyValue('--frame-offset')) || 0;
    let last = performance.now();

    const move = now => {
      // A backgrounded tab resumes with a large gap; clamp it so the shot never
      // skips most of a product in a single frame.
      const delta = Math.min(64, now - last);
      last = now;
      offset = (offset + CAROUSEL_SPEED * delta / 1000) % loopDistance;
      shot.style.setProperty('--frame-offset', `${offset}px`);
      shot.dataset.frame = Math.round(offset / frameStep) % 3;
      carouselFrame = requestAnimationFrame(move);
    };
    carouselFrame = requestAnimationFrame(move);
  };

  const shownShot = () => shots.find(shot => shot.classList.contains('on')) || shots[0];

  /* The resting state: the shown shot keeps drifting. Hover and focus start
     their own run on another shot and hand back to this on the way out. */
  const restCarousel = () => {
    if (previewVisible && !previewCalm.matches) startCarousel(shownShot());
    else stopCarousel();
  };

  document.querySelectorAll('.ledger li').forEach(row => {
    const show = () => {
      const i = +row.dataset.i;
      shots.forEach((s, k) => s.classList.toggle('on', k === i));
      const shot = shots[i];
      stopCarousel();
      shot.style.setProperty('--frame-offset', '0px');
      shot.dataset.frame = 0;
      if (!previewCalm.matches) startCarousel(shot);
    };
    row.addEventListener('mouseenter', show);
    row.addEventListener('mouseleave', restCarousel);
    row.addEventListener('click', show);
    row.addEventListener('focus', show);
    row.addEventListener('blur', restCarousel);
  });

  // Off-screen the drift is work nobody sees, and section C sits far enough
  // down the page that it is off screen for most of a visit.
  if (previewBox) {
    new IntersectionObserver(entries => {
      previewVisible = entries[0].isIntersecting;
      restCarousel();
    }, { threshold: 0 }).observe(previewBox);
  }

  previewCalm.addEventListener?.('change', restCarousel);
}


/* A soft notification-like tok for primary mouse/trackpad clicks. The audio
   context is created lazily inside the gesture so browsers allow playback. */
let clickAudio;
const UI_SOUNDS_ENABLED = false;
const CLICK_TOK_ENABLED = true;
const UI_SOUND_LEVEL = .05;
const RIPPLE_SOUND_LEVEL = .065;

function primeRippleAudio() {
  const AudioEngine = window.AudioContext || window.webkitAudioContext;
  if (!AudioEngine) return;
  clickAudio ||= new AudioEngine();
  if (clickAudio.state === 'suspended') clickAudio.resume().catch(() => {});
}

function createTokBuffer(audio) {
  const duration = .012;
  const buffer = audio.createBuffer(
    1,
    Math.ceil(audio.sampleRate * duration),
    audio.sampleRate
  );
  const samples = buffer.getChannelData(0);
  for (let i = 0; i < samples.length; i++) {
    const t = i / audio.sampleRate;
    samples[i] = (Math.random() * 2 - 1) * Math.exp(-t * 320);
  }
  return buffer;
}

function scheduleTok(audio, buffer, start, level = RIPPLE_SOUND_LEVEL) {
  // The two warm-mid bands are one compact sound: a soft body plus the small
  // notification-like tap the ripple already uses at its origin.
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

function playRippleWave(rings, includeOriginTok = true) {
  if (!rings.length || document.hidden) return;
  const AudioEngine = window.AudioContext || window.webkitAudioContext;
  if (!AudioEngine) return;
  clickAudio ||= new AudioEngine();

  const sound = () => {
    const now = clickAudio.currentTime + .004;
    const buffer = createTokBuffer(clickAudio);
    if (includeOriginTok) scheduleTok(clickAudio, buffer, now);

    // Each visible ring gets the same tiny filtered tap. Noise has no musical
    // pitch, and the narrow transient feels tactile without adding bass rumble.
    rings.filter(distance => distance > 0).forEach(distance => {
      const start = now + distance * GRID_RIPPLE_STEP_MS / 1000;
      const tap = clickAudio.createBufferSource();
      const tapFilter = clickAudio.createBiquadFilter();
      const gain = clickAudio.createGain();
      tap.buffer = buffer;
      tapFilter.type = 'bandpass';
      tapFilter.frequency.value = 1040;
      tapFilter.Q.value = .9;
      gain.gain.setValueAtTime(.0001, start);
      gain.gain.exponentialRampToValueAtTime(
        RIPPLE_SOUND_LEVEL * Math.max(.32, 1 - distance * .11),
        start + .001
      );
      gain.gain.exponentialRampToValueAtTime(.0001, start + .013);
      tap.connect(tapFilter).connect(gain).connect(clickAudio.destination);
      tap.start(start);
    });
  };

  if (clickAudio.state === 'suspended') clickAudio.resume().then(sound).catch(() => {});
  else sound();
}

function playClick() {
  if (!CLICK_TOK_ENABLED || document.hidden) return;
  const AudioEngine = window.AudioContext || window.webkitAudioContext;
  if (!AudioEngine) return;
  clickAudio ||= new AudioEngine();

  const sound = () => {
    const now = clickAudio.currentTime + .004;
    scheduleTok(clickAudio, createTokBuffer(clickAudio), now);
  };

  if (clickAudio.state === 'suspended') clickAudio.resume().then(sound).catch(() => {});
  else sound();
}

/* A dry graphite scribble on paper, timed to the stat highlight sweep. It reuses the
   click audio context, which means it only runs after a real pointer gesture
   has unlocked audio in the browser. */
function playHighlighterDrag() {
  if (!UI_SOUNDS_ENABLED || !clickAudio || clickAudio.state !== 'running' ||
      matchMedia('(prefers-reduced-motion: reduce)').matches) return;

  const now = clickAudio.currentTime;
  const duration = .23 + Math.random() * .06;
  const buffer = clickAudio.createBuffer(
    1,
    Math.ceil(clickAudio.sampleRate * duration),
    clickAudio.sampleRate
  );
  const samples = buffer.getChannelData(0);
  let paperGrain = 0;
  let pressure = .5 + Math.random() * .18;
  let pressureFrom = pressure;
  let pressureTo = pressure;
  let segmentStart = 0;
  let segmentEnd = Math.floor(clickAudio.sampleRate * (.012 + Math.random() * .02));

  for (let i = 0; i < samples.length; i++) {
    const t = i / clickAudio.sampleRate;
    const fadeIn = Math.min(1, t / .018);
    const fadeOut = Math.min(1, (duration - t) / .035);
    const white = Math.random() * 2 - 1;
    paperGrain = paperGrain * .72 + white * .28;

    // Pencil pressure wanders between irregular targets. Smoothstep joins
    // remove the pulsing rhythm while retaining natural hand variation.
    if (i >= segmentEnd) {
      pressureFrom = pressureTo;
      pressureTo = .3 + Math.random() * .48;
      segmentStart = i;
      segmentEnd = i + Math.floor(clickAudio.sampleRate * (.009 + Math.random() * .026));
    }
    const progress = Math.min(1, (i - segmentStart) / Math.max(1, segmentEnd - segmentStart));
    const smooth = progress * progress * (3 - 2 * progress);
    pressure = pressureFrom + (pressureTo - pressureFrom) * smooth;

    const fibreCatch = Math.random() > .996 ? (Math.random() * .42) : 0;
    samples[i] = (white * .58 + paperGrain * .62 + fibreCatch) *
      pressure * fadeIn * fadeOut;
  }

  const drag = clickAudio.createBufferSource();
  const paperBand = clickAudio.createBiquadFilter();
  const paperCut = clickAudio.createBiquadFilter();
  const soften = clickAudio.createBiquadFilter();
  const gain = clickAudio.createGain();
  drag.buffer = buffer;
  paperBand.type = 'bandpass';
  paperBand.frequency.setValueAtTime(2750 + Math.random() * 500, now);
  paperBand.frequency.linearRampToValueAtTime(2250 + Math.random() * 450, now + duration);
  paperBand.Q.value = .42;
  paperCut.type = 'highpass';
  paperCut.frequency.value = 800;
  soften.type = 'lowpass';
  soften.frequency.value = 7000;
  gain.gain.value = UI_SOUND_LEVEL;
  drag.connect(paperCut).connect(paperBand).connect(soften).connect(gain).connect(clickAudio.destination);

  drag.start(now);
}

/* The footer wordmark is a material sampler. Each activation preserves its
   letter geometry and advances only the surface treatment. */
const footerWordmarkEffects = [
  ['soft','soft gray'],
  ['paper','paper white'],
  ['graphite','graphite'],
  ['silver','bright silver'],
  ['dither','dither'],
  ['shimmer','shimmer'],
  ['halftone','halftone'],
  ['crosshatch','crosshatch'],
  ['scanline','scanlines'],
  ['checker','checker']
];
let footerWordmarkEffectIndex = 0;

footerWordmark?.addEventListener('click', () => {
  footerWordmarkEffectIndex = (footerWordmarkEffectIndex + 1) % footerWordmarkEffects.length;
  const [effect,label] = footerWordmarkEffects[footerWordmarkEffectIndex];
  footerWordmark.dataset.wordmarkEffect = effect;
  footerWordmark.setAttribute('aria-label', `Silver wordmark: ${label}. Click for the next treatment.`);
  if (!matchMedia('(prefers-reduced-motion: reduce)').matches) {
    footerWordmarkText?.animate(
      [{ opacity:.62 },{ opacity:1 }],
      { duration:280,easing:'cubic-bezier(.22,1,.36,1)' }
    );
  }
});

document.querySelectorAll('.stat, h1:has(.marker-text), h2:has(.marker-text)').forEach(target => {
  target.addEventListener('mouseenter', playHighlighterDrag);
});

document.addEventListener('pointerdown', event => {
  if (event.pointerType === 'mouse' && event.button === 0) playClick();
}, { capture:true });

/* ── Mobile receipt carousel ───────────────────────────────────────────────
   On phones the receipts stop being draggable and become a horizontal
   scroller. Drift that scroller gently leftward so the testimonials read as a
   carousel without asking anyone to swipe, while leaving the native scroller —
   and with it swipe, momentum and accessibility — completely intact.

   Snapping is suspended while the drift runs. Mandatory snap re-anchors the
   scroller every time the scroll settles, which fights a per-frame nudge and
   shows up as jitter; toggling it back on mid-scroll is worse, since it yanks
   to the nearest card the moment a finger lands. */
const CAROUSEL_PX_PER_SECOND = 28;    // a slow read, not a marquee
const CAROUSEL_RESUME_MS = 2600;      // quiet time before the drift resumes
const CAROUSEL_RAMP_SECONDS = .7;     // drift eases back to speed, never snaps
const CAROUSEL_FLICK_MAX = 2600;      // px/s ceiling, so a fast flick stays readable
const CAROUSEL_FLICK_FRICTION = .94;  // per 60fps frame
const CAROUSEL_FLICK_FLOOR = 8;       // px/s below which a coast is spent
const carouselCalm = matchMedia('(prefers-reduced-motion: reduce)');
const receiptCarousels = new Map();

function buildReceiptCarousel(track) {
  const originals = [...track.children];
  if (originals.length < 2) return null;

  /* A seamless loop needs a second copy of the run: once the scroller passes
     the end of the originals it is rewound by exactly that width, landing on
     an identical frame. The copies are decorative — the screen reader and the
     tab order already have the originals. */
  const clones = originals.map(card => {
    const clone = card.cloneNode(true);
    clone.classList.remove('motion-reveal','dragging');
    clone.removeAttribute('style');
    clone.setAttribute('aria-hidden','true');
    clone.setAttribute('tabindex','-1');
    clone.dataset.carouselClone = 'true';
    track.append(clone);
    return clone;
  });

  const state = {
    clones,
    frame:0,
    last:0,
    idleTimer:0,
    paused:false,
    visible:false,
    loopWidth:0,
    dragging:false,
    velocity:0,   // px/s carried out of a flick
    speed:0,      // px/s the drift is currently running at
    lastMove:0,
    // The drift position is held here as a float rather than accumulated on
    // scrollLeft. That property's getter snaps to the device pixel grid, so a
    // sub-pixel `scrollLeft += 0.37` reads back as the value it started from
    // and the motion never accumulates — dead at DPR 1 and on iOS, uneven
    // where the grid happens to be finer.
    offset:0,
  };

  const measure = () => {
    state.loopWidth = clones[0].offsetLeft - originals[0].offsetLeft;
  };

  const wrapOffset = () => {
    if (!state.loopWidth) return;
    if (state.offset >= state.loopWidth) state.offset -= state.loopWidth;
    else if (state.offset < 0) state.offset += state.loopWidth;
  };

  const step = now => {
    state.frame = requestAnimationFrame(step);
    // A backgrounded tab resumes with a large gap; clamp it so the receipts
    // never cross a third of the run in a single frame.
    const delta = Math.min(64,now - state.last) / 1000;
    state.last = now;

    if (!state.visible || !state.loopWidth || state.dragging) {
      // The hand owns the offset mid-drag; reading scrollLeft back would only
      // round the drag's precision away against the device pixel grid.
      if (!state.dragging) state.offset = track.scrollLeft;
      return;
    }

    if (Math.abs(state.velocity) > CAROUSEL_FLICK_FLOOR) {
      // A flick keeps running and slows on its own, the way a shove along a
      // counter does. This outranks the pause: it is still the user's motion.
      state.offset += state.velocity * delta;
      state.velocity *= Math.pow(CAROUSEL_FLICK_FRICTION,delta * 60);
      state.speed = 0;
    } else if (state.paused) {
      state.velocity = 0;
      // Native touch momentum moves the scroller itself, so follow it.
      state.offset = track.scrollLeft;
      return;
    } else {
      state.velocity = 0;
      // Ease back up to the drift instead of snapping to full speed the
      // instant the quiet period lapses.
      state.speed += (CAROUSEL_PX_PER_SECOND - state.speed) *
        Math.min(1,delta / CAROUSEL_RAMP_SECONDS);
      state.offset += state.speed * delta;
    }

    wrapOffset();
    track.scrollLeft = state.offset;
  };

  const resume = () => {
    clearTimeout(state.idleTimer);
    state.idleTimer = setTimeout(() => { state.paused = false; },CAROUSEL_RESUME_MS);
  };
  const hold = () => {
    state.paused = true;
    state.speed = 0;
    clearTimeout(state.idleTimer);
  };

  /* A finger gets native scrolling, momentum and overscroll for free. A mouse
     gets nothing, so give it drag-to-scroll: in a desktop mobile view that is
     the only way to move the receipts by hand. */
  let dragX = 0;

  state.onPointerDown = event => {
    hold();
    if (event.pointerType !== 'mouse' || event.button !== 0) return;
    state.dragging = true;
    state.velocity = 0;
    state.lastMove = event.timeStamp || performance.now();
    dragX = event.clientX;
    state.offset = track.scrollLeft;
    track.classList.add('is-dragging');
    // Capture keeps a drag alive when the cursor leaves the track, but it
    // throws on a pointer the browser no longer considers active. Nothing
    // below it should be lost to that.
    try { track.setPointerCapture(event.pointerId); } catch { /* not active */ }
  };

  state.onPointerMove = event => {
    if (!state.dragging) return;
    const dx = event.clientX - dragX;
    dragX = event.clientX;

    // Smooth the per-event velocity: raw deltas are noisy enough that a flick
    // would otherwise be decided by whichever single frame landed last.
    const now = event.timeStamp || performance.now();
    const elapsed = Math.max(1,now - state.lastMove) / 1000;
    state.lastMove = now;
    const instant = Math.max(-CAROUSEL_FLICK_MAX,
      Math.min(CAROUSEL_FLICK_MAX,-dx / elapsed));
    state.velocity = state.velocity * .7 + instant * .3;

    state.offset -= dx;
    // Dragging wraps exactly as the drift does, so the run stays endless in
    // the hand as well as on its own.
    wrapOffset();
    track.scrollLeft = state.offset;
  };

  state.onPointerUp = event => {
    if (state.dragging) {
      state.dragging = false;
      track.classList.remove('is-dragging');
      try {
        if (event && track.hasPointerCapture(event.pointerId)) {
          track.releasePointerCapture(event.pointerId);
        }
      } catch { /* already released */ }
    }
    resume();
  };
  state.onWheel = () => { hold(); resume(); };
  state.onFocusIn = () => hold();
  state.onFocusOut = () => resume();
  state.onResize = () => measure();

  track.addEventListener('pointerdown',state.onPointerDown,{ passive:true });
  track.addEventListener('pointermove',state.onPointerMove,{ passive:true });
  track.addEventListener('pointerup',state.onPointerUp,{ passive:true });
  track.addEventListener('pointercancel',state.onPointerUp,{ passive:true });
  track.addEventListener('touchend',state.onPointerUp,{ passive:true });
  track.addEventListener('wheel',state.onWheel,{ passive:true });
  track.addEventListener('focusin',state.onFocusIn);
  track.addEventListener('focusout',state.onFocusOut);

  // A hidden track — the audience the visitor is not looking at — never
  // intersects, so this doubles as the switch that keeps it idle.
  state.observer = new IntersectionObserver(entries => {
    state.visible = entries[0].isIntersecting;
  },{ threshold:0 });
  state.observer.observe(track);

  state.resizeObserver = new ResizeObserver(state.onResize);
  state.resizeObserver.observe(track);

  track.classList.add('is-carousel');
  measure();
  state.offset = track.scrollLeft;
  state.last = performance.now();
  state.frame = requestAnimationFrame(step);
  return state;
}

function destroyReceiptCarousel(track,state) {
  cancelAnimationFrame(state.frame);
  clearTimeout(state.idleTimer);
  state.observer?.disconnect();
  state.resizeObserver?.disconnect();
  track.removeEventListener('pointerdown',state.onPointerDown);
  track.removeEventListener('pointermove',state.onPointerMove);
  track.removeEventListener('pointerup',state.onPointerUp);
  track.removeEventListener('pointercancel',state.onPointerUp);
  track.removeEventListener('touchend',state.onPointerUp);
  track.removeEventListener('wheel',state.onWheel);
  track.removeEventListener('focusin',state.onFocusIn);
  track.removeEventListener('focusout',state.onFocusOut);
  state.clones.forEach(clone => clone.remove());
  track.classList.remove('is-carousel','is-dragging');
  track.scrollLeft = 0;
}

function syncReceiptCarousels() {
  const wanted = mobileLayout.matches && !carouselCalm.matches;
  document.querySelectorAll('.cards').forEach(track => {
    const existing = receiptCarousels.get(track);
    if (wanted && !existing) {
      const state = buildReceiptCarousel(track);
      if (state) receiptCarousels.set(track,state);
    } else if (!wanted && existing) {
      destroyReceiptCarousel(track,existing);
      receiptCarousels.delete(track);
    }
  });
}

mobileLayout.addEventListener?.('change',syncReceiptCarousels);
carouselCalm.addEventListener?.('change',syncReceiptCarousels);
syncReceiptCarousels();
