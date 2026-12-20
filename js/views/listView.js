import { renderPaged } from '../pagedGallery.js';
import { renderResourceCard } from '../resources.js';
import { renderFileSearchCard } from '../fileManager.js';
import { renderPlannerSearchCard } from '../planner.js';
import { renderIdeaCard } from '../ideas.js';
/**
 * List View - renders lists of references, palettes, projects and search results
 */
import { $, esc, renderEmptyState, sanitizeUrl } from '../ui.js';
import { getItems, byType, getItem, getObjectURL } from '../store.js';
import { uniq } from '../ui.js';
import { renderStudyCard } from '../library.js';
import { renderCharacterCard } from '../characters.js';

export function renderListView(view, { setPageTitle, filters, navigate } = {}) {
  const types = {
    refs: ['ref'],
    pals: ['pal'],
    projs: ['proj'],
    search: ['ref', 'pal', 'proj', 'study', 'char', 'idea', 'task', 'goal', 'folder', 'file', 'resource']
  };

  const titles = {
    refs: 'Referências',
    pals: 'Paletas',
    projs: 'Projetos',
    search: 'Busca geral'
  };

  const icons = {
    refs: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><rect x="3" y="3" width="18" height="18" rx="2"/><circle cx="8.5" cy="8.5" r="1.5"/><polyline points="21 15 16 10 5 21"/></svg>',
    pals: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><circle cx="12" cy="12" r="10"/><circle cx="12" cy="12" r="6"/><circle cx="12" cy="12" r="2"/></svg>',
    projs: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M9 11l3 3L22 4"/><path d="M21 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h7"/></svg>',
    search: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><circle cx="11" cy="11" r="8"/><path d="M21 21l-4.35-4.35"/></svg>'
  };

  const actions = {
    refs: `
      <a class="btn btn-secondary" href="#library?type=ref">Organizar coleções</a>
      <button class="btn btn-primary" data-action="import">${icons.refs} Importar imagens</button>
      <button class="btn btn-secondary" data-action="new-ref-link">Adicionar link</button>
      <button class="btn btn-secondary" data-action="bulk-compare" title="Escolher referências para comparar">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" width="18" height="18"><rect x="3" y="3" width="7" height="7"/><rect x="14" y="3" width="7" height="7"/><rect x="3" y="14" width="7" height="7"/><rect x="14" y="14" width="7" height="7"/></svg>
        Comparar
      </button>
    `,
    pals: `
      <button class="btn btn-primary" data-action="palette-studio">Gerador avançado</button>
      <button class="btn btn-secondary" data-action="new-pal">${icons.pals} Nova paleta</button>
      <button class="btn btn-secondary" data-action="extract">Extrair de imagem</button>
      <button class="btn btn-secondary" data-action="color-lab" title="Laboratório de cores">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" width="18" height="18"><circle cx="12" cy="12" r="10"/><circle cx="12" cy="12" r="6"/><circle cx="12" cy="12" r="2"/></svg>
        Lab de Cores
      </button>
    `,
    projs: `
      <button class="btn btn-primary" data-action="new-proj">${icons.projs} Novo projeto</button>
    `,
    search: ''
  };

  const items = getItems();
  const pool = items.filter(i => types[view].includes(i.type));
  const categories = uniq(pool.map(i => i.category));
  const tags = uniq(pool.flatMap(i => i.tags || []));
  const projects = byType('proj');

  if (setPageTitle) setPageTitle(titles[view], view === 'search' ? 'Busque em todo o seu acervo' : `Gerencie suas ${titles[view].toLowerCase()}`);

  $('#content').innerHTML = `
    <div class="section-header" style="margin-bottom: var(--space-4);">
      <h1 class="section-title" style="font-size: var(--text-3xl); display: flex; align-items: center; gap: var(--space-3);">
        ${icons[view]} ${titles[view]}
      </h1>
    </div>

    <div class="section-header" style="flex-wrap: wrap; gap: var(--space-3);">
      ${actions[view]}
    </div>

    <div class="card" style="padding: var(--space-4); margin-bottom: var(--space-4);">
      <div style="display: flex; flex-wrap: wrap; gap: var(--space-3); align-items: flex-end;">
        <div style="flex: 1; min-width: 200px;">
          <label class="form-label">Buscar</label>
          <input type="search" class="form-input" data-filter="q" placeholder="Nome, descrição, categoria, tags, cor..." value="${esc(filters?.q || '')}" aria-label="Buscar">
        </div>
        <div style="min-width: 160px;">
          <label class="form-label">Categoria</label>
          <select class="form-select" data-filter="cat">
            <option value="">Todas</option>
            ${categories.map(c => `<option value="${esc(c)}" ${filters?.cat === c ? 'selected' : ''}>${esc(c)}</option>`).join('')}
          </select>
        </div>
        <div style="min-width: 160px;">
          <label class="form-label">Tag</label>
          <select class="form-select" data-filter="tag">
            <option value="">Todas</option>
            ${tags.map(t => `<option value="${esc(t)}" ${filters?.tag === t ? 'selected' : ''}>${esc(t)}</option>`).join('')}
          </select>
        </div>
        <div style="min-width: 180px;">
          <label class="form-label">Projeto</label>
          <select class="form-select" data-filter="proj">
            <option value="">Todos</option>
            ${projects.map(p => `<option value="${esc(p.id)}" ${filters?.proj === p.id ? 'selected' : ''}>${esc(p.name)}</option>`).join('')}
          </select>
        </div>
        <div style="min-width: 160px;">
          <label class="form-label">Desde</label>
          <input type="date" class="form-input" data-filter="since" value="${esc(filters?.since || '')}">
        </div>
        <label class="form-check" style="margin-top: auto;">
          <input type="checkbox" class="form-check-input" data-filter="fav" ${filters?.fav ? 'checked' : ''}>
          <span class="form-check-label">Apenas favoritos</span>
        </label>
      </div>
    </div>

    <div id="results"></div>
  `;

  applyFilters(view, { filters, navigate });
}

