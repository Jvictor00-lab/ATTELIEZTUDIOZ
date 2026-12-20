/**
 * Ateliê - Moodboard Module
 */

import { parseColor } from './colors.js';
import {
  $, $$, esc, toast, openModal, confirm, setLoading,
  formatDate, generateId, copyToClipboard,
  createElement, renderEmptyState, setPageTitle, validateImageFile
} from './ui.js';
import { getProjects as storeGetProjects, getRefs as storeGetRefs, getItem as storeGetItem, saveItem as storeSaveItem, makeItem, getObjectURL } from './store.js';

let currentProjectId = null;
let currentBoardIndex = 0;
let boards = [];
let project = null;
let selectedElement = null;
let selection = new Set();
const histories = new WeakMap();
let saveQueue = Promise.resolve();
const GRID = 24;
const activeBoard = () => boards[currentBoardIndex];
const cloneElements = elements => elements.map(el => ({...el})); // Blob references are immutable
const layerOrder = elements => elements.map((el,i) => ({el,i})).sort((a,b) => (a.el.zIndex ?? a.el.z ?? a.i) - (b.el.zIndex ?? b.el.z ?? b.i) || a.i-b.i);
function historyFor(board = activeBoard()) {
  if (!histories.has(board)) histories.set(board, {undo: [], redo: []});
  return histories.get(board);
}
function snapshot(board = activeBoard()) { return {elements: cloneElements(board.elements), settings: {...board.settings}}; }
function checkpoint(before = snapshot(), board = activeBoard()) {
  const h = historyFor(board); h.undo.push(before); if (h.undo.length > 40) h.undo.shift(); h.redo.length = 0;
}
function clearSelection() { selection.clear(); selectedElement = null; }
function selectedIndices() { return [...selection].filter(i => activeBoard()?.elements[i]); }
function editableIndices() { return selectedIndices().filter(i => !activeBoard().elements[i].locked && !activeBoard().elements[i].hidden); }
function settings() { return {width:1600,height:1000,grid:true,snap:false,guides:false,background:'#101217',...activeBoard().settings}; }
function syncSize() {
  const canvas = $('#moodboardCanvas'); if (!canvas) return;
  const cfg = settings(); const els = activeBoard().elements;
  canvas.style.width = Math.max(cfg.width, ...els.map(e=>e.x+e.w+30), 320)+'px';
  canvas.style.height = Math.max(cfg.height, ...els.map(e=>e.y+e.h+30), 240)+'px';
  canvas.style.setProperty('--board-bg',cfg.background);
  canvas.classList.toggle('board-grid',cfg.grid); canvas.classList.toggle('board-guides',cfg.guides);
}
async function undoRedo(redo=false) {
  const b=activeBoard(), h=historyFor(b), from=redo?h.redo:h.undo, to=redo?h.undo:h.redo;
  if (!from.length) return;
  to.push(snapshot(b)); const state=from.pop(); b.elements=cloneElements(state.elements); b.settings={...state.settings}; clearSelection();
  await saveProject(); renderBoardUI();
}
async function commit(change) {
  const b=activeBoard(); checkpoint(); change(b); await saveProject(); renderBoardUI();
}
function nextZ(b=activeBoard()) { return Math.max(-1,...b.elements.map((e,i)=>e.zIndex??e.z??i))+1; }
function groupMembers(index) {
  const els=activeBoard().elements, id=els[index]?.groupId;
  return id ? els.map((e,i)=>e.groupId===id?i:-1).filter(i=>i>=0) : [index];
}


async function getProjects() { return storeGetProjects(); }
async function getRefs() { return storeGetRefs(); }
async function getRef(id) { const it = storeGetItem(id); return it && it.type === 'ref' ? it : null; }
async function saveItem(item) { return storeSaveItem(item); }
async function getProject(id) { const it = storeGetItem(id); return it && it.type === 'proj' ? it : null; }


// Initialize board view
export async function renderBoard(projectId, boardIndex) {
  const route = location.hash;
  await saveQueue.catch(()=>{});
  if (location.hash !== route) return;
  const previousProjectId = project?.id;
  clearSelection();
  currentProjectId = projectId;
  const projects = await getProjects();
  if(location.hash !== route) return;

  if (!projects.length) {
    setPageTitle('Moodboard', 'Crie um projeto para começar');
    $('#content').innerHTML = `
      <div class="empty-state">
        <div class="empty-state-icon">❖</div>
        <h3 class="empty-state-title">Nenhum projeto</h3>
        <p class="empty-state-text">Crie um projeto primeiro para montar seu moodboard.</p>
        <button class="btn btn-primary" data-action="new-proj" style="margin-top: var(--space-4);">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" width="18" height="18"><path d="M9 11l3 3L22 4"/><path d="M21 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h7"/></svg>
          Novo projeto
        </button>
      </div>
    `;
    // The global delegated new-proj action opens the creation form.
    return;
  }

  const target = projectId ? await getProject(projectId) : projects[0];
  if (location.hash !== route) return;
  project = target;
  if (!project) {
    project = projects[0];
    currentProjectId = project.id;
  }

  if (!project.boards || !project.boards.length) {
    project.boards = [{name: 'Painel 1', elements: []}];
  }

  currentProjectId = project.id;
  if (previousProjectId !== project.id) { currentBoardIndex = 0; clearSelection(); }
  if (boardIndex !== undefined && /^\d+$/.test(String(boardIndex))) { currentBoardIndex = Number(boardIndex); clearSelection(); }
  currentBoardIndex = Math.max(0, Math.min(currentBoardIndex, project.boards.length - 1));
  boards = project.boards;

  setPageTitle('Moodboard', project.name);
  renderBoardUI();
}

