/**
 * Atellie ZtudioZ - Color Laboratory
 * Advanced color tools: harmonies, gradients, contrast, simulations
 */

import { $, $$, esc, toast, openModal, copyToClipboard, generateId, uniq } from './ui.js';
import { 
  parseColor, 
  getColorFormats, 
  getComplementary, 
  getTriadic, 
  getAnalogous,
  generateVariations,
  getContrastRatio,
  getTextColor,
  isDark,
  hexToRgb,
  rgbToHsl,
  hslToRgb,
  hslToHex,
  rgbToHex
} from './colors.js';
import { debounce } from './ui.js';

// Color Lab State
let labState = {
  baseColor: '#8B7CF6',
  harmonyType: 'complementary',
  generatedColors: [],
  gradientStops: [],
  contrastChecks: []
};

// Initialize
export function initColorLab() {}

// Open Color Lab Modal
export async function openColorLab(initialColor = null) {
  if (initialColor) {
    labState.baseColor = initialColor;
  }
  await renderColorLabModal();
}

async function renderColorLabModal() {
  const content = `
    <div class="colorlab-container">
      <!-- Base Color Selector -->
      <div class="colorlab-section">
        <h3 class="colorlab-section-title">Cor Base</h3>
        <div class="colorlab-base-selector">
          <div class="colorlab-base-preview" id="basePreview" style="background: ${labState.baseColor}"></div>
          <div class="colorlab-base-inputs">
            <div class="colorlab-input-row">
              <label>HEX</label>
              <input type="text" class="form-input colorlab-hex" id="baseHex" value="${labState.baseColor}" maxlength="7" spellcheck="false">
            </div>
            <div class="colorlab-input-row">
              <label>RGB</label>
              <input type="text" class="form-input" id="baseRgb" value="${getColorFormats(labState.baseColor).rgb}" readonly>
            </div>
            <div class="colorlab-input-row">
              <label>HSL</label>
              <input type="text" class="form-input" id="baseHsl" value="${getColorFormats(labState.baseColor).hsl}" readonly>
            </div>
            <input type="color" class="colorlab-color-picker" id="baseColorPicker" value="${labState.baseColor}">
          </div>
          <div class="colorlab-formats" id="baseFormats"></div>
        </div>
      </div>

      <!-- Harmony Generator -->
      <div class="colorlab-section">
        <h3 class="colorlab-section-title">Harmonias de cor</h3>
        <div class="colorlab-harmony-controls">
          <select class="form-select" id="harmonyType">
            <option value="complementary" ${labState.harmonyType === 'complementary' ? 'selected' : ''}>Complementar</option>
            <option value="triadic" ${labState.harmonyType === 'triadic' ? 'selected' : ''}>Triádica</option>
            <option value="analogous" ${labState.harmonyType === 'analogous' ? 'selected' : ''}>Análoga</option>
            <option value="split-complementary" ${labState.harmonyType === 'split-complementary' ? 'selected' : ''}>Complementar Dividida</option>
            <option value="tetradic" ${labState.harmonyType === 'tetradic' ? 'selected' : ''}>Tetrádica (Retângulo)</option>
            <option value="square" ${labState.harmonyType === 'square' ? 'selected' : ''}>Quadrada</option>
            <option value="monochromatic" ${labState.harmonyType === 'monochromatic' ? 'selected' : ''}>Monocromática</option>
            <option value="shades" ${labState.harmonyType === 'shades' ? 'selected' : ''}>Sombras (Escurecer)</option>
            <option value="tints" ${labState.harmonyType === 'tints' ? 'selected' : ''}>Tons (Clarear)</option>
          </select>
          <button class="btn btn-secondary btn-sm" id="generateHarmony">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" width="16" height="16"><path d="M12 2L2 7l10 5 10-5-10-5z"/><path d="M2 17l10 5 10-5"/></svg>
            Gerar
          </button>
          <button class="btn btn-ghost btn-sm" id="saveAsPalette" title="Salvar como paleta no Atellie ZtudioZ">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" width="16" height="16"><path d="M19 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11l5 5v11a2 2 0 0 1-2 2z"/><polyline points="17 21 17 13 7 13 7 21"/></svg>
            Salvar Paleta
          </button>
        </div>
        <div class="colorlab-harmony-results" id="harmonyResults"></div>
      </div>

      <!-- Gradient Builder -->
      <div class="colorlab-section">
        <h3 class="colorlab-section-title">Construtor de Degradês</h3>
        <div class="colorlab-gradient-builder">
          <div class="colorlab-gradient-preview" id="gradientPreview"></div>
          <div class="colorlab-gradient-stops" id="gradientStops"></div>
          <div class="colorlab-gradient-controls">
            <button class="btn btn-secondary btn-sm" id="addGradientStop">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" width="16" height="16"><line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/></svg>
              Adicionar Parada
            </button>
            <select class="form-select" id="gradientType" style="width: auto;">
              <option value="linear">Linear</option>
              <option value="radial">Radial</option>
              <option value="conic">Cônico</option>
            </select>
            <input type="text" class="form-input" id="gradientAngle" placeholder="Ângulo (ex: 90deg)" style="width: 100px;" value="90deg">
            <button class="btn btn-ghost btn-sm" id="copyGradientCSS">Copiar CSS</button>
          </div>
        </div>
      </div>

      <!-- Contrast Checker -->
      <div class="colorlab-section">
        <h3 class="colorlab-section-title">Verificador de contraste (WCAG)</h3>
        <div class="colorlab-contrast-checker">
          <div class="colorlab-contrast-pair">
            <div class="colorlab-color-input-group">
              <label>Cor do Texto</label>
              <div class="colorlab-color-input-row">
                <input type="color" class="colorlab-color-picker" id="fgColor" value="#FFFFFF">
                <input type="text" class="form-input" id="fgHex" value="#FFFFFF" maxlength="7">
              </div>
            </div>
            <div class="colorlab-contrast-ratio" id="contrastRatio">--</div>
            <div class="colorlab-color-input-group">
              <label>Cor de Fundo</label>
              <div class="colorlab-color-input-row">
                <input type="color" class="colorlab-color-picker" id="bgColor" value="${labState.baseColor}">
                <input type="text" class="form-input" id="bgHex" value="${labState.baseColor}" maxlength="7">
              </div>
            </div>
          </div>
          <div class="colorlab-wcag-results" id="wcagResults"></div>
        </div>
      </div>

      <!-- Color Blindness Simulation -->
      <div class="colorlab-section">
        <h3 class="colorlab-section-title">Simulação de Daltonismo</h3>
        <div class="colorlab-blindness-sim" id="blindnessSim"></div>
      </div>

      <!-- Saved Palettes from Lab -->
      <div class="colorlab-section">
        <h3 class="colorlab-section-title">Paletas Salvas do Laboratório</h3>
        <div class="colorlab-saved-palettes" id="savedPalettes"></div>
      </div>
    </div>
  `;

  await openModal(content, {
    title: '',
    size: 'xl',
    onSubmit: async () => true,
    showClose: true,
    submitText: 'Fechar',
    onOpen: (overlay) => {
      setupColorLabEvents(overlay);
      generateHarmony();
      updateGradientPreview();
      updateContrastCheck();
      updateBlindnessSimulation();
      renderSavedPalettes();
    }
  });
}

