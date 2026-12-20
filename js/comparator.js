/**
 * Ateliê - Reference Comparator
 * Side-by-side comparison with independent zoom/pan
 */

import { $, esc, toast, openModal, sanitizeUrl } from './ui.js';
import { getObjectURL } from './store.js';

const freshZoom = () => ({ scale: 1, x: 0, y: 0 });
const sourceURL = item => getObjectURL(item.blob instanceof Blob ? item.blob : null) || sanitizeUrl(item.url);
const clamp = (n, min, max) => Math.min(max, Math.max(min, n));
let opening = false;
let compareState = {
  items: [], // max 4
  zoom: {}, // { itemId: { scale, x, y } }
  activeItem: null,
  syncZoom: false, mode: 'grid', split: 50, opacity: 50, grayscale: false, mirror: false, guides: false, pairZoom: freshZoom()
};

// Initialize comparator
export function initComparator() {
  // Styles are in CSS
}

// Open comparator modal with selected items
export async function openComparator(initialItems = [], { choose = false } = {}) {
  if (opening) return;
  opening = true;
  try {
  const { byType } = await import('./store.js'); const refs = byType('ref').filter(i => !i.deletedAt);
  compareState.items = [...new Map(initialItems.filter(i => i?.type === 'ref' && !i.deletedAt).map(i => [i.id, i])).values()].slice(0, 4);
  compareState.zoom = Object.create(null);
  compareState.activeItem = null;
  compareState.syncZoom = false;
  Object.assign(compareState, {mode:'grid', split:50, opacity:50, grayscale:false, mirror:false, guides:false, pairZoom:freshZoom()});

  // Initialize zoom for each item
  compareState.items.forEach(item => {
    compareState.zoom[item.id] = { scale: 1, x: 0, y: 0 };
  });

  await renderComparatorModal(refs, choose);
  } finally { opening = false; }
}

