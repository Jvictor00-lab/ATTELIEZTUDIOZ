/**
 * Lighting Reference View
 */
import { $, $$, esc, toast, openModal, debounce, copyToClipboard } from './ui.js';
import { getItems, saveItem, makeItem } from './store.js';
import { getTextColor } from './colors.js';
import {
  ALL_LIGHTING_PRESETS,
  COLOR_TEMPERATURES,
  getLightingCategories,
  createLightingReference,
  createLightingReferenceCard,
  searchLightingPresets,
  createLightDirectionSVG
} from './lighting.js';

export function renderLighting({ setPageTitle } = {}) {
  if (setPageTitle) setPageTitle('Iluminação', 'Referências de iluminação para artistas');
  const categories = getLightingCategories();
  const allPresets = ALL_LIGHTING_PRESETS;

  // Group presets by category
  const grouped = {};
  for (const preset of allPresets) {
    if (!grouped[preset.category]) grouped[preset.category] = [];
    grouped[preset.category].push(preset);
  }

  $('#content').innerHTML = `
    <div class="section-header" style="margin-bottom: var(--space-4);">
      <h1 class="section-title" style="font-size: var(--text-3xl); display: flex; align-items: center; gap: var(--space-3);">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><circle cx="12" cy="12" r="5"/><path d="M12 1v2"/><path d="M12 21v2"/><path d="M4.22 4.22l1.42 1.42"/><path d="M18.36 18.36l1.42 1.42"/><path d="M1 12h2"/><path d="M21 12h2"/><path d="M4.22 19.78l1.42-1.42"/><path d="M18.36 5.64l1.42-1.42"/></svg>
        Referências de iluminação
      </h1>
    </div>

    <div class="card" style="padding: var(--space-4); margin-bottom: var(--space-4);">
      <div style="display: flex; flex-wrap: wrap; gap: var(--space-3); align-items: flex-end;">
        <div style="flex: 1; min-width: 200px;">
          <label class="form-label">Buscar presets</label>
          <input type="search" class="form-input" id="lightingSearch" placeholder="Nome, descrição, tags, categoria..." aria-label="Buscar iluminação">
        </div>
        <div style="min-width: 160px;">
          <label class="form-label">Categoria</label>
          <select class="form-select" id="lightingCategoryFilter">
            <option value="">Todas</option>
            ${categories.map(c => `<option value="${esc(c.id)}">${esc(c.name)} (${Number(c.count) || 0})</option>`).join('')}
          </select>
        </div>
        <button class="btn btn-secondary" id="lightingTempRefBtn" style="margin-top: auto;">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" width="18" height="18"><circle cx="12" cy="12" r="10"/><path d="M12 6v6l4 2"/></svg>
          Temperatura de Cor
        </button>
      </div>
    </div>

    <div id="lightingResults"></div>

    <div id="lightingDetailModal" style="display: none;"></div>
  `;

  // Setup event listeners
  setupLightingEvents();
  
  // Initial render
  renderLightingPresets(allPresets);
}

function setupLightingEvents() {
  const searchInput = $('#lightingSearch');
  const categoryFilter = $('#lightingCategoryFilter');
  const tempRefBtn = $('#lightingTempRefBtn');

  // Search with debounce
  const debouncedSearch = debounce(() => {
    const q = searchInput.value.toLowerCase().trim();
    const cat = categoryFilter.value;
    let results = ALL_LIGHTING_PRESETS;
    
    if (q) {
      results = searchLightingPresets(q);
    }
    if (cat) {
      results = results.filter(p => p.category === cat);
    }
    renderLightingPresets(results);
  }, 150);

  searchInput?.addEventListener('input', debouncedSearch);
  categoryFilter?.addEventListener('change', debouncedSearch);

  // Temperature reference button
  tempRefBtn?.addEventListener('click', showColorTemperatureReference);

  // Delegated events for preset cards
  $('#lightingResults')?.addEventListener('click', async (e) => {
    const btn = e.target.closest('[data-action]');
    if (!btn) return;

    const action = btn.dataset.action;
    const presetId = btn.dataset.presetId;
    const preset = ALL_LIGHTING_PRESETS.find(p => p.id === presetId);
    if (!preset) return;

    try {
      switch (action) {
        case 'add-lighting-ref':
          await addLightingReference(preset);
          break;
        case 'copy-lighting-colors':
          await copyLightingColors(preset);
          break;
        case 'view-lighting-detail':
          showLightingDetail(preset);
          break;
      }
    } catch (err) {
      toast(err.message, 'error');
    }
  });
}