function setupColorLabEvents(root = document) {
  // Base color inputs
  const baseHex = $('#baseHex');
  const baseColorPicker = $('#baseColorPicker');
  const basePreview = $('#basePreview');

  function updateBaseColor(hex) {
    const parsed = parseColor(hex);
    if (!parsed) return false;
    
    labState.baseColor = parsed;
    baseHex.value = parsed;
    baseColorPicker.value = parsed;
    basePreview.style.background = parsed;
    $('#bgColor').value = parsed;
    $('#bgHex').value = parsed;
    updateBaseFormats();
    generateHarmony();
    updateGradientPreview();
    updateContrastCheck();
    updateBlindnessSimulation();
    return true;
  }

  baseHex?.addEventListener('input', debounce(() => {
    updateBaseColor(baseHex.value);
  }, 300));

  baseColorPicker?.addEventListener('input', () => {
    updateBaseColor(baseColorPicker.value);
  });

  // Harmony type change
  $('#harmonyType')?.addEventListener('change', (e) => {
    labState.harmonyType = e.target.value;
    generateHarmony();
  });

  // Generate harmony
  $('#generateHarmony')?.addEventListener('click', generateHarmony);

  // Save as palette
  $('#saveAsPalette')?.addEventListener('click', saveHarmonyAsPalette);

  // Gradient builder
  $('#gradientType')?.addEventListener('change', updateGradientPreview);
  $('#gradientAngle')?.addEventListener('input', debounce(updateGradientPreview, 150));
  $('#addGradientStop')?.addEventListener('click', addGradientStop);
  $('#copyGradientCSS')?.addEventListener('click', copyGradientCSS);

  // Contrast checker
  $('#fgColor')?.addEventListener('input', (e) => {
    $('#fgHex').value = e.target.value;
    updateContrastCheck();
  });
  $('#bgColor')?.addEventListener('input', (e) => {
    $('#bgHex').value = e.target.value;
    updateContrastCheck();
  });
  $('#fgHex')?.addEventListener('input', debounce(() => {
    const parsed = parseColor($('#fgHex').value);
    if (parsed) {
      $('#fgColor').value = parsed;
      updateContrastCheck();
    }
  }, 300));
  $('#bgHex')?.addEventListener('input', debounce(() => {
    const parsed = parseColor($('#bgHex').value);
    if (parsed) {
      $('#bgColor').value = parsed;
      updateContrastCheck();
    }
  }, 300));

  // Delegate so dynamically generated copy buttons work after each render.
  root.addEventListener('click', (e) => {
    const btn = e.target.closest('.colorlab-copy-btn');
    if (btn && root.contains(btn)) copyToClipboard(btn.dataset.color, 'Cor copiada!');
  });
}