async function renderComparatorModal(availableRefs, choose) {
  const content = `
    <div class="comparator-container">
      <!-- Toolbar -->
      <div class="comparator-toolbar">
        <div class="comparator-toolbar-left">
          <span class="cmp46-count-label">Referências</span>
          <span class="badge badge-neutral" id="compareCount">${compareState.items.length} / 4</span>
        </div>
        <div class="comparator-toolbar-right">
          <button class="btn btn-secondary btn-sm" id="addCompareBtn" ${compareState.items.length >= 4 ? 'disabled' : ''}>
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" width="16" height="16"><line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/></svg>
            Adicionar
          </button>
          <button class="btn btn-ghost btn-sm" id="clearCompareBtn">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" width="16" height="16"><polyline points="3 6 5 6 21 6"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/></svg>
            Limpar
          </button>
          <button class="btn btn-primary btn-sm" id="syncZoomBtn" title="Sincronizar zoom">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" width="16" height="16"><circle cx="12" cy="12" r="10"/><path d="M12 6v6l4 2"/></svg>
            <span class="btn-text">Sincronizar zoom</span>
          </button>
        </div>
      </div>

      <!-- Item Selector (when adding) -->
      <div id="itemSelector" class="comparator-selector" style="display: none;">
        <div class="selector-header">
          <input type="search" class="form-input" id="selectorSearch" placeholder="Buscar referências..." style="flex: 1;">
          <button class="btn btn-ghost btn-sm" id="closeSelector">Fechar</button>
        </div>
        <div class="selector-grid" id="selectorGrid"></div>
      </div>

      <div class="cmp46-controls" aria-label="Ferramentas de comparação">
        <div class="cmp46-modes" role="group" aria-label="Modo de comparação">
          <button type="button" class="btn btn-secondary btn-sm" data-cmp-mode="grid" aria-pressed="true">Lado a lado</button>
          <button type="button" class="btn btn-secondary btn-sm" data-cmp-mode="split" aria-pressed="false">Antes / depois</button>
          <button type="button" class="btn btn-secondary btn-sm" data-cmp-mode="overlay" aria-pressed="false">Sobreposição</button>
          <button type="button" class="btn btn-secondary btn-sm" data-cmp-mode="difference" aria-pressed="false">Diferença</button>
        </div>
        <div class="cmp46-tools" role="group" aria-label="Análise visual">
          <button type="button" class="btn btn-ghost btn-sm" data-cmp-toggle="grayscale" aria-pressed="false">Cinza</button>
          <button type="button" class="btn btn-ghost btn-sm" data-cmp-toggle="mirror" aria-pressed="false">Espelhar</button>
          <button type="button" class="btn btn-ghost btn-sm" data-cmp-toggle="guides" aria-pressed="false">Grade</button>
          <button type="button" class="btn btn-ghost btn-sm" id="cmpReset">Redefinir zoom</button>
        </div>
        <div id="cmpPairControls" class="cmp46-pair-controls" hidden>
          <label>Imagem A <select id="cmpPairA" class="form-input" aria-label="Imagem A"></select></label>
          <label>Imagem B <select id="cmpPairB" class="form-input" aria-label="Imagem B"></select></label>
          <button type="button" class="btn btn-secondary btn-sm" id="cmpSwap">Inverter A/B</button>
          <button type="button" class="btn btn-ghost btn-sm" id="cmpMinus" aria-label="Reduzir zoom">−</button>
          <output id="cmpPairZoom">100%</output>
          <button type="button" class="btn btn-ghost btn-sm" id="cmpPlus" aria-label="Aumentar zoom">+</button>
          <label id="cmpRangeLabel" class="cmp46-range"><span id="cmpRangeTitle">Divisão</span><input type="range" id="cmpRange" min="0" max="100" value="50"><output id="cmpRangeValue">50%</output></label>
        </div>
        <p class="cmp46-hint" id="cmpHint">Selecione até quatro referências. Use a roda do mouse para zoom e arraste para navegar.</p>
        <div id="cmpClearConfirm" class="cmp46-confirm" hidden>Limpar somente a seleção, sem excluir imagens? <button type="button" class="btn btn-secondary btn-sm" id="cmpClearYes">Confirmar</button> <button type="button" class="btn btn-ghost btn-sm" id="cmpClearNo">Cancelar</button></div>
      </div>
      <!-- Comparison Viewport -->
      <div class="comparator-viewport" id="comparatorViewport">
        ${renderCompareGrid()}
      </div>

      <!-- Sync controls -->
      <div class="comparator-sync-bar" id="syncBar" style="display: none;">
        <span>Zoom sincronizado ativo</span>
        <button class="btn btn-ghost btn-sm" id="disableSync">Desativar</button>
      </div>
    </div>
  `;

  let cleanupEvents = null;
  await openModal(content, {
    title: 'Comparador avançado',
    size: 'xl',
    showClose: true,
    onOpen: () => { cleanupEvents = setupComparatorEvents(availableRefs); if (choose) $('#addCompareBtn')?.click(); },
    onClose: () => cleanupEvents?.()
  });
}

function renderCompareGrid() {
  if (compareState.mode !== 'grid' && compareState.items.length >= 2) return renderPair();
  if (compareState.items.length === 0) {
    return `
      <div class="comparator-empty">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" width="64" height="64" style="color: var(--border);"><rect x="3" y="3" width="18" height="18" rx="2"/><circle cx="8.5" cy="8.5" r="1.5"/><polyline points="21 15 16 10 5 21"/></svg>
        <p style="margin-top: var(--space-4); color: var(--text-muted);">Nenhuma referência para comparar</p>
        <p style="font-size: var(--text-sm); color: var(--text-muted);">Clique em "Adicionar" para selecionar até 4 imagens</p>
      </div>
    `;
  }

  const cols = compareState.items.length === 1 ? 'minmax(0,1fr)' : 'repeat(2,minmax(0,1fr))';
  
  return `
    <div class="comparator-grid" style="grid-template-columns: ${cols};">
      ${compareState.items.map((item, index) => renderCompareItem(item, index)).join('')}
    </div>
  `;
}

