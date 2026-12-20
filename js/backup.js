/**
 * Backup view / import-export
 */
import { DB } from './db.js';
import { BACKUP_MAX_BYTES, BACKUP_MAX_ITEMS, splitBackup } from './backupCore.js';
import { $, esc, toast, confirm, openModal, setLoading, formatDateTime } from './ui.js';
import {
  BACKUP_SCHEMA_VERSION, restoreDeletedItem, purgeDeletedItem,
  loadItems,
  addHistory,
  serializeItemForBackup,
  validateAndNormalizeBackup
} from './store.js';

export function renderBackup({ setPageTitle } = {}) {
  if (setPageTitle) setPageTitle('Backup', 'Exportar, importar e gerenciar backups dos seus dados');
  $('#content').innerHTML = `
    <div class="section-header"><h2 class="section-title">Backup e Restauração</h2></div>
    <div class="backup-grid">
      <article class="backup-card">
        <h3><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" width="20" height="20" style="vertical-align:-4px;margin-right:8px;"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="17 8 12 3 7 8"/></svg>Exportar Tudo</h3>
        <p>Baixe um arquivo JSON com todos os seus projetos, referências, paletas, moodboards, estudos, personagens, ideias, tarefas, metas, pastas, documentos e recursos externos.</p>
        <div class="backup-actions">
          <button class="btn btn-primary" id="exportAllBtn"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" width="18" height="18"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/></svg> Exportar JSON</button>
        </div>
      </article>
      <article class="backup-card">
        <h3><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" width="20" height="20" style="vertical-align:-4px;margin-right:8px;"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="17 8 12 3 7 8"/></svg>Importar Backup</h3>
        <p>Restaure um backup anterior. <strong>Atenção:</strong> registros existentes serão preservados. Limite por arquivo: 50 MiB ou 5.000 registros. Se o backup tiver partes, importe todas.</p>
        <div class="backup-actions">
          <button class="btn btn-secondary" id="importBackupBtn"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" width="18" height="18"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/></svg> Selecionar Arquivo</button>
        </div>
      </article>
    </div>
    <div class="section-header" style="margin-top: 32px;"><h2 class="section-title">Histórico recente</h2></div>
    <div class="history-list" id="historyList"></div>
    <h2 class="section-title" style="margin-top:32px">Lixeira</h2><div id="trashList" class="history-list"></div>
  `;

  $('#exportAllBtn')?.addEventListener('click', exportAllData);
  $('#importBackupBtn')?.addEventListener('click', () => $('#fileBackupImport')?.click());
  const backupInput = $('#fileBackupImport');
  if (backupInput) backupInput.onchange = handleBackupImport;
  renderTrash().catch(err => toast(err.message, "error"));
  DB.getHistory(50)
    .then(renderHistory)
    .catch((err) => {
      console.error('Erro ao carregar histórico:', err);
      const historyList = $('#historyList');
      if (historyList) historyList.innerHTML = '<p class="muted">Não foi possível carregar o histórico.</p>';
    });
}

async function exportAllData() {
  const button = $('#exportAllBtn');
  setLoading(button, true);
  try {
    const all = await DB.getAll();
    const backup = {
      schemaVersion: BACKUP_SCHEMA_VERSION,
      app: 'atelie',
      exportedAt: new Date().toISOString(),
      items: []
    };
    for (const item of all) {
      backup.items.push(await serializeItemForBackup(item));
    }
    const stamp = new Date().toISOString().replace(/[:.]/g,'-');
    const download = (data, suffix='') => {
      const blob = new Blob([JSON.stringify(data)], {type:'application/json'});
      const url = URL.createObjectURL(blob), a = document.createElement('a');
      a.href=url; a.download=`atelie-backup-${stamp}${suffix}.json`; a.click();
      setTimeout(()=>URL.revokeObjectURL(url), 30000);
    };
    let parts;
    try { parts=splitBackup(backup); }
    catch (err) {
      // Preserve the ability to save a full archival copy even when a single record is too large.
      if (await confirm(err.message+' Deseja guardar a cópia integral mesmo assim?', {title:'Backup acima do limite',confirmText:'Guardar cópia integral'})) download(backup,'-integral');
      return;
    }
    if(parts.length===1){download(parts[0]);toast('Backup exportado com sucesso!','success');}
    else await openModal(`<p>O acervo foi separado em ${parts.length} arquivos JSON importáveis. Baixe todas as partes e guarde-as juntas. Para restaurar, importe cada parte; os vínculos originais são mantidos por ID.</p><div style="display:grid;gap:8px;margin-top:14px">${parts.map((part,i)=>`<button type="button" class="btn btn-secondary" data-backup-part="${i}">Baixar parte ${i+1} de ${parts.length} (${part.items.length} registros)</button>`).join('')}</div>`,{title:'Backup em partes',size:'md',onOpen:modal=>{
      modal.querySelectorAll('[data-backup-part]').forEach(btn=>btn.addEventListener('click',()=>{const i=Number(btn.dataset.backupPart);download(parts[i],`-parte-${i+1}-de-${parts.length}`);btn.textContent=`Baixar novamente parte ${i+1} de ${parts.length}`;}));
    }});
  } catch (e) {
    console.error('Erro ao exportar backup:', e);
    toast('Erro ao exportar: ' + (e?.message || e), 'error');
  } finally {
    setLoading(button, false);
  }
}

