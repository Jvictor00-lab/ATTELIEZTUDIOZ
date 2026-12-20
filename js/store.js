/**
 * Shared store (items + helpers) to avoid circular imports.
 */
import { DB } from './db.js';
import { generateId } from './ui.js';

export const BACKUP_SCHEMA_VERSION = 14;
export const VALID_TYPES = ['ref', 'pal', 'proj', 'study', 'char', 'idea', 'task', 'goal', 'folder', 'file', 'resource'];

export let items = [];
export const urls = new Map();

export function clearObjectUrls() {
  for (const url of urls.values()) {
    try { URL.revokeObjectURL(url); } catch {}
  }
  urls.clear();
}

// Revoke object URLs not present in the provided blob set.
export function pruneObjectUrls(activeBlobs = new Set()) {
  for (const [blob, url] of urls.entries()) {
    if (!activeBlobs.has(blob)) {
      try { URL.revokeObjectURL(url); } catch {}
      urls.delete(blob);
    }
  }
}

export function getItems() {
  return items;
}

export function setItems(next) {
  items = Array.isArray(next) ? next : [];
}

export function byType(type) {
  return items.filter(i => i.type === type).sort((a, b) => (b.updated || b.created || 0) - (a.updated || a.created || 0));
}
export function getItem(id) { return items.find(i => i.id === id); }
export function getObjectURL(blob) {
  if (!(blob instanceof Blob)) return '';
  if (!urls.has(blob)) urls.set(blob, URL.createObjectURL(blob));
  return urls.get(blob);
}
export function revokeURL(blob) {
  const u = urls.get(blob);
  if (u) { URL.revokeObjectURL(u); urls.delete(blob); }
}
export function makeItem(type, data = {}) {
  const now = Date.now();
  return {
    id: generateId(),
    type,
    created: now,
    updated: now,
    name: '',
    desc: '',
    category: '',
    tags: [],
    fav: false,
    ...data
  };
}

function snapshotItem(item) {
  // clone without blobs for history (store blob refs metadata only)
  const copy = JSON.parse(JSON.stringify(item, (k, v) => {
    if (v instanceof Blob) return { __blob: true, type: v.type || '', size: v.size || 0, name: v.name || '' };
    return v;
  }));
  return copy;
}

export async function addHistory(action, item, meta = {}) {
  try {
    const entry = {
      id: generateId(),
      action, // create|update|delete|restore|backup|import
      itemId: item?.id || meta.itemId || null,
      itemType: item?.type || meta.itemType || null,
      itemName: item?.name || meta.itemName || '',
      created: Date.now(),
      meta,
      snapshot: item ? snapshotItem(item) : null
    };
    await DB.addHistory(entry);
  } catch (e) {
    console.warn('History write failed', e);
  }
}

export async function saveItem(item, opts = {}) {
  const prev = getItem(item.id);
  item.updated = Date.now();
  if (!item.created) item.created = item.updated;
  // normalize tags/colors
  if (Array.isArray(item.tags)) item.tags = [...new Set(item.tags.filter(Boolean).map(t => String(t).trim()))];
  await DB.put(item);
  const idx = items.findIndex(i => i.id === item.id);
  if (idx >= 0) items[idx] = item;
  else items.push(item);
  if (!opts.silentHistory) {
    await addHistory(prev ? 'update' : 'create', item, opts.historyMeta || {});
  }
  return item;
}

export async function deleteItem(id, opts = {}) {
  const prev = getItem(id);
  if (!prev) return;
  await DB.put({ ...prev, deletedAt: Date.now() });
  const next = items.filter(i => i.id !== id);
  setItems(next);
  if (prev && !opts.silentHistory) await addHistory('delete', prev);
}

export function isValidUrl(value) {
  if (!value || typeof value !== 'string') return false;
  try {
    const u = new URL(value);
    return u.protocol === 'http:' || u.protocol === 'https:';
  } catch {
    return false;
  }
}

function asString(value, max = 2000) {
  return typeof value === 'string' ? value.slice(0, max) : '';
}

function asOptionalString(value, max = 2000) {
  return typeof value === 'string' ? value.slice(0, max) : '';
}

function asStringArray(value, maxItems = 50, maxLen = 60) {
  if (!Array.isArray(value)) return [];
  return value
    .filter(v => typeof v === 'string' || typeof v === 'number')
    .map(v => String(v).trim().slice(0, maxLen))
    .filter(Boolean)
    .slice(0, maxItems);
}

