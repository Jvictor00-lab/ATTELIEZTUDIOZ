/** Atellie ZtudioZ 4.4 — palette studio. Local-only, no DB schema changes. */
import { openModal, esc, toast, copyToClipboard, validateImageFile } from './ui.js';
import { parseColor, hexToRgb, rgbToHex, rgbToHsl, hslToHex, getContrastRatio, getTextColor, getColorFormats } from './colors.js';
import { getPals, getRefs, getItem, makeItem, saveItem } from './store.js';

const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
const wrap = h => ((h % 360) + 360) % 360;
const roles = { '':'Sem função', base:'Base', destaque:'Destaque', sombra:'Sombra', luz:'Luz', neutro:'Neutro', acento:'Acento' };
export const HARMONIES = { analogous:'Análoga', complementary:'Complementar', split:'Complementar dividida', triadic:'Triádica', tetradic:'Tetrádica', monochrome:'Monocromática', shades:'Tons e sombras', neutral:'Neutros coloridos' };
export function generatePalette(base, mode='analogous', count=5, saturation=100, lightness=0) {
  const hex = parseColor(String(base));
  if (!hex) throw new Error('Cor base inválida.');
  const [h,s,l] = rgbToHsl(...hexToRgb(hex));
  const n = clamp(Math.round(Number(count) || 5),2,12);
  const offsets = { analogous:[0,-30,30,-60,60,-90,90], complementary:[0,180], split:[0,150,210], triadic:[0,120,240], tetradic:[0,90,180,270], monochrome:[0], shades:[0], neutral:[0,-25,25,180] }[mode] || [0];
  return Array.from({length:n},(_,i)=>{
    const variation = i===0?0: (i%2?1:-1)*Math.ceil(i/2)*10;
    const cycle = Math.floor(i/offsets.length);
    let sat = s*clamp(Number(saturation)||0,0,150)/100;
    let light = l + clamp(Number(lightness)||0,-35,35);
    if (mode==='monochrome') light += variation;
    else if (mode==='shades') light = 8 + (84*i/(n-1)) + clamp(Number(lightness)||0,-35,35);
    else if (mode==='neutral') { sat *= .28; light += variation; }
    else if (cycle) light += (cycle%2?1:-1)*Math.ceil(cycle/2)*13;
    if(i===0 && mode!=='shades' && mode!=='neutral' && Number(saturation)===100 && Number(lightness)===0) return hex;
    return hslToHex(wrap(h+offsets[i%offsets.length]),clamp(sat,0,100),clamp(light,2,98));
  });
}