function updateBaseFormats() {
  const formats = getColorFormats(labState.baseColor);
  const container = $('#baseFormats');
  if (!container) return;
  
  container.innerHTML = `
    <div class="colorlab-format-item">
      <kbd>${esc(formats.hex)}</kbd>
      <button class="colorlab-copy-btn" data-color="${esc(formats.hex)}" title="Copiar HEX"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" width="14" height="14"><rect x="9" y="9" width="13" height="13" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/></svg></button>
    </div>
    <div class="colorlab-format-item">
      <kbd>${esc(formats.rgb)}</kbd>
      <button class="colorlab-copy-btn" data-color="${esc(formats.rgb)}" title="Copiar RGB"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" width="14" height="14"><rect x="9" y="9" width="13" height="13" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/></svg></button>
    </div>
    <div class="colorlab-format-item">
      <kbd>${esc(formats.hsl)}</kbd>
      <button class="colorlab-copy-btn" data-color="${esc(formats.hsl)}" title="Copiar HSL"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" width="14" height="14"><rect x="9" y="9" width="13" height="13" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/></svg></button>
    </div>
  `;
}

function generateHarmony() {
  const type = labState.harmonyType;
  let colors = [];

  try {
    switch (type) {
      case 'complementary':
        colors = [labState.baseColor, getComplementary(labState.baseColor)];
        break;
      case 'triadic':
        colors = getTriadic(labState.baseColor);
        break;
      case 'analogous':
        colors = getAnalogous(labState.baseColor, 5, 30);
        break;
      case 'split-complementary': {
        const comp = getComplementary(labState.baseColor);
        const [h, s, l] = rgbToHsl(...hexToRgb(comp));
        colors = [
          labState.baseColor,
          hslToHex((h + 150) % 360, s, l),
          hslToHex((h + 210) % 360, s, l)
        ];
        break;
      }
      case 'tetradic': {
        const [h, s, l] = rgbToHsl(...hexToRgb(labState.baseColor));
        colors = [
          labState.baseColor,
          hslToHex((h + 90) % 360, s, l),
          getComplementary(labState.baseColor),
          hslToHex((h + 270) % 360, s, l)
        ];
        break;
      }
      case 'square': {
        const [h, s, l] = rgbToHsl(...hexToRgb(labState.baseColor));
        colors = [0, 90, 180, 270].map(offset => hslToHex((h + offset) % 360, s, l));
        break;
      }
      case 'monochromatic':
        colors = generateVariations(labState.baseColor, 5);
        break;
      case 'shades':
        colors = generateShades(labState.baseColor, 5);
        break;
      case 'tints':
        colors = generateTints(labState.baseColor, 5);
        break;
    }

    labState.generatedColors = colors.map((hex, i) => ({ hex, index: i }));
    renderHarmonyResults();
  } catch (err) {
    console.error('Harmony generation error:', err);
    toast('Erro ao gerar harmonia', 'error');
  }
}