function renderCompareItem(item, index) {
  const url = sourceURL(item);
  const zoom = compareState.zoom[item.id] || { scale: 1, x: 0, y: 0 };
  const isActive = compareState.activeItem === item.id;
  
  return `
    <div class="comparator-item ${isActive ? 'active' : ''}" data-item-id="${esc(item.id)}" data-index="${index}">
      <div class="comparator-item-header">
        <h4 class="comparator-item-title" title="${esc(item.name)}">${esc(item.name)}</h4>
        <div class="comparator-item-actions">
          <button class="icon-btn comparator-zoom-btn" data-action="zoom-in" title="Aproximar (scroll)"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" width="16" height="16"><circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/><line x1="12" y1="8" x2="12" y2="16"/><line x1="8" y1="12" x2="16" y2="12"/></svg></button>
          <button class="icon-btn comparator-zoom-btn" data-action="zoom-out" title="Afastar"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" width="16" height="16"><circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/><line x1="8" y1="12" x2="16" y2="12"/></svg></button>
          <button class="icon-btn comparator-zoom-btn" data-action="zoom-reset" title="Reset (duplo clique)"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" width="16" height="16"><circle cx="12" cy="12" r="10"/><path d="M12 6v6l4 2"/></svg></button>
          <button class="icon-btn comparator-remove-btn" data-action="remove" title="Remover"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" width="16" height="16"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg></button>
        </div>
      </div>
      <div class="comparator-image-wrapper">
        ${url ? `
          <img src="${esc(url)}" alt="${esc(item.name)}" class="comparator-image" draggable="false" loading="lazy" decoding="async"
               style="transform: scale(${zoom.scale}) translate(${zoom.x}px, ${zoom.y}px);"
               data-zoom-scale="${zoom.scale}" data-zoom-x="${zoom.x}" data-zoom-y="${zoom.y}">
        ` : '<div class="comparator-placeholder">Sem imagem</div>'}
      </div>
      <div class="comparator-item-footer">
        <span class="comparator-zoom-level" id="zoomLevel-${esc(item.id)}">${Math.round(zoom.scale * 100)}%</span>
        <span class="comparator-item-meta">${item.category ? esc(item.category) : ''}${item.tags?.length ? ' · ' + item.tags.map(t => '#' + esc(t)).join(' ') : ''}</span>
      </div>
    </div>
  `;
}

