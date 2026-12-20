/**
 * Ateli?? - Lighting Reference System
 * Presets, visualizers and tools for lighting reference
 */

// Lighting Presets Library
export const LIGHTING_PRESETS = {
  // Time of Day
  timeOfDay: [
    {
      id: 'golden-hour',
      name: 'Golden Hour',
      category: 'timeOfDay',
      description: 'Luz quente e direcional ao nascer/pôr do sol',
      colorTemp: 3500,
      direction: { azimuth: 45, elevation: 15 },
      colors: ['#FFB347', '#FF8C42', '#FF6B35', '#E85D2A'],
      tags: ['externa', 'quente', 'longas-sombras', 'romântico']
    },
    {
      id: 'blue-hour',
      name: 'Blue Hour',
      category: 'timeOfDay',
      description: 'Luz azul suave após o pôr do sol / antes do nascer',
      colorTemp: 12000,
      direction: { azimuth: 180, elevation: -5 },
      colors: ['#4A6FA5', '#3D5A8A', '#2E4A7A', '#1A3A6A'],
      tags: ['externa', 'fria', 'suave', 'noturno', 'melancólico']
    },
    {
      id: 'midday-sun',
      name: 'Sol do Meio-dia',
      category: 'timeOfDay',
      description: 'Luz dura, direta, sombras curtas e definidas',
      colorTemp: 5500,
      direction: { azimuth: 180, elevation: 75 },
      colors: ['#FFF8E7', '#FFEBE0', '#FFE0CC', '#FFD4B8'],
      tags: ['externa', 'neutra', 'dura', 'alto-contraste']
    },
    {
      id: 'overcast',
      name: 'C??u Nublado',
      category: 'timeOfDay',
      description: 'Luz difusa, suave, sombras muito suaves ou inexistentes',
      colorTemp: 6500,
      direction: { azimuth: 0, elevation: 90 },
      colors: ['#E8ECEF', '#DDE1E6', '#D0D8E0', '#C4D0DC'],
      tags: ['externa', 'fria', 'suave', 'baixo-contraste', 'uniforme']
    },
    {
      id: 'twilight',
      name: 'Crep??sculo',
      category: 'timeOfDay',
      description: 'Transição entre dia e noite, luz fraca e colorida',
      colorTemp: 4000,
      direction: { azimuth: 225, elevation: 0 },
      colors: ['#D4A574', '#C48964', '#A86B54', '#8B4F3D'],
      tags: ['externa', 'misto', 'dramático', 'transição']
    }
  ],

  // Studio Setups
  studio: [
    {
      id: 'three-point',
      name: 'Three-Point Lighting',
      category: 'studio',
      description: 'Setup cl??ssico: Key + Fill + Rim/Back light',
      colorTemp: 5600,
      setup: [
        { name: 'Key Light', intensity: 100, angle: 45, elevation: 30, color: '#FFF8F0' },
        { name: 'Fill Light', intensity: 40, angle: -45, elevation: 20, color: '#FFF0E0' },
        { name: 'Rim Light', intensity: 60, angle: 180, elevation: 45, color: '#F0F4FF' }
      ],
      colors: ['#FFF8F0', '#FFE8D0', '#F0F4FF', '#E8E0FF'],
      tags: ['est??dio', 'retrato', 'profissional', 'equilibrado']
    },
    {
      id: 'rembrandt',
      name: 'Iluminação Rembrandt',
      category: 'studio',
      description: 'Triângulo de luz na bochecha oposta à luz principal',
      colorTemp: 5000,
      setup: [
        { name: 'Key Light', intensity: 100, angle: 45, elevation: 45, color: '#FFE8D0' },
        { name: 'Fill Light', intensity: 15, angle: -30, elevation: 15, color: '#FFF5EB' }
      ],
      colors: ['#FFE8D0', '#FFD8B8', '#FFF5EB', '#F0E8E0'],
      tags: ['estúdio', 'retrato', 'dramático', 'clássico', 'artístico']
    },
    {
      id: 'butterfly',
      name: 'Butterfly / Paramount',
      category: 'studio',
      description: 'Luz acima da c??mera, sombra em borboleta sob o nariz',
      colorTemp: 5600,
      setup: [
        { name: 'Key Light', intensity: 100, angle: 0, elevation: 60, color: '#FFF8F0' },
        { name: 'Fill Light', intensity: 30, angle: 0, elevation: 10, color: '#FFF0E0' }
      ],
      colors: ['#FFF8F0', '#FFE8D0', '#FFF0E0', '#F5F0EB'],
      tags: ['estúdio', 'retrato', 'glamour', 'beleza', 'feminino']
    },
    {
      id: 'split',
      name: 'Split Lighting',
      category: 'studio',
      description: 'Metade do rosto iluminada, outra na sombra total',
      colorTemp: 5200,
      setup: [
        { name: 'Key Light', intensity: 100, angle: 90, elevation: 15, color: '#FFE0D0' }
      ],
      colors: ['#FFE0D0', '#FFD0B8', '#2A2A2A', '#1A1A1A'],
      tags: ['estúdio', 'retrato', 'dramático', 'mistério', 'alto-contraste']
    },
    {
      id: 'clamshell',
      name: 'Clamshell',
      category: 'studio',
      description: 'Duas luzes uma sobre a outra, preenchimento total',
      colorTemp: 5500,
      setup: [
        { name: 'Key Light', intensity: 100, angle: 0, elevation: 45, color: '#FFF8F0' },
        { name: 'Fill Light', intensity: 60, angle: 0, elevation: -15, color: '#FFF0E0' }
      ],
      colors: ['#FFF8F0', '#FFE8D0', '#FFF0E0', '#FFE0D0'],
      tags: ['estúdio', 'beleza', 'suave', 'sem-sombras', 'profissional']
    }
  ],

  // Mood/Atmosphere
  mood: [
    {
      id: 'noir',
      name: 'Film Noir',
      category: 'mood',
      description: 'Alto contraste, luz dura, sombras dramáticas, venezianas',
      colorTemp: 3200,
      direction: { azimuth: 45, elevation: 30 },
      colors: ['#1A1A1A', '#2D2D2D', '#F5F0E0', '#E8D8B8', '#8B0000'],
      tags: ['dramático', 'mistério', 'preto-e-branco', 'cinemático', 'sombras-duras']
    },
    {
      id: 'cyberpunk',
      name: 'Cyberpunk / Neon',
      category: 'mood',
      description: 'Luzes neon coloridas, alto contraste, reflexos',
      colorTemp: 'mixed',
      direction: { azimuth: 'multiple', elevation: 'varied' },
      colors: ['#FF006E', '#00FFFF', '#FFD700', '#8338EC', '#00FF88', '#0A0A0A'],
      tags: ['ficção-científica', 'neon', 'noturno', 'colorido', 'futurista']
    },
    {
      id: 'horror',
      name: 'Horror / Suspense',
      category: 'mood',
      description: 'Luz baixa, sombras longas, underlighting, silhuetas',
      colorTemp: 2800,
      direction: { azimuth: 180, elevation: -30 },
      colors: ['#0D0D0D', '#1A1A1A', '#3D1A1A', '#8B2E2E', '#FF4444'],
      tags: ['terror', 'suspense', 'sombras', 'baixa-luz', 'ameaçador']
    },
    {
      id: 'romantic',
      name: 'Rom??ntico / Sonhador',
      category: 'mood',
      description: 'Luz suave, quente, halo, flare, bokeh',
      colorTemp: 3500,
      direction: { azimuth: 0, elevation: 20 },
      colors: ['#FFF0E0', '#FFE0C8', '#FFD8B0', '#F5E0D0', '#FFF8E8'],
      tags: ['romance', 'suave', 'quente', 'bokeh', 'nostálgico']
    },
    {
      id: 'cold-clinical',
      name: 'Cl??nico / Frio',
      category: 'mood',
      description: 'Luz branca uniforme, sem sombras, estéril',
      colorTemp: 7000,
      direction: { azimuth: 0, elevation: 90 },
      colors: ['#F0F4FF', '#E0E8FF', '#D0D8FF', '#FFFFFF', '#C0CCE0'],
      tags: ['clínico', 'frio', 'estéril', 'médico', 'tecnológico', 'limpo']
    }
  ],

  // Natural Phenomena
  natural: [
    {
      id: 'window-light',
      name: 'Luz de Janela',
      category: 'natural',
      description: 'Luz direcional suave vindo de janela, gradiente natural',
      colorTemp: 5500,
      direction: { azimuth: 90, elevation: 30 },
      colors: ['#FFF8F0', '#FFE8D0', '#FFD8B8', '#E8D8C8'],
      tags: ['interior', 'natural', 'suave', 'direcional', 'janela']
    },
    {
      id: 'dappled',
      name: 'Luz Picada / Sombra de ??rvore',
      category: 'natural',
      description: 'Padrões de luz e sombra através de folhagem',
      colorTemp: 5500,
      direction: { azimuth: 180, elevation: 60 },
      colors: ['#E8F5E0', '#D0E8C0', '#A8D090', '#80B870', '#2D5020'],
      tags: ['externa', 'natural', 'padrão', 'orgânico', 'folhagem']
    },
    {
      id: 'underwater',
      name: 'Subaqu??tico',
      category: 'natural',
      description: 'Luz filtrada pela água, caustics, tons azul-esverdeados',
      colorTemp: 8000,
      direction: { azimuth: 0, elevation: -45 },
      colors: ['#006994', '#0088AA', '#00AACC', '#44DDEE', '#88EEFF'],
      tags: ['água', 'subaquático', 'azul', 'verde', 'caustics', 'etéreo']
    },
    {
      id: 'firelight',
      name: 'Luz de Fogo / Vela',
      category: 'natural',
      description: 'Luz quente, tremeluzente, sombras dançantes',
      colorTemp: 1800,
      direction: { azimuth: 'flicker', elevation: 'low' },
      colors: ['#FF6B00', '#FF8800', '#FFAA00', '#FFCC00', '#1A0A00'],
      tags: ['fogo', 'vela', 'quente', 'tremeluzente', 'íntimo', 'noturno']
    }
  ]
};

