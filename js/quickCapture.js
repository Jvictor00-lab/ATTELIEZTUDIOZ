/**
 * Ateliê - Quick Capture System
 * Drag & drop, clipboard paste, batch import, auto-project assignment
 */

import { $, $$, esc, toast, openModal, confirm, generateId, uniq, validateImageFile } from './ui.js';
import { saveItem, makeItem, getProjects, getItems } from './store.js';

let captureState = {
  dropZoneActive: false,
  pendingFiles: [],
  targetProject: null,
  autoCategory: '',
  autoTags: []
};

function notifyCaptureChanged() {
  document.dispatchEvent(new CustomEvent('atelie:capture-changed'));
}

function isManagedDropTarget(target) {
  return target instanceof Element && !!target.closest('.quickcapture-dropzone, #moodboardCanvas, [data-no-global-capture]');
}

// Initialize quick capture
export function initQuickCapture() {
  setupGlobalDropZone();
  setupClipboardPaste();
  setupQuickCaptureButton();
}

// Global drop zone (entire document)
function setupGlobalDropZone() {
  ['dragenter', 'dragover', 'dragleave', 'drop'].forEach(eventName => {
    document.addEventListener(eventName, preventDefaults, false);
  });

  ['dragenter', 'dragover'].forEach(eventName => {
    document.addEventListener(eventName, highlightDropZone, false);
  });

  ['dragleave', 'drop'].forEach(eventName => {
    document.addEventListener(eventName, unhighlightDropZone, false);
  });

  document.addEventListener('drop', handleDrop, false);
}

function preventDefaults(e) {
  if (isManagedDropTarget(e.target)) return;
  e.preventDefault();
  e.stopPropagation();
}

function highlightDropZone(e) {
  // Local drop targets (quick capture panel and Moodboard) own their files.
  if (isManagedDropTarget(e.target)) return;
  // Only show if dragging files.
  if (e.dataTransfer?.types?.includes('Files')) showDropOverlay();
}

function unhighlightDropZone(e) {
  // Only hide if leaving document
  if (!e.currentTarget.contains(e.relatedTarget)) {
    hideDropOverlay();
  }
}

function showDropOverlay() {
  if (captureState.dropZoneActive) return;
  captureState.dropZoneActive = true;

  const overlay = document.createElement('div');
  overlay.id = 'quickCaptureDropOverlay';
  overlay.className = 'quickcapture-drop-overlay';
  overlay.innerHTML = `
    <div class="quickcapture-drop-content">
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" width="64" height="64">
        <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/>
        <polyline points="17 8 12 3 7 8"/>
        <line x1="12" y1="3" x2="12" y2="15"/>
      </svg>
      <h3>Solte arquivos aqui</h3>
      <p>Imagens, links ou textos para captura rápida</p>
      <div class="quickcapture-drop-hint">Funciona em qualquer lugar da página</div>
    </div>
  `;
  document.body.appendChild(overlay);
  
  requestAnimationFrame(() => overlay.classList.add('active'));
}

function hideDropOverlay() {
  if (!captureState.dropZoneActive) return;
  captureState.dropZoneActive = false;

  const overlay = $('#quickCaptureDropOverlay');
  if (overlay) {
    overlay.classList.remove('active');
    setTimeout(() => overlay.remove(), 200);
  }
}

async function handleDrop(e) {
  hideDropOverlay();
  // Do not import a second time when a component handles its own drop event.
  if (isManagedDropTarget(e.target)) return;

  const files = [...e.dataTransfer.files].filter(f => f.type.startsWith('image/'));
  const text = e.dataTransfer.getData('text/plain');
  const url = e.dataTransfer.getData('text/uri-list') || text;

  if (files.length > 0) {
    await processFiles(files);
  } else if (url && isValidUrl(url)) {
    await processUrl(url);
  } else if (text) {
    await processText(text);
  }
}