export function applyFilters(view, { filters, navigate } = {}) {
  const types = {
    refs: ['ref'],
    pals: ['pal'],
    projs: ['proj'],
    search: ['ref', 'pal', 'proj', 'study', 'char', 'idea', 'task', 'goal', 'folder', 'file', 'resource']
  };

  const fold = value => String(value ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
  const terms = fold(filters?.q || '').trim().split(/\s+/).filter(Boolean);
  const projFilter = filters?.proj ? getItem(filters.proj) : null;

  const linked=new Set([...(projFilter?.refIds||[]),...(projFilter?.paletteIds||[]),...(projFilter?.lightingRefIds||[]),...(projFilter?.studyIds||[])]);
  const since=filters?.since?new Date(filters.since+'T00:00').getTime():null;
  const items = getItems();
  const filtered = items.filter(item => {
    if (!types[view]?.includes(item.type)) return false;
    if (terms.length) {
      const searchable = [
        item.name,
        item.desc,
        item.category,
        item.url, item.creator, item.resourceKind, item.fileName, item.body, item.notes, item.alias, item.role, item.universe, item.appearance, item.personality, item.story, item.costume, item.expressions,
        ...(Array.isArray(item.tasks) ? item.tasks.map(t => t?.title || '') : []),
        ...(item.tags || []),
        ...(Array.isArray(item.collections) ? item.collections : []),
        ...(item.colors || []).flatMap(c => [c.n, c.h])
      ].join(' ');
      const normalized=fold(searchable);
      if (!terms.every(term => normalized.includes(term))) return false;
    }
    if (filters?.cat && item.category !== filters.cat) return false;
    if (filters?.tag && !item.tags?.includes(filters.tag)) return false;
    if (filters?.fav && !item.fav) return false;
    if (since!==null && item.created < since) return false;
    if (projFilter) {
      if (item.type === 'proj') {
        if (item.id !== projFilter.id) return false;
      } else if (['char','idea','resource'].includes(item.type)) {
        if (!(item.projectIds || []).includes(projFilter.id)) return false;
      } else {
        if (!linked.has(item.id) && !(item.fileProjectIds || []).includes(projFilter.id)) return false;
      }
    }
    return true;
  }).sort((a, b) => b.created - a.created);

  const container = $('#results');
  if (!container) return;

  const empty = c => renderEmptyState(c, {
      icon: view === 'search' ? '🔎' : '📭',
      title: 'Nenhum resultado',
      text: view === 'search' ? 'Tente ajustar os filtros ou termos de busca.' : 'Adicione seu primeiro item ou ajuste os filtros.'
    });

  renderPaged(container,filtered,item => {
    switch (item.type) {
      case 'ref': return renderRefCard(item);
      case 'pal': return renderPaletteCard(item);
      case 'proj': return renderProjectCard(item);
      case 'study': return renderStudyCard(item);
      case 'char': return renderCharacterCard(item);
      case 'idea': return renderIdeaCard(item);
      case 'resource': return renderResourceCard(item);
      case 'task': case 'goal': return renderPlannerSearchCard(item);
      case 'folder': case 'file': return renderFileSearchCard(item);
      default: return '';
    }
  },{key:JSON.stringify([view,filters]),empty,wrap:html=>`<div class="grid">${html}</div>`});
}

export function renderRefCard(item) {
  // Rendering must not write to IndexedDB; new uploads generate thumbnails on import.
  const rawUrl = getObjectURL(item.thumb) || getObjectURL(item.blob) || item.url || '';
  const url = item.thumb || item.blob ? rawUrl : (sanitizeUrl(rawUrl) || (rawUrl.startsWith('blob:') ? rawUrl : ''));
  const hasImage = !!url;
  const mediaHtml = hasImage
    ? `<img src="${esc(url)}" alt="${esc(item.name)}" loading="lazy" decoding="async" onerror="this.outerHTML='<div class=card-placeholder>?</div>'">`
    : '<div class="card-placeholder">✎</div>';

  const meta = [item.status, item.category, ...(item.tags || []).map(t => '#' + t)].filter(Boolean).join(' · ');

  return `
    <article class="card" data-id="${esc(item.id)}" data-type="ref">
      <div class="card-media">${mediaHtml}</div>
      <div class="card-body">
        <h3 class="card-title">${esc(item.name)}</h3>
        <div class="card-meta">
          <span class="card-meta-item">${item.created ? formatDate(item.created) : ''}</span>
          ${meta ? `<span class="card-meta-item">${esc(meta)}</span>` : ''}
          ${item.fav ? '<span class="card-meta-item badge badge-primary">★ Favorito</span>' : ''}
        </div>
        <div class="card-actions">
          <button class="btn btn-ghost btn-sm icon-btn" data-action="compare" aria-label="Adicionar ao comparador" title="Comparar">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" width="18" height="18"><rect x="3" y="3" width="7" height="7"/><rect x="14" y="3" width="7" height="7"/><rect x="3" y="14" width="7" height="7"/><rect x="14" y="14" width="7" height="7"/></svg>
          </button>
          <button class="btn btn-ghost btn-sm icon-btn" data-action="fav" aria-label="${item.fav ? 'Remover dos favoritos' : 'Favoritar'}" title="${item.fav ? 'Remover dos favoritos' : 'Favoritar'}">
            <svg viewBox="0 0 24 24" fill="${item.fav ? 'currentColor' : 'none'}" stroke="currentColor" stroke-width="2" width="18" height="18"><polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/></svg>
          </button>
          <button class="btn btn-ghost btn-sm icon-btn" data-action="view" aria-label="Visualizar" title="Visualizar">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" width="18" height="18"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/><circle cx="12" cy="12" r="3"/></svg>
          </button>
          <button class="btn btn-ghost btn-sm icon-btn" data-action="edit" aria-label="Editar" title="Editar">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" width="18" height="18"><path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"/></svg>
          </button>
          <button class="btn btn-ghost btn-sm icon-btn btn-danger" data-action="delete" aria-label="Excluir" title="Excluir">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" width="18" height="18"><polyline points="3 6 5 6 21 6"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/></svg>
          </button>
        </div>
      </div>
    </article>
  `;
}

export function renderPaletteCard(item) {
  const roleLabels = {
    base: 'Base',
    destaque: 'Destaque',
    sombra: 'Sombra',
    luz: 'Luz',
    neutro: 'Neutro',
    acento: 'Acento'
  };
  const swatches = (item.colors || []).map((c, i) => {
    const roleBadge = c.role ? `<span class="palette-role-badge" title="${esc(roleLabels[c.role] || c.role)}">${esc(roleLabels[c.role]?.charAt(0) || '?')}</span>` : '';
    const lockedBadge = c.locked ? `<span class="palette-lock-badge" title="Travada">🔒</span>` : '';
    return `
      <div class="palette-swatch-item" style="background: ${esc(c.h)}; position: relative;" data-name="${esc(c.n || 'Sem nome')}" title="${esc(c.n || 'Sem nome')}: ${esc(c.h)}${c.role ? ` (${roleLabels[c.role]})` : ''}${c.locked ? ' 🔒' : ''}">
        ${roleBadge}
        ${lockedBadge}
      </div>
    `;
  }).join('');

  const meta = [item.category, ...(item.tags || []).map(t => '#' + t)].filter(Boolean).join(' · ');
  const sourceLabel = item.source ? ` · ${esc(item.source)}` : '';

  return `
    <article class="card palette-card" data-id="${esc(item.id)}" data-type="pal">
      <div class="card-media">
        <div class="palette-swatch">${swatches || '<div class="card-placeholder">🎨</div>'}</div>
      </div>
      <div class="card-body">
        <h3 class="card-title">${esc(item.name)}</h3>
        <div class="card-meta">
          <span class="card-meta-item">${(item.colors || []).length} cores${sourceLabel}</span>
          ${meta ? `<span class="card-meta-item">${esc(meta)}</span>` : ''}
          ${item.fav ? '<span class="card-meta-item badge badge-primary">★ Favorito</span>' : ''}
        </div>
        <div class="card-actions">
          <button class="btn btn-ghost btn-sm icon-btn" data-action="color-lab" data-color="${esc((item.colors || [{}])[0]?.h || '#8B7CF6')}" aria-label="Abrir no Laboratório de cores" title="Lab de Cores">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" width="18" height="18"><circle cx="12" cy="12" r="10"/><circle cx="12" cy="12" r="6"/><circle cx="12" cy="12" r="2"/></svg>
          </button>
          <button class="btn btn-ghost btn-sm icon-btn" data-action="fav" aria-label="${item.fav ? 'Remover dos favoritos' : 'Favoritar'}" title="${item.fav ? 'Remover dos favoritos' : 'Favoritar'}">
            <svg viewBox="0 0 24 24" fill="${item.fav ? 'currentColor' : 'none'}" stroke="currentColor" stroke-width="2" width="18" height="18"><polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/></svg>
          </button>
          <button class="btn btn-ghost btn-sm icon-btn" data-action="view" aria-label="Visualizar" title="Visualizar">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" width="18" height="18"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/><circle cx="12" cy="12" r="3"/></svg>
          </button>
          <button class="btn btn-ghost btn-sm icon-btn" data-action="edit" aria-label="Editar" title="Editar">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" width="18" height="18"><path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"/></svg>
          </button>
          <button class="btn btn-ghost btn-sm icon-btn btn-danger" data-action="delete" aria-label="Excluir" title="Excluir">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" width="18" height="18"><polyline points="3 6 5 6 21 6"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/></svg>
          </button>
        </div>
      </div>
    </article>
  `;
}

export function renderProjectCard(item) {
  const coverUrl = getObjectURL(item.cover);
  const statusBadges = {
    'Planejando': 'badge-neutral',
    'Em andamento': 'badge-primary',
    'Concluído': 'badge-success'
  };

  const meta = [item.category, ...(item.tags || []).map(t => '#' + t)].filter(Boolean).join(' · ');
  const refsCount = (item.refIds || []).length;
  const palsCount = (item.paletteIds || []).length;
  const lightingCount = (item.lightingRefIds || []).length;
  const studyCount = (item.studyIds || []).length;
  const tasks = Array.isArray(item.tasks) ? item.tasks : [];

  return `
    <article class="card" data-id="${esc(item.id)}" data-type="proj">
      <div class="card-media" style="aspect-ratio: 16/10;">
        ${coverUrl ? `<img src="${esc(coverUrl)}" alt="${esc(item.name)}" loading="lazy" decoding="async" onerror="this.outerHTML='<div class=card-placeholder>📷</div>'">` : '<div class="card-placeholder">📷</div>'}
      </div>
      <div class="card-body">
        <div style="display: flex; align-items: center; justify-content: space-between; gap: var(--space-2); margin-bottom: var(--space-2);">
          <h3 class="card-title" style="margin: 0;">${esc(item.name)}</h3>
          <span class="badge ${statusBadges[item.status] || 'badge-neutral'}">${esc(item.status)}</span>
        </div>
        <div class="card-meta">
          ${meta ? `<span class="card-meta-item">${esc(meta)}</span>` : ''}
          <span class="card-meta-item">${refsCount} refs · ${palsCount} paletas${lightingCount ? ` · ${lightingCount} ilum.` : ''}${studyCount ? ` · ${studyCount} estudos` : ''}</span>
          ${tasks.length ? `<span class="card-meta-item">${tasks.filter(t=>t?.done).length}/${tasks.length} tarefas</span>` : ''}
          ${item.fav ? '<span class="card-meta-item badge badge-primary">★ Favorito</span>' : ''}
        </div>
        <a class="btn btn-primary btn-sm pc42-card-open" href="${esc('#project?' + new URLSearchParams({id:item.id}))}">Abrir central →</a>
        <div class="card-actions">
          <button class="btn btn-ghost btn-sm icon-btn" data-action="fav" aria-label="${item.fav ? 'Remover dos favoritos' : 'Favoritar'}" title="${item.fav ? 'Remover dos favoritos' : 'Favoritar'}">
            <svg viewBox="0 0 24 24" fill="${item.fav ? 'currentColor' : 'none'}" stroke="currentColor" stroke-width="2" width="18" height="18"><polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/></svg>
          </button>
          <button class="btn btn-ghost btn-sm icon-btn" data-action="view" aria-label="Visualizar" title="Visualizar">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" width="18" height="18"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/><circle cx="12" cy="12" r="3"/></svg>
          </button>
          <button class="btn btn-ghost btn-sm icon-btn" data-action="edit" aria-label="Editar" title="Editar">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" width="18" height="18"><path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"/></svg>
          </button>
          <button class="btn btn-ghost btn-sm icon-btn" data-action="board" aria-label="Abrir moodboard" title="Moodboard">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" width="18" height="18"><rect x="3" y="3" width="7" height="7"/><rect x="14" y="3" width="7" height="7"/><rect x="3" y="14" width="7" height="7"/><rect x="14" y="14" width="7" height="7"/></svg>
          </button>
          <button class="btn btn-ghost btn-sm icon-btn btn-danger" data-action="delete" aria-label="Excluir" title="Excluir">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" width="18" height="18"><polyline points="3 6 5 6 21 6"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/></svg>
          </button>
        </div>
      </div>
    </article>
  `;
}

// Need formatDate - import from ui or re-export
import { formatDate } from '../ui.js';