function setupComparatorEvents(availableRefs) {
  const viewport = $('#comparatorViewport');
  const addBtn = $('#addCompareBtn');
  const clearBtn = $('#clearCompareBtn');
  const syncBtn = $('#syncZoomBtn');
  const syncBar = $('#syncBar');
  const disableSyncBtn = $('#disableSync');
  const selector = $('#itemSelector');
  const selectorGrid = $('#selectorGrid');
  const selectorSearch = $('#selectorSearch');
  const closeSelector = $('#closeSelector');

  // Add item button
  addBtn?.addEventListener('click', () => {
    showSelector(availableRefs);
  });

  // Clear all
  clearBtn?.addEventListener('click', () => { $('#cmpClearConfirm').hidden = false; });
  $('#cmpClearNo').addEventListener('click', () => { $('#cmpClearConfirm').hidden = true; });
  $('#cmpClearYes').addEventListener('click', () => {
    $('#cmpClearConfirm').hidden = true;
    compareState.items = []; compareState.zoom = Object.create(null); compareState.activeItem = null; compareState.pairZoom = freshZoom();
    refreshViewport();
  });
  setupAdvancedControls();

  // Sync zoom toggle
  syncBtn?.addEventListener('click', () => {
    compareState.syncZoom = !compareState.syncZoom;
    syncBtn.classList.toggle('active', compareState.syncZoom);
    syncBtn.querySelector('.btn-text').textContent = compareState.syncZoom ? 'Zoom sincronizado' : 'Sincronizar zoom';
    if (syncBar) syncBar.style.display = compareState.syncZoom ? 'flex' : 'none';
    if (compareState.syncZoom) syncAllZoom();
    syncControls();
  });

  disableSyncBtn?.addEventListener('click', () => {
    compareState.syncZoom = false;
    syncBtn.classList.remove('active');
    syncBtn.querySelector('.btn-text').textContent = 'Sincronizar zoom';
    if (syncBar) syncBar.style.display = 'none';
    syncControls();
  });

  // Selector
  function showSelector(refs) {
    selector.style.display = 'block';
    renderSelectorGrid(refs);
    selectorSearch?.focus();
  }

  function hideSelector() {
    selector.style.display = 'none';
    selectorSearch.value = '';
  }

  closeSelector?.addEventListener('click', hideSelector);

  selectorSearch?.addEventListener('input', () => {
    const q = selectorSearch.value.toLowerCase();
    const filtered = availableRefs.filter(r => 
      String(r.name || '').toLowerCase().includes(q) ||
      String(r.category || '').toLowerCase().includes(q) ||
      (r.tags || []).some(t => String(t).toLowerCase().includes(q))
    );
    renderSelectorGrid(filtered);
  });

  // Viewport events (delegated)
  viewport?.addEventListener('click', (e) => {
    const itemEl = e.target.closest('.comparator-item');
    const btn = e.target.closest('[data-action]');
    
    if (btn) {
      const itemEl = btn.closest('.comparator-item');
      const itemId = itemEl?.dataset.itemId;
      if (!itemId) return;
      
      handleItemAction(btn.dataset.action, itemId);
      return;
    }

    // Click on item to activate
    if (itemEl && !e.target.closest('.comparator-image-wrapper, .comparator-item-actions')) {
      const itemId = itemEl.dataset.itemId;
      compareState.activeItem = compareState.activeItem === itemId ? null : itemId;
      viewport.querySelectorAll('.comparator-item').forEach(el => el.classList.toggle('active', el.dataset.itemId === compareState.activeItem));
    }
  });

  // Wheel zoom
  viewport?.addEventListener('wheel', (e) => {
    const pair = e.target.closest('.cmp46-stage');
    if (pair) { e.preventDefault(); adjustPairZoom(e.deltaY > 0 ? .9 : 1.1); return; }
    const wrapper = e.target.closest('.comparator-image-wrapper');
    if (!wrapper) return;
    
    const itemEl = wrapper.closest('.comparator-item');
    const itemId = itemEl?.dataset.itemId;
    if (!itemId) return;

    e.preventDefault();
    
    const zoom = compareState.zoom[itemId];
    const delta = e.deltaY > 0 ? 0.9 : 1.1;
    const newScale = Math.max(0.25, Math.min(5, zoom.scale * delta));
    
    // Zoom toward mouse position
    const rect = wrapper.getBoundingClientRect();
    const mouseX = e.clientX - rect.left;
    const mouseY = e.clientY - rect.top;
    const centerX = rect.width / 2;
    const centerY = rect.height / 2;
    
    // Adjust pan to keep mouse position stable
    zoom.x += (mouseX - centerX) * (1/newScale - 1/zoom.scale);
    zoom.y += (mouseY - centerY) * (1/newScale - 1/zoom.scale);
    zoom.scale = newScale;
    
    updateItemZoom(itemId);
    
    if (compareState.syncZoom) syncAllZoom(itemId);
  }, { passive: false });

  // Pointer capture keeps dragging reliable across mouse, pen and touch.
  let drag = null;
  viewport?.addEventListener('pointerdown', e => {
    if (e.button !== 0 || drag) return;
    const stage = e.target.closest('.cmp46-stage');
    const wrapper = e.target.closest('.comparator-image-wrapper');
    const target = stage || wrapper;
    if (!target || (!stage && !wrapper.querySelector('img'))) return;
    const id = stage ? null : wrapper.closest('.comparator-item').dataset.itemId;
    const zoom = stage ? compareState.pairZoom : compareState.zoom[id];
    if (!zoom) return;
    drag = { target, id, split: !!e.target.closest('.cmp46-divider'), pointer: e.pointerId, x: e.clientX, y: e.clientY, startX: zoom.x, startY: zoom.y };
    target.setPointerCapture(e.pointerId);
    target.classList.add('cmp46-dragging');
    e.preventDefault();
  });
  viewport?.addEventListener('pointermove', e => {
    if (!drag || drag.pointer !== e.pointerId) return;
    if (drag.split) {
      const rect = drag.target.getBoundingClientRect();
      compareState.split = clamp(Math.round((e.clientX-rect.left)/rect.width*100),0,100);
      $('#cmpRange').value = compareState.split; $('#cmpRangeValue').textContent = `${compareState.split}%`; updatePair(); return;
    }
    const zoom = drag.id === null ? compareState.pairZoom : compareState.zoom[drag.id];
    if (!zoom) return;
    zoom.x = drag.startX + (e.clientX - drag.x) / zoom.scale;
    zoom.y = drag.startY + (e.clientY - drag.y) / zoom.scale;
    if (drag.id === null) updatePair();
    else { updateItemZoom(drag.id); if (compareState.syncZoom) syncAllZoom(drag.id); }
  });
  const endDrag = e => {
    if (!drag || drag.pointer !== e.pointerId) return;
    const {target, pointer} = drag; drag = null;
    target.classList.remove('cmp46-dragging');
    if (target.hasPointerCapture(pointer)) target.releasePointerCapture(pointer);
  };
  for (const event of ['pointerup', 'pointercancel', 'lostpointercapture']) viewport?.addEventListener(event, endDrag);

  // Double-click to reset zoom
  viewport?.addEventListener('dblclick', (e) => {
    if (e.target.closest('.cmp46-stage')) { compareState.pairZoom = freshZoom(); updatePair(); return; }
    const img = e.target.closest('.comparator-image');
    if (!img) return;
    
    const itemEl = img.closest('.comparator-item');
    const itemId = itemEl?.dataset.itemId;
    if (!itemId) return;
    
    resetItemZoom(itemId);
    if (compareState.syncZoom) syncAllZoom(itemId);
  });

  // Keyboard shortcuts
  const handleKey = (e) => {
    if (!Array.from(document.querySelectorAll('.modal-overlay')).at(-1)?.querySelector('.comparator-container') || e.target.closest('input,select,textarea,[contenteditable]')) return;
    
    if (e.key === 'Escape') {
      if (selector.style.display !== 'none') {
        hideSelector();
      } else if (compareState.activeItem) {
        compareState.activeItem = null;
        refreshViewport();
      }
    }
    
    if (e.key === 's' && (e.ctrlKey || e.metaKey)) {
      e.preventDefault();
      syncBtn?.click();
    }
    
    // Number keys 1-4 to select item
    if (e.key >= '1' && e.key <= '4') {
      const idx = parseInt(e.key) - 1;
      if (compareState.items[idx]) {
        compareState.activeItem = compareState.activeItem === compareState.items[idx].id ? null : compareState.items[idx].id;
        refreshViewport();
      }
    }
  };
  
  document.addEventListener('keydown', handleKey);
  
  // Remove the document-level shortcut listener when the modal closes.
  return () => document.removeEventListener('keydown', handleKey);
}