// Equal influence per image, true RGB means per bucket, transparent pixels ignored.
export function quantizeSamples(samples, count=6, strategy='balanced') {
  const buckets = new Map();
  for (const data of samples) {
    let total=0; const local=new Map();
    for(let i=0;i<data.length;i+=4) {
      if(data[i+3]<128) continue;
      const r=data[i],g=data[i+1],b=data[i+2],key=(r>>4)*256+(g>>4)*16+(b>>4);
      const e=local.get(key)||{r:0,g:0,b:0,n:0}; e.r+=r;e.g+=g;e.b+=b;e.n++;total++;local.set(key,e);
    }
    if(!total) continue;
    for(const [k,v] of local) { const e=buckets.get(k)||{r:0,g:0,b:0,w:0};e.r+=v.r/total;e.g+=v.g/total;e.b+=v.b/total;e.w+=v.n/total;buckets.set(k,e); }
  }
  const candidates=[...buckets.values()].map(e=>{const rgb=[e.r/e.w,e.g/e.w,e.b/e.w];const [,s]=rgbToHsl(...rgb);return {rgb,hex:rgbToHex(...rgb),score:e.w*(strategy==='vibrant'?.35+s/65:1)};}).sort((a,b)=>b.score-a.score);
  const picked=[]; const target=clamp(Number(count)||6,2,12);
  for(const threshold of [strategy==='dominant'?0:strategy==='balanced'?55:35,24,0]) {
    for(const c of candidates) {if(picked.length>=target)break;if(picked.some(p=>p.hex===c.hex||Math.hypot(...p.rgb.map((x,i)=>x-c.rgb[i]))<threshold))continue;picked.push(c);}
  }
  return picked.map(c=>c.hex);
}
async function sampleImage(blob) {
  const url=URL.createObjectURL(blob);
  try {
    const img=new Image(); await new Promise((resolve,reject)=>{const timer=setTimeout(()=>reject(new Error('Tempo limite ao abrir imagem.')),10000);img.onload=()=>{clearTimeout(timer);resolve();};img.onerror=()=>{clearTimeout(timer);reject(new Error('Imagem não pôde ser lida.'));};img.src=url;});
    const canvas=document.createElement('canvas'); const scale=Math.min(1,180/Math.max(img.naturalWidth,img.naturalHeight));canvas.width=Math.max(1,Math.round(img.naturalWidth*scale));canvas.height=Math.max(1,Math.round(img.naturalHeight*scale));const ctx=canvas.getContext('2d',{willReadFrequently:true});ctx.drawImage(img,0,0,canvas.width,canvas.height);return ctx.getImageData(0,0,canvas.width,canvas.height).data;
  } finally { URL.revokeObjectURL(url); }
}
export function paletteText(colors, format, name='Paleta') {
  const list=colors.map(c=>({h:parseColor(c.h),n:String(c.n||''),role:roles[c.role]?c.role:'',locked:!!c.locked})).filter(c=>c.h);
  if(format==='css') return ':root {\n'+list.map((c,i)=>`  --cor-${i+1}: ${c.h};`).join('\n')+'\n}\n';
  if(format==='json') return JSON.stringify({name,colors:list},null,2)+'\n';
  if(format==='rgb'||format==='hsl') return list.map(c=>getColorFormats(c.h)[format]).join('\n')+'\n';
  if(format==='svg') return `<svg xmlns="http://www.w3.org/2000/svg" width="${list.length*140}" height="150" viewBox="0 0 ${list.length*140} 150"><title>${esc(name)}</title>${list.map((c,i)=>`<rect x="${i*140}" width="140" height="150" fill="${c.h}"/><text x="${i*140+70}" y="128" text-anchor="middle" font-family="sans-serif" font-size="14" fill="${getTextColor(c.h)}">${c.h}</text>`).join('')}</svg>`;
  return list.map(c=>c.h).join('\n')+'\n';
}
function download(blob,name) {const url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download=name;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),30000);}
const entry=(h,i)=>({h,n:`Cor ${i+1}`,role:i===0?'base':'',locked:false});
const cleanColors=colors=>(colors||[]).map((c,i)=>({...entry(parseColor(String(c.h||'')),i),n:String(c.n||`Cor ${i+1}`).slice(0,60),role:roles[c.role]?c.role:'',locked:!!c.locked})).filter(c=>c.h).slice(0,200);