function renderBoardUI() {
  if(!location.hash.startsWith('#board'))return;
  const board = boards[currentBoardIndex];
  const scroll = $('#boardViewport');
  const oldScroll = scroll && scroll.dataset.board === String(currentBoardIndex) && scroll.dataset.project === String(project.id) ? [scroll.scrollLeft,scroll.scrollTop] : [0,0];
  const cfg = settings();
  $('#content').innerHTML = `
    <div class="section-header" style="margin-bottom: var(--space-4);">
      <h1 class="section-title" style="font-size: var(--text-3xl); display: flex; align-items: center; gap: var(--space-3);">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><rect x="3" y="3" width="7" height="7"/><rect x="14" y="3" width="7" height="7"/><rect x="3" y="14" width="7" height="7"/><rect x="14" y="14" width="7" height="7"/></svg>
        Moodboard
      </h1>
      <a class="btn btn-secondary btn-sm" href="${esc('#project?' + new URLSearchParams({id:project.id,tab:'boards'}))}">← Central do projeto</a>
    </div>

    <div class="moodboard-toolbar" role="toolbar" aria-label="Ferramentas do moodboard">
      <div style="display: flex; align-items: center; gap: var(--space-2); flex-wrap: wrap;">
        <label for="boardProjectSelect" class="form-label" style="margin: 0; font-size: var(--text-xs);">Projeto</label>
        <select id="boardProjectSelect" class="form-select" style="width: auto; min-width: 180px;"></select>

        <label for="boardSelect" class="form-label" style="margin: 0; font-size: var(--text-xs);">Painel</label>
        <select id="boardSelect" class="form-select" style="width: auto; min-width: 160px;"></select>

        <button class="btn btn-secondary btn-sm" id="addBoardBtn"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" width="16" height="16"><line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/></svg> Painel</button>
        <button class="btn btn-ghost btn-sm" id="deleteBoardBtn" title="Excluir painel"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" width="16" height="16"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg></button>
      </div>

      <div style="display: flex; align-items: center; gap: var(--space-2); flex-wrap: wrap; margin-left: auto;">
        <label for="addRefSelect" class="form-label" style="margin: 0; font-size: var(--text-xs);">Adicionar ref</label>
        <select id="addRefSelect" class="form-select" style="width: auto; min-width: 200px;">
          <option value="">+ Referência</option>
        </select>

        <input type="color" id="addColorInput" class="color-input" value="#8b7cf6" aria-label="Cor para adicionar" title="Cor">
        <button class="btn btn-secondary btn-sm" id="addColorBtn"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" width="16" height="16"><line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/></svg> Cor</button>
        <button class="btn btn-secondary btn-sm" id="addTextBtn"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" width="16" height="16"><path d="M4 7h16"/><path d="M4 12h16"/><path d="M4 17h10"/><path d="M4 21h6"/></svg> Texto</button>
      </div>
    </div>

    <div class="board-pro-tools" role="toolbar" aria-label="Edição avançada">
      <button class="btn btn-secondary btn-sm" id="boardUndo">↶ Desfazer</button><button class="btn btn-secondary btn-sm" id="boardRedo">↷ Refazer</button>
      <button class="btn btn-secondary btn-sm" id="boardDuplicate">Duplicar</button>
      <button class="btn btn-secondary btn-sm" id="boardGroup">Agrupar</button><button class="btn btn-secondary btn-sm" id="boardUngroup">Desagrupar</button>
      <select id="boardAlign" class="form-select" aria-label="Alinhar elementos"><option value="">Alinhar / distribuir</option><option value="left">Esquerda</option><option value="center">Centro horizontal</option><option value="right">Direita</option><option value="top">Topo</option><option value="middle">Centro vertical</option><option value="bottom">Base</option><option value="spaceX">Distribuir horizontal</option><option value="spaceY">Distribuir vertical</option></select>
      <label><input type="checkbox" id="boardGrid" ${cfg.grid?'checked':''}> Grade</label><label><input type="checkbox" id="boardSnap" ${cfg.snap?'checked':''}> Encaixe</label><label><input type="checkbox" id="boardGuides" ${cfg.guides?'checked':''}> Guias</label>
      <button class="btn btn-secondary btn-sm" id="boardSettings">Tela</button><button class="btn btn-secondary btn-sm" id="boardTemplates">Modelos</button><button class="btn btn-secondary btn-sm" id="boardUpload">Importar imagem</button><input type="file" id="boardFile" accept="image/*" multiple hidden>
    </div>
    <div class="board-pro-layout">
      <div class="board-viewport" id="boardViewport" data-project="${esc(project.id)}" data-board="${currentBoardIndex}">
        <div class="moodboard-canvas" id="moodboardCanvas" role="application" tabindex="0" aria-label="Área do moodboard">
          ${board.elements.map((el, i) => renderElement(el, i)).join('')}
        </div>
      </div>
      <aside class="board-layers" aria-label="Camadas"><div class="board-layers-head"><strong>Camadas</strong><span id="boardSelectionCount"></span></div><div class="board-layer-list" id="boardLayerList"></div><div class="board-layer-actions"><button class="btn btn-secondary btn-sm" id="boardFront">Frente</button><button class="btn btn-secondary btn-sm" id="boardBack">Fundo</button><button class="btn btn-secondary btn-sm" id="boardEdit">Editar</button><button class="btn btn-secondary btn-sm" id="boardRemove">Remover</button></div><p class="board-hint">Shift + clique para selecionar vários. Arraste pela alça ou pelo elemento. Ctrl+Z / Ctrl+Shift+Z.</p></aside>
    </div>

    <div style="margin-top: var(--space-4); display: flex; gap: var(--space-2); flex-wrap: wrap;">
      <button class="btn btn-primary" id="exportBoardBtn"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" width="18" height="18"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/></svg> Exportar imagem</button>
      <button class="btn btn-secondary" id="clearBoardBtn"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" width="18" height="18"><polyline points="3 6 5 6 21 6"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/></svg> Limpar painel</button>
    </div>
  `;

  setupBoardEvents();
  setupDragAndDrop();
  setupProEvents(); syncSize(); updateSelection();
  const viewport=$('#boardViewport'); viewport.scrollLeft=oldScroll[0]; viewport.scrollTop=oldScroll[1];
  populateSelects();
}