function renderLightingPresets(presets) {
  const container = $('#lightingResults');
  if (!container) return;

  if (presets.length === 0) {
    // renderEmptyState is from ui.js - we can use a simple inline version or import it
    container.innerHTML = `
      <div class="empty-state animate-fade-in">
        <div class="empty-state-icon" aria-hidden="true">💡</div>
        <h3 class="empty-state-title">Nenhum preset encontrado</h3>
        <p class="empty-state-text">Tente ajustar os filtros ou termos de busca.</p>
      </div>
    `;
    return;
  }

  // Group by category for display
  const grouped = {};
  for (const preset of presets) {
    if (!grouped[preset.category]) grouped[preset.category] = [];
    grouped[preset.category].push(preset);
  }

  const categoryOrder = ['timeOfDay', 'studio', 'mood', 'natural'];
  const categoryLabels = {
    timeOfDay: '⏰ Hora do Dia',
    studio: '🎬 Estúdio',
    mood: '🎭 Atmosfera / Humor',
    natural: '🌿 Fenômenos Naturais'
  };

  let html = '';
  for (const cat of categoryOrder) {
    if (grouped[cat]) {
      html += `
        <div class="section animate-slide-up" style="margin-bottom: var(--space-8);">
          <h2 class="section-title" style="font-size: var(--text-lg); margin-bottom: var(--space-4); display: flex; align-items: center; gap: var(--space-2);">
            ${categoryLabels[cat] || cat}
            <span class="badge badge-neutral">${grouped[cat].length}</span>
          </h2>
          <div class="grid">${grouped[cat].map(createLightingReferenceCard).join('')}</div>
        </div>
      `;
    }
  }

  container.innerHTML = html;
}

async function addLightingReference(preset, { onRefresh } = {}) {
  const ref = createLightingReference(preset);
  await saveItem(ref);
  toast(`Referência "${preset.name}" adicionada!`, 'success');
  if (onRefresh) onRefresh();
}

async function copyLightingColors(preset) {
  const colorText = preset.colors.map((c, i) => `${c} (Cor ${i + 1})`).join('\n');
  await copyToClipboard(colorText, 'Paleta de cores copiada!');
}