function handleItemAction(action, itemId) {
  switch (action) {
    case 'zoom-in':
      adjustZoom(itemId, 1.25);
      break;
    case 'zoom-out':
      adjustZoom(itemId, 0.8);
      break;
    case 'zoom-reset':
      resetItemZoom(itemId);
      break;
    case 'remove':
      removeItem(itemId);
      break;
  }
  
  if (compareState.syncZoom && action !== 'remove') syncAllZoom(itemId);
}

function adjustZoom(itemId, factor) {
  const zoom = compareState.zoom[itemId];
  zoom.scale = Math.max(0.25, Math.min(5, zoom.scale * factor));
  updateItemZoom(itemId);
}

function resetItemZoom(itemId) {
  compareState.zoom[itemId] = { scale: 1, x: 0, y: 0 };
  updateItemZoom(itemId);
}

function updateItemZoom(itemId) {
  const zoom = compareState.zoom[itemId];
  const card = [...document.querySelectorAll('#comparatorViewport .comparator-item')].find(el => el.dataset.itemId === itemId);
  const img = card?.querySelector('.comparator-image');
  const levelEl = card?.querySelector('.comparator-zoom-level');
  
  if (img) {
    img.style.transform = `scale(${zoom.scale}) translate(${zoom.x}px, ${zoom.y}px)`;
    img.dataset.zoomScale = zoom.scale;
    img.dataset.zoomX = zoom.x;
    img.dataset.zoomY = zoom.y;
  }
  if (levelEl) levelEl.textContent = `${Math.round(zoom.scale * 100)}%`;
}

function syncAllZoom(sourceId = null) {
  const sourceZoom = sourceId ? compareState.zoom[sourceId] : 
    compareState.items[0] ? compareState.zoom[compareState.items[0].id] : { scale: 1, x: 0, y: 0 };
  
  compareState.items.forEach(item => {
    if (item.id !== sourceId) {
      compareState.zoom[item.id] = { ...sourceZoom };
      updateItemZoom(item.id);
    }
  });
}

function removeItem(itemId) {
  compareState.items = compareState.items.filter(i => i.id !== itemId);
  delete compareState.zoom[itemId];
  if (compareState.activeItem === itemId) compareState.activeItem = null;
  refreshViewport();
}