// Clipboard paste
function setupClipboardPaste() {
  document.addEventListener('paste', async (e) => {
    // Don't intercept if typing in input
    if (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA' || e.target.isContentEditable) return;

    const items = [...e.clipboardData.items];
    
    for (const item of items) {
      if (item.type.startsWith('image/')) {
        e.preventDefault();
        const file = item.getAsFile();
        if (file) await processFiles([file]);
        return;
      }
    }

    // Check for text/URL
    const text = e.clipboardData.getData('text/plain');
    if (text && isValidUrl(text)) {
      e.preventDefault();
      await processUrl(text);
    } else if (text && text.length < 500) {
      // Could be a note - show quick note dialog
      await quickNoteDialog(text);
    }
  });
}

// Quick capture button in header
function setupQuickCaptureButton() {
  // We'll add this to the header via CSS/JS injection
  // The button is added in the header-right area
}

export function addQuickCaptureButton() {
  const headerRight = $('.header-right');
  if (!headerRight || $('#quickCaptureBtn')) return;

  const btn = document.createElement('button');
  btn.id = 'quickCaptureBtn';
  btn.className = 'btn btn-primary';
  btn.innerHTML = `
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" width="18" height="18">
      <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/>
      <polyline points="17 8 12 3 7 8"/>
      <line x1="12" y1="3" x2="12" y2="15"/>
    </svg>
    <span>Captura Rápida</span>
  `;
  btn.title = 'Captura rápida (Ctrl+Shift+V)';
  btn.setAttribute('aria-label', 'Captura rápida');
  
  headerRight.insertBefore(btn, headerRight.firstChild);
  
  btn.addEventListener('click', showQuickCapturePanel);
  
  // Keyboard shortcut
  document.addEventListener('keydown', (e) => {
    if (e.key === 'V' && e.ctrlKey && e.shiftKey && !e.target.closest('input, textarea')) {
      e.preventDefault();
      showQuickCapturePanel();
    }
  });
}

async function showQuickCapturePanel() {
  const projects = getProjects();
  
  const content = `
    <div class="quickcapture-panel">
      <!-- File Drop Area -->
      <div class="quickcapture-dropzone" id="panelDropzone">
        <input type="file" id="panelFileInput" accept="image/*" multiple hidden>
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" width="48" height="48">
          <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/>
          <polyline points="17 8 12 3 7 8"/>
          <line x1="12" y1="3" x2="12" y2="15"/>
        </svg>
        <p>Arraste imagens aqui ou <button class="btn btn-ghost btn-sm" id="browseFiles">escolha arquivos</button></p>
        <p class="quickcapture-hint">Suporta m??ltiplos arquivos ?? At?? 25MB cada</p>
      </div>

      <!-- URL Input -->
      <div class="quickcapture-section">
        <label class="form-label">Ou cole um link</label>
        <div class="quickcapture-url-input">
          <input type="url" class="form-input" id="urlInput" placeholder="https://..." pattern="https?://.+">
          <button class="btn btn-secondary" id="addUrlBtn">Adicionar Link</button>
        </div>
      </div>

      <!-- Text/Note Input -->
      <div class="quickcapture-section">
        <label class="form-label">Ou anotação rápida</label>
        <textarea class="form-textarea" id="noteInput" rows="3" placeholder="Digite uma anotação..."></textarea>
        <button class="btn btn-secondary btn-sm" id="addNoteBtn">Salvar Anotação</button>
      </div>

      <!-- Options -->
      <div class="quickcapture-options">
        <div class="quickcapture-option">
          <label class="form-label">Projeto de destino</label>
          <select class="form-select" id="captureProject">
            <option value="">Nenhum (criar solto)</option>
            ${projects.map(p => `<option value="${esc(p.id)}">${esc(p.name)}</option>`).join('')}
            <option value="__new__">+ Novo projeto...</option>
          </select>
        </div>
        <div class="quickcapture-option">
          <label class="form-label">Categoria/Pasta</label>
          <input type="text" class="form-input" id="captureCategory" placeholder="Ex: referências, estudos, inspiração" list="captureCategories">
          <datalist id="captureCategories"></datalist>
        </div>
        <div class="quickcapture-option">
          <label class="form-label">Tags (separadas por v??rgula)</label>
          <input type="form-input" id="captureTags" placeholder="anatomia, pose, iluminação, personagem" list="captureTagsList">
          <datalist id="captureTagsList"></datalist>
        </div>
      </div>

      <!-- Pending Items Preview -->
      <div class="quickcapture-preview" id="pendingPreview" style="display: none;">
        <div class="quickcapture-preview-header">
          <h4>Prontos para importar (<span id="pendingCount">0</span>)</h4>
          <button class="btn btn-ghost btn-sm" id="clearPending">Limpar</button>
        </div>
        <div class="quickcapture-preview-grid" id="pendingGrid"></div>
        <button class="btn btn-primary" id="importAllBtn" style="width: 100%; margin-top: var(--space-3);">Importar Tudo</button>
      </div>
    </div>
  `;

  await openModal(content, {
    title: 'Captura Rápida',
    size: 'lg',
    onSubmit: async () => true,
    showClose: true,
    submitText: 'Fechar',
    onOpen: () => {
      setupPanelEvents();
      updatePendingPreview();
    }
  });
}

function setupPanelEvents() {
  const dropzone = $('#panelDropzone');
  const fileInput = $('#panelFileInput');
  const browseBtn = $('#browseFiles');
  const urlInput = $('#urlInput');
  const addUrlBtn = $('#addUrlBtn');
  const noteInput = $('#noteInput');
  const addNoteBtn = $('#addNoteBtn');
  const projectSelect = $('#captureProject');
  const clearPending = $('#clearPending');
  const importAllBtn = $('#importAllBtn');
  const pendingPreview = $('#pendingPreview');
  const pendingGrid = $('#pendingGrid');
  const pendingCount = $('#pendingCount');

  // File drop on panel
  dropzone?.addEventListener('click', () => fileInput?.click());
  dropzone?.addEventListener('dragover', (e) => { e.preventDefault(); dropzone.classList.add('dragover'); });
  dropzone?.addEventListener('dragleave', () => dropzone.classList.remove('dragover'));
  dropzone?.addEventListener('drop', async (e) => {
    e.preventDefault();
    e.stopPropagation();
    dropzone.classList.remove('dragover');
    const files = [...e.dataTransfer.files].filter(f => f.type.startsWith('image/'));
    if (files.length) await addFilesToPending(files);
  });

  fileInput?.addEventListener('change', async (e) => {
    const files = [...e.target.files];
    e.target.value = '';
    if (files.length) await addFilesToPending(files);
  });

  browseBtn?.addEventListener('click', (e) => {
    e.stopPropagation();
    fileInput?.click();
  });

  // URL
  addUrlBtn?.addEventListener('click', async () => {
    const url = urlInput.value.trim();
    if (!url) return;
    if (!isValidUrl(url)) {
      toast('URL inv??lida', 'error');
      return;
    }
    await addUrlToPending(url);
    urlInput.value = '';
  });

  urlInput?.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') addUrlBtn?.click();
  });

  // Note
  addNoteBtn?.addEventListener('click', async () => {
    const text = noteInput.value.trim();
    if (!text) return;
    await addNoteToPending(text);
    noteInput.value = '';
  });

  // Project select - handle new project
  projectSelect?.addEventListener('change', async (e) => {
    if (e.target.value === '__new__') {
      const { promptText } = await import('./ui.js');
      const name = await promptText({
        title: 'Novo projeto',
        label: 'Nome do projeto',
        placeholder: 'Ex.: Estudo de retrato',
        confirmText: 'Criar projeto',
        maxLength: 120
      });
      if (!name) {
        e.target.value = '';
        return;
      }
      const project = makeItem('proj', { name: name.trim(), status: 'Planejando' });
      await saveItem(project);
      e.target.innerHTML += `<option value="${esc(project.id)}" selected>${esc(project.name)}</option>`;
      e.target.value = project.id;
    }
  });

  // Remove queue item (delegated so freshly rendered rows work immediately).
  pendingGrid?.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-action="remove-pending"]');
    if (!btn) return;
    const index = Number(btn.dataset.index);
    if (!Number.isInteger(index) || index < 0 || index >= captureState.pendingFiles.length) return;
    captureState.pendingFiles.splice(index, 1);
    updatePendingPreview();
  });

  // Clear pending
  clearPending?.addEventListener('click', () => {
    captureState.pendingFiles = [];
    updatePendingPreview();
  });

  // Import all
  importAllBtn?.addEventListener('click', async () => {
    await importPendingItems();
  });

  // Initialize categories/tags datalists. The preview renderer is module-scoped
  // because file drops, pastes and imports can update the queue from other paths.
  populateDatalists();
}

