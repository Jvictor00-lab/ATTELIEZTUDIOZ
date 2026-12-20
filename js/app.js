import { initProfile, renderProfile } from './profile.js';
import { renderWelcome } from './welcome.js';
import {renderConnections,appendConnections} from './connections.js';
import { renderResources, renderResourceDetail, editResource } from './resources.js';
import { renderFileManager } from './fileManager.js';
import { renderPlanner } from './planner.js';
import { renderIdeas, renderIdeaDetail, editIdea } from './ideas.js';
/**
 * Atellie ZtudioZ - Main Application Logic
 */

import { DB } from './db.js';
import { renderProjectCenter } from './projectCenter.js';
import { dashboardWidgets, mountDashboardWidgets } from './dashboard.js';
import { extractColors } from './colors.js';
import { renderBoard } from './board.js';
import { openComparator } from './comparator.js';
import { openColorLab } from './colorLab.js';
import { openPaletteStudio } from './paletteStudio.js';
import { initQuickCapture, addQuickCaptureButton } from './quickCapture.js';
import { renderBackup } from './backup.js';
import { renderCloud } from './cloud.js';
import { renderLibrary, editStudy, renderStudyCard } from './library.js';
import { renderSmartLibrary } from './smartLibrary.js';
import { renderInspirations } from './inspirations.js';
import { renderCharacters, renderCharacterDetail, editCharacter } from './characters.js';
import {
  ALL_LIGHTING_PRESETS,
  COLOR_TEMPERATURES,
  getLightingCategories,
  createLightingReference,
  createLightingReferenceCard,
  searchLightingPresets,
  createLightDirectionSVG
} from './lighting.js';
import { renderLighting } from './lightingView.js';
import {
  $, $$, esc, toast, openModal, confirm, setLoading,
  formatDate, formatDateTime, relativeTime, debounce,
  uniq, generateId, copyToClipboard, validateImageFile,
  createElement, renderEmptyState, setActiveNav, setPageTitle, initUI,
  sanitizeUrl
} from './ui.js';
import {
  renderListView, applyFilters,
  renderRefCard, renderPaletteCard, renderProjectCard
} from './views/listView.js';
import {
  items,
  getItems,
  loadItems,
  byType,
  getItem,
  getObjectURL,
  makeItem,
  saveItem,
  deleteItem,
  getProjects,
  getRefs,
  getPals,
  addHistory,
  serializeItemForBackup,
  migrateLabPalettesFromLocalStorage
} from './store.js';

// Initialize UI components (sidebar, theme, etc.)
initUI();
initProfile();
initQuickCapture();

// Add quick capture button after DOM ready
setTimeout(addQuickCaptureButton, 100);

// State
let filters = {};
let currentView = 'home';
let ready = false;

// Initialize
async function init() {
  try {
    await DB.open();
    await loadItems();
    await migrateLabPalettesFromLocalStorage();
    setupEventListeners();
    ready = true;
    handleRoute();
  } catch (err) {
    console.error('Failed to initialize:', err);
    $('#content').innerHTML = `
      <div class="empty-state">
        <div class="empty-state-icon" aria-hidden="true">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" width="28" height="28"><path d="M10.29 3.86 1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"/><line x1="12" y1="9" x2="12" y2="13"/><line x1="12" y1="17" x2="12.01" y2="17"/></svg>
        </div>
        <h3 class="empty-state-title">Erro ao carregar</h3>
        <p class="empty-state-text">Não foi possível abrir o banco de dados local: ${esc(err.message)}</p>
        <button class="btn btn-primary" id="retryInit">Tentar novamente</button>
      </div>
    `;
    $('#retryInit')?.addEventListener('click', () => location.reload());
  }
}

// Helpers (compat exports)
export { byType, getItem, getObjectURL, makeItem, getProjects };