// All presets flattened for easy searching
export const ALL_LIGHTING_PRESETS = [
  ...LIGHTING_PRESETS.timeOfDay,
  ...LIGHTING_PRESETS.studio,
  ...LIGHTING_PRESETS.mood,
  ...LIGHTING_PRESETS.natural
];

// Color Temperature Reference
export const COLOR_TEMPERATURES = [
  { kelvin: 1000, name: 'Vela', hex: '#FF4000', description: 'Chama de vela' },
  { kelvin: 1800, name: 'L??mpada Incandescente (baixa)', hex: '#FF6B00', description: 'Luz de filamento quente' },
  { kelvin: 2000, name: 'Nascer/P??r do Sol', hex: '#FF8800', description: 'Horizonte solar' },
  { kelvin: 2700, name: 'Incandescente Padr??o', hex: '#FFAA00', description: 'L??mpada comum' },
  { kelvin: 3000, name: 'Hal??gena / Warm White', hex: '#FFCC00', description: 'L??mpada hal??gena' },
  { kelvin: 3500, name: 'Golden Hour', hex: '#FFD800', description: 'Hora dourada' },
  { kelvin: 4000, name: 'Luz de Lua / Cool White', hex: '#FFF0E0', description: 'Luz lunar / fluorescente quente' },
  { kelvin: 4500, name: 'Luz Matinal', hex: '#FFF8E0', description: 'Manh?? cedo' },
  { kelvin: 5000, name: 'Horizon Daylight', hex: '#FFFFFF', description: 'Luz do horizonte' },
  { kelvin: 5500, name: 'Flash / Meio-dia', hex: '#FFFFFF', description: 'Flash fotogr??fico / sol meio-dia' },
  { kelvin: 5600, name: 'Daylight Padr??o (D55)', hex: '#FFFFFF', description: 'Padr??o cinematografia' },
  { kelvin: 6000, name: 'Nublado Leve', hex: '#F0F4FF', description: 'C??u levemente nublado' },
  { kelvin: 6500, name: 'Daylight Padr??o (D65)', hex: '#E8F0FF', description: 'Padr??o sRGB / monitor' },
  { kelvin: 7000, name: 'Sombra / Nublado', hex: '#E0E8FF', description: '??rea de sombra externa' },
  { kelvin: 8000, name: 'C??u Azul Profundo', hex: '#D0D8FF', description: 'C??u limpo, sombra aberta' },
  { kelvin: 9000, name: 'Azul Claro', hex: '#C0CCEE', description: 'C??u muito azul' },
  { kelvin: 10000, name: 'Blue Hour', hex: '#B0C0E0', description: 'Hora azul' },
  { kelvin: 12000, name: 'Blue Hour Profunda', hex: '#90A8D0', description: 'Crep??sculo profundo' }
];