function renderHarmonyResults() {
  const container = $('#harmonyResults');
  if (!container) return;

  container.innerHTML = `
    <div class="colorlab-harmony-grid">
      ${labState.generatedColors.map((c, i) => `
        <div class="colorlab-harmony-card" data-index="${i}">
          <div class="colorlab-harmony-swatch" style="background: ${c.hex}"></div>
          <div class="colorlab-harmony-info">
            <div class="colorlab-harmony-hex">${c.hex}</div>
            <div class="colorlab-harmony-formats">
              ${getColorFormats(c.hex).rgb} / ${getColorFormats(c.hex).hsl}
            </div>
            <button class="colorlab-copy-btn" data-color="${c.hex}" title="Copiar ${c.hex}">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" width="14" height="14"><rect x="9" y="9" width="13" height="13" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/></svg>
            </button>
          </div>
        </div>
      `).join('')}
    </div>
  `;
}

// Gradient Builder
function addGradientStop() {
  const stops = labState.gradientStops;
  const position = stops.length === 0 ? 0 : stops.length === 1 ? 100 : Math.round(100 / (stops.length + 1)) * stops.length;
  
  stops.push({
    id: generateId(),
    color: labState.baseColor,
    position: Math.min(100, position)
  });
  
  renderGradientStops();
  updateGradientPreview();
}

function renderGradientStops() {
  const container = $('#gradientStops');
  if (!container) return;

  container.innerHTML = labState.gradientStops.map((stop, i) => `
    <div class="colorlab-stop" data-stop-id="${stop.id}">
      <input type="color" class="colorlab-stop-color" value="${stop.color}" data-stop-id="${stop.id}">
      <input type="range" class="colorlab-stop-position" min="0" max="100" value="${stop.position}" data-stop-id="${stop.id}">
      <span class="colorlab-stop-position-text">${stop.position}%</span>
      ${labState.gradientStops.length > 2 ? `
        <button class="icon-btn colorlab-stop-remove" data-stop-id="${stop.id}" title="Remover"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" width="14" height="14"><line x1="18" y1="6" x2="6" y2="18"/></svg></button>
      ` : ''}
    </div>
  `).join('') || '<p class="colorlab-empty">Clique em "Adicionar Parada" para começar</p>';

  // Event listeners for stops
  container.querySelectorAll('.colorlab-stop-color').forEach(input => {
    input.addEventListener('input', (e) => {
      const stop = labState.gradientStops.find(s => s.id === e.target.dataset.stopId);
      if (stop) {
        stop.color = e.target.value;
        updateGradientPreview();
      }
    });
  });

  container.querySelectorAll('.colorlab-stop-position').forEach(input => {
    input.addEventListener('input', (e) => {
      const stop = labState.gradientStops.find(s => s.id === e.target.dataset.stopId);
      if (stop) {
        stop.position = parseInt(e.target.value);
        e.target.nextElementSibling.textContent = `${stop.position}%`;
        updateGradientPreview();
      }
    });
  });

  container.querySelectorAll('.colorlab-stop-remove').forEach(btn => {
    btn.addEventListener('click', (e) => {
      labState.gradientStops = labState.gradientStops.filter(s => s.id !== btn.dataset.stopId);
      renderGradientStops();
      updateGradientPreview();
    });
  });
}