async function populateSelects() {
  const projects = await getProjects();
  const refs = await getRefs();

  const projectSelect = $('#boardProjectSelect');
  if (projectSelect) {
    projectSelect.innerHTML = projects.map(p => `<option value="${esc(p.id)}" ${p.id === currentProjectId ? 'selected' : ''}>${esc(p.name)}</option>`).join('');
  }

  const boardSelect = $('#boardSelect');
  if (boardSelect) {
    boardSelect.innerHTML = boards.map((b, i) => `<option value="${i}" ${i === currentBoardIndex ? 'selected' : ''}>${esc(b.name)}</option>`).join('');
  }

  const refSelect = $('#addRefSelect');
  if (refSelect) {
    refSelect.innerHTML = '<option value="">+ Referência</option>' + refs.map(r => `<option value="${esc(r.id)}">${esc(r.name)}</option>`).join('');
  }
}

function renderElement(el, index) {
  const isSelected = selection.has(index);
  let content = '';

  switch (el.type) {
    case 'image':
      const ref = el.refId ? storeGetItem(el.refId) : null;
      const blob = el.blob || ref?.thumb || ref?.blob;
      const rawUrl = blob ? getObjectURL(blob) : (el.value && (String(el.value).startsWith('blob:') || String(el.value).startsWith('data:')) ? String(el.value) : '');
      content = rawUrl
        ? `<img src="${esc(rawUrl)}" alt="${esc(el.name || 'Referência')}" draggable="false" loading="lazy" decoding="async">`
        : `<div class="color-fill" style="background: var(--bg); display: flex; align-items: center; justify-content: center; color: var(--text-muted);">Imagem não encontrada</div>`;
      break;
    case 'color':
      content = `<div class="color-fill" style="background: ${esc(el.value)}">${esc(el.value)}</div>`;
      break;
    case 'text':
      content = `<textarea placeholder="Anotação" readonly>${esc(el.value)}</textarea>`;
      break;
  }

  return `
    <div class="moodboard-element ${isSelected ? 'selected' : ''} ${el.locked ? 'board-locked' : ''}" ${el.hidden ? 'hidden' : ''} data-index="${index}" style="left: ${el.x}px; top: ${el.y}px; width: ${el.w}px; height: ${el.h}px; z-index: ${el.zIndex ?? el.z ?? index};" tabindex="0" role="button" aria-label="Elemento ${index + 1}: ${el.type === 'image' ? 'imagem' : el.type === 'color' ? 'cor' : 'texto'}" aria-selected="${isSelected}">
      ${content}
      <button class="element-handle handle-move" data-handle="move" aria-label="Mover" title="Mover"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" width="16" height="16"><polyline points="5 9 2 12 5 15"/><path d="M9.5 10a7.5 7.5 0 0 1 5 13"/></svg></button>
      <button class="element-handle handle-resize" data-handle="resize" aria-label="Redimensionar" title="Redimensionar"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" width="16" height="16"><polyline points="15 3 21 3 21 9"/><path d="M14.5 10a7.5 7.5 0 0 1 -5 13"/></svg></button>
      <button class="element-handle handle-delete" data-handle="delete" aria-label="Excluir" title="Excluir"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" width="16" height="16"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg></button>
    </div>
  `;
}