function updatePendingPreview() {
  const pendingCount = $('#pendingCount');
  const pendingPreview = $('#pendingPreview');
  const pendingGrid = $('#pendingGrid');
  if (!pendingCount || !pendingPreview || !pendingGrid) return;

  const count = captureState.pendingFiles.length;
  pendingCount.textContent = String(count);
  pendingPreview.style.display = count > 0 ? 'block' : 'none';
  if (count === 0) {
    pendingGrid.innerHTML = '';
    return;
  }

  pendingGrid.innerHTML = captureState.pendingFiles.map((item, i) => `
    <div class="quickcapture-preview-item">
      ${item.type === 'image' ? `
        <img src="${esc(item.preview)}" alt="" style="width: 50px; height: 50px; object-fit: cover; border-radius: var(--radius-sm);">
      ` : item.type === 'url' ? `
        <div style="width: 50px; height: 50px; border-radius: var(--radius-sm); background: var(--accent-subtle); display: flex; align-items: center; justify-content: center; color: var(--accent);">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" width="20" height="20"><path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71"/></svg>
        </div>
      ` : `
        <div style="width: 50px; height: 50px; border-radius: var(--radius-sm); background: var(--success-subtle); display: flex; align-items: center; justify-content: center; color: var(--success);">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" width="20" height="20"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/></svg>
        </div>
      `}
      <div class="quickcapture-preview-info">
        <span class="quickcapture-preview-name">${esc(item.name || item.url || item.text?.substring(0, 30) || 'Anotação')}</span>
        <span class="quickcapture-preview-type">${item.type === 'image' ? 'Imagem' : item.type === 'url' ? 'Link' : 'Anotação'}</span>
      </div>
      <button class="icon-btn" data-action="remove-pending" data-index="${i}" title="Remover"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" width="16" height="16"><line x1="18" y1="6" x2="6" y2="18"/></svg></button>
    </div>
  `).join('');
}