function updateGradientPreview() {
  const preview = $('#gradientPreview');
  const type = $('#gradientType')?.value || 'linear';
  const angle = $('#gradientAngle')?.value || '90deg';
  
  if (!preview) return;

  if (labState.gradientStops.length === 0) {
    preview.style.background = `linear-gradient(${angle}, ${labState.baseColor}, ${getComplementary(labState.baseColor)})`;
    preview.innerHTML = '<p class="colorlab-preview-hint">Adicione paradas para personalizar</p>';
    return;
  }

  const stops = [...labState.gradientStops].sort((a, b) => a.position - b.position);
  const stopStr = stops.map(s => `${s.color} ${s.position}%`).join(', ');
  
  let gradient;
  switch (type) {
    case 'radial':
      gradient = `radial-gradient(circle, ${stopStr})`;
      break;
    case 'conic':
      gradient = `conic-gradient(from ${angle}, ${stopStr})`;
      break;
    default:
      gradient = `linear-gradient(${angle}, ${stopStr})`;
  }
  
  preview.style.background = gradient;
  preview.innerHTML = `<code class="colorlab-css-preview">${esc(gradient)}</code>`;
}

function copyGradientCSS() {
  const type = $('#gradientType')?.value || 'linear';
  const angle = $('#gradientAngle')?.value || '90deg';
  const stops = [...labState.gradientStops].sort((a, b) => a.position - b.position);
  const stopStr = stops.map(s => `${s.color} ${s.position}%`).join(', ');
  
  let gradient;
  switch (type) {
    case 'radial':
      gradient = `background: radial-gradient(circle, ${stopStr});`;
      break;
    case 'conic':
      gradient = `background: conic-gradient(from ${angle}, ${stopStr});`;
      break
    default:
      gradient = `background: linear-gradient(${angle}, ${stopStr});`;
  }
  
  copyToClipboard(gradient, 'CSS do degradê copiado!');
}

// Contrast Checker
function updateContrastCheck() {
  const fg = $('#fgHex')?.value || '#FFFFFF';
  const bg = $('#bgHex')?.value || labState.baseColor;
  
  const ratio = getContrastRatio(fg, bg);
  const ratioEl = $('#contrastRatio');
  const wcagEl = $('#wcagResults');
  
  if (ratioEl) {
    ratioEl.textContent = `${ratio.toFixed(2)}:1`;
    ratioEl.className = 'colorlab-contrast-ratio';
    if (ratio >= 7) ratioEl.classList.add('aaa');
    else if (ratio >= 4.5) ratioEl.classList.add('aa');
    else if (ratio >= 3) ratioEl.classList.add('aa-large');
    else ratioEl.classList.add('fail');
  }

  if (wcagEl) {
    const aa = ratio >= 4.5;
    const aaLarge = ratio >= 3;
    const aaa = ratio >= 7;
    const aaaLarge = ratio >= 4.5;
    
    wcagEl.innerHTML = `
      <div class="colorlab-wcag-grid">
        <div class="colorlab-wcag-item ${aa ? 'pass' : 'fail'}">
          <span class="wcag-level">AA</span>
          <span class="wcag-desc">Texto normal (≥4.5:1)</span>
          <span class="wcag-status">${aa ? '✓' : '✗'}</span>
        </div>
        <div class="colorlab-wcag-item ${aaLarge ? 'pass' : 'fail'}">
          <span class="wcag-level">AA Large</span>
          <span class="wcag-desc">Texto grande (≥3:1)</span>
          <span class="wcag-status">${aaLarge ? '✓' : '✗'}</span>
        </div>
        <div class="colorlab-wcag-item ${aaa ? 'pass' : 'fail'}">
          <span class="wcag-level">AAA</span>
          <span class="wcag-desc">Texto normal (≥7:1)</span>
          <span class="wcag-status">${aaa ? '✓' : '✗'}</span>
        </div>
        <div class="colorlab-wcag-item ${aaaLarge ? 'pass' : 'fail'}">
          <span class="wcag-level">AAA Large</span>
          <span class="wcag-desc">Texto grande (≥4.5:1)</span>
          <span class="wcag-status">${aaaLarge ? '✓' : '✗'}</span>
        </div>
      </div>
    `;
  }
}