function setupBoardEvents() {
  const canvas = $('#moodboardCanvas');
  const projectSelect = $('#boardProjectSelect');
  const boardSelect = $('#boardSelect');
  const addBoardBtn = $('#addBoardBtn');
  const deleteBoardBtn = $('#deleteBoardBtn');
  const addRefSelect = $('#addRefSelect');
  const addColorBtn = $('#addColorBtn');
  const addColorInput = $('#addColorInput');
  const addTextBtn = $('#addTextBtn');
  const exportBtn = $('#exportBoardBtn');
  const clearBtn = $('#clearBoardBtn');

  // Project change
  projectSelect?.addEventListener('change', async (e) => {
    await saveQueue;
    currentProjectId = e.target.value;
    currentBoardIndex = 0;
    navigate('board', {projectId: currentProjectId});
  });

  // Board change
  boardSelect?.addEventListener('change', async (e) => {
    await saveQueue;
    clearSelection();
    currentBoardIndex = +e.target.value;
    renderBoardUI();
  });

  // Add board
  addBoardBtn?.addEventListener('click', async () => {
    const { promptText } = await import('./ui.js');
    const name = await promptText({
      title: 'Novo painel',
      label: 'Nome do painel',
      placeholder: 'Ex.: Referências, composição, cores...',
      confirmText: 'Criar painel',
      maxLength: 80
    });
    if (!name?.trim()) return;
    await saveQueue;
    clearSelection();
    project.boards.push({name: name.trim(), elements: []});
    currentBoardIndex = project.boards.length - 1;
    await saveProject();
    renderBoardUI();
  });

  // Delete board
  deleteBoardBtn?.addEventListener('click', async () => {
    if (boards.length <= 1) {
      toast('Não é possível excluir o único painel.', 'warning');
      return;
    }
    if (!await confirm('Excluir este painel? Esta ação não pode ser desfeita.')) return;
    await saveQueue;
    clearSelection();
    boards.splice(currentBoardIndex, 1);
    currentBoardIndex = Math.max(0, currentBoardIndex - 1);
    await saveProject();
    renderBoardUI();
  });

  // Add reference
  addRefSelect?.addEventListener('change', async (e) => {
    if (!e.target.value) return;
    await addElement('image', e.target.value);
    e.target.value = '';
  });

  // Add color
  addColorBtn?.addEventListener('click', async () => {
    await addElement('color', addColorInput?.value || '#8b7cf6');
  });

  // Add text
  addTextBtn?.addEventListener('click', async () => {
    await addElement('text', '');
  });

  // Export
  exportBtn?.addEventListener('click', exportBoard);

  // Clear
  clearBtn?.addEventListener('click', async () => {
    if (!await confirm('Limpar todo o painel?')) return;
    await commit(b=>{b.elements=b.elements.filter(e=>e.locked);clearSelection();});
  });

  canvas.addEventListener('click', e=>{
    const handle=e.target.closest('[data-handle]'); const element=e.target.closest('.moodboard-element');
    if (!element) {clearSelection();updateSelection();return;}
    const index=+element.dataset.index;
    if (handle?.dataset.handle==='delete') {handleElementAction('delete',index);return;}
    if (handle) return;
    // Pointerdown handles ordinary selection; keyboard-generated click remains supported.
    if (e.detail===0) selectElement(index,e.shiftKey);
  });
  canvas.addEventListener('dblclick', e=>{const element=e.target.closest('.moodboard-element');if(element) editTextElement(+element.dataset.index);});
  const viewport=$('#boardViewport');
  viewport.addEventListener('keydown', async e=>{
    if (e.target.matches('input,textarea:not([readonly]),select')) return;
    if ((e.ctrlKey||e.metaKey) && ['z','y'].includes(e.key.toLowerCase())) {e.preventDefault();await undoRedo(e.shiftKey||e.key.toLowerCase()==='y');return;}
    if(e.key==='Escape'){clearSelection();updateSelection();return;}
    const indices=editableIndices(); if(!indices.length)return;
    if(['Delete','Backspace'].includes(e.key)){e.preventDefault();await removeSelected();return;}
    const delta={ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,-1],ArrowDown:[0,1]}[e.key];
    if(delta){e.preventDefault();const step=e.shiftKey?10:1;checkpoint();for(const i of indices){const el=activeBoard().elements[i];el.x=Math.max(0,el.x+delta[0]*step);el.y=Math.max(0,el.y+delta[1]*step);updateElementPosition(i);}syncSize();updateSelection();await saveProject();}
  });
}