async function addItemToCompare(item) {
  if (compareState.items.length >= 4) {
    toast('Máximo de 4 referências para comparação', 'warning');
    return;
  }
  if (compareState.items.some(i => i.id === item.id)) {
    toast('Esta referência já está na comparação', 'info');
    return;
  }
  
  compareState.items.push(item);
  compareState.zoom[item.id] = compareState.syncZoom && compareState.items.length > 1 ? {...compareState.zoom[compareState.items[0].id]} : freshZoom();
  refreshViewport();
  hideSelector();
  toast(`"${item.name}" adicionada à comparação`, 'success');
}

function refreshViewport() {
  const viewport = $('#comparatorViewport');
  if (compareState.items.length < 2) compareState.mode = 'grid';
  if (viewport) {
    viewport.innerHTML = renderCompareGrid();
    // Re-apply zoom states
    compareState.items.forEach(item => updateItemZoom(item.id));
  }
  const countEl = $('#compareCount');
  if (countEl) countEl.textContent = `${compareState.items.length} / 4`;
  const addBtn = $('#addCompareBtn');
  if (addBtn) addBtn.disabled = compareState.items.length >= 4;
  if ($('#clearCompareBtn')) $('#clearCompareBtn').disabled = !compareState.items.length;
  syncControls();
}

function renderSelectorGrid(refs) {
  const selectorGrid = $('#selectorGrid');
  if (!selectorGrid) return;
  
  const existingIds = new Set(compareState.items.map(i => i.id));
  const available = refs.filter(r => !existingIds.has(r.id));
  
  if (available.length === 0) {
    selectorGrid.innerHTML = '<p class="empty-state-text" style="padding: var(--space-4);">Todas as referências já estão na comparação</p>';
    return;
  }
  
  selectorGrid.innerHTML = `
    <div class="grid" style="grid-template-columns: repeat(auto-fill, minmax(180px, 1fr));">
      ${available.map(item => `
        <article class="card selector-card" data-item-id="${esc(item.id)}" style="cursor: pointer;">
          <div class="card-media">
            ${sourceURL(item) ? 
              `<img src="${esc(sourceURL(item))}" alt="${esc(item.name)}" loading="lazy">` :
              '<div class="card-placeholder">✎</div>'
            }
          </div>
          <div class="card-body">
            <h3 class="card-title">${esc(item.name)}</h3>
            <div class="card-meta">${item.category ? esc(item.category) : ''}</div>
          </div>
        </article>
      `).join('')}
    </div>
  `;

  // Click to add
  selectorGrid.querySelectorAll('.selector-card').forEach(card => {
    card.addEventListener('click', () => {
      const itemId = card.dataset.itemId;
      const item = available.find(r => r.id === itemId);
      if (item) addItemToCompare(item);
    });
  });
}

function hideSelector() {
  const selector = $('#itemSelector');
  if (selector) selector.style.display = 'none';
  if ($('#selectorSearch')) $('#selectorSearch').value = '';
}

// Export for global access
// Exported via ES module: openComparator