// Render Functions
function renderHome() {
  setPageTitle('Atellie ZtudioZ', 'Dashboard · Seu estúdio digital organizado');
  const refs = byType('ref');
  const pals = byType('pal');
  const projs = byType('proj');
  const studies = byType('study');
  const recentRefs = refs.slice(0, 6);
  const favPals = pals.filter(p => p.fav);
  const recentStudies = studies.slice(0, 4);

  $('#content').innerHTML = `
    <div data-ap58-widget="stats" class="stats-grid animate-slide-up">
      <a class="stat-card dash41-stat-link" href="#refs">
        <div class="stat-icon refs"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><rect x="3" y="3" width="18" height="18" rx="2"/><circle cx="8.5" cy="8.5" r="1.5"/><polyline points="21 15 16 10 5 21"/></svg></div>
        <div class="stat-content">
          <div class="stat-value">${refs.length}</div>
          <div class="stat-label">Referências</div>
        </div>
      </a>
      <a class="stat-card dash41-stat-link" href="#pals">
        <div class="stat-icon pals"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><circle cx="12" cy="12" r="10"/><circle cx="12" cy="12" r="6"/><circle cx="12" cy="12" r="2"/></svg></div>
        <div class="stat-content">
          <div class="stat-value">${pals.length}</div>
          <div class="stat-label">Paletas</div>
        </div>
      </a>
      <a class="stat-card dash41-stat-link" href="#projs">
        <div class="stat-icon projs"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M9 11l3 3L22 4"/><path d="M21 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h7"/></svg></div>
        <div class="stat-content">
          <div class="stat-value">${projs.length}</div>
          <div class="stat-label">Projetos</div>
        </div>
      </a>
      <a class="stat-card dash41-stat-link" href="#library">
        <div class="stat-icon favs"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M4 19.5v-15A2.5 2.5 0 0 1 6.5 2H20v20H6.5a2.5 2.5 0 0 1 0-5H20"/></svg></div>
        <div class="stat-content">
          <div class="stat-value">${studies.length}</div>
          <div class="stat-label">Estudos</div>
        </div>
      </a>
    </div>

    <section data-ap58-widget="collections" class="studio-collections" aria-label="Acesso rápido às coleções">
      ${['Personagens','Inspirações'].map(name=>{
        const fold = value => String(value||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().trim();
        const items = [...refs,...studies].filter(i=>(i.collections||[]).some(c=>fold(c)===fold(name)));
        const cover = items.find(i=>i.thumb instanceof Blob || i.blob instanceof Blob);
        const url = cover ? getObjectURL(cover.thumb instanceof Blob ? cover.thumb : cover.blob) : '';
        return `<a class="studio-collection-tile" href="${name==='Inspirações'?'#inspirations':'#library?collection='+encodeURIComponent(name)}">${url?`<img src="${esc(url)}" alt="" loading="lazy">`:''}<div><span class="studio-collection-kicker">MINHAS COLEÇÕES</span><strong>${esc(name)}</strong><span>${items.length} ${items.length===1?'material':'materiais'}</span></div><span aria-hidden="true" class="studio-collection-arrow">→</span></a>`;
      }).join('')}
    </section>
    ${dashboardWidgets()}

    <div data-ap58-widget="welcome" class="dashboard-hero animate-slide-up" style="animation-delay: 60ms;">
      <article class="hero-card">
        <span class="hero-eyebrow">Bem-vindo ao Atellie ZtudioZ</span>
        <h1 class="hero-title">Seu universo criativo, organizado.</h1>
        <p class="hero-text">Reúna referências, personagens, inspirações e projetos em um espaço de trabalho pessoal.</p>
        <div class="hero-actions">
          <button class="btn btn-primary" data-action="import"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" width="18" height="18"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="17 8 12 3 7 8"/></svg> Importar imagens</button>
          <button class="btn btn-secondary" data-action="new-proj"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" width="18" height="18"><path d="M9 11l3 3L22 4"/><path d="M21 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h7"/></svg> Novo projeto</button>
          <button class="btn btn-ghost" data-action="new-ref-link"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" width="18" height="18"><path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71"/></svg> Adicionar Link</button>
        </div>
      </article>
      <aside class="hero-side">
        <h3 class="hero-side-title">Atalhos</h3>
        <div class="hero-side-list"><div class="hero-side-item"><span>Recursos externos · ${byType('resource').length} links</span><a class="btn btn-ghost btn-sm" href="#resources">Abrir</a></div><div class="hero-side-item"><span>Planejador pessoal</span><a class="btn btn-ghost btn-sm" href="#planner">Abrir</a></div><div class="hero-side-item"><span>Caderno de Ideias · ${byType('idea').length} notas</span><a class="btn btn-ghost btn-sm" href="#ideas">Abrir</a></div>
          <div class="hero-side-item"><span>Laboratório de cores</span><button class="btn btn-ghost btn-sm" data-action="color-lab">Abrir</button></div>
          <div class="hero-side-item"><span>Referências de iluminação</span><button class="btn btn-ghost btn-sm" data-action="lighting">Ver</button></div>
          <div class="hero-side-item"><span>Biblioteca de Estudos</span><button class="btn btn-ghost btn-sm" data-action="library">Explorar</button></div>
          <div class="hero-side-item"><span>Backup e Restauração</span><button class="btn btn-ghost btn-sm" data-action="backup">Gerenciar</button></div>
        </div>
      </aside>
    </div>

    <div data-ap58-widget="quick" class="section animate-slide-up" style="animation-delay: 120ms;">
      <div class="section-header">
        <h2 class="section-title">Ações rápidas</h2>
      </div>
      <div class="quick-actions">
        <article class="quick-action" data-action="import">
          <div class="quick-action-icon"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" width="22" height="22"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="17 8 12 3 7 8"/></svg></div>
          <h3 class="quick-action-title">Importar imagens</h3>
          <p class="quick-action-text">Upload de múltiplas referências</p>
        </article>
        <article class="quick-action" data-action="new-ref-link">
          <div class="quick-action-icon blue"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" width="22" height="22"><path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71"/></svg></div>
          <h3 class="quick-action-title">Adicionar Link</h3>
          <p class="quick-action-text">Salvar referência por URL</p>
        </article>
        <article class="quick-action" data-action="new-pal">
          <div class="quick-action-icon green"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" width="22" height="22"><circle cx="12" cy="12" r="10"/><circle cx="12" cy="12" r="6"/><circle cx="12" cy="12" r="2"/></svg></div>
          <h3 class="quick-action-title">Nova paleta</h3>
          <p class="quick-action-text">Criar paleta manualmente</p>
        </article>
        <article class="quick-action" data-action="extract">
          <div class="quick-action-icon amber"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" width="22" height="22"><circle cx="12" cy="12" r="10"/><path d="M12 2v20"/><path d="M2 12h20"/></svg></div>
          <h3 class="quick-action-title">Extrair cores</h3>
          <p class="quick-action-text">Gerar paleta a partir de imagem</p>
        </article>
        <article class="quick-action" data-action="color-lab">
          <div class="quick-action-icon"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" width="22" height="22"><path d="M12 2L2 7l10 5 10-5-10-5z"/><path d="M2 17l10 5 10-5"/></svg></div>
          <h3 class="quick-action-title">Lab de Cores</h3>
          <p class="quick-action-text">Harmonias, gradientes e contraste</p>
        </article>
        <article class="quick-action" data-action="lighting">
          <div class="quick-action-icon blue"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" width="22" height="22"><circle cx="12" cy="12" r="5"/><path d="M12 1v2"/><path d="M12 21v2"/></svg></div>
          <h3 class="quick-action-title">Iluminação</h3>
          <p class="quick-action-text">Presets, temperatura e setups</p>
        </article>
        <article class="quick-action" data-action="library">
          <div class="quick-action-icon green"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" width="22" height="22"><path d="M4 19.5v-15A2.5 2.5 0 0 1 6.5 2H20v20H6.5a2.5 2.5 0 0 1 0-5H20"/></svg></div>
          <h3 class="quick-action-title">Biblioteca</h3>
          <p class="quick-action-text">Estudos de anatomia, poses, perspectiva</p>
        </article>
        <article class="quick-action" data-action="new-proj">
          <div class="quick-action-icon amber"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" width="22" height="22"><path d="M9 11l3 3L22 4"/><path d="M21 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h7"/></svg></div>
          <h3 class="quick-action-title">Novo projeto</h3>
          <p class="quick-action-text">Iniciar projeto de desenho</p>
        </article>
        <article class="quick-action" data-action="backup">
          <div class="quick-action-icon"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" width="22" height="22"><ellipse cx="12" cy="5" rx="9" ry="3"/><path d="M3 5v14c0 1.66 4 3 9 3s9-1.34 9-3V5"/></svg></div>
          <h3 class="quick-action-title">Backup</h3>
          <p class="quick-action-text">Exportar, importar e histórico</p>
        </article>
      </div>
    </div>

    ${recentRefs.length ? `
    <section data-ap58-widget="recent" class="section animate-slide-up" style="animation-delay: 240ms;">
      <div class="section-header">
        <h2 class="section-title">Referências recentes</h2>
        <a href="#refs" class="btn btn-ghost btn-sm">Ver todas</a>
      </div>
      <div class="grid">${recentRefs.map(renderRefCard).join('')}</div>
    </section>
    ` : ''}

    ${favPals.length ? `
    <section data-ap58-widget="recent" class="section animate-slide-up" style="animation-delay: 300ms;">
      <div class="section-header">
        <h2 class="section-title">Paletas favoritas</h2>
        <a href="#pals" class="btn btn-ghost btn-sm">Ver todas</a>
      </div>
      <div class="grid">${favPals.map(renderPaletteCard).join('')}</div>
    </section>
    ` : ''}

    ${recentStudies.length ? `
    <section data-ap58-widget="recent" class="section animate-slide-up" style="animation-delay: 360ms;">
      <div class="section-header">
        <h2 class="section-title">Estudos recentes</h2>
        <a href="#library" class="btn btn-ghost btn-sm">Ver todos</a>
      </div>
      <div class="grid">${recentStudies.map(renderStudyCard).join('')}</div>
    </section>
    ` : ''}

  `;
  mountDashboardWidgets(document.getElementById('dashboard41'));
}