// Color Blindness Simulation
function updateBlindnessSimulation() {
  const container = $('#blindnessSim');
  if (!container) return;

  const types = [
    { id: 'protanopia', name: 'Protanopia (sem vermelho)', severity: 1 },
    { id: 'deuteranopia', name: 'Deuteranopia (sem verde)', severity: 1 },
    { id: 'tritanopia', name: 'Tritanopia (sem azul)', severity: 1 },
    { id: 'achromatopsia', name: 'Acromatopsia (monocromático)', severity: 1 }
  ];

  const allColors = [labState.baseColor, ...labState.generatedColors.map(c => c.hex)];
  
  container.innerHTML = `
    <div class="colorlab-blindness-grid">
      ${types.map(type => `
        <div class="colorlab-blindness-card">
          <h4>${type.name}</h4>
          <div class="colorlab-blindness-colors">
            ${allColors.map(hex => `
              <div class="colorlab-blindness-swatch" 
                   style="background: ${simulateColorBlindness(hex, type.id)}"
                   title="Original: ${hex} → Simulado: ${simulateColorBlindness(hex, type.id)}"></div>
            `).join('')}
          </div>
        </div>
      `).join('')}
    </div>
  `;
}

function simulateColorBlindness(hex, type) {
  const [r, g, b] = hexToRgb(hex).map(v => v / 255);
  let nr, ng, nb;

  switch (type) {
    case 'protanopia':
      nr = 0.567 * r + 0.433 * g;
      ng = 0.558 * r + 0.442 * g;
      nb = 0.242 * g + 0.758 * b;
      break;
    case 'deuteranopia':
      nr = 0.625 * r + 0.375 * g;
      ng = 0.7 * r + 0.3 * g;
      nb = 0.3 * g + 0.7 * b;
      break;
    case 'tritanopia':
      nr = 0.95 * r + 0.05 * g;
      ng = 0.433 * g + 0.567 * b;
      nb = 0.475 * g + 0.525 * b;
      break;
    case 'achromatopsia':
      const gray = 0.299 * r + 0.587 * g + 0.114 * b;
      nr = ng = nb = gray;
      break;
    default:
      return hex;
  }

  return rgbToHex(Math.round(nr * 255), Math.round(ng * 255), Math.round(nb * 255));
}

// Save harmony as palette
async function saveHarmonyAsPalette() {
  const suggested = `Paleta ${labState.harmonyType} - ${new Date().toLocaleDateString('pt-BR')}`;
  const { promptText } = await import('./ui.js');
  const name = await promptText({
    title: 'Salvar paleta',
    label: 'Nome da paleta',
    initialValue: suggested,
    confirmText: 'Salvar paleta',
    maxLength: 120
  });
  if (!name) return;

  const colors = labState.generatedColors.map((c, i) => ({
    h: c.hex,
    n: `Cor ${i + 1}`
  }));

  const { saveItem, makeItem } = await import('./store.js');
  const palette = makeItem('pal', {
    name: String(name).trim().slice(0, 120) || suggested,
    colors,
    tags: ['laboratório'],
    lab: true,
    source: 'color-lab'
  });
  await saveItem(palette);

  toast('Paleta salva no Atellie ZtudioZ!', 'success');
  await renderSavedPalettes();
}