function setupDragAndDrop() {
  const canvas = $('#moodboardCanvas');
  if (!canvas) return;

  let drag = null;
  canvas.addEventListener('pointerdown', e=>{
    if(e.button!==0)return;
    const node=e.target.closest('.moodboard-element'); if(!node)return;
    const handle=e.target.closest('[data-handle]'); if(handle?.dataset.handle==='delete')return;
    const index=+node.dataset.index;
    if(e.shiftKey){selectElement(index,true);return;}
    if(!selection.has(index))selectElement(index);
    const el=activeBoard().elements[index];if(el.locked||el.hidden)return;
    const resize=handle?.dataset.handle==='resize';
    const indices=resize?[index]:editableIndices(); if(!indices.length)return;
    drag={pointer:e.pointerId,node,resize,startX:e.clientX,startY:e.clientY,indices,initial:indices.map(i=>({...activeBoard().elements[i]})),before:snapshot(),changed:false};
    node.setPointerCapture(e.pointerId); node.focus({preventScroll:true});
    e.preventDefault();
  });
  canvas.addEventListener('pointermove', e=>{
    if(!drag||e.pointerId!==drag.pointer)return;
    let dx=e.clientX-drag.startX,dy=e.clientY-drag.startY;
    if(!drag.changed && Math.abs(dx)+Math.abs(dy)<3)return;
    drag.changed=true;const cfg=settings(); const snap=v=>cfg.snap?Math.round(v/GRID)*GRID:v;
    if(!drag.resize){const base=drag.initial[0];dx=Math.max(-Math.min(...drag.initial.map(el=>el.x)),snap(base.x+dx)-base.x);dy=Math.max(-Math.min(...drag.initial.map(el=>el.y)),snap(base.y+dy)-base.y);}
    drag.indices.forEach((i,j)=>{const el=activeBoard().elements[i],base=drag.initial[j];if(drag.resize){el.w=Math.max(60,snap(base.w+dx));el.h=Math.max(50,snap(base.h+dy));}else{el.x=base.x+dx;el.y=base.y+dy;}updateElementPosition(i);});
  });
  const finish=async e=>{if(!drag||e.pointerId!==drag.pointer)return;const d=drag;drag=null;if(d.node.hasPointerCapture(e.pointerId))d.node.releasePointerCapture(e.pointerId);if(e.type==='pointercancel'){activeBoard().elements=cloneElements(d.before.elements);renderBoardUI();return;}if(d.changed){checkpoint(d.before);syncSize();updateSelection();await saveProject();}};
  canvas.addEventListener('pointerup',finish);canvas.addEventListener('pointercancel',finish);

  // File drop on canvas
  canvas.addEventListener('dragover', (e) => {
    e.preventDefault();
    canvas.classList.add('drag-over');
  });

  canvas.addEventListener('dragleave', (e) => {
    if (!canvas.contains(e.relatedTarget)) {
      canvas.classList.remove('drag-over');
    }
  });

  canvas.addEventListener('drop', async (e) => {
    e.preventDefault();
    e.stopPropagation();
    canvas.classList.remove('drag-over');

    const rect=canvas.getBoundingClientRect();
    await importFiles([...e.dataTransfer.files],{x:Math.max(0,e.clientX-rect.left-120),y:Math.max(0,e.clientY-rect.top-120)});
  });
}

function selectElement(index, additive=false) {
  const members=groupMembers(index);
  if(!additive) selection.clear();
  const remove=additive&&members.every(i=>selection.has(i));
  members.forEach(i=>remove?selection.delete(i):selection.add(i));
  selectedElement=selection.has(index)?index:([...selection].at(-1)??null);updateSelection();
}
function updateSelection() {
  const canvas=$('#moodboardCanvas');if(!canvas)return;
  $$('.moodboard-element',canvas).forEach(el=>{const selected=selection.has(+el.dataset.index);el.classList.toggle('selected',selected);el.setAttribute('aria-selected',String(selected));});
  renderLayers();
  const h=historyFor(), n=editableIndices().length;
  $('#boardUndo').disabled=!h.undo.length;$('#boardRedo').disabled=!h.redo.length;
  for(const id of ['boardDuplicate','boardFront','boardBack','boardRemove']) $('#'+id).disabled=!n;
  $('#boardGroup').disabled=n<2;$('#boardUngroup').disabled=!editableIndices().some(i=>activeBoard().elements[i].groupId);
  $('#boardEdit').disabled=n!==1||activeBoard().elements[editableIndices()[0]]?.type==='image';$('#boardAlign').disabled=n<2;
}

function updateElementPosition(index) {
  const el = boards[currentBoardIndex].elements[index];
  const element = $(`[data-index="${index}"]`, $('#moodboardCanvas'));
  if (element && el) {
    element.style.left = el.x + 'px';
    element.style.top = el.y + 'px';
    element.style.width = el.w + 'px';
    element.style.height = el.h + 'px';
  }
}

async function addElement(type, value, position = {}) {
  const board = boards[currentBoardIndex];
  const owner=project;
  const offset = board.elements.length * 24 + 20;

  const elementData = {
    type,
    value,
    name: type === 'image' ? 'Imagem' : '',
    x: Math.max(0,position.x ?? offset),
    y: Math.max(0,position.y ?? offset),
    w: type === 'color' ? 120 : (type === 'text' ? 220 : 240),
    h: type === 'color' ? 120 : (type === 'text' ? 100 : 240),
    id: generateId(),
    zIndex: nextZ(board)
  };

  // If it's an image from a reference, get the blob
  if (type === 'image' && value) {
    const ref = await getRef(value);
    if (ref) {
      // Prefer thumbnail on board to reduce memory/DOM weight; original stays in the ref item.
      elementData.blob = ref.thumb || ref.blob;
      elementData.refId = ref.id;
      elementData.name = ref.name;
    }
  }

  if(project!==owner || activeBoard()!==board)return;
  await commit(b=>{b.elements.push(elementData);clearSelection();selection.add(b.elements.length-1);selectedElement=b.elements.length-1;});
}

async function handleElementAction(action, index) {
  const board = boards[currentBoardIndex];
  const el = board.elements[index];
  if (!el || el.locked) return;

  switch (action) {
    case 'delete':
      if (await confirm('Excluir este elemento?')) {
        await deleteElement(index);
      }
      break;
    case 'move':
    case 'resize':
      // Already handled by drag
      break;
  }
}