function showLightingDetail(preset) {
  const modal = $('#lightingDetailModal');
  if (!modal) return;

  const setupHtml = preset.setup ? `
    <div style="margin-top: var(--space-4);">
      <h4 style="font-size: var(--text-sm); font-weight: 600; margin-bottom: var(--space-3);">Direção da luz principal</h4>
      <div style="display: grid; grid-template-columns: repeat(auto-fit, minmax(200px, 1fr)); gap: var(--space-3);">
        ${preset.setup.map(light => `
          <div class="card" style="padding: var(--space-3);">
            <div style="display: flex; align-items: center; gap: var(--space-2); margin-bottom: var(--space-2);">
              <div style="width: 20px; height: 20px; border-radius: var(--radius-sm); background: ${light.color}; border: 1px solid var(--border);"></div>
              <strong style="font-size: var(--text-sm);">${esc(light.name)}</strong>
            </div>
            <div style="font-size: var(--text-xs); color: var(--text-muted); display: grid; grid-template-columns: 1fr 1fr; gap: var(--space-1);">
              <span>Intensidade: ${light.intensity}%</span>
              <span>Ângulo: ${light.angle}°</span>
              <span>Elevação: ${light.elevation}°</span>
            </div>
          </div>
        `).join('')}
      </div>
    </div>
  ` : '';

  const directionHtml = preset.direction ? `
    <div style="margin-top: var(--space-4);">
      <h4 style="font-size: var(--text-sm); font-weight: 600; margin-bottom: var(--space-3);">Direção da luz principal</h4>
      <div style="text-align: center;">
        ${createLightDirectionSVG(preset.direction.azimuth, preset.direction.elevation, 180)}
        <p style="margin-top: var(--space-2); font-size: var(--text-sm); color: var(--text-secondary);">
          Azimute: ${preset.direction.azimuth}° | Elevação: ${preset.direction.elevation}°</p>
      </div>
    </div>
  ` : '';

  modal.innerHTML = `
    <div class="modal-overlay open" style="position: fixed; inset: 0; z-index: 1000;">
      <div class="modal" style="max-width: 700px; max-height: 90vh; overflow-y: auto;">
        <div class="modal-header">
          <h2 class="modal-title">${esc(preset.name)}</h2>
          <button class="modal-close" data-action="close-lighting-detail" aria-label="Fechar"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" width="20" height="20"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg></button>
        </div>
        <div class="modal-body" style="padding: var(--space-6);">
          <div style="display: flex; align-items: center; gap: var(--space-2); margin-bottom: var(--space-3);">
            <span class="badge badge-primary">${esc(preset.category)}</span>
            ${preset.colorTemp ? `<span class="badge badge-blue">${typeof preset.colorTemp === 'number' ? preset.colorTemp + 'K' : 'Mista'}</span>` : ''}
          </div>
          <p style="color: var(--text-secondary); line-height: 1.6; margin-bottom: var(--space-4);">${esc(preset.description)}</p>
          
          <h4 style="font-size: var(--text-sm); font-weight: 600; margin-bottom: var(--space-3);">Direção da luz principal</h4>
          <div style="display: flex; gap: var(--space-2); flex-wrap: wrap; margin-bottom: var(--space-4);">
            ${preset.colors.map((c, i) => `
              <div style="background: ${c}; border-radius: var(--radius-md); padding: var(--space-3); min-width: 80px; text-align: center; position: relative;">
                <div style="font-family: var(--font-mono); font-size: var(--text-xs); color: ${getTextColor(c)}; margin-bottom: var(--space-1);">${c}</div>
                <div style="font-size: var(--text-xs); color: ${getTextColor(c)};">Cor ${i + 1}</div>
                <button class="icon-btn" style="position: absolute; top: 4px; right: 4px; width: 24px; height: 24px;" data-action="copy-color" data-value="${c}" aria-label="Copiar ${c}"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" width="14" height="14"><rect x="9" y="9" width="13" height="13" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/></svg></button>
              </div>
            `).join('')}
          </div>
          
          ${directionHtml}
          ${setupHtml}
          
          <div style="margin-top: var(--space-4); padding-top: var(--space-4); border-top: 1px solid var(--border);">
            <h4 style="font-size: var(--text-sm); font-weight: 600; margin-bottom: var(--space-2);">Tags</h4>
            <div style="display: flex; flex-wrap: wrap; gap: var(--space-1);">
              ${preset.tags.map(t => `<span class="badge badge-neutral">#${esc(t)}</span>`).join('')}
            </div>
          </div>
        </div>
        <div class="modal-footer">
          <button class="btn btn-secondary" data-action="create-lighting-palette" data-preset-id="${preset.id}">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" width="18" height="18"><circle cx="12" cy="12" r="10"/><circle cx="12" cy="12" r="6"/><circle cx="12" cy="12" r="2"/><line x1="12" y1="5" x2="12" y2="19"/></svg>
            Criar Paleta
          </button>
          <button class="btn btn-primary" data-action="add-lighting-ref" data-preset-id="${preset.id}">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" width="18" height="18"><line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/></svg>
            Adicionar como Referência
          </button>
        </div>
      </div>
    </div>
  `;

  modal.style.display = 'block';
  document.body.style.overflow = 'hidden';

  // Close handlers
  const closeModal = () => {
    modal.style.display = 'none';
    modal.innerHTML = '';
    document.body.style.overflow = '';
  };

  modal.querySelector('[data-action="close-lighting-detail"]')?.addEventListener('click', closeModal);
  modal.querySelector('.modal-overlay')?.addEventListener('click', (e) => {
    if (e.target === modal.querySelector('.modal-overlay')) closeModal();
  });

  // Copy color buttons
  modal.querySelectorAll('[data-action="copy-color"]').forEach(btn => {
    btn.addEventListener('click', () => copyToClipboard(btn.dataset.value, 'Cor copiada!'));
  });

  // Create palette from lighting preset
  modal.querySelector('[data-action="create-lighting-palette"]')?.addEventListener('click', async () => {
    const { makeItem, saveItem } = await import('./store.js');
    const palette = makeItem('pal', {
      name: `Paleta: ${preset.name}`,
      colors: preset.colors.map((c, i) => ({ h: c, n: `Cor ${i + 1}`, role: i === 0 ? 'base' : '' })),
      tags: ['iluminação', preset.category],
      source: 'lighting',
      lightingPreset: preset.id
    });
    await saveItem(palette);
    toast(`Paleta "${palette.name}" criada!`, 'success');
    closeModal();
  });

  // Add reference button in footer
  modal.querySelector('[data-action="add-lighting-ref"]')?.addEventListener('click', async () => {
    await addLightingReference(preset, { onRefresh: () => renderLighting({ setPageTitle }) });
    closeModal();
  });

  // Escape key
  const handleEscape = (e) => {
    if (e.key === 'Escape') {
      document.removeEventListener('keydown', handleEscape);
      closeModal();
    }
  };
  document.addEventListener('keydown', handleEscape);
}

function showColorTemperatureReference() {
  const modal = $('#lightingDetailModal');
  if (!modal) return;

  modal.innerHTML = `
    <div class="modal-overlay open" style="position: fixed; inset: 0; z-index: 1000;">
      <div class="modal" style="max-width: 800px; max-height: 90vh; overflow-y: auto;">
        <div class="modal-header">
          <h2 class="modal-title">Temperatura de Cor (Kelvin)</h2>
          <button class="modal-close" data-action="close-temp-ref" aria-label="Fechar"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" width="20" height="20"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg></button>
        </div>
        <div class="modal-body" style="padding: var(--space-6);">
          <p style="color: var(--text-secondary); margin-bottom: var(--space-4); font-size: var(--text-sm);">
            Referência rápida de temperatura de cor para iluminação. Valores em Kelvin (K).
            <br><strong>Quente</strong> (baixo K) → <strong>Frio</strong> (alto K)
          </p>
          <div style="display: grid; grid-template-columns: repeat(auto-fill, minmax(220px, 1fr)); gap: var(--space-3);">
            ${COLOR_TEMPERATURES.map(temp => `
              <div class="card" style="padding: var(--space-3); cursor: pointer;" data-temp="${temp.kelvin}" title="Clique para copiar">
                <div style="width: 100%; height: 50px; border-radius: var(--radius-md); background: ${temp.hex}; margin-bottom: var(--space-2); border: 2px solid var(--border);"></div>
                <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: var(--space-1);">
                  <strong style="font-size: var(--text-sm);">${temp.kelvin}K</strong>
                  <span class="badge badge-neutral" style="font-size: var(--text-xs);">${temp.name}</span>
                </div>
                <p style="font-size: var(--text-xs); color: var(--text-muted);">${esc(temp.description)}</p>
              </div>
            `).join('')}
          </div>
        </div>
      </div>
    </div>
  `;

  modal.style.display = 'block';
  document.body.style.overflow = 'hidden';

  const closeModal = () => {
    modal.style.display = 'none';
    modal.innerHTML = '';
    document.body.style.overflow = '';
  };

  modal.querySelector('[data-action="close-temp-ref"]')?.addEventListener('click', closeModal);
  modal.querySelector('.modal-overlay')?.addEventListener('click', (e) => {
    if (e.target === modal.querySelector('.modal-overlay')) closeModal();
  });

  // Click to copy temperature
  modal.querySelectorAll('[data-temp]').forEach(card => {
    card.addEventListener('click', () => {
      copyToClipboard(`${card.dataset.temp}K`, `${card.dataset.temp}K copiado!`);
    });
  });

  const handleEscape = (e) => {
    if (e.key === 'Escape') {
      document.removeEventListener('keydown', handleEscape);
      closeModal();
    }
  };
  document.addEventListener('keydown', handleEscape);
}