// Light Direction Helpers
export function createLightDirectionSVG(azimuth, elevation, size = 120) {
  // Alguns presets usam descrições textuais (por exemplo, "multiple" ou
  // "flicker") em vez de coordenadas numéricas. Nesses casos, não tente
  // calcular seno/cosseno com strings: mostre uma indicação neutra.
  const safeSize = Number.isFinite(size) && size > 0 ? size : 120;
  if (!Number.isFinite(azimuth) || !Number.isFinite(elevation)) {
    const center = safeSize / 2;
    const radius = safeSize * 0.4;
    return `
      <svg viewBox="0 0 ${safeSize} ${safeSize}" width="${safeSize}" height="${safeSize}" aria-hidden="true">
        <circle cx="${center}" cy="${center}" r="${radius}" fill="none" stroke="var(--border)" stroke-width="1"/>
        <circle cx="${center}" cy="${center}" r="${radius * 0.5}" fill="none" stroke="var(--border)" stroke-width="0.5"/>
        <circle cx="${center}" cy="${center}" r="6" fill="var(--accent)" opacity="0.85"/>
        <text x="${center}" y="${center + radius + 12}" text-anchor="middle" font-size="9" fill="var(--text-muted)">Direção variável</text>
      </svg>
    `;
  }

  size = safeSize;
  const center = size / 2;
  const radius = size * 0.4;
  
  // Convert spherical to 2D projection
  const radAz = (azimuth - 90) * Math.PI / 180; // 0?? = right, adjust for top = 0
  const radEl = elevation * Math.PI / 180;
  
  const x = center + radius * Math.cos(radEl) * Math.cos(radAz);
  const y = center - radius * Math.cos(radEl) * Math.sin(radAz); // Y inverted
  
  // Arrow length based on elevation
  const arrowLength = radius * 0.6;
  const arrowX = center + arrowLength * Math.cos(radAz);
  const arrowY = center - arrowLength * Math.sin(radAz);
  
  return `
    <svg viewBox="0 0 ${size} ${size}" width="${size}" height="${size}" aria-hidden="true">
      <!-- Ground plane -->
      <circle cx="${center}" cy="${center}" r="${radius}" fill="none" stroke="var(--border)" stroke-width="1"/>
      <circle cx="${center}" cy="${center}" r="${radius * 0.5}" fill="none" stroke="var(--border)" stroke-width="0.5"/>
      <circle cx="${center}" cy="${center}" r="${radius * 0.25}" fill="none" stroke="var(--border)" stroke-width="0.5"/>
      
      <!-- Cardinal directions -->
      <text x="${center}" y="${center - radius - 4}" text-anchor="middle" font-size="8" fill="var(--text-muted)">N</text>
      <text x="${center}" y="${center + radius + 12}" text-anchor="middle" font-size="8" fill="var(--text-muted)">S</text>
      <text x="${center - radius - 8}" y="${center + 3}" text-anchor="end" font-size="8" fill="var(--text-muted)">O</text>
      <text x="${center + radius + 8}" y="${center + 3}" text-anchor="start" font-size="8" fill="var(--text-muted)">L</text>
      
      <!-- Light direction arrow -->
      <line x1="${center}" y1="${center}" x2="${arrowX}" y2="${arrowY}" 
            stroke="var(--accent)" stroke-width="3" marker-end="url(#arrowhead)"/>
      
      <!-- Light source position -->
      <circle cx="${x}" cy="${y}" r="8" fill="var(--accent)" opacity="0.9">
        <animate attributeName="opacity" values="0.9;1;0.9" dur="2s" repeatCount="indefinite"/>
      </circle>
      <circle cx="${x}" cy="${y}" r="12" fill="none" stroke="var(--accent)" stroke-width="1" opacity="0.5">
        <animate attributeName="r" values="12;16;12" dur="2s" repeatCount="indefinite"/>
        <animate attributeName="opacity" values="0.5;0;0.5" dur="2s" repeatCount="indefinite"/>
      </circle>
      
      <!-- Elevation indicator -->
      <line x1="${center}" y1="${center}" x2="${x}" y2="${y}" 
            stroke="var(--accent-blue)" stroke-width="1" stroke-dasharray="4,4" opacity="0.5"/>
      
      <defs>
        <marker id="arrowhead" markerWidth="10" markerHeight="7" refX="9" refY="3.5" orient="auto">
          <polygon points="0 0, 10 3.5, 0 7" fill="var(--accent)"/>
        </marker>
      </defs>
    </svg>
  `;
}