async function addFilesToPending(files) {
  for (const file of files) {
    try {
      validateImageFile(file);

      // Create preview (data URL for pending UI only)
      const preview = await createFilePreview(file);

      captureState.pendingFiles.push({
        type: 'image',
        file,
        preview,
        name: file.name.replace(/\.\w+$/, '')
      });
    } catch (err) {
      toast(`${file.name}: ${err.message}`, 'error');
    }
  }
  updatePendingPreview();
}

async function addUrlToPending(url) {
  captureState.pendingFiles.push({
    type: 'url',
    url,
    name: url
  });
  updatePendingPreview();
  toast('Link adicionado à fila', 'success');
}

async function addNoteToPending(text) {
  captureState.pendingFiles.push({
    type: 'note',
    text,
    name: text.substring(0, 50)
  });
  updatePendingPreview();
  toast('Anotação adicionada à fila', 'success');
}

async function importPendingItems() {
  const items = captureState.pendingFiles;
  if (items.length === 0) return;

  const projectId = $('#captureProject')?.value || null;
  const category = $('#captureCategory')?.value.trim() || '';
  const tags = $('#captureTags')?.value.split(',').map(t => t.trim().toLowerCase()).filter(Boolean) || [];

  let success = 0;
  let errors = 0;
  const failedItems = [];

  for (const item of items) {
    try {
      let savedItem;
      
      if (item.type === 'image') {
        const { createThumbnailBlob } = await import('./store.js');
        const thumb = await createThumbnailBlob(item.file);
        savedItem = makeItem('ref', {
          name: item.name,
          blob: item.file,
          thumb: thumb || null,
          category,
          tags: uniq([...tags, ...item.tags || []])
        });
      } else if (item.type === 'url') {
        savedItem = makeItem('ref', {
          name: item.name,
          url: item.url,
          category,
          tags
        });
      } else if (item.type === 'note') {
        savedItem = makeItem('ref', {
          name: 'Anotação: ' + item.text.substring(0, 40),
          desc: item.text,
          category,
          tags
        });
      }

      await saveItem(savedItem);
      
      // Link to project if selected
      if (projectId && projectId !== '__new__') {
        const project = getProjects().find(p => p.id === projectId);
        if (project) {
          project.refIds = [...(project.refIds || []), savedItem.id];
          await saveItem(project);
        }
      }
      
      success++;
    } catch (err) {
      console.error('Import error:', err);
      errors++;
      failedItems.push(item);
      toast(`Erro: ${err.message}`, 'error');
    }
  }

  captureState.pendingFiles = failedItems;
  updatePendingPreview();
  
  if (success > 0) {
    toast(`${success} item(ns) importado(s) com sucesso!`, 'success');
    // Refresh current view
    notifyCaptureChanged();
  }
  if (errors > 0) {
    toast(`${errors} item(ns) falharam`, 'error');
  }
}

function createFilePreview(file) {
  return new Promise((resolve) => {
    const reader = new FileReader();
    reader.onload = (e) => resolve(e.target.result);
    reader.onerror = () => resolve('');
    reader.readAsDataURL(file);
  });
}

