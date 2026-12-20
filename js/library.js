import { renderPaged } from './pagedGallery.js';
/**
 * Library (Studies) view
 */
import { $, $$, esc, toast, openModal, debounce, generateId, validateImageFile, renderEmptyState, setPageTitle } from './ui.js';
import { getItems, saveItem, getObjectURL, createThumbnailBlob } from './store.js';


export function renderLibrary({ setPageTitle } = {}) {
  const _setPageTitle = setPageTitle;
  if (_setPageTitle) _setPageTitle('Biblioteca', 'Estudos e referências organizados por categoria');
  const items = getItems();
  const categories = [
    { id: 'anatomy', name: 'Anatomia', icon: '🦴', desc: 'Corpo humano, estrutura muscular, óssea, proporções', subs: ['Corpo humano', 'Estrutura muscular', 'Estrutura óssea', 'Proporções corporais'] },
    { id: 'poses', name: 'Poses e Gestos', icon: '🏃', desc: 'Poses dinâmicas, de ação, estáticas, estudos de movimento', subs: ['Poses dinâmicas', 'Poses de ação', 'Poses estáticas', 'Estudos de movimento'] },
    { id: 'expressions', name: 'Expressões', icon: '🙂', desc: 'Alegria, tristeza, raiva, medo, surpresa, neutras', subs: ['Alegria', 'Tristeza', 'Raiva', 'Medo', 'Surpresa', 'Expressões neutras'] },
    { id: 'perspective', name: 'Perspectiva', icon: '📐', desc: '1, 2 e 3 pontos de fuga, perspectiva atmosférica', subs: ['Um ponto de fuga', 'Dois pontos de fuga', 'Três pontos de fuga', 'Perspectiva atmosférica'] },
    { id: 'environments', name: 'Cenários', icon: '🏞️', desc: 'Ambientes internos, externos, natureza, cidades, arquitetura', subs: ['Ambientes internos', 'Ambientes externos', 'Natureza', 'Cidades', 'Arquitetura'] }
  ];

  let html = '<div class="library-layout">';
  html += '<aside class="library-sidebar">';
  categories.forEach(cat => {
    const count = items.filter(i => i.type === 'study' && i.category === cat.id).length;
    html += `<button class="library-cat" data-cat="${esc(cat.id)}" aria-pressed="false">
      <span>${cat.icon} ${esc(cat.name)}</span>
      <span class="library-cat-count">${count}</span>
    </button>`;
  });
  html += '</aside>';
  html += '<main class="library-main">';
  html += '<a class="btn btn-secondary btn-sm" href="#library" style="margin-bottom:12px;">← Biblioteca inteligente</a>';
  html += '<div class="filter-bar" style="margin-bottom: 16px;">';
  html += '<div class="filter-group" style="flex: 1;"><label class="form-label">Buscar</label><input type="search" class="form-input" id="librarySearch" placeholder="Buscar estudos..."></div>';
  html += '<div class="filter-group small"><label class="form-label">Categoria</label><select class="form-select" id="libraryCatFilter"><option value="">Todas</option>';
  categories.forEach(cat => { html += `<option value="${esc(cat.id)}">${esc(cat.name)}</option>`; });
  html += '</select></div>';
  html += '<button class="btn btn-primary" id="addStudyBtn"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" width="18" height="18"><line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/></svg> Novo Estudo</button>';
  html += '</div>';
  html += '<div id="libraryResults" class="grid"></div>';
  html += '</main></div>';
  $('#content').innerHTML = html;

  $('#addStudyBtn')?.addEventListener('click', () => editStudy({ type: 'study' }, { onSaved: () => renderLibrary({ setPageTitle: _setPageTitle }) }));
  const resultsRoot = $('#libraryResults');
  const apply = () => {
    if (!resultsRoot?.isConnected) return;
    const q = ($('#librarySearch')?.value || '').toLowerCase();
    const cat = $('#libraryCatFilter')?.value || '';
    let results = getItems().filter(i => i.type === 'study');
    if (q) results = results.filter(i => (i.name + i.desc + i.category + (i.tags || []).join(' ')).toLowerCase().includes(q));
    if (cat) results = results.filter(i => i.category === cat);
    renderStudyGrid(results, JSON.stringify([q,cat]));
  };
  $('#librarySearch')?.addEventListener('input', debounce(apply, 150));
  $('#libraryCatFilter')?.addEventListener('change', apply);
  $$('.library-cat', $('#content')).forEach(btn => {
    btn.addEventListener('click', () => {
      $$('.library-cat').forEach(b => { b.classList.remove('active'); b.setAttribute('aria-pressed', 'false'); });
      btn.classList.add('active');
      btn.setAttribute('aria-pressed', 'true');
      $('#libraryCatFilter').value = btn.dataset.cat;
      apply();
    });
  });
  apply();
}

