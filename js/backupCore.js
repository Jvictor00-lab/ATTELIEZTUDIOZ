/** Local backup parts: each file is independently importable with existing v13 format. */
export const BACKUP_MAX_BYTES = 50 * 1024 * 1024;
export const BACKUP_MAX_ITEMS = 5000;
const encoder = new TextEncoder();
export const jsonBytes = value => encoder.encode(JSON.stringify(value)).byteLength;
export function splitBackup(backup, {maxBytes=BACKUP_MAX_BYTES,maxItems=BACKUP_MAX_ITEMS}={}) {
  if (!backup || !Array.isArray(backup.items) || !Number.isSafeInteger(maxBytes) || !Number.isSafeInteger(maxItems) || maxItems<1) throw Error('Backup ou limites inválidos.');
  const base={...backup,items:[]};
  // The compact JSON envelope and separators are counted exactly in UTF-8.
  const overhead=jsonBytes(base);
  if(overhead>maxBytes) throw Error('Cabeçalho do backup excede o limite.');
  const parts=[]; let group=[],bytes=overhead;
  for(const item of backup.items){
    const size=jsonBytes(item);
    if(overhead+size>maxBytes) throw Error(`Um registro excede o limite de importação: ${String(item.name||item.id||'Sem nome').slice(0,200)}. O backup integral ainda pode ser guardado, mas não será importável nesta versão.`);
    if(group.length>=maxItems || bytes+size+(group.length?1:0)>maxBytes){parts.push({...base,items:group});group=[];bytes=overhead;}
    bytes+=size+(group.length?1:0);group.push(item);
  }
  parts.push({...base,items:group});return parts;
}