function populateDatalists() {
  // Get all categories and tags from existing items
  const items = getItems() || [];
  const categories = uniq(items.map(i => i.category).filter(Boolean));
  const tags = uniq(items.flatMap(i => i.tags || []));
  
  const catList = $('#captureCategories');
  const tagList = $('#captureTagsList');
  
  if (catList) catList.innerHTML = categories.map(c => `<option value="${esc(c)}">`).join('');
  if (tagList) tagList.innerHTML = tags.map(t => `<option value="${esc(t)}">`).join('');
}

function isValidUrl(str) {
  try {
    const url = new URL(str);
    return url.protocol === 'http:' || url.protocol === 'https:';
  } catch {
    return false;
  }
}

async function processFiles(files) {
  // Direct import without panel
  const projectId = captureState.targetProject;
  const category = captureState.autoCategory;
  const tags = captureState.autoTags;

  for (const file of files) {
    try {
      validateImageFile(file);
      const item = makeItem('ref', {
        name: file.name.replace(/\.\w+$/, ''),
        blob: file,
        category,
        tags
      });
      await saveItem(item);
      
      if (projectId) {
        const project = getProjects().find(p => p.id === projectId);
        if (project) {
          project.refIds = [...(project.refIds || []), item.id];
          await saveItem(project);
        }
      }
    } catch (err) {
      toast(`${file.name}: ${err.message}`, 'error');
    }
  }
  
  if (files.length > 0) {
    toast(`${files.length} imagem(ns) importada(s)`, 'success');
    notifyCaptureChanged();
  }
}

async function processUrl(url) {
  const item = makeItem('ref', {
    name: url,
    url,
    category: captureState.autoCategory,
    tags: captureState.autoTags
  });
  await saveItem(item);
  
  if (captureState.targetProject) {
    const project = getProjects().find(p => p.id === captureState.targetProject);
    if (project) {
      project.refIds = [...(project.refIds || []), item.id];
      await saveItem(project);
    }
  }
  
  toast('Link importado', 'success');
  notifyCaptureChanged();
}

async function processText(text) {
  const item = makeItem('ref', {
    name: 'Anotação: ' + text.substring(0, 40),
    desc: text,
    category: captureState.autoCategory,
    tags: captureState.autoTags
  });
  await saveItem(item);
  
  if (captureState.targetProject) {
    const project = getProjects().find(p => p.id === captureState.targetProject);
    if (project) {
      project.refIds = [...(project.refIds || []), item.id];
      await saveItem(project);
    }
  }
  
  toast('Anotação salva', 'success');
  notifyCaptureChanged();
}

async function quickNoteDialog(text) {
  const result = await openModal(`
    <form>
      <div class="form-group">
        <label class="form-label">Texto capturado</label>
        <textarea class="form-textarea" name="note" rows="4">${esc(text)}</textarea>
      </div>
      <div class="form-group">
        <label class="form-label">Projeto (opcional)</label>
        <select class="form-select" name="project">
          <option value="">Nenhum</option>
          ${getProjects().map(p => `<option value="${esc(p.id)}">${esc(p.name)}</option>`).join('')}
        </select>
      </div>
      <div class="form-group">
        <label class="form-label">Tags</label>
        <input type="text" class="form-input" name="tags" placeholder="anatomia, pose, refer??ncia">
      </div>
    </form>
  `, {
    title: 'Nota R??pida',
    onSubmit: async (formData) => {
      const note = formData.get('note');
      const projectId = formData.get('project');
      const tags = formData.get('tags').split(',').map(t => t.trim().toLowerCase()).filter(Boolean);
      
      const item = makeItem('ref', {
        name: 'Nota: ' + note.substring(0, 40),
        desc: note,
        tags
      });
      await saveItem(item);
      
      if (projectId) {
        const project = getProjects().find(p => p.id === projectId);
        if (project) {
          project.refIds = [...(project.refIds || []), item.id];
          await saveItem(project);
        }
      }
      
      toast('Nota salva!', 'success');
      notifyCaptureChanged();
      return true;
    },
    submitText: 'Salvar',
    size: 'md'
  });
}

// Set capture defaults (called from project view)
export function setCaptureDefaults(options = {}) {
  captureState.targetProject = options.projectId || null;
  captureState.autoCategory = options.category || '';
  captureState.autoTags = options.tags || [];
}

// API via exports: initQuickCapture, addQuickCaptureButton, showQuickCapturePanel, setCaptureDefaults