async function deleteElement(index) {
  if(activeBoard().elements[index]?.locked)return;
  await commit(b=>{b.elements.splice(index,1);clearSelection();});
}

async function editTextElement(index) {
  const board = boards[currentBoardIndex];
  const el = board.elements[index];
  if (!el || el.locked || el.hidden || !['text','color'].includes(el.type)) return;
  const isColor=el.type==='color';

  const result = await openModal(`
    <form>
      <div class="form-group">
        <label class="form-label">Texto</label>
        ${isColor?`<input type="color" class="form-input" name="text" value="${esc(el.value)}">`:`<textarea class="form-textarea" name="text" rows="6" placeholder="Digite sua anotação...">${esc(el.value)}</textarea>`}
      </div>
    </form>
  `, {
    title: isColor?'Editar cor':'Editar anotação',
    onSubmit: async (formData) => {
      if(activeBoard()!==board)return false;
      await commit(()=>{el.value = formData.get('text') || '';});
      return true;
    },
    submitText: 'Salvar'
  });
}

function renderLayers() {
  const list=$('#boardLayerList');if(!list)return;
  const names={image:'Imagem',color:'Cor',text:'Texto'};
  list.innerHTML=layerOrder(activeBoard().elements).reverse().map(({el,i})=>`<div class="board-layer ${selection.has(i)?'active':''}"><button type="button" class="board-layer-name" data-layer="${i}" aria-pressed="${selection.has(i)}"><span>${names[el.type]||'Elemento'} ${i+1}${el.groupId?' · grupo':''}</span><small>${esc((el.name||el.value||'Sem título').slice(0,55))}</small></button><button class="btn btn-ghost btn-sm" data-layer-action="visible" data-index="${i}" aria-label="${el.hidden?'Mostrar':'Ocultar'} camada ${i+1}" title="${el.hidden?'Mostrar':'Ocultar'}">${el.hidden?'○':'◉'}</button><button class="btn btn-ghost btn-sm" data-layer-action="lock" data-index="${i}" aria-label="${el.locked?'Desbloquear':'Bloquear'} camada ${i+1}" title="${el.locked?'Desbloquear':'Bloquear'}">${el.locked?'🔒':'🔓'}</button></div>`).join('')||'<p class="board-hint">Adicione uma imagem, cor ou texto.</p>';
  $('#boardSelectionCount').textContent=selectedIndices().length+' selecionado(s)';
}
async function removeSelected(){const ids=editableIndices();if(!ids.length)return;await commit(b=>{b.elements=b.elements.filter((_,i)=>!ids.includes(i));clearSelection();});}
async function alignSelected(mode){
  const els=editableIndices().map(i=>activeBoard().elements[i]);if(els.length<2)return;
  const left=Math.min(...els.map(e=>e.x)),right=Math.max(...els.map(e=>e.x+e.w)),top=Math.min(...els.map(e=>e.y)),bottom=Math.max(...els.map(e=>e.y+e.h));
  if(mode.startsWith('space')&&els.length<3){toast('Selecione pelo menos 3 elementos para distribuir.','warning');return;}
  await commit(()=>{
    if(mode==='spaceX'||mode==='spaceY'){
      const axis=mode==='spaceX'?'x':'y',size=axis==='x'?'w':'h';const sorted=[...els].sort((a,b)=>a[axis]-b[axis]);const start=axis==='x'?left:top,end=axis==='x'?right:bottom;const gap=(end-start-sorted.reduce((v,e)=>v+e[size],0))/(sorted.length-1);let pos=start;for(const e of sorted){e[axis]=Math.round(pos);pos+=e[size]+gap;}return;
    }
    for(const e of els){if(mode==='left')e.x=left;if(mode==='right')e.x=right-e.w;if(mode==='center')e.x=Math.round((left+right-e.w)/2);if(mode==='top')e.y=top;if(mode==='bottom')e.y=bottom-e.h;if(mode==='middle')e.y=Math.round((top+bottom-e.h)/2);}
  });
}
async function importFiles(files,position={}){
  const owner=project,b=activeBoard(), imported=[];
  for(const file of files){try{validateImageFile(file);const item=makeItem('ref',{name:file.name.replace(/\.[^.]+$/,''),blob:file});await saveItem(item);imported.push(item);}catch(e){toast(e.message,'error');}}
  if(!imported.length||project!==owner||activeBoard()!==b||!$('#moodboardCanvas'))return;
  await commit(board=>{clearSelection();const offset=board.elements.length*24+20;for(const [i,item] of imported.entries()){board.elements.push({id:generateId(),type:'image',value:item.id,name:item.name,refId:item.id,blob:item.thumb||item.blob,x:(position.x??offset)+i*24,y:(position.y??offset)+i*24,w:240,h:240,zIndex:nextZ(board)});selection.add(board.elements.length-1);}});
}
function setupProEvents(){
  const on=(id,fn)=>$('#'+id)?.addEventListener('click',fn);
  on('boardUndo',()=>undoRedo());on('boardRedo',()=>undoRedo(true));on('boardRemove',removeSelected);
  on('boardDuplicate',async()=>{const ids=editableIndices();if(!ids.length)return;await commit(b=>{const groupMap=new Map();const copies=ids.map(i=>{const e=b.elements[i];if(e.groupId&&!groupMap.has(e.groupId))groupMap.set(e.groupId,generateId());return {...e,id:generateId(),groupId:e.groupId?groupMap.get(e.groupId):undefined,x:e.x+24,y:e.y+24};});clearSelection();for(const copy of copies){copy.zIndex=nextZ(b);b.elements.push(copy);selection.add(b.elements.length-1);}});});
  on('boardGroup',async()=>{const ids=editableIndices();if(ids.length<2)return;await commit(b=>{const id=generateId();ids.forEach(i=>b.elements[i].groupId=id);});});
  on('boardUngroup',async()=>{const ids=editableIndices();if(!ids.length)return;await commit(b=>{const groups=new Set(ids.map(i=>b.elements[i].groupId).filter(Boolean));b.elements.forEach(e=>{if(groups.has(e.groupId))delete e.groupId;});});});
  for(const [id,front] of [['boardFront',true],['boardBack',false]])on(id,async()=>{const ids=new Set(editableIndices());if(!ids.size)return;await commit(b=>{const order=layerOrder(b.elements);const chosen=order.filter(x=>ids.has(x.i)),others=order.filter(x=>!ids.has(x.i));(front?[...others,...chosen]:[...chosen,...others]).forEach(({el},i)=>el.zIndex=i);});});
  on('boardEdit',()=>{const ids=editableIndices();if(ids.length===1)editTextElement(ids[0]);});
  $('#boardAlign').addEventListener('change',async e=>{const mode=e.target.value;e.target.value='';if(mode)await alignSelected(mode);});
  for(const [id,key] of [['boardGrid','grid'],['boardSnap','snap'],['boardGuides','guides']])$('#'+id).addEventListener('change',e=>commit(b=>{b.settings={...settings(),[key]:e.target.checked};}));
  $('#boardLayerList').addEventListener('click',async e=>{const action=e.target.closest('[data-layer-action]');if(action){const i=+action.dataset.index,key=action.dataset.layerAction==='visible'?'hidden':'locked';await commit(b=>{b.elements[i][key]=!b.elements[i][key];});return;}const layer=e.target.closest('[data-layer]');if(layer)selectElement(+layer.dataset.layer,e.shiftKey);});
  on('boardUpload',()=>$('#boardFile').click());$('#boardFile').addEventListener('change',e=>importFiles([...e.target.files]));
  on('boardSettings',async()=>{const cfg=settings(),board=activeBoard();await openModal(`<form><div class="form-group"><label class="form-label">Largura (px)</label><input name="width" type="number" class="form-input" min="320" max="4096" required value="${cfg.width}"></div><div class="form-group"><label class="form-label">Altura (px)</label><input name="height" type="number" class="form-input" min="240" max="4096" required value="${cfg.height}"></div><div class="form-group"><label class="form-label">Cor de fundo</label><input type="color" name="background" value="${esc(cfg.background)}"></div><p class="board-hint">Elementos fora da área continuam acessíveis por rolagem. PNG recorta o conteúdo visível.</p></form>`,{title:'Configurações da tela',submitText:'Aplicar',onSubmit:async fd=>{if(activeBoard()!==board)return false;const width=Number(fd.get('width')),height=Number(fd.get('height'));if(!Number.isInteger(width)||width<320||width>4096||!Number.isInteger(height)||height<240||height>4096)return false;await commit(b=>{b.settings={...cfg,width,height,background:fd.get('background')};});return true;}});});
  on('boardTemplates',async()=>{const board=activeBoard();await openModal(`<form><div class="form-group"><label class="form-label">Modelo</label><select name="template" class="form-select"><option value="concept">Conceito de personagem</option><option value="color">Exploração de cores</option><option value="scene">Composição de cenário</option></select></div><p class="board-hint">O modelo acrescenta cartões editáveis ao painel atual, sem substituir seu conteúdo.</p></form>`,{title:'Modelos de composição',submitText:'Adicionar modelo',onSubmit:async fd=>{if(activeBoard()!==board)return false;const sections={concept:['Silhueta e forma','Referências de anatomia','Materiais e texturas','Notas de design'],color:['Cor dominante','Cores de apoio','Contraste e luz','Observações'],scene:['Ponto focal','Primeiro plano','Plano de fundo','Iluminação e atmosfera']}[fd.get('template')];if(!sections)return false;await commit(b=>{const y=Math.max(0,...b.elements.map(e=>e.y+e.h+48))+24;clearSelection();sections.forEach((label,i)=>{b.elements.push({id:generateId(),type:'text',value:label,x:24+(i%2)*280,y:y+Math.floor(i/2)*150,w:256,h:126,zIndex:nextZ(b)});});});return true;}});});
}