let importing = false;
async function handleBackupImport(e) {
  const file = e.target.files?.[0];
  e.target.value = '';
  if (!file || importing) return;

  const maxBytes = BACKUP_MAX_BYTES;
  if (file.size > maxBytes) {
    toast('Arquivo de backup muito grande (máximo 50 MB).', 'error');
    return;
  }

  importing = true;
  const origin = location.hash;
  const button = $('#importBackupBtn');
  const approved = await confirm('Importar apenas IDs novos, preservando os registros atuais?', {
    title: 'Confirmar importação',
    confirmText: 'Importar'
  });
  if (!approved) { importing = false; return; }

  setLoading(button, true);
  try {
    const text = await file.text();
    let parsed;
    try {
      parsed = JSON.parse(text);
    } catch {
      throw new Error('O arquivo não é um JSON válido.');
    }

    // Valida e normaliza ANTES de tocar no banco
    const { items: prepared, version } = validateAndNormalizeBackup(parsed, { maxItems: BACKUP_MAX_ITEMS, maxBytes });

    // Importação aditiva: nenhum registro existente é apagado.
    let added=0;
    await DB.transaction('readwrite',(store,tx)=>{
      const req=store.getAllKeys();
      req.onsuccess=()=>{
        try {const ids=new Set(req.result);for(const item of prepared){if(!ids.has(item.id)){store.add(item);ids.add(item.id);added++;}}}
        catch {tx.abort();}
      };
    });

    await loadItems();
    await addHistory('import', null, { itemName: file.name, meta: { count: prepared.length, schemaVersion: version } });

    toast(`Backup importado: ${added} item(ns) importado(s); ${prepared.length-added} preservado(s).`, 'success');
    if (location.hash === origin && $('#trashList')) renderBackup();
  } catch (err) {
    console.error('Erro ao importar backup:', err);
    toast('Erro ao importar: ' + (err?.message || err), 'error');
  } finally {
    importing = false;
    setLoading(button, false);
  }
}

function renderHistory(history) {
  const container = $('#historyList');
  if (!container) return;
  if (!history.length) {
    container.innerHTML = '<p class="muted">Nenhum histórico disponível.</p>';
    return;
  }
  container.innerHTML = history.map(h => `
    <div class="history-item">
      <div>
        <strong>${esc(h.action || 'ação')} ${h.itemType ? '(' + esc(h.itemType) + ')' : ''}</strong>
        <span style="margin-left:8px;color:var(--text-muted);font-size:12px;">${h.itemName ? esc(h.itemName) : ''}</span>
      </div>
      <span style="font-size:12px;color:var(--text-muted);">${formatDateTime(h.created)}</span>
    </div>
  `).join('');
}

async function renderTrash() {
 const container = $('#trashList');
 if (!container) return;
 const all = (await DB.getAll()).filter(i=>i.deletedAt).sort((a,b)=>b.deletedAt-a.deletedAt);
 if (!container.isConnected) return;
 container.innerHTML = all.length ? all.map(i=>`<div class="history-item trash-row"><strong>${esc(i.name || 'Sem título')}</strong><div class="trash-actions"><button class="btn btn-secondary btn-sm" data-restore="${esc(i.id)}">Restaurar</button><button class="btn btn-ghost btn-sm" data-purge="${esc(i.id)}">Excluir definitivamente</button></div></div>`).join('') : '<p class="muted">A lixeira está vazia.</p>';
 container.onclick = async e => {
 const b=e.target.closest('button'); if (!b || b.disabled) return; b.disabled=true;
 try { if(b.dataset.restore) await restoreDeletedItem(b.dataset.restore); else if(b.dataset.purge && await confirm('Excluir definitivamente? Esta ação não pode ser desfeita.', {title:'Exclusão definitiva'})) await purgeDeletedItem(b.dataset.purge); if(container.isConnected) renderBackup(); } catch(err){toast(err.message,'error');} finally{b.disabled=false;}
 };
}