// 4.6: pair modes use a shared transform, independent of the grid's zoom state.
function renderPair() {
  const [a,b] = compareState.items;
  const layer = (item, side) => `<div class="cmp46-layer cmp46-layer-${side}">${sourceURL(item) ? `<img src="${esc(sourceURL(item))}" alt="${esc(item.name)}" draggable="false">` : '<span class="comparator-placeholder">Sem imagem disponível</span>'}</div>`;
  return `<div class="cmp46-pair"><div class="cmp46-labels"><span>A · ${esc(a.name)}</span><span>B · ${esc(b.name)}</span></div>
    <div class="cmp46-stage" data-mode="${compareState.mode}">${layer(a,'a')}${layer(b,'b')}<div class="cmp46-divider" aria-hidden="true"></div></div></div>`;
}
function adjustPairZoom(factor) {
  compareState.pairZoom.scale = clamp(compareState.pairZoom.scale * factor, .25, 5);
  updatePair();
}
function updatePair() {
  const stage = $('#comparatorViewport .cmp46-stage');
  if (!stage) return;
  const {scale,x,y} = compareState.pairZoom;
  stage.style.setProperty('--cmp-split', `${compareState.split}%`);
  stage.style.setProperty('--cmp-opacity', compareState.opacity/100);
  for (const img of stage.querySelectorAll('img')) img.style.transform = `scale(${scale}) translate(${x}px, ${y}px) scaleX(${compareState.mirror ? -1 : 1})`;
  $('#cmpPairZoom').textContent = `${Math.round(scale*100)}%`;
}
function syncControls() {
  const root = $('.comparator-container');
  if (!root) return;
  const pair = compareState.mode !== 'grid';
  root.classList.toggle('cmp46-gray', compareState.grayscale);
  root.classList.toggle('cmp46-mirror', compareState.mirror);
  root.classList.toggle('cmp46-guides', compareState.guides);
  root.querySelectorAll('[data-cmp-mode]').forEach(btn => {
    btn.disabled = btn.dataset.cmpMode !== 'grid' && compareState.items.length < 2;
    btn.setAttribute('aria-pressed', String(btn.dataset.cmpMode === compareState.mode));
  });
  root.querySelectorAll('[data-cmp-toggle]').forEach(btn => btn.setAttribute('aria-pressed', String(compareState[btn.dataset.cmpToggle])));
  $('#cmpPairControls').hidden = !pair;
  $('#clearCompareBtn').disabled = !compareState.items.length;
  $('#syncZoomBtn').disabled = pair;
  $('#syncZoomBtn').hidden = pair;
  $('#syncZoomBtn').setAttribute('aria-pressed', String(compareState.syncZoom));
  $('#syncBar').style.display = !pair && compareState.syncZoom ? 'flex' : 'none';
  $('#cmpRangeLabel').hidden = !['split','overlay'].includes(compareState.mode);
  $('#cmpRangeTitle').textContent = compareState.mode === 'overlay' ? 'Opacidade B' : 'Divisão';
  $('#cmpRange').value = compareState.mode === 'overlay' ? compareState.opacity : compareState.split;
  $('#cmpRange').setAttribute('aria-label', $('#cmpRangeTitle').textContent);
  $('#cmpRangeValue').textContent = `${$('#cmpRange').value}%`;
  $('#cmpHint').textContent = pair ? 'As imagens compartilham zoom e deslocamento. Use A/B para escolher o par. Volte a Lado a lado para remover referências.' : 'Selecione até quatro referências. Use a roda do mouse para zoom e arraste para navegar.';
  if (pair) {
    for (const [id,index] of [['cmpPairA',0],['cmpPairB',1]]) {
      const select = $('#'+id);
      select.innerHTML = compareState.items.map((item,i) => `<option value="${i}">${esc(item.name)}</option>`).join('');
      select.value = String(index);
    }
  }
  updatePair();
}
function setupAdvancedControls() {
  const root = $('.comparator-container');
  root.querySelectorAll('[data-cmp-mode]').forEach(btn => btn.addEventListener('click', () => {
    if (btn.dataset.cmpMode !== 'grid' && compareState.items.length < 2) return;
    compareState.mode = btn.dataset.cmpMode; refreshViewport();
  }));
  root.querySelectorAll('[data-cmp-toggle]').forEach(btn => btn.addEventListener('click', () => {
    const key = btn.dataset.cmpToggle; compareState[key] = !compareState[key]; syncControls();
  }));
  $('#cmpReset').addEventListener('click', () => { compareState.pairZoom = freshZoom(); compareState.items.forEach(item => resetItemZoom(item.id)); updatePair(); });
  $('#cmpMinus').addEventListener('click', () => adjustPairZoom(.8));
  $('#cmpPlus').addEventListener('click', () => adjustPairZoom(1.25));
  const swap = (a,b) => { [compareState.items[a],compareState.items[b]] = [compareState.items[b],compareState.items[a]]; compareState.pairZoom = freshZoom(); refreshViewport(); };
  $('#cmpSwap').addEventListener('click', () => swap(0,1));
  $('#cmpPairA').addEventListener('change', e => swap(0,Number(e.target.value)));
  $('#cmpPairB').addEventListener('change', e => swap(1,Number(e.target.value)));
  $('#cmpRange').addEventListener('input', e => {
    const value = clamp(Number(e.target.value),0,100);
    if (compareState.mode === 'overlay') compareState.opacity = value; else compareState.split = value;
    $('#cmpRangeValue').textContent = `${value}%`; updatePair();
  });
  syncControls();
}