function renderStudyGrid(studies,key) {
  const container = $('#libraryResults');
  if (!container) return;
  renderPaged(container,studies,renderStudyCard,{key,empty:c=>renderEmptyState(c,{icon:'📚',title:'Nenhum estudo',text:'Adicione seu primeiro estudo artístico.'})});
}

export function renderStudyCard(item) {
  const isFav = item.fav ? 'active' : '';
  return `<article class="card study-card" data-id="${esc(item.id)}" data-type="study">
    <div class="card-media">
      <div class="study-visual" style="background: ${esc(item.coverColor || '#1a1d24')};">
        ${item.blob ? `<img src="${esc(getObjectURL(item.thumb) || getObjectURL(item.blob))}" alt="" loading="lazy" decoding="async" style="width:100%;height:100%;object-fit:cover;">` : (item.visualSvg ? `<img alt="" loading="lazy" src="${esc('data:image/svg+xml;charset=utf-8,' + encodeURIComponent(item.visualSvg))}">` : `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" style="width:120px;height:120px;opacity:.3;"><rect x="3" y="3" width="18" height="18" rx="2"/></svg>`)}
      </div>
    </div>
    <div class="card-body">
      <div style="display:flex;justify-content:space-between;align-items:flex-start;gap:8px;">
        <h3 class="card-title">${esc(item.name)}</h3>
        <button class="icon-btn card-fav ${isFav}" data-action="fav" aria-label="${item.fav ? 'Remover dos favoritos' : 'Favoritar'}" title="${item.fav ? 'Remover dos favoritos' : 'Favoritar'}"><svg viewBox="0 0 24 24" fill="${item.fav ? 'currentColor' : 'none'}" stroke="currentColor" stroke-width="2" width="18" height="18"><polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/></svg></button>
      </div>
      <div class="card-meta">
        <span class="card-meta-item">${esc(item.category)}</span>
        ${(item.tags || []).map(t => `<span class="card-meta-item">#${esc(t)}</span>`).join('')}
      </div>
      <div class="card-actions">
        <button class="btn btn-ghost btn-sm icon-btn" data-action="view" aria-label="Visualizar" title="Visualizar"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" width="18" height="18"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/><circle cx="12" cy="12" r="3"/></svg></button>
        <button class="btn btn-ghost btn-sm icon-btn" data-action="edit" aria-label="Editar" title="Editar"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" width="18" height="18"><path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"/></svg></button>
        <button class="btn btn-ghost btn-sm icon-btn btn-danger" data-action="delete" aria-label="Excluir" title="Excluir"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" width="18" height="18"><polyline points="3 6 5 6 21 6"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/></svg></button>
      </div>
    </div>
  </article>`;
}

export async function editStudy(study, { onSaved } = {}) {
  const isNew = !study.id;
  const cats = ['anatomy', 'poses', 'expressions', 'perspective', 'environments'];
  const catLabels = { anatomy: 'Anatomia', poses: 'Poses e Gestos', expressions: 'Expressões', perspective: 'Perspectiva', environments: 'Cenários' };
  await openModal(`
    <form>
      <div class="form-group"><label class="form-label">Nome <span style="color:var(--error)">*</span></label><input type="text" class="form-input" name="name" value="${esc(study.name || '')}" required placeholder="Ex: Estudo de anatomia - mãos"></div>
      <div class="form-group"><label class="form-label">Descrição</label><textarea class="form-textarea" name="desc" rows="3" placeholder="Observações, referências, notas...">${esc(study.desc || '')}</textarea></div>
      <div class="form-group"><label class="form-label">Categoria</label><select class="form-select" name="category" required>${cats.map(c => `<option value="${esc(c)}" ${study.category === c ? 'selected' : ''}>${esc(catLabels[c])}</option>`).join('')}</select></div>
      <div class="form-group"><label class="form-label">Tags</label><div class="tags-input" id="studyTags" data-name="tags">${(study.tags || []).map(t => `<span class="tag" data-tag="${esc(t)}">${esc(t)}<button type="button" class="tag-remove" data-tag="${esc(t)}" aria-label="Remover ${esc(t)}">×</button></span>`).join('')}<input type="text" class="tags-input-field" placeholder="Adicionar tag..." aria-label="Adicionar tag"></div></div>
      <div class="form-group"><label class="form-label">Imagem de referência (opcional)</label><input type="file" class="form-input" name="image" accept="image/*" style="padding:8px;"></div>
    </form>
  `, {
    title: isNew ? 'Novo Estudo Artístico' : `Editar: ${study.name || 'estudo'}`,
    submitText: isNew ? 'Criar' : 'Salvar',
    size: 'md',
    onSubmit: async (fd) => {
      const file = fd.get('image');
      const item = {
        ...study,
        id: study.id || generateId(),
        type: 'study',
        name: String(fd.get('name') || '').trim(),
        desc: String(fd.get('desc') || ''),
        category: String(fd.get('category') || ''),
        tags: getTagsFromContainer('studyTags'),
        updated: Date.now()
      };
      if (file && file.size > 0) {
        validateImageFile(file);
        item.blob = file;
        item.thumb = await createThumbnailBlob(file);
        item.coverColor = '#1a1d24';
      }
      await saveItem(item);
      toast(isNew ? 'Estudo criado!' : 'Estudo salvo!', 'success');
      if (onSaved) onSaved(); else renderLibrary({ setPageTitle });
      return true;
    },
    onOpen: () => setupTagsLocal('studyTags', study.tags || [])
  });
}

function setupTagsLocal(containerId, initialTags = []) {
  const container = document.getElementById(containerId);
  if (!container) return;
  const input = container.querySelector('.tags-input-field');
  const addTag = (tag) => {
    const t = String(tag || '').trim().toLowerCase();
    if (!t) return;
    if ([...container.querySelectorAll('.tag')].some(el => String(el.dataset.tag || '').trim().toLowerCase() === t)) return;
    const span = document.createElement('span');
    span.className = 'tag';
    span.dataset.tag = t;
    span.append(document.createTextNode(t));
    const removeButton = document.createElement('button');
    removeButton.type = 'button';
    removeButton.className = 'tag-remove';
    removeButton.dataset.tag = t;
    removeButton.setAttribute('aria-label', `Remover ${t}`);
    removeButton.textContent = '×';
    span.append(removeButton);
    container.insertBefore(span, input);
  };
  (initialTags || []).forEach(addTag);
  input?.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' || e.key === ',') {
      e.preventDefault();
      addTag(input.value.replace(',', ''));
      input.value = '';
    }
  });
  container.addEventListener('click', (e) => {
    const btn = e.target.closest('.tag-remove');
    if (!btn) return;
    btn.closest('.tag')?.remove();
  });
}

function getTagsFromContainer(containerId) {
  const container = document.getElementById(containerId);
  if (!container) return [];
  return [...container.querySelectorAll('.tag')].map(t => t.dataset.tag).filter(Boolean);
}