// View/Edit Modals
async function viewItem(item) {
  let content = `
    <div style="display: grid; gap: var(--space-4);">
      <div>
        <h3 style="font-size: var(--text-lg); font-weight: 600; margin-bottom: var(--space-2);">${esc(item.name)}</h3>
        <p style="color: var(--text-secondary); line-height: 1.6;">${esc(item.desc) || '<em style="color: var(--text-muted);">Sem descrição</em>'}</p>
      </div>
      ${(item.type === 'ref' || item.type === 'study') && (getObjectURL(item.thumb) || getObjectURL(item.blob) || item.url) ? `
      <div>
        <img src="${esc(getObjectURL(item.blob) || getObjectURL(item.thumb) || sanitizeUrl(item.url))}" alt="${esc(item.name)}" loading="lazy" decoding="async" style="max-width: 100%; max-height: 70vh; object-fit: contain; border-radius: var(--radius-lg); border: 1px solid var(--border);">
      </div>
      ` : ''}
      <div style="display: flex; flex-wrap: wrap; gap: var(--space-2); font-size: var(--text-sm); color: var(--text-muted);">
        <span>Criado: ${formatDateTime(item.created)}</span>
        ${item.status ? `<span class="badge badge-neutral">${esc(item.status)}</span>` : ''}
        ${item.category ? `<span class="badge badge-neutral">${esc(item.category)}</span>` : ''}
        ${(item.tags || []).map(t => `<span class="badge badge-neutral">#${esc(t)}</span>`).join('')}
      </div>
      ${item.url ? `<div><a href="${esc(sanitizeUrl(item.url))}" target="_blank" rel="noopener noreferrer" style="color: var(--accent);">Abrir link original →</a></div>` : ''}
      <div><button class="btn btn-secondary btn-sm" data-action="view-connections">Ver conexões deste material →</button></div>
      ${item.type === 'pal' ? renderPaletteDetail(item) : ''}
      ${item.type === 'proj' ? renderProjectDetail(item) : ''}
    </div>
  `;

  await openModal(content, {
    title: item.name,
    size: item.type === 'proj' ? 'lg' : 'md',
    onOpen: (overlay) => {
      overlay.addEventListener('click', async (e) => {
        const actionButton = e.target.closest('[data-action]');
        if (!actionButton || !overlay.contains(actionButton)) return;
        const action = actionButton.dataset.action;
        if (action === 'view-connections') { overlay.querySelector('.modal-close')?.click(); navigate('connections',{id:item.id}); return; }
        if (action === 'palette-studio' && item.type === 'pal') {
          await openPaletteStudio(item, {onSaved: renderCurrentView});
          return;
        }
        if (action === 'copy-color') {
          await copyToClipboard(actionButton.dataset.value, 'Cor copiada!');
          return;
        }

        // Cards embedded in project details live inside the modal, not #content.
        // Handle their actions here so their controls behave like regular list cards.
        const card = actionButton.closest('[data-id]');
        const nestedItem = card?.dataset.id ? getItem(card.dataset.id) : null;
        if (!nestedItem) return;
        switch (action) {
          case 'fav':
            nestedItem.fav = !nestedItem.fav;
            await saveItem(nestedItem);
            actionButton.classList.toggle('active', nestedItem.fav);
            actionButton.setAttribute('aria-label', nestedItem.fav ? 'Remover dos favoritos' : 'Favoritar');
            toast(nestedItem.fav ? 'Adicionado aos favoritos' : 'Removido dos favoritos', 'success');
            break;
          case 'view':
            await viewItem(nestedItem);
            break;
          case 'edit':
            if (nestedItem.type === 'study') await editStudy(nestedItem, { onSaved: renderCurrentView });
            else await editItem(nestedItem);
            break;
          case 'delete':
            if (await confirm(`Excluir "${nestedItem.name}"?`, { title: 'Confirmar exclusão' })) {
              await deleteItem(nestedItem.id);
              card.remove();
              toast('Movido para a lixeira em Backup', 'success');
            }
            break;
          case 'compare':
            if (nestedItem.type === 'ref') await openComparator([nestedItem]);
            break;
          case 'color-lab':
            await openColorLab(actionButton.dataset.color || null);
            break;
        }
      });
    }
  });
}

function renderPaletteDetail(item) {
  const roleLabels = {
    base: 'Base',
    destaque: 'Destaque',
    sombra: 'Sombra',
    luz: 'Luz',
    neutro: 'Neutro',
    acento: 'Acento'
  };
  return `
    <div style="border-top: 1px solid var(--border); padding-top: var(--space-4);">
      <h4 style="font-size: var(--text-sm); font-weight: 600; margin-bottom: var(--space-3);">Cores da paleta</h4>
      <button class="btn btn-secondary btn-sm" data-action="palette-studio" style="margin-bottom:var(--space-3);">Abrir cópia no gerador 4.4</button>
      <div style="display: grid; grid-template-columns: repeat(auto-fill, minmax(140px, 1fr)); gap: var(--space-3);">
        ${(item.colors || []).map(c => `
          <div style="background: ${esc(c.h)}; border-radius: var(--radius-md); padding: var(--space-3); min-height: 80px; display: flex; flex-direction: column; justify-content: space-between;">
            <div style="font-family: var(--font-mono); font-size: var(--text-xs); color: var(--text-inverse);">${esc(c.h)}</div>
            <div style="font-size: var(--text-sm); font-weight: 500; color: var(--text-inverse);">${esc(c.n || 'Sem nome')}</div>
            ${c.role ? `<span class="badge badge-neutral" style="font-size: var(--text-xs); align-self: flex-start; background: rgba(255,255,255,0.15);">${esc(roleLabels[c.role] || c.role)}</span>` : ''}
            ${c.locked ? `<span class="badge badge-neutral" style="font-size: var(--text-xs); align-self: flex-start; background: rgba(255,255,255,0.15);">🔒 Travada</span>` : ''}
            <button class="btn btn-ghost btn-sm" style="align-self: flex-start; color: var(--text-inverse); border-color: rgba(255,255,255,0.3);" data-action="copy-color" data-value="${esc(c.h)}">Copiar</button>
          </div>
        `).join('')}
      </div>
    </div>
  `;
}

function renderProjectDetail(item) {
  const refs = (item.refIds || []).map(id => getItem(id)).filter(Boolean);
  const pals = (item.paletteIds || []).map(id => getItem(id)).filter(Boolean);
  const lightingRefs = (item.lightingRefIds || []).map(id => getItem(id)).filter(Boolean);

  return `
    <div style="border-top: 1px solid var(--border); padding-top: var(--space-4);">
      ${item.notes ? `
      <h4 style="font-size: var(--text-sm); font-weight: 600; margin-bottom: var(--space-2);">Anotações</h4>
      <p style="white-space: pre-wrap; color: var(--text-secondary);">${esc(item.notes)}</p>
      ` : ''}
      ${refs.length ? `
      <h4 style="font-size: var(--text-sm); font-weight: 600; margin: var(--space-4) 0 var(--space-2);">Referências (${refs.length})</h4>
      <div class="grid" style="grid-template-columns: repeat(auto-fill, minmax(160px, 1fr));">${refs.map(renderRefCard).join('')}</div>
      ` : ''}
      ${pals.length ? `
      <h4 style="font-size: var(--text-sm); font-weight: 600; margin: var(--space-4) 0 var(--space-2);">Paletas (${pals.length})</h4>
      <div class="grid" style="grid-template-columns: repeat(auto-fill, minmax(160px, 1fr));">${pals.map(renderPaletteCard).join('')}</div>
      ` : ''}
      ${lightingRefs.length ? `
      <h4 style="font-size: var(--text-sm); font-weight: 600; margin: var(--space-4) 0 var(--space-2);">Referências de Iluminação (${lightingRefs.length})</h4>
      <div class="grid" style="grid-template-columns: repeat(auto-fill, minmax(160px, 1fr));">${lightingRefs.map(renderRefCard).join('')}</div>
      ` : ''}
      ${!refs.length && !pals.length && !lightingRefs.length ? '<p style="color: var(--text-muted); font-size: var(--text-sm);">Nenhuma referência, paleta ou iluminação vinculada. Use Editar para adicionar.</p>' : ''}
    </div>
  `;
}

async function editItem(item) {
  const isNew = !item.id || !items.some(i => i.id === item.id);
  const allCategories = uniq(items.map(i => i.category));
  const allTags = uniq(items.flatMap(i => i.tags));
  const suggestedTags = uniq(['anatomia', 'poses', 'roupas', 'rostos', 'cenários', 'iluminação', 'expressões', ...allTags]);

  const tagsInputId = `tags-input-${item.id || 'new'}`;
  const colorsContainerId = `colors-container-${item.id || 'new'}`;

  let formHtml = `
    <form>
      <div class="form-group">
        <label class="form-label">Nome <span style="color: var(--error);">*</span></label>
        <input type="text" class="form-input" name="name" value="${esc(item.name)}" required placeholder="Nome do item" autocomplete="off">
      </div>

      <div class="form-group">
        <label class="form-label">Descrição</label>
        <textarea class="form-textarea" name="desc" rows="3" placeholder="Descrição opcional...">${esc(item.desc)}</textarea>
      </div>

      <div class="form-group">
        <label class="form-label">Categoria / Pasta</label>
        <input type="text" class="form-input" name="category" value="${esc(item.category)}" list="categories" placeholder="Ex: personagens, cenários, estudos..." autocomplete="off">
        <datalist id="categories">${allCategories.map(c => `<option value="${esc(c)}">`).join('')}</datalist>
      </div>

      <div class="form-group">
        <label class="form-label">Tags</label>
        <div class="tags-input" id="${tagsInputId}" data-name="tags">
          ${(item.tags || []).map(t => `
            <span class="tag" data-tag="${esc(t)}">${esc(t)}<button type="button" class="tag-remove" data-tag="${esc(t)}" aria-label="Remover ${esc(t)}">×</button></span>
          `).join('')}
          <input type="text" class="tags-input-field" placeholder="Adicionar tag..." aria-label="Adicionar tag">
        </div>
        <div style="display: flex; flex-wrap: wrap; gap: var(--space-1); margin-top: var(--space-2);">
          ${suggestedTags.map(t => `<button type="button" class="btn btn-ghost btn-sm" data-suggest-tag="${esc(t)}">+ ${esc(t)}</button>`).join('')}
        </div>
      </div>
  `;

  if (item.type === 'ref' && !item.blob) {
    formHtml += `
      <div class="form-group">
        <label class="form-label">Link (URL) <span style="color: var(--error);">*</span></label>
        <input type="url" class="form-input" name="url" value="${esc(item.url || '')}" required placeholder="https://..." pattern="https?://.+">
      </div>
    `;
  }

  if (item.type === 'pal') {
    formHtml += `
      <div class="form-group">
        <label class="form-label">Cores</label>
        <div id="${colorsContainerId}">
          ${(item.colors || [{h: '#8B7CF6', n: ''}]).map(c => renderColorRow(c)).join('')}
        </div>
        <button type="button" class="btn btn-secondary btn-sm" data-action="add-color" style="margin-top: var(--space-2);"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" width="16" height="16"><line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/></svg> Adicionar cor</button>
      </div>
    `;
  }

  if (item.type === 'proj') {
    const refs = byType('ref');
    const pals = byType('pal');

    formHtml += `
      <div class="form-group">
        <label class="form-label">Status</label>
        <select class="form-select" name="status">
          <option value="Planejando" ${item.status === 'Planejando' ? 'selected' : ''}>Planejando</option>
          <option value="Em andamento" ${item.status === 'Em andamento' ? 'selected' : ''}>Em andamento</option>
          <option value="Concluído" ${item.status === 'Concluído' ? 'selected' : ''}>Concluído</option>
        </select>
      </div>

      <div class="form-group">
        <label class="form-label">Imagem de capa</label>
        <input type="file" class="form-input" name="cover" accept="image/*" style="padding: var(--space-2);">
        ${item.cover ? `<p class="form-help">Deixe vazio para manter a capa atual.</p>` : ''}
      </div>

      <div class="form-group">
        <label class="form-label">Anotações do projeto</label>
        <textarea class="form-textarea" name="notes" rows="4" placeholder="Suas anotações, referências, ideias...">${esc(item.notes)}</textarea>
      </div>

      <div class="form-group">
        <label class="form-label">Referências vinculadas</label>
        <div class="checks" style="max-height: 200px; overflow: auto;">
          ${refs.map(r => `
            <label class="form-check" style="padding: var(--space-2);">
              <input type="checkbox" name="refIds" value="${r.id}" ${(item.refIds || []).includes(r.id) ? 'checked' : ''}>
              <span class="form-check-label">${esc(r.name)}</span>
            </label>
          `).join('') || '<p style="color: var(--text-muted); padding: var(--space-2);">Nenhuma referência cadastrada</p>'}
        </div>
      </div>

      <div class="form-group">
        <label class="form-label">Paletas vinculadas</label>
        <div class="checks" style="max-height: 200px; overflow: auto;">
          ${pals.map(p => `
            <label class="form-check" style="padding: var(--space-2);">
              <input type="checkbox" name="paletteIds" value="${p.id}" ${(item.paletteIds || []).includes(p.id) ? 'checked' : ''}>
              <span class="form-check-label">${esc(p.name)}</span>
            </label>
          `).join('') || '<p style="color: var(--text-muted); padding: var(--space-2);">Nenhuma paleta cadastrada</p>'}
        </div>
      </div>

      <div class="form-group">
        <label class="form-label">Referências de Iluminação vinculadas</label>
        <div class="checks" style="max-height: 200px; overflow: auto;">
          ${refs.filter(r => r.lightingPreset).map(r => `
            <label class="form-check" style="padding: var(--space-2);">
              <input type="checkbox" name="lightingRefIds" value="${r.id}" ${(item.lightingRefIds || []).includes(r.id) ? 'checked' : ''}>
              <span class="form-check-label">${esc(r.name)} <span class="badge badge-blue">Iluminação</span></span>
            </label>
          `).join('') || '<p style="color: var(--text-muted); padding: var(--space-2);">Nenhuma referência de iluminação cadastrada</p>'}
        </div>
      </div>
    `;
  }

  formHtml += '</form>';

  await openModal(formHtml, {
    title: isNew ? `Nova ${item.type === 'ref' ? 'Referência' : item.type === 'pal' ? 'Paleta' : 'Projeto'}` : `Editar ${item.name || 'item'}`,
    onSubmit: async (formData, modal) => {
      const name = formData.get('name')?.trim();
      if (!name) throw new Error('Informe um nome');

      const updated = {
        ...item,
        name,
        desc: formData.get('desc') || '',
        category: formData.get('category')?.trim() || '',
        tags: getTagsFromInput(tagsInputId),
        updated: Date.now()
      };

      if (item.type === 'ref' && !item.blob) {
        const url = formData.get('url')?.trim();
        if (!/^https?:\/\//i.test(url)) throw new Error('O link deve começar com http:// ou https://');
        updated.url = url;
      }

      if (item.type === 'pal') {
        const colors = getColorsFromContainer(colorsContainerId);
        if (!colors.length) throw new Error('Adicione ao menos uma cor');
        updated.colors = colors;
        if (!updated.source) updated.source = 'manual';
      }

      if (item.type === 'proj') {
        updated.status = formData.get('status') || 'Planejando';
        updated.notes = formData.get('notes') || '';
        // Preserve links to currently unavailable (including trashed) records.
        const preserveHiddenLinks = (field, eligible) => [...new Set([...(item[field] || []).filter(id => !eligible(getItem(id))), ...formData.getAll(field)])];
        updated.refIds = preserveHiddenLinks('refIds', x => x?.type === 'ref');
        updated.paletteIds = preserveHiddenLinks('paletteIds', x => x?.type === 'pal');
        updated.lightingRefIds = preserveHiddenLinks('lightingRefIds', x => x?.type === 'ref' && x.lightingPreset);

        const coverFile = formData.get('cover');
        if (coverFile && coverFile.size > 0) {
          validateImageFile(coverFile);
          updated.cover = coverFile;
        }
      }

      await saveItem(updated);
      toast(isNew ? 'Criado com sucesso!' : 'Salvo com sucesso!', 'success');
      renderCurrentView();
      return true;
    },
    submitText: isNew ? 'Criar' : 'Salvar',
    size: item.type === 'proj' ? 'lg' : 'md',
    onOpen: () => {
      setupTagsInput(tagsInputId, item.tags || []);
      if (item.type === 'pal') setupColorRows(colorsContainerId);
    }
  });
}

const COLOR_ROLES = ['', 'base', 'destaque', 'sombra', 'luz', 'neutro', 'acento'];

function renderColorRow(color = {h: '#8B7CF6', n: '', role: '', locked: false}) {
  const roleOptions = COLOR_ROLES.map(r => `<option value="${r}" ${color.role === r ? 'selected' : ''}>${r || '—'}</option>`).join('');
  return `
    <div class="color-row" data-color-row>
      <input type="color" class="color-input" value="${esc(color.h)}" aria-label="Seletor de cor">
      <input type="text" class="color-code" value="${esc(color.h)}" placeholder="HEX, RGB ou HSL" aria-label="Código da cor" spellcheck="false">
      <input type="text" class="color-name" value="${esc(color.n)}" placeholder="Nome da cor (opcional)" aria-label="Nome da cor">
      <select class="color-role" aria-label="Papel da cor" title="Papel na paleta">${roleOptions}</select>
      <label class="color-locked" style="display:inline-flex;align-items:center;gap:4px;font-size:12px;color:var(--text-muted);" title="Travar cor">
        <input type="checkbox" class="color-locked-input" ${color.locked ? 'checked' : ''} aria-label="Travar cor">
        <span>🔒</span>
      </label>
      <button type="button" class="icon-btn" data-action="remove-color" aria-label="Remover cor"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" width="18" height="18"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg></button>
    </div>
  `;
}

function getColorsFromContainer(containerId) {
  const container = document.getElementById(containerId);
  if (!container) return [];
  const rows = container.querySelectorAll('[data-color-row]');
  const colors = [];
  for (const row of rows) {
    const codeInput = row.querySelector('.color-code');
    const nameInput = row.querySelector('.color-name');
    const roleSelect = row.querySelector('.color-role');
    const lockedInput = row.querySelector('.color-locked-input');
    const parsed = parseColor(codeInput.value);
    if (!parsed) {
      codeInput.classList.add('invalid');
      throw new Error('Código de cor inválido: ' + codeInput.value);
    }
    codeInput.classList.remove('invalid');
    colors.push({
      h: parsed,
      n: nameInput.value.trim(),
      role: roleSelect?.value || '',
      locked: lockedInput?.checked || false
    });
  }
  return colors;
}

function setupColorRows(containerId) {
  const container = document.getElementById(containerId);
  if (!container) return;

  container.addEventListener('input', (e) => {
    const row = e.target.closest('[data-color-row]');
    if (!row) return;

    if (e.target.type === 'color') {
      row.querySelector('.color-code').value = e.target.value.toUpperCase();
    } else if (e.target.classList.contains('color-code')) {
      const parsed = parseColor(e.target.value);
      if (parsed) {
        row.querySelector('.color-input').value = parsed.toLowerCase();
        e.target.classList.remove('invalid');
      } else {
        e.target.classList.add('invalid');
      }
    }
  });

  container.addEventListener('click', (e) => {
    if (e.target.closest('[data-action="remove-color"]')) {
      const row = e.target.closest('[data-color-row]');
      const rows = container.querySelectorAll('[data-color-row]');
      if (rows.length > 1) row.remove();
      else {
        row.querySelector('.color-code').value = '#8B7CF6';
        row.querySelector('.color-input').value = '#8B7CF6';
        row.querySelector('.color-name').value = '';
      }
    }
  });

  const addBtn = container.parentElement?.querySelector('[data-action="add-color"]');
  addBtn?.addEventListener('click', () => {
    container.insertAdjacentHTML('beforeend', renderColorRow());
  });
}

function setupTagsInput(containerId, initialTags = []) {
  const container = document.getElementById(containerId);
  if (!container) return;

  const input = container.querySelector('.tags-input-field');

  const updateHiddenInput = () => {
    let hidden = container.querySelector('input[type="hidden"][name="tags"]');
    if (!hidden) {
      hidden = document.createElement('input');
      hidden.type = 'hidden';
      hidden.name = 'tags';
      container.appendChild(hidden);
    }
    const tags = [...container.querySelectorAll('.tag')].map(el => el.dataset.tag);
    hidden.value = tags.join(',');
  };

  container.addEventListener('click', (e) => {
    if (e.target.classList.contains('tag-remove')) {
      e.target.closest('.tag').remove();
      updateHiddenInput();
    }
  });

  input.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' || e.key === ',') {
      e.preventDefault();
      const value = input.value.trim().toLowerCase();
      if (value) {
        const tag = value.replace(/,$/, '');
        if (![...container.querySelectorAll('.tag')].some(el => el.dataset.tag === tag)) {
          const tagEl = createElement(`<span class="tag" data-tag="${esc(tag)}">${esc(tag)}<button type="button" class="tag-remove" data-tag="${esc(tag)}" aria-label="Remover ${esc(tag)}">×</button></span>`);
          container.insertBefore(tagEl, input);
          updateHiddenInput();
        }
        input.value = '';
      }
    }
    if (e.key === 'Backspace' && !input.value) {
      const lastTag = container.querySelector('.tag:last-child');
      if (lastTag) {
        lastTag.remove();
        updateHiddenInput();
      }
    }
  });

  // Suggested tags are siblings of the tags-input element inside the form group.
  container.parentElement?.addEventListener('click', (e) => {
    const suggestedButton = e.target.closest('[data-suggest-tag]');
    if (!suggestedButton) return;
    const tag = suggestedButton.dataset.suggestTag;
    if (![...container.querySelectorAll('.tag')].some(el => el.dataset.tag === tag)) {
      const tagEl = createElement(`<span class="tag" data-tag="${esc(tag)}">${esc(tag)}<button type="button" class="tag-remove" data-tag="${esc(tag)}" aria-label="Remover ${esc(tag)}">×</button></span>`);
      container.insertBefore(tagEl, input);
      updateHiddenInput();
    }
  });

  updateHiddenInput();
}

function getTagsFromInput(containerId) {
  const container = document.getElementById(containerId);
  if (!container) return [];
  return [...container.querySelectorAll('.tag')].map(el => el.dataset.tag);
}

// Parse color helper (from colors.js)
function parseColor(s) {
  s = s.trim().toLowerCase();
  let m = s.match(/^#?([0-9a-f]{3}|[0-9a-f]{6})$/);
  if (m) {
    let h = m[1];
    if (h.length === 3) h = [...h].map(c => c + c).join('');
    return '#' + h.toUpperCase();
  }
  m = s.match(/^(rgb|hsl)\(\s*([\d.]+)[\s,]+([\d.]+)%?[\s,]+([\d.]+)%?\s*\)$/);
  if (!m) return null;
  const [, type, a, b, c] = m;
  const [r, g, bl] = [Number(a), Number(b), Number(c)];
  if (type === 'rgb') return Math.max(r, g, bl) <= 255 ? '#' + [r, g, bl].map(v => Math.round(v).toString(16).padStart(2, '0')).join('').toUpperCase() : null;
  if (r > 360 || g > 100 || bl > 100) return null;
  const f = n => {
    const k = (n + r / 30) % 12;
    const l = bl / 100;
    return 255 * (l - g / 100 * Math.min(l, 1 - l) * Math.max(-1, Math.min(k - 3, 9 - k, 1)));
  };
  return '#' + [f(0), f(8), f(4)].map(v => Math.round(v).toString(16).padStart(2, '0')).join('').toUpperCase();
}

// Event Handlers
function setupEventListeners() {
  // Sidebar navigation
  $$('.nav-link').forEach(link => {
    link.addEventListener('click', (e) => {
      e.preventDefault();
      const view = link.dataset.view;
      navigate(view);
    });
  });

  // Sidebar interactions are centralized in initSidebar() from ui.js.

  // Global search: an old timer must not override a deliberate navigation.
  let searchTimer;
  $('#globalSearch')?.addEventListener('input', e => {
    clearTimeout(searchTimer);
    const q = e.target.value, route = location.hash;
    searchTimer = setTimeout(() => { if (location.hash === route) navigate('search', {q}); },150);
  });

  // Content clicks (delegated)
  $('#content')?.addEventListener('click', async (e) => {
    const btn = e.target.closest('[data-action]');
    if (!btn) return;

    const action = btn.dataset.action;
    const card = btn.closest('[data-id]');
    const id = card?.dataset.id;
    const item = id ? getItem(id) : null;

    try {
      switch (action) {
        case 'import':
          $('#fileImport').click();
          break;
        case 'new-ref-link':
          await editItem(makeItem('ref'));
          break;
        case 'palette-studio':
          await openPaletteStudio(item?.type === 'pal' ? item : null, {onSaved: renderCurrentView});
          break;
        case 'new-pal':
          await editItem(makeItem('pal'));
          break;
        case 'extract':
          $('#fileExtract').click();
          break;
        case 'dash-capture':
          addQuickCaptureButton();
          $('#quickCaptureBtn')?.click();
          break;
        case 'dash-new-study':
          await editStudy({type: 'study'}, { onSaved: renderCurrentView });
          break;
        case 'new-proj':
          await editItem(makeItem('proj', {status: 'Planejando'}));
          break;
        case 'fav':
          if (item) {
            item.fav = !item.fav;
            await saveItem(item);
            renderCurrentView();
          }
          break;
        case 'view':
          if (item?.type === 'resource') navigate('resource', {id:item.id});
          else if (item?.type === 'idea') navigate('idea', {id:item.id});
          else if (item?.type === 'char') navigate('character', {id:item.id});
          else if (item?.type === 'proj') navigate('project', {id:item.id});
          else if (item) await viewItem(item);
          break;
        case 'edit':
          if (item?.type === 'resource') { const route=location.hash; await editResource(item,{onSaved:()=>{if(location.hash===route)renderCurrentView();}}); }
          else if (item?.type === 'idea') { const route=location.hash; await editIdea(item,{onSaved:()=>{if(location.hash===route)renderCurrentView();}}); }
          else if (item?.type === 'char') { const route=location.hash; await editCharacter(item,{onSaved:()=>{if(location.hash===route)renderCurrentView();}}); }
          else if (item?.type === 'study') await editStudy(item, { onSaved: renderCurrentView });
          else if (item) await editItem(item);
          break;
        case 'resource-pin':
          if(item?.type==='resource'){await saveItem({...item,pinned:!item.pinned});renderCurrentView();}
          break;
        case 'resource-copy':
          if(item?.type==='resource')await copyToClipboard(item.url||'', 'Link copiado!');
          break;
        case 'idea-pin':
          if (item?.type==='idea') { await saveItem({...item,pinned:!item.pinned}); renderCurrentView(); }
          break;
        case 'idea-copy':
          if (item?.type==='idea') await copyToClipboard(item.body||'', 'Texto copiado!');
          break;
        case 'delete':
          if (item && await confirm(`Excluir "${item.name}"?`, {title: 'Confirmar exclusão'})) {
            await deleteItem(item.id);
            toast('Movido para a lixeira em Backup', 'success');
            if(item.type==='resource' && currentView==='resource') navigate('resources'); else renderCurrentView();
          }
          break;
        case 'board':
          if (item) navigate('board', {projectId: item.id});
          break;
        case 'compare':
          if (item) {
            await openComparator([item]);
          }
          break;
        case 'bulk-compare':
          await handleBulkCompare(currentView);
          break;
        case 'color-lab':
          await openColorLab(btn.dataset.color || null);
          break;
        case 'copy-color':
          await copyToClipboard(btn.dataset.value, 'Cor copiada!');
          break;
        case 'lighting':
          navigate('lighting');
          break;
        case 'library':
          navigate('library');
          break;
        case 'backup':
          navigate('backup');
          break;
      }
    } catch (err) {
      toast(err.message || String(err), 'error');
    }
  });

  // File imports
  $('#fileImport')?.addEventListener('change', async (e) => {
    const files = [...e.target.files];
    e.target.value = '';
    let ok = 0;
    for (const file of files) {
      try {
        validateImageFile(file);
        const thumb = await (await import('./store.js')).createThumbnailBlob(file);
        await saveItem(makeItem('ref', { name: file.name.replace(/\.\w+$/, ''), blob: file, thumb: thumb || null }));
        ok++;
      } catch (err) {
        toast(err.message, 'error');
      }
    }
    if (ok) toast(`${ok} imagem(ns) importada(s).`, 'success');
    renderCurrentView();
  });

  $('#fileExtract')?.addEventListener('change', async (e) => {
    const file = e.target.files[0];
    e.target.value = '';
    if (!file) return;
    try {
      validateImageFile(file);
      const colors = await extractColors(file);
      await editItem(makeItem('pal', {name: 'Paleta de ' + file.name, colors, source: 'extract'}));
    } catch (err) {
      toast(err.message, 'error');
    }
  });

  
  // Live text filter updates; selects, dates and checkboxes remain on change.
  $('#content')?.addEventListener('input', debounce((e) => {
    const filter = e.target.dataset.filter;
    if (filter === 'q' && e.target.isConnected && ['refs','pals','projs','search'].includes(currentView)) {
      filters.q = e.target.value;
      applyFilters(currentView, { filters, navigate });
    }
  }, 150));

  // Capture flows can notify the app without importing app.js into quickCapture.js.
  document.addEventListener('atelie:capture-changed', () => renderCurrentView());

  // Filter changes
  $('#content')?.addEventListener('change', (e) => {
    const filter = e.target.dataset.filter;
    if (filter && ['refs','pals','projs','search'].includes(currentView)) {
      if (e.target.type === 'checkbox') filters[filter] = e.target.checked;
      else filters[filter] = e.target.value;
      applyFilters(currentView, { filters, navigate });
    }
  });

  // Keyboard shortcuts
  document.addEventListener('keydown', (e) => {
    if (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA' || e.target.isContentEditable) return;

    if (e.key === '/' && !e.ctrlKey && !e.metaKey && !e.altKey && !e.defaultPrevented && !document.querySelector('.modal-overlay, dialog[open], .sidebar.open') && e.target.tagName !== 'SELECT') {
      e.preventDefault();
      $('#globalSearch')?.focus();
    }
    // Escape is handled by the topmost modal in ui.js.
  });
}

// Navigation
function navigate(view, params = {}) {
  currentView = view;
  filters = {...params};
  const hash = view + (Object.keys(params).length ? '?' + new URLSearchParams(params).toString() : '');
  history.pushState(null, '', '#' + hash);
  handleRoute();
}

function handleRoute() {
  if (!ready) return;
  try { renderRoute(); } catch(err) {
    console.error('Falha na rota:', err);
    renderEmptyState($('#content'), {icon:'⚠',title:'Não foi possível abrir esta página',text:err.message || String(err),actionHtml:'<a class="btn btn-secondary" href="#home">Voltar ao início</a>'});
  }
}

function renderRoute() {
  const hash = location.hash.slice(1) || 'home';
  const [view, query] = hash.split('?');

  currentView = view;
  if (query) {
    filters = Object.fromEntries(new URLSearchParams(query));
  } else {
    filters = {};
  }

  setActiveNav(view === 'project' ? 'projs' : view === 'character' ? 'characters' : view === 'idea' ? 'ideas' : view === 'resource' ? 'resources' : view);

  switch (view) {
    case 'home': renderHome(); break;
    case 'welcome': renderWelcome(); break;
    case 'profile': renderProfile(); break;
    case 'connections': renderConnections(filters); break;
    case 'planner': renderPlanner(); break;
    case 'files': renderFileManager(filters); break;
    case 'resources': renderResources(filters); break;
    case 'resource': renderResourceDetail(filters.id); appendConnections(filters.id); break;
    case 'ideas': renderIdeas(); break;
    case 'idea': renderIdeaDetail(filters.id); appendConnections(filters.id); break;
    case 'inspirations': renderInspirations(); break;
    case 'characters': renderCharacters({refresh:renderCurrentView}); break;
    case 'character': renderCharacterDetail(filters.id,{refresh:renderCurrentView}); appendConnections(filters.id); break;
    case 'refs':
    case 'pals':
    case 'projs':
    case 'search': renderListView(view, { setPageTitle, filters, navigate }); break;
    case 'project': renderProjectCenter(filters.id, filters.tab, {refresh: renderCurrentView}); appendConnections(filters.id); break;
    case 'board': renderBoardView(); break;
    case 'lighting': renderLighting({ setPageTitle }); break;
    case 'library':
      if (filters.mode === 'classic') renderLibrary({ setPageTitle });
      else renderSmartLibrary({ setPageTitle, filters });
      break;
    case 'backup': renderBackup({ setPageTitle }); break;
    case 'cloud': renderCloud(); break;
    case 'assistant': {
      const target = $('#content'), routeHash = location.hash;
      target.innerHTML = '<p class="empty-state-text">Carregando assistente artístico…</p>';
      import('./artistAssistant.js').then(m => { if (location.hash === routeHash && target.isConnected) m.renderArtistAssistant(); }).catch(err => { if (location.hash === routeHash && target.isConnected) target.innerHTML = '<p class="empty-state-text">Não foi possível carregar o assistente: '+esc(err.message)+'</p>'; });
      break;
    }
    case 'colors': {
      // The lab is a modal, so keep a usable underlying page on direct navigation.
      setPageTitle('Laboratório de Cores','Ferramentas de cor');
      $('#content').innerHTML = '<div class="empty-state"><h3>Laboratório de Cores</h3><button class="btn btn-primary" data-action="color-lab">Abrir laboratório</button></div>';
      openColorLab().catch(err=>toast(err.message,'error'));
      break;
    }
    default: navigate('home');
  }
}

// Bulk Compare Handler
async function handleBulkCompare(view) {
  // The header button opens the actual selection tool rather than silently choosing the first four.
  await openComparator([], { choose: true });
}

function renderCurrentView() {
  handleRoute();
}



// Board rendering (delegates to board.js)
async function renderBoardView() {
  try {
    await renderBoard(filters.projectId, filters.boardIndex);
  } catch (err) {
    console.error('Board render error:', err);
    if(currentView !== 'board') return;
    $('#content').innerHTML = `
      <div class="empty-state">
        <div class="empty-state-icon">✕</div>
        <h3 class="empty-state-title">Moodboard</h3>
        <p class="empty-state-text">Erro ao carregar: ${esc(err.message)}</p>
      </div>
    `;
  }
}


// Hash change
window.addEventListener('hashchange', handleRoute);

// Error handler
window.addEventListener('unhandledrejection', e => {
  console.error('Unhandled rejection:', e.reason);
  toast('Erro: ' + (e.reason?.message || e.reason), 'error');
});

// Initialize
if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', init);
} else {
  init();
}

// Export for board.js (attach to window for non-module access)
window.AtelieApp = {
  items: () => items,
  getItem,
  saveItem,
  deleteItem,
  navigate,
  toast,
  formatDate,
  formatDateTime,
  relativeTime,
  uniq,
  generateId,
  copyToClipboard,
  validateImageFile,
  parseColor,
  getObjectURL,
  byType,
  makeItem,
  renderRefCard,
  renderPaletteCard,
  renderProjectCard,
  viewItem,
  editItem
};