async function saveProject() {
  if(!project)return;
  // Capture the owning project now; ordered writes prevent an old drag from overwriting a newer edit.
  const owner=project;
  const record={...owner,boards:owner.boards.map(b=>({...b,settings:b.settings?{...b.settings}:undefined,elements:cloneElements(b.elements)}))};
  const job=saveQueue.catch(()=>{}).then(()=>saveItem(record));saveQueue=job;
  try{await job;}catch(e){toast('Não foi possível salvar o painel: '+e.message,'error');throw e;}
}

async function exportBoard() {
  const canvas = $('#moodboardCanvas');
  if (!canvas) return;

  setLoading($('#exportBoardBtn'), true);

  try {
    let scale = 2;
    const exportCanvas = document.createElement('canvas');
    const ctx = exportCanvas.getContext('2d');

    const board = boards[currentBoardIndex];
    const visible=layerOrder(board.elements).map(x=>x.el).filter(el=>!el.hidden);
    const bounds = calculateBounds(visible);
    if(bounds.width+40>8192||bounds.height+40>8192)throw new Error('Área de exportação muito grande. Aproxime os elementos antes de exportar.');

    scale=Math.min(scale,8192/(bounds.width+40),8192/(bounds.height+40));
    exportCanvas.width = (bounds.width + 40) * scale;
    exportCanvas.height = (bounds.height + 40) * scale;
    ctx.scale(scale, scale);
    ctx.translate(20 - bounds.left, 20 - bounds.top);

    // Background
    ctx.fillStyle = settings().background;
    ctx.fillRect(bounds.left - 20, bounds.top - 20, bounds.width + 40, bounds.height + 40);

    // Render elements
    for (const el of visible) {
      await renderElementToCanvas(ctx, el);
    }

    // Download
    const link = document.createElement('a');
    link.download = `moodboard-${project?.name || 'board'}-${board.name}-${Date.now()}.png`;
    link.href = exportCanvas.toDataURL('image/png');
    link.click();

    toast('Moodboard exportado!', 'success');
  } catch (err) {
    console.error('Export error:', err);
    toast('Erro ao exportar: ' + err.message, 'error');
  } finally {
    setLoading($('#exportBoardBtn'), false);
  }
}