export async function openPaletteStudio(initial=null,{onSaved}={}) {
  let colors=cleanColors(initial?.colors);let base=colors[0]?.h||'#8B7CF6';
  if(!colors.length)colors=generatePalette(base).map(entry);
  let busy=false, closed=false, foreground=0, background=Math.min(1,colors.length-1);
  const btn=(action,label,extra='')=>`<button type="button" class="btn btn-secondary btn-sm" data-ps="${action}" ${extra}>${label}</button>`;
  const html=`<div class="ps44" id="paletteStudio44">
    <div class="ps44-heading"><div><span class="ps44-kicker">ATELLIE ZTUDIOZ / FERRAMENTAS DE COR</span><h3>Estúdio de paletas</h3><p>Explore harmonias, extraia cores e refine cada combinação sem alterar suas paletas originais.</p></div><span class="badge badge-neutral">4.4</span></div>
    <section class="ps44-panel"><h4>01 · Gerar combinação</h4><div class="ps44-controls">
      <label>Cor base <span class="ps44-inline"><input id="psBasePicker" type="color" value="${base}"><input class="form-input" id="psBase" maxlength="7" value="${base}" spellcheck="false"></span></label>
      <label>Harmonia<select id="psHarmony" class="form-select">${Object.entries(HARMONIES).map(([v,n])=>`<option value="${v}">${n}</option>`).join('')}</select></label>
      <label>Quantidade<select id="psCount" class="form-select">${Array.from({length:11},(_,i)=>`<option ${i===3?'selected':''}>${i+2}</option>`).join('')}</select></label>
      <label>Saturação <output id="psSatValue">100%</output><input id="psSat" type="range" min="0" max="150" value="100"></label>
      <label>Luminosidade <output id="psLightValue">0</output><input id="psLight" type="range" min="-35" max="35" value="0"></label>
    </div><div class="ps44-actions">${btn('generate','Gerar paleta')}${btn('random','Surpreenda-me')}${btn('add','+ Cor')}${btn('sort','Ordenar por luminosidade')}</div></section>
    <section class="ps44-panel"><h4>02 · Extrair de imagens</h4><p>Até 8 imagens por operação. As imagens são analisadas localmente e não são enviadas a servidores.</p><div class="ps44-controls"><label>Arquivos<input id="psFiles" class="form-input" type="file" accept="image/*" multiple></label><label>Referência local<select id="psReference" class="form-select"><option value="">Selecionar referência</option>${getRefs().filter(r=>r.blob instanceof Blob).map(r=>`<option value="${esc(r.id)}">${esc(r.name)}</option>`).join('')}</select></label><label>Estratégia<select id="psStrategy" class="form-select"><option value="balanced">Equilibrada</option><option value="dominant">Dominante</option><option value="vibrant">Vibrante</option></select></label></div><div class="ps44-actions">${btn('extract','Extrair cores')}<span id="psStatus" role="status"></span></div></section>
    <section class="ps44-panel"><div class="ps44-section-head"><h4>03 · Sua paleta</h4><span id="psTotal"></span></div><div id="psStrip" class="ps44-strip"></div><div id="psRows" class="ps44-rows"></div><p>Bloqueie cores para preservá-las ao gerar ou extrair uma nova combinação.</p></section>
    <section class="ps44-panel"><h4>04 · Contraste e acessibilidade</h4><div class="ps44-controls"><label>Texto<select id="psForeground" class="form-select"></select></label><label>Fundo<select id="psBackground" class="form-select"></select></label></div><div id="psContrast" aria-live="polite"></div><p>WCAG: AA ≥ 4,5:1 para texto normal e ≥ 3:1 para texto grande; AAA ≥ 7:1 e ≥ 4,5:1, respectivamente. Avaliação apenas deste par.</p></section>
    <section class="ps44-panel"><h4>05 · Salvar e exportar</h4><div class="ps44-controls"><label>Nome<input id="psName" class="form-input" maxlength="120" value="${esc(initial?.name?initial.name+' — cópia':'Minha paleta')}"></label><label>Carregar paleta existente<select id="psLoad" class="form-select"><option value="">Escolher paleta</option>${getPals().map(p=>`<option value="${esc(p.id)}">${esc(p.name)}</option>`).join('')}</select></label><label>Formato<select id="psFormat" class="form-select"><option value="hex">HEX / TXT</option><option value="rgb">RGB / TXT</option><option value="hsl">HSL / TXT</option><option value="css">CSS</option><option value="json">JSON</option><option value="svg">SVG</option><option value="png">PNG</option></select></label></div><div class="ps44-actions">${btn('load','Carregar cópia')}${btn('copy','Copiar formato')}${btn('export','Baixar arquivo')}<button type="button" class="btn btn-primary" data-ps="save">Salvar nova paleta</button></div><p>Salvar cria um novo registro; a edição original continua disponível na lista de Paletas.</p></section>
  </div>`;
  return openModal(html,{title:'Gerador avançado de paletas',size:'xl',onClose:()=>{closed=true;},onOpen:root=>{
    const q=id=>root.querySelector('#'+id);const status=msg=>{q('psStatus').textContent=msg;};
    const redrawContrast=()=>{
      const fg=colors[foreground]?.h||'#FFFFFF',bg=colors[background]?.h||'#000000',ratio=getContrastRatio(fg,bg);
      const result=(label,ok)=>`<span class="ps44-result ${ok?'pass':'fail'}">${label}: ${ok?'Aprovado':'Insuficiente'}</span>`;
      q('psContrast').innerHTML=`<div class="ps44-contrast"><div class="ps44-example" style="background:${bg};color:${fg}"><strong>Aa</strong><span>Prévia de leitura</span></div><div><strong class="ps44-ratio">${ratio.toFixed(2)}:1</strong><div class="ps44-results">${result('AA normal',ratio>=4.5)}${result('AA grande',ratio>=3)}${result('AAA normal',ratio>=7)}${result('AAA grande',ratio>=4.5)}</div></div></div>`;
    };
    const draw=(rows=true)=>{
      q('psTotal').textContent=`${colors.length} cores · ${colors.filter(c=>c.locked).length} bloqueadas`;
      q('psStrip').innerHTML=colors.map((c,i)=>`<button type="button" data-ps="copy-one" data-i="${i}" title="Copiar ${c.h}" style="background:${c.h};color:${getTextColor(c.h)}"><span>${c.h}</span></button>`).join('');
      if(rows) q('psRows').innerHTML=colors.map((c,i)=>`<div class="ps44-row" data-row="${i}"><input type="color" aria-label="Cor ${i+1}" data-field="picker" value="${c.h}" ${c.locked?'disabled':''}><input class="form-input" aria-label="HEX ${i+1}" data-field="hex" value="${c.h}" maxlength="7" ${c.locked?'disabled':''}><input class="form-input" aria-label="Nome da cor ${i+1}" data-field="name" maxlength="60" value="${esc(c.n)}"><select class="form-select" aria-label="Função da cor ${i+1}" data-field="role">${Object.entries(roles).map(([v,n])=>`<option value="${v}" ${c.role===v?'selected':''}>${n}</option>`).join('')}</select><div class="ps44-row-actions">${btn('lock',c.locked?'Desbloquear':'Bloquear',`data-i="${i}" aria-pressed="${c.locked}"`)}${btn('up','↑',`data-i="${i}" aria-label="Mover cor para cima" ${i===0?'disabled':''}`)}${btn('down','↓',`data-i="${i}" aria-label="Mover cor para baixo" ${i===colors.length-1?'disabled':''}`)}${btn('remove','×',`data-i="${i}" aria-label="Remover cor" ${colors.length<=1||c.locked?'disabled':''}`)}</div></div>`).join('');
      foreground=clamp(foreground,0,colors.length-1);background=clamp(background,0,colors.length-1);
      const opts=colors.map((c,i)=>`<option value="${i}">${esc(c.n)} · ${c.h}</option>`).join('');q('psForeground').innerHTML=q('psBackground').innerHTML=opts;q('psForeground').value=foreground;q('psBackground').value=background;redrawContrast();
    };
    const replace=next=>{const lockedCount=colors.filter(c=>c.locked).length;const n=Math.max(next.length,lockedCount);const result=[];const lockedHex=new Set(colors.filter(c=>c.locked).map(c=>c.h));const available=[...next.filter(h=>!lockedHex.has(h)),...next.filter(h=>lockedHex.has(h))];for(let i=0;i<Math.max(n,colors.length);i++){if(colors[i]?.locked){result.push({...colors[i]});}else if(available.length&&result.length<n&&n-result.length>colors.slice(i+1).filter(c=>c.locked).length){const h=available.shift();result.push(entry(h,result.length));}}while(result.length<n&&available.length)result.push(entry(available.shift(),result.length));if(result.length)colors=result;draw();};
    const getBase=()=>{const h=parseColor(q('psBase').value);if(!h)throw new Error('Informe uma cor HEX válida.');q('psBase').value=h;q('psBasePicker').value=h;return h;};
    const generate=()=>replace(generatePalette(getBase(),q('psHarmony').value,q('psCount').value,q('psSat').value,q('psLight').value));
    q('psBasePicker').addEventListener('input',e=>{q('psBase').value=e.target.value.toUpperCase();});
    q('psBase').addEventListener('change',()=>{try{getBase();}catch(e){toast(e.message,'error');}});
    q('psSat').addEventListener('input',()=>q('psSatValue').value=q('psSat').value+'%');q('psLight').addEventListener('input',()=>q('psLightValue').value=q('psLight').value);
    q('psForeground').addEventListener('change',e=>{foreground=Number(e.target.value);redrawContrast();});q('psBackground').addEventListener('change',e=>{background=Number(e.target.value);redrawContrast();});
    q('psRows').addEventListener('change',e=>{const field=e.target.dataset.field,i=Number(e.target.closest('[data-row]')?.dataset.row),c=colors[i];if(!field||!c)return;if(field==='name')c.n=e.target.value.trim().slice(0,60)||`Cor ${i+1}`;else if(field==='role')c.role=e.target.value;else if(!c.locked){const h=parseColor(e.target.value);if(h)c.h=h;else toast('Cor inválida.','error');const row=e.target.closest('[data-row]');row.querySelector('[data-field=hex]').value=c.h;row.querySelector('[data-field=picker]').value=c.h;}if(field==='name')e.target.value=c.n;draw(false);});
    root.addEventListener('click',async e=>{
      const b=e.target.closest('[data-ps]');if(!b||busy||b.disabled)return;const i=Number(b.dataset.i),action=b.dataset.ps;
      try {
        if(action==='generate')generate();
        else if(action==='random'){q('psBase').value=rgbToHex(...Array.from({length:3},()=>Math.floor(Math.random()*256)));generate();}
        else if(action==='add'){if(colors.length>=200)throw new Error('Limite de 200 cores.');colors.push(entry(getBase(),colors.length));draw();}
        else if(action==='lock'){colors[i].locked=!colors[i].locked;draw();}
        else if(action==='remove'&&colors.length>1&&!colors[i].locked){colors.splice(i,1);draw();}
        else if(action==='up'||action==='down'){const j=i+(action==='up'?-1:1);if(colors[j]){[colors[i],colors[j]]=[colors[j],colors[i]];draw();}}
        else if(action==='sort'){colors.sort((a,b)=>rgbToHsl(...hexToRgb(a.h))[2]-rgbToHsl(...hexToRgb(b.h))[2]);draw();}
        else if(action==='copy-one')await copyToClipboard(colors[i].h,'Cor copiada!');
        else if(action==='load'){const p=getItem(q('psLoad').value);if(!p||p.type!=='pal')throw new Error('Selecione uma paleta.');const loaded=cleanColors(p.colors);if(!loaded.length)throw new Error('Paleta sem cores válidas.');colors=loaded;q('psName').value=p.name.slice(0,112)+' — cópia';q('psBase').value=q('psBasePicker').value=colors[0].h;draw();}
        else if(action==='extract'){
          const files=[...q('psFiles').files],ref=getItem(q('psReference').value);if(ref?.blob instanceof Blob)files.push(ref.blob);if(!files.length||files.length>8)throw new Error('Selecione de 1 a 8 imagens.');files.forEach(f=>validateImageFile(f));busy=true;b.disabled=true;status('Analisando imagens…');
          const samples=[];for(const file of files)samples.push(await sampleImage(file));if(closed)return;const extracted=quantizeSamples(samples,q('psCount').value,q('psStrategy').value);if(!extracted.length)throw new Error('Nenhum pixel opaco encontrado.');replace(extracted);status(`${extracted.length} cores extraídas de ${files.length} imagem(ns).`);
        }else if(action==='save'){
          const name=q('psName').value.trim();if(!name)throw new Error('Informe o nome da paleta.');busy=true;b.disabled=true;const saved=await saveItem(makeItem('pal',{name,colors:colors.map(c=>({...c})),source:'color-lab',lab:true,tags:['gerador']}));if(!closed){const o=document.createElement('option');o.value=saved.id;o.textContent=saved.name;q('psLoad').append(o);}toast('Nova paleta salva!','success');onSaved?.(saved);
        }else if(action==='copy'||action==='export'){
          const fmt=q('psFormat').value,name=q('psName').value.trim()||'paleta',filename=name.replace(/[^\p{L}\p{N}_-]+/gu,'-').slice(0,80)||'paleta';
          if(fmt==='png'){if(action==='copy')throw new Error('Use Baixar arquivo para exportar PNG.');const canvas=document.createElement('canvas');canvas.width=140*colors.length;canvas.height=150;const ctx=canvas.getContext('2d');colors.forEach((c,i)=>{ctx.fillStyle=c.h;ctx.fillRect(i*140,0,140,150);ctx.fillStyle=getTextColor(c.h);ctx.font='14px sans-serif';ctx.textAlign='center';ctx.fillText(c.h,i*140+70,128);});canvas.toBlob(blob=>{if(blob)download(blob,filename+'.png');else toast('Falha na exportação.','error');},'image/png');}
          else {const text=paletteText(colors,fmt,name);if(action==='copy')await copyToClipboard(text,'Formato copiado!');else download(new Blob([text],{type:({json:'application/json',svg:'image/svg+xml',css:'text/css'})[fmt]||'text/plain'}),filename+'.'+(['hex','rgb','hsl'].includes(fmt)?'txt':fmt));}
        }
      }catch(err){if(!closed){if(action==='extract')status('Falha na extração.');toast(err.message,'error');}}finally{if(busy){busy=false;b.disabled=false;}}
    });draw();
  }});
}