async function getLabPalettes() {
  const { getPals } = await import('./store.js');
  return getPals().filter(p => p && (p.lab === true || p.source === 'color-lab' || (Array.isArray(p.tags) && p.tags.includes('laboratório'))));
}

async function renderSavedPalettes() {
  const container = $('#savedPalettes');
  if (!container) return;

  const saved = await getLabPalettes();

  if (saved.length === 0) {
    container.innerHTML = '<p class="colorlab-empty">Nenhuma paleta salva do laboratório ainda</p>';
    return;
  }

  container.innerHTML = `
    <div class="grid" style="grid-template-columns: repeat(auto-fill, minmax(200px, 1fr));">
      ${saved.map(p => `
        <article class="card palette-card" data-palette-id="${esc(p.id)}">
          <div class="card-media">
            <div class="palette-swatch">
              ${(p.colors || []).map(c => `<div class="palette-swatch-item" style="background: ${esc(c.h)}" data-name="${esc(c.n || '')}"></div>`).join('')}
            </div>
          </div>
          <div class="card-body">
            <h3 class="card-title">${esc(p.name || 'Sem nome')}</h3>
            <div class="card-actions">
              <button class="btn btn-ghost btn-sm icon-btn" data-action="load-lab-palette" data-palette-id="${esc(p.id)}" title="Carregar no laboratório" aria-label="Carregar no laboratório">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" width="16" height="16" aria-hidden="true"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/></svg>
              </button>
              <button class="btn btn-ghost btn-sm icon-btn" data-action="delete-lab-palette" data-palette-id="${esc(p.id)}" title="Excluir" aria-label="Excluir paleta do laboratório">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" width="16" height="16" aria-hidden="true"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>
              </button>
            </div>
          </div>
        </article>
      `).join('')}
    </div>
  `;

  container.querySelectorAll('[data-action="load-lab-palette"]').forEach(btn => {
    btn.addEventListener('click', () => loadLabPalette(btn.dataset.paletteId, saved));
  });

  container.querySelectorAll('[data-action="delete-lab-palette"]').forEach(btn => {
    btn.addEventListener('click', () => deleteLabPalette(btn.dataset.paletteId));
  });
}

function loadLabPalette(id, saved) {
  const palette = saved.find(p => p.id === id);
  if (!palette) return;

  labState.baseColor = (palette.colors && palette.colors[0]?.h) || '#8B7CF6';
  $('#baseHex').value = labState.baseColor;
  $('#baseColorPicker').value = labState.baseColor;
  $('#basePreview').style.background = labState.baseColor;
  updateBaseFormats();
  generateHarmony();
  updateGradientPreview();
  updateContrastCheck();
  updateBlindnessSimulation();
  toast('Paleta carregada no laboratório', 'success');
}

async function deleteLabPalette(id) {
  const { deleteItem } = await import('./store.js');
  await deleteItem(id);
  await renderSavedPalettes();
  toast('Paleta removida', 'success');
}

// Color helper functions (shades/tints - specific to color lab)
function generateShades(hex, count) {
  const [h, s, l] = rgbToHsl(...hexToRgb(hex));
  return Array.from({ length: count }, (_, i) => {
    const newL = Math.max(5, l - (i + 1) * (l / (count + 1)));
    return hslToHex(h, s, newL);
  });
}

function generateTints(hex, count) {
  const [h, s, l] = rgbToHsl(...hexToRgb(hex));
  return Array.from({ length: count }, (_, i) => {
    const newL = Math.min(95, l + (i + 1) * ((100 - l) / (count + 1)));
    return hslToHex(h, s, newL);
  });
}

// Export for global access
// Exported via ES module: openColorLab