function calculateBounds(elements) {
  if (!elements.length) return {left: 0, top: 0, width: 800, height: 600};

  let left = Infinity, top = Infinity, right = -Infinity, bottom = -Infinity;
  for (const el of elements) {
    left = Math.min(left, el.x);
    top = Math.min(top, el.y);
    right = Math.max(right, el.x + el.w);
    bottom = Math.max(bottom, el.y + el.h);
  }
  return {left, top, width: right - left, height: bottom - top};
}

async function renderElementToCanvas(ctx, el) {
  ctx.save();
  ctx.beginPath();
  const radius = Math.min(8,el.w/2,el.h/2);
  ctx.roundRect(el.x, el.y, el.w, el.h, radius);
  ctx.clip();

  switch (el.type) {
    case 'image': {
      let url = el.blob ? getObjectURL(el.blob) : (String(el.value||'').startsWith('data:')?el.value:null);
      // For export, prefer original ref blob when available
      if (el.refId) {
        const ref = storeGetItem(el.refId);
        if (ref?.blob) url = getObjectURL(ref.blob);
      }
      if (url) {
        try {
          const img = await loadImage(url);
          const ratio=Math.max(el.w/img.width,el.h/img.height);const w=img.width*ratio,h=img.height*ratio;ctx.drawImage(img,el.x+(el.w-w)/2,el.y+(el.h-h)/2,w,h);
        } catch (e) {
          ctx.fillStyle = '#1a1a1f';
          ctx.fillRect(el.x, el.y, el.w, el.h);
        }
      }
      break;
    }
    case 'color':
      ctx.fillStyle = el.value;
      ctx.fillRect(el.x, el.y, el.w, el.h);
      ctx.fillStyle = getContrastColor(el.value);
      ctx.font = '12px monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(el.value, el.x + el.w / 2, el.y + el.h / 2);
      break;
    case 'text':
      ctx.fillStyle = '#1a1a1f';
      ctx.fillRect(el.x, el.y, el.w, el.h);
      ctx.fillStyle = '#f0f0f5';
      ctx.font = '14px system-ui';
      ctx.textAlign = 'left';
      ctx.textBaseline = 'top';
      wrapText(ctx, el.value, el.x + 10, el.y + 10, el.w - 20, 20);
      break;
  }

  // Border
  ctx.strokeStyle = '#2a2a32';
  ctx.lineWidth = 2 / 2;
  ctx.beginPath();
  ctx.roundRect(el.x, el.y, el.w, el.h, radius);
  ctx.stroke();

  ctx.restore();
}

function loadImage(url) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = reject;
    img.src = url;
  });
}

function wrapText(ctx, text, x, y, maxWidth, lineHeight) {
  const words = text.split(' ');
  let line = '';
  let lineCount = 0;

  for (const word of words) {
    const testLine = line + word + ' ';
    const metrics = ctx.measureText(testLine);
    if (metrics.width > maxWidth && line !== '') {
      ctx.fillText(line, x, y + lineCount * lineHeight);
      line = word + ' ';
      lineCount++;
    } else {
      line = testLine;
    }
  }
  ctx.fillText(line, x, y + lineCount * lineHeight);
}

function getContrastColor(hex) {
  const r = parseInt(hex.slice(1, 3), 16);
  const g = parseInt(hex.slice(3, 5), 16);
  const b = parseInt(hex.slice(5, 7), 16);
  const luminance = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
  return luminance > 0.5 ? '#000000' : '#ffffff';
}

function navigate(view, params = {}) {
  const hash = view + (Object.keys(params).length ? '?' + new URLSearchParams(params).toString() : '');
  location.hash = '#' + hash;
}