function asNumber(value, fallback = null) {
  return typeof value === 'number' && Number.isFinite(value) ? value : fallback;
}

function normalizeColorEntry(c, idx) {
  if (!c || typeof c !== 'object') return null;
  const h = asString(c.h || c.hex || '', 30).trim();
  if (!h) return null;
  const validRoles = ['base', 'destaque', 'sombra', 'luz', 'neutro', 'acento'];
  const role = validRoles.includes(c.role) ? c.role : '';
  return {
    h,
    n: asString(c.n || c.name || `Cor ${idx + 1}`, 60),
    role,
    locked: Boolean(c.locked)
  };
}

function normalizeBoardElement(el) {
  if (!el || typeof el !== 'object') return null;
  const type = asString(el.type, 20);
  if (!['image', 'color', 'text'].includes(type)) return null;
  const out = {
    id: asString(el.id, 100) || generateId(),
    type,
    x: asNumber(el.x, 0),
    y: asNumber(el.y, 0),
    w: asNumber(el.w, 120),
    h: asNumber(el.h, 120),
    zIndex: asNumber(el.zIndex, asNumber(el.z, 0)),
    locked: el.locked === true,
    hidden: el.hidden === true,
    groupId: asString(el.groupId, 100) || undefined,
    name: asString(el.name, 200)
  };
  if (type === 'image') {
    out.refId = asString(el.refId || el.value, 120);
    if (typeof el.value === 'string' && /^data:image\//.test(el.value)) out.value = el.value;
    if (el.blob instanceof Blob) out.blob = el.blob;
  } else if (type === 'color') {
    out.value = asString(el.value, 40) || '#8b7cf6';
  } else if (type === 'text') {
    out.value = asString(el.value, 5000);
  }
  return out;
}

function normalizeBoard(board, idx) {
  if (!board || typeof board !== 'object') return null;
  const elements = Array.isArray(board.elements)
    ? board.elements.map((el,i)=>normalizeBoardElement({...el,zIndex:el?.zIndex ?? el?.z ?? i})).filter(Boolean).slice(0, 1000)
    : [];
  return {
    id: asString(board.id, 100) || generateId(),
    name: asString(board.name, 120) || `Painel ${idx + 1}`,
    ...(board.settings && typeof board.settings === 'object' ? {settings:{width:Math.max(320,Math.min(4096,asNumber(board.settings.width,1600))),height:Math.max(240,Math.min(4096,asNumber(board.settings.height,1000))),grid:board.settings.grid!==false,snap:board.settings.snap===true,guides:board.settings.guides===true,background:/^#[0-9a-f]{6}$/i.test(board.settings.background)?board.settings.background:'#101217'}} : {}),
    elements
  };
}

export function normalizeImportedItem(raw) {
  // revive blobs from backup format
  if (!raw || typeof raw !== 'object') return null;
  const item = { ...raw };
  const reviveBlob = (v) => {
    if (!v) return v;
    if (v instanceof Blob) return v;
    if (typeof v === 'object' && v.__blobData && typeof v.__blobData === 'string') {
      // dataURL
      try {
        const [meta, b64, ...extra] = v.__blobData.split(',');
        if (extra.length || !/^data:[^,]*;base64$/i.test(meta) || typeof b64 !== 'string') throw Error('Dados inválidos');
        const mime = (meta.match(/data:(.*?);base64/) || [,'application/octet-stream'])[1];
        const bin = atob(b64);
        const bytes = new Uint8Array(bin.length);
        for (let i=0;i<bin.length;i++) bytes[i]=bin.charCodeAt(i);
        if (Number.isFinite(v.size) && v.size !== bytes.length) throw Error('Tamanho de imagem incompatível');
        return new Blob([bytes], { type: v.type || mime });
      } catch { throw new Error('Backup contém um arquivo de imagem inválido.'); }
    }
    return v;
  };
  if (item.blob && typeof item.blob === 'object' && item.blob.__blobData) item.blob = reviveBlob(item.blob);
  if (item.thumb && typeof item.thumb === 'object' && item.thumb.__blobData) item.thumb = reviveBlob(item.thumb);
  if (item.cover && typeof item.cover === 'object' && item.cover.__blobData) item.cover = reviveBlob(item.cover);
  if (Array.isArray(item.boards)) {
    item.boards = item.boards.map(b => ({
      ...b,
      elements: Array.isArray(b.elements) ? b.elements.map(el => {
        if (el && el.blob && typeof el.blob === 'object' && el.blob.__blobData) {
          return { ...el, blob: reviveBlob(el.blob) };
        }
        return el;
      }) : []
    }));
  }
  // Migrate old link fields
  if (Array.isArray(item.refs) && item.refs.length > 0) {
    item.refIds = [...new Set([...(item.refIds || []), ...item.refs])];
    delete item.refs;
  }
  if (Array.isArray(item.pals) && item.pals.length > 0) {
    item.paletteIds = [...new Set([...(item.paletteIds || []), ...item.pals])];
    delete item.pals;
  }
  if (!item.id) item.id = generateId();
  if (!item.created) item.created = Date.now();
  if (!item.updated) item.updated = item.created;
  if (!Array.isArray(item.tags)) item.tags = [];
  return item;
}

export function validateAndNormalizeBackup(rawBackup, { maxItems = 5000, maxBytes = 50 * 1024 * 1024 } = {}) {
  if (!rawBackup || typeof rawBackup !== 'object') {
    throw new Error('Arquivo de backup inválido: JSON raiz deve ser um objeto.');
  }
  if (!Array.isArray(rawBackup.items)) {
    throw new Error('Arquivo de backup inválido: campo "items" deve ser um array.');
  }
  if (rawBackup.items.length > maxItems) {
    throw new Error(`Backup muito grande: ${rawBackup.items.length} itens (máximo ${maxItems}).`);
  }

  const approxSize = new TextEncoder().encode(JSON.stringify(rawBackup)).byteLength;
  if (approxSize > maxBytes) {
    throw new Error(`Arquivo de backup muito grande para importar com segurança (aprox. ${Math.round(approxSize / 1024 / 1024)} MB).`);
  }

  const version = asNumber(rawBackup.schemaVersion ?? rawBackup.version, 1);
  if (!Number.isInteger(version) || version < 1 || version > BACKUP_SCHEMA_VERSION) throw new Error("Versão de backup não suportada.");
  const seenIds = new Set();
  const prepared = [];

  for (let index = 0; index < rawBackup.items.length; index++) {
    const raw = rawBackup.items[index];
    if (!raw || typeof raw !== 'object') {
      throw new Error(`Item ${index + 1} inválido: esperado objeto.`);
    }
    const revived = normalizeImportedItem(raw);
    if (!revived || typeof revived !== 'object') {
      throw new Error(`Item ${index + 1} inválido: não foi possível normalizar.`);
    }
    const type = asString(revived.type, 20);
    if (!VALID_TYPES.includes(type)) {
      throw new Error(`Item ${index + 1} inválido: tipo "${type || '(vazio)'}" não suportado.`);
    }

    let id = asString(revived.id, 120) || generateId();
    if (seenIds.has(id)) throw new Error("IDs duplicados no backup.");
    seenIds.add(id);

    const created = asNumber(revived.created, Date.now()) || Date.now();
    const updated = asNumber(revived.updated, created) || created;
    const normalized = {
      id,
      type,
      created,
      updated,
      name: asString(revived.name, 200),
      desc: asOptionalString(revived.desc, 5000),
      category: asString(revived.category, 120),
      tags: asStringArray(revived.tags, 50, 40),
      fav: Boolean(revived.fav)
    };

    if (['folder','file','ref','study'].includes(type)) {
      normalized.folderId = asString(revived.folderId,120);
      if (type === 'folder') normalized.coverRefId = asString(revived.coverRefId,120);
      else {
        normalized.fileName = asOptionalString(revived.fileName,255);
        for (const key of ['fileProjectIds','fileCharacterIds']) normalized[key] = [...new Set(asStringArray(revived[key],500,120))];
        if (type === 'file') {
          if (!(revived.blob instanceof Blob) || !revived.blob.size || revived.blob.size > 25*1024*1024) throw new Error('Documento inválido no backup.');
          normalized.blob = revived.blob;
        }
      }
    }
    if (type === 'ref' || type === 'study') {
      if (Array.isArray(revived.collections)) normalized.collections = [...new Set(asStringArray(revived.collections, 50, 80))];
    }
    if (type === 'ref') {
      if (revived.blob instanceof Blob) normalized.blob = revived.blob;
      if (revived.thumb instanceof Blob) normalized.thumb = revived.thumb;
      if (typeof revived.url === 'string' && revived.url.trim()) {
        if (!isValidUrl(revived.url.trim())) {
          throw new Error(`Item ${index + 1} inválido: URL de referência não permitida.`);
        }
        normalized.url = revived.url.trim();
      }
      // Preserve lighting reference fields (validated with size limits)
      if (Array.isArray(revived.colors)) {
        const colors = revived.colors.map(normalizeColorEntry).filter(Boolean).slice(0, 50);
        if (colors.length) normalized.colors = colors;
      }
      if (typeof revived.lightingPreset === 'string' && revived.lightingPreset.length <= 100) {
        normalized.lightingPreset = revived.lightingPreset;
      }
      if (typeof revived.lightingCategory === 'string' && revived.lightingCategory.length <= 60) {
        normalized.lightingCategory = revived.lightingCategory;
      }
      if (revived.lightingData && typeof revived.lightingData === 'object') {
        // Store minimal preset data for reconstruction
        const ld = revived.lightingData;
        normalized.lightingData = {
          id: asString(ld.id, 60),
          name: asString(ld.name, 120),
          category: asString(ld.category, 60),
          description: asOptionalString(ld.description, 2000),
          colorTemp: typeof ld.colorTemp === 'number' ? ld.colorTemp : (typeof ld.colorTemp === 'string' ? ld.colorTemp : undefined),
          direction: ld.direction && typeof ld.direction === 'object' ? {
            azimuth: typeof ld.direction.azimuth === 'number' ? ld.direction.azimuth : undefined,
            elevation: typeof ld.direction.elevation === 'number' ? ld.direction.elevation : undefined
          } : undefined,
          colors: Array.isArray(ld.colors) ? ld.colors.map(c => asString(c, 30)).filter(Boolean).slice(0, 20) : undefined,
          tags: Array.isArray(ld.tags) ? ld.tags.map(t => asString(t, 40)).filter(Boolean).slice(0, 20) : undefined,
          setup: Array.isArray(ld.setup) ? ld.setup.map(s => ({
            name: asString(s?.name, 60),
            intensity: typeof s?.intensity === 'number' ? s.intensity : undefined,
            angle: typeof s?.angle === 'number' ? s.angle : undefined,
            elevation: typeof s?.elevation === 'number' ? s.elevation : undefined,
            color: asString(s?.color, 30)
          })).filter(Boolean).slice(0, 5) : undefined
        };
      }
    } else if (type === 'pal') {
      const colors = Array.isArray(revived.colors) ? revived.colors.map(normalizeColorEntry).filter(Boolean).slice(0, 200) : [];
      normalized.colors = colors;
      if (revived.lab === true) normalized.lab = true;
      const validSources = ['manual', 'color-lab', 'extract', 'lighting', 'import', 'palette-studio', 'artist-assistant'];
      if (validSources.includes(revived.source)) {
        normalized.source = revived.source;
      }
    } else if (type === 'proj') {
      normalized.status = asString(revived.status, 60) || 'Ideia';
      normalized.notes = asOptionalString(revived.notes, 10000);
      if (revived.cover instanceof Blob) normalized.cover = revived.cover;
      normalized.refIds = [...new Set([...asStringArray(revived.refIds, 500, 120), ...asStringArray(revived.refs, 500, 120)])].slice(0, 500);
      normalized.paletteIds = [...new Set([...asStringArray(revived.paletteIds, 500, 120), ...asStringArray(revived.pals, 500, 120)])].slice(0, 500);
      normalized.lightingRefIds = [...new Set([...asStringArray(revived.lightingRefIds, 500, 120), ...asStringArray(revived.lightingRefs, 500, 120)])].slice(0, 500);
      normalized.studyIds = [...new Set(asStringArray(revived.studyIds, 500, 120))];
      if (Array.isArray(revived.tasks)) {
        const taskIds = new Set();
        normalized.tasks = revived.tasks.slice(0, 500).flatMap(t => {
          if (!t || typeof t !== 'object') return [];
          const title = asString(t.title, 200).trim();
          if (!title) return [];
          let id = asString(t.id, 120) || generateId();
          if (taskIds.has(id)) id = generateId();
          taskIds.add(id);
          const rawDate = asString(t.dueDate, 10);
          const dueDate = /^\d{4}-\d{2}-\d{2}$/.test(rawDate) && Number.isFinite(Date.parse(rawDate+'T00:00:00Z')) && new Date(rawDate+'T00:00:00Z').toISOString().slice(0,10) === rawDate ? rawDate : '';
          return [{id, title, done: t.done === true, inProgress: t.done !== true && t.inProgress === true, desc: asOptionalString(t.desc,5000), priority: ['Baixa','Normal','Alta'].includes(t.priority) ? t.priority : 'Normal', dueDate, created: asNumber(t.created, created)}];
        });
      }
      const boards = Array.isArray(revived.boards) ? revived.boards.map(normalizeBoard).filter(Boolean).slice(0, 100) : [];
      normalized.boards = boards.length ? boards : [{ id: generateId(), name: 'Principal', elements: [] }];
    } else if (type === 'task') {
      normalized.done = revived.done === true;
      normalized.inProgress = !normalized.done && revived.inProgress === true;
      normalized.priority = ['Baixa','Normal','Alta'].includes(revived.priority) ? revived.priority : 'Normal';
      const d = asString(revived.dueDate,10);
      normalized.dueDate = /^\d{4}-\d{2}-\d{2}$/.test(d) && Number.isFinite(Date.parse(d+'T00:00:00Z')) && new Date(d+'T00:00:00Z').toISOString().slice(0,10)===d ? d : '';
    } else if (type === 'goal') {
      normalized.period = revived.period === 'month' ? 'month' : 'week';
      const d = asString(revived.periodStart,10);
      normalized.periodStart = /^\d{4}-\d{2}-\d{2}$/.test(d) && Number.isFinite(Date.parse(d+'T00:00:00Z')) && new Date(d+'T00:00:00Z').toISOString().slice(0,10)===d ? d : new Date().toISOString().slice(0,10);
      normalized.target = Math.max(1,Math.min(100000,Math.trunc(asNumber(revived.target,1))));
      normalized.progress = Math.max(0,Math.min(100000,Math.trunc(asNumber(revived.progress,0))));
      normalized.unit = asString(revived.unit,60) || 'itens';
    } else if (type === 'resource') {
      const url = asString(revived.url,4000).trim();
      if (!isValidUrl(url) || new URL(url).username || new URL(url).password || String(revived.url).length>4000) throw new Error('URL de recurso inválida no backup.');
      normalized.url = new URL(url).href;
      normalized.creator = asString(revived.creator,200);
      normalized.resourceKind = ['Artista','Tutorial','Curso','Site de referência','Material de estudo','Outro'].includes(revived.resourceKind) ? revived.resourceKind : 'Outro';
      normalized.status = ['Para consultar','Em estudo','Consultado'].includes(revived.status) ? revived.status : 'Para consultar';
      normalized.pinned = revived.pinned === true;
      for (const key of ['projectIds','characterIds']) normalized[key] = [...new Set(asStringArray(revived[key],500,120))];
    } else if (type === 'idea') {
      normalized.body = asOptionalString(revived.body,30000);
      normalized.pinned = revived.pinned === true;
      normalized.status = ['Rascunho','Em desenvolvimento','Concluída'].includes(revived.status) ? revived.status : 'Rascunho';
      for (const key of ['projectIds','characterIds','materialIds']) normalized[key] = [...new Set(asStringArray(revived[key],500,120))];
    } else if (type === 'char') {
      normalized.status = ['Conceito','Em desenvolvimento','Definido','Arquivado'].includes(revived.status) ? revived.status : 'Conceito';
      for (const key of ['alias','role','universe']) normalized[key] = asOptionalString(revived[key],200);
      for (const key of ['appearance','personality','story','costume','expressions','notes']) normalized[key] = asOptionalString(revived[key],10000);
      for (const key of ['refIds','studyIds','paletteIds','projectIds']) normalized[key] = [...new Set(asStringArray(revived[key],500,120))];
      if (revived.cover instanceof Blob && ['image/png','image/jpeg','image/webp','image/gif','image/avif'].includes(revived.cover.type)) normalized.cover = revived.cover;
    } else if (type === 'study') {
      normalized.category = asString(revived.category, 120) || 'Geral';
      normalized.status = asString(revived.status, 60) || 'Não iniciado';
      normalized.notes = asOptionalString(revived.notes, 10000);
      normalized.refIds = [...new Set([...asStringArray(revived.refIds, 500, 120), ...asStringArray(revived.refs, 500, 120)])].slice(0, 500);
      // Studies can have their own reference image; preserve it when restoring backups.
      if (revived.blob instanceof Blob) normalized.blob = revived.blob;
      if (revived.thumb instanceof Blob) normalized.thumb = revived.thumb;
      if (revived.cover instanceof Blob) normalized.cover = revived.cover;
      if (typeof revived.coverColor === 'string' && /^#[0-9a-f]{6}$/i.test(revived.coverColor)) {
        normalized.coverColor = revived.coverColor;
      }
      if (typeof revived.visualSvg === 'string' && revived.visualSvg.length <= 100000) {
        normalized.visualSvg = revived.visualSvg;
      }
    }

    if (Number.isFinite(revived.deletedAt) && revived.deletedAt > 0) normalized.deletedAt = revived.deletedAt;
    prepared.push(normalized);
  }

  return { version, items: prepared };
}

export async function migrateLabPalettesFromLocalStorage() {
  const key = 'atelie_lab_palettes';
  let raw;
  try {
    raw = localStorage.getItem(key);
  } catch {
    return { migrated: 0, removed: false };
  }
  if (!raw) return { migrated: 0, removed: false };

  let parsed;
  try {
    parsed = JSON.parse(raw);
  } catch {
    // malformed legacy data: keep nothing but don't crash app
    // Preservar armazenamento legado.
    return { migrated: 0, removed: false, invalid: true };
  }
  if (!Array.isArray(parsed) || parsed.length === 0) {
    // Preservar armazenamento legado.
    return { migrated: 0, removed: false };
  }

  let migrated = 0;
  for (const p of parsed) {
    if (!p || typeof p !== 'object') continue;
    const name = asString(p.name, 200) || 'Paleta do Laboratório';
    const colors = Array.isArray(p.colors) ? p.colors.map(normalizeColorEntry).filter(Boolean).slice(0, 200) : [];
    if (!colors.length) continue;
    const item = makeItem('pal', {
      id: asString(p.id, 120) || generateId(),
      name,
      colors,
      tags: ['laboratório'],
      lab: true,
      source: 'color-lab',
      created: asNumber(p.created, Date.now()) || Date.now(),
      updated: asNumber(p.updated, Date.now()) || Date.now()
    });
    // avoid duplicates by id
    if (!await DB.get(item.id)) {
      await saveItem(item, { silentHistory: true });
      migrated++;
    }
  }

  // Preservar armazenamento legado.
  return { migrated, removed: false };
}

export function getProjects() { return byType('proj'); }
export function getRefs() { return byType('ref'); }
export function getPals() { return byType('pal'); }

// Create a thumbnail Blob from an image File/Blob.
// Returns null on failure (caller should fallback to original).
export async function createThumbnailBlob(source, { maxSide = 480, quality = 0.82, mime = 'image/jpeg' } = {}) {
  if (!source || !(source instanceof Blob)) return null;
  if (typeof document === 'undefined' || typeof URL === 'undefined') return null;

  const objectUrl = URL.createObjectURL(source);
  try {
    const img = await new Promise((resolve, reject) => {
      const image = new Image();
      image.onload = () => resolve(image);
      image.onerror = () => reject(new Error('Falha ao carregar imagem para miniatura'));
      image.src = objectUrl;
    });

    const w = img.naturalWidth || img.width || 0;
    const h = img.naturalHeight || img.height || 0;
    if (!w || !h) return null;

    const scale = Math.min(1, maxSide / Math.max(w, h));
    const tw = Math.max(1, Math.round(w * scale));
    const th = Math.max(1, Math.round(h * scale));

    // If already small, skip generating a larger/extra blob
    if (scale === 1 && source.size && source.size < 300 * 1024) return null;

    const canvas = document.createElement('canvas');
    canvas.width = tw;
    canvas.height = th;
    const ctx = canvas.getContext('2d');
    if (!ctx) return null;
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, tw, th);
    ctx.drawImage(img, 0, 0, tw, th);

    const blob = await new Promise((resolve) => canvas.toBlob(resolve, mime, quality));
    if (!blob) return null;
    // Only keep thumbnail if it is actually smaller/helpful
    if (source.size && blob.size >= source.size * 0.95) return null;
    return blob;
  } catch {
    return null;
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

const _thumbJobs = new Set();
export function ensureThumbnail(item) {
  if (!item || item.type !== 'ref' || !item.blob || item.thumb || _thumbJobs.has(item.id)) return;
  _thumbJobs.add(item.id);
  (async () => {
    try {
      const fresh = getItem(item.id);
      if (!fresh || !fresh.blob || fresh.thumb) return;
      const thumb = await createThumbnailBlob(fresh.blob);
      if (!thumb) return;
      const latest = getItem(item.id);
      if (!latest || latest.thumb) return;
      latest.thumb = thumb;
      await saveItem(latest, { silentHistory: true });
    } catch (err) {
      console.warn('Falha ao gerar miniatura:', err);
    } finally {
      _thumbJobs.delete(item.id);
    }
  })();
}

function migrateProjectLinks(item) {
  // Migrate old 'refs' and 'pals' arrays to 'refIds' and 'paletteIds'
  let changed = false;
  if (Array.isArray(item.refs) && item.refs.length > 0) {
    item.refIds = [...new Set([...(item.refIds || []), ...item.refs])];
    delete item.refs;
    changed = true;
  }
  if (Array.isArray(item.pals) && item.pals.length > 0) {
    item.paletteIds = [...new Set([...(item.paletteIds || []), ...item.pals])];
    delete item.pals;
    changed = true;
  }
  // Migrate old lighting references if stored in a different field
  if (Array.isArray(item.lightingRefs) && item.lightingRefs.length > 0) {
    item.lightingRefIds = [...new Set([...(item.lightingRefIds || []), ...item.lightingRefs])];
    delete item.lightingRefs;
    changed = true;
  }
  return changed;
}

export async function loadItems() {
  const all = await DB.getAll();
  let migratedCount = 0;
  const migrated = Array.isArray(all) ? all : [];
  for (const item of migrated) {
    if (item.type === 'proj' && migrateProjectLinks(item)) {
      try { await DB.put(item); migratedCount++; }
      catch (err) { console.warn('Migração de vínculos não persistida:', err); }
    }
  }
  setItems(migrated.filter(item => !item.deletedAt));
  if (migratedCount > 0) {
    console.log(`[Store] Migrated ${migratedCount} project(s) from refs/pals to refIds/paletteIds`);
  }
  return items;
}


export async function blobToDataURL(blob) {
  if (!blob || !(blob instanceof Blob)) return null;
  return await new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = () => reject(reader.error || new Error('Falha ao ler blob'));
    reader.readAsDataURL(blob);
  });
}

export async function serializeItemForBackup(item) {
  const out = { ...item };
  if (item.blob instanceof Blob) {
    out.blob = { __blobData: await blobToDataURL(item.blob), type: item.blob.type, size: item.blob.size, name: item.blob.name || '' };
  }
  if (item.thumb instanceof Blob) {
    out.thumb = { __blobData: await blobToDataURL(item.thumb), type: item.thumb.type, size: item.thumb.size, name: item.thumb.name || '' };
  }
  if (item.cover instanceof Blob) {
    out.cover = { __blobData: await blobToDataURL(item.cover), type: item.cover.type, size: item.cover.size, name: item.cover.name || '' };
  }
  if (Array.isArray(item.boards)) {
    out.boards = [];
    for (const b of item.boards) {
      const nb = { ...b, elements: [] };
      for (const el of (b.elements || [])) {
        const nel = { ...el };
        if (el.blob instanceof Blob) {
          nel.blob = { __blobData: await blobToDataURL(el.blob), type: el.blob.type, size: el.blob.size, name: el.blob.name || '' };
        }
        nb.elements.push(nel);
      }
      out.boards.push(nb);
    }
  }
  return out;
}

export async function restoreDeletedItem(id) {
 const item = await DB.get(id);
 if (!item?.deletedAt) return;
 delete item.deletedAt;
 await saveItem(item, {silentHistory:true});
 await addHistory('restore', item);
}
export async function purgeDeletedItem(id) {
 const item = await DB.get(id);
 if (!item?.deletedAt) return;
 await DB.delete(id);
 await addHistory('purge', item);
}