// Generate lighting reference card HTML
export function createLightingReferenceCard(preset) {
  const directionSVG = preset.direction 
    ? createLightDirectionSVG(preset.direction.azimuth, preset.direction.elevation, 100)
    : preset.setup 
      ? createStudioSetupSVG(preset.setup)
      : '';

  const colorSwatches = preset.colors.map(c => 
    `<div class="lighting-color-swatch" style="background: ${c}" title="${c}"></div>`
  ).join('');

  return `
    <article class="card lighting-preset-card" data-lighting-id="${preset.id}" data-lighting-category="${preset.category}">
      <div class="card-media" style="aspect-ratio: 1; display: flex; flex-direction: column;">
        <div style="flex: 1; display: flex; align-items: center; justify-content: center; background: var(--bg);">
          ${directionSVG}
        </div>
        <div class="lighting-color-bar" style="display: flex; height: 30px;">
          ${colorSwatches}
        </div>
      </div>
      <div class="card-body">
        <div style="display: flex; align-items: center; gap: var(--space-2); margin-bottom: var(--space-2);">
          <h3 class="card-title" style="margin: 0; font-size: var(--text-base);">${esc(preset.name)}</h3>
          <span class="badge badge-neutral">${esc(preset.category)}</span>
        </div>
        <p style="font-size: var(--text-sm); color: var(--text-secondary); margin-bottom: var(--space-3); line-height: 1.5;">${esc(preset.description)}</p>
        <div class="card-meta" style="flex-wrap: wrap;">
          ${preset.colorTemp ? `<span class="card-meta-item">${typeof preset.colorTemp === 'number' ? preset.colorTemp + 'K' : 'Mista'}</span>` : ''}
          ${preset.tags.map(t => `<span class="card-meta-item">#${esc(t)}</span>`).join('')}
        </div>
      </div>
      <div class="card-actions">
        <button class="btn btn-ghost btn-sm icon-btn" data-action="add-lighting-ref" data-preset-id="${preset.id}" aria-label="Adicionar como refer??ncia" title="Adicionar como refer??ncia">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" width="16" height="16"><line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/></svg>
        </button>
        <button class="btn btn-ghost btn-sm icon-btn" data-action="copy-lighting-colors" data-preset-id="${preset.id}" aria-label="Copiar paleta de cores" title="Copiar paleta">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" width="16" height="16"><rect x="9" y="9" width="13" height="13" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/></svg>
        </button>
        <button class="btn btn-ghost btn-sm icon-btn" data-action="view-lighting-detail" data-preset-id="${preset.id}" aria-label="Ver detalhes" title="Detalhes">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" width="16" height="16"><circle cx="12" cy="12" r="10"/><line x1="12" y1="16" x2="12" y2="12"/><line x1="12" y1="8" x2="12.01" y2="8"/></svg>
        </button>
      </div>
    </article>
  `;
}

function createStudioSetupSVG(setup) {
  const size = 100;
  const center = size / 2;
  const radius = 35;
  
  let lights = '';
  setup.forEach((light, i) => {
    const angle = (light.angle - 90) * Math.PI / 180;
    const elevation = light.elevation * Math.PI / 180;
    const r = radius * (0.7 + (light.intensity / 100) * 0.3);
    const x = center + r * Math.cos(elevation) * Math.cos(angle);
    const y = center - r * Math.cos(elevation) * Math.sin(angle);
    const lightRadius = 6 + (light.intensity / 100) * 6;
    
    lights += `
      <circle cx="${x}" cy="${y}" r="${lightRadius}" fill="${light.color}" opacity="0.8" stroke="${light.color}" stroke-width="1">
        <animate attributeName="opacity" values="0.8;1;0.8" dur="${1.5 + i * 0.3}s" repeatCount="indefinite"/>
      </circle>
      <text x="${x}" y="${y - lightRadius - 2}" text-anchor="middle" font-size="7" fill="var(--text-secondary)">${esc(light.name)}</text>
    `;
  });
  
  // Subject at center
  lights += `<circle cx="${center}" cy="${center}" r="12" fill="var(--surface)" stroke="var(--border)" stroke-width="1"/>`;
  lights += `<text x="${center}" y="${center + 3}" text-anchor="middle" font-size="8" fill="var(--text-secondary)">Sujeito</text>`;
  
  return `
    <svg viewBox="0 0 ${size} ${size}" width="${size}" height="${size}" aria-hidden="true">
      <!-- Ground circle -->
      <circle cx="${center}" cy="${center}" r="${radius}" fill="none" stroke="var(--border)" stroke-width="1" stroke-dasharray="4,4"/>
      <circle cx="${center}" cy="${center}" r="${radius * 0.6}" fill="none" stroke="var(--border)" stroke-width="0.5" stroke-dasharray="2,2"/>
      
      ${lights}
    </svg>
  `;
}

// Create lighting reference from preset
export function createLightingReference(preset) {
  const now = Date.now();
  return {
    id: `lighting-${preset.id}-${now}`,
    type: 'ref',
    created: now,
    name: `Iluminação: ${preset.name}`,
    desc: preset.description,
    category: 'iluminação',
    tags: ['iluminação', preset.category, ...preset.tags],
    fav: false,
    lightingPreset: preset.id,
    lightingCategory: preset.category,
    isLightingReference: true,
    colors: preset.colors.map(c => ({ h: c, n: c })),
    // Store preset data for later use
    lightingData: preset
  };
}

// Search lighting presets
export function searchLightingPresets(query) {
  const q = query.toLowerCase();
  return ALL_LIGHTING_PRESETS.filter(p => 
    p.name.toLowerCase().includes(q) ||
    p.description.toLowerCase().includes(q) ||
    p.category.toLowerCase().includes(q) ||
    p.tags.some(t => t.toLowerCase().includes(q)) ||
    p.colors.some(c => c.toLowerCase().includes(q))
  );
}

// Get presets by category
export function getLightingPresetsByCategory(category) {
  return LIGHTING_PRESETS[category] || [];
}

// Get all categories
export function getLightingCategories() {
  return Object.keys(LIGHTING_PRESETS).map(key => ({
    id: key,
    name: key.charAt(0).toUpperCase() + key.slice(1),
    count: LIGHTING_PRESETS[key].length
  }));
}

function esc(str) {
  return String(str ?? '').replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
}
