/** Independent appearance preferences. Never accesses IndexedDB or app data. */
(() => {
  'use strict';
  const KEY = 'atelie_appearance_v1';
  const THEMES_KEY = 'atelie_appearance_profiles_v1';
  const WIDGETS = {stats:'Indicadores',collections:'Coleções',activity:'Atividade e projetos',welcome:'Boas-vindas e atalhos',quick:'Ações rápidas',recent:'Materiais recentes'};
  const DEFAULT = Object.freeze({ accent: '#a398ff', secondary: '#5ca2ff', tint: 0, radius:16, glass:0, glow:0, density:'normal', sidebar:'normal', animations:true, wallpaper:'', wallStrength:20, hidden:[] });
  const MAX_WALL = 400000;
  const clamp = (v,min,max,fallback) => Number.isFinite(v)?Math.max(min,Math.min(max,Math.round(v))):fallback;
  const choice = (v,allowed,fallback) => allowed.includes(v)?v:fallback;
  const validWallpaper = v => typeof v==='string' && v.length<=MAX_WALL && /^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/]+={0,2}$/.test(v);
  let wallJob=0;
  const PRESETS = [
    ['Atellie ZtudioZ original', '#a398ff', '#5ca2ff'], ['Rubi GX', '#ff475e', '#ff845c'],
    ['Oceano', '#42a5ff', '#44dded'], ['Esmeralda', '#38d995', '#26bdbd'],
    ['Âmbar', '#ffba47', '#ff7754'], ['Sakura', '#f47bbd', '#b69cff'],
    ['Ultravioleta', '#c279ff', '#716bff'], ['Grafite', '#aeb8c8', '#758aa9']
  ];
  const $ = id => document.getElementById(id);
  const panel = $('appearancePanel'), trigger = $('appearanceToggle');
  if (!panel || !trigger) return;
  const root = document.documentElement;
  const advancedAvailable = !!$('ap58Widgets');
  const hex = value => typeof value === 'string' && /^#[0-9a-f]{6}$/i.test(value) ? value.toLowerCase() : null;
  const normalize = obj => ({ accent: hex(obj?.accent) || DEFAULT.accent, secondary: hex(obj?.secondary) || DEFAULT.secondary,
    tint:clamp(obj?.tint,0,24,DEFAULT.tint), radius:clamp(obj?.radius,4,26,DEFAULT.radius),glass:clamp(obj?.glass,0,20,0),glow:clamp(obj?.glow,0,30,0),density:choice(obj?.density,['normal','compact','comfortable'],'normal'),sidebar:choice(obj?.sidebar,['normal','narrow','wide'],'normal'),animations:obj?.animations!==false,wallpaper:validWallpaper(obj?.wallpaper)?obj.wallpaper:'',wallStrength:clamp(obj?.wallStrength,5,45,20),hidden:Array.isArray(obj?.hidden)?[...new Set(obj.hidden.filter(k=>typeof k==='string'&&Object.hasOwn(WIDGETS,k)))].slice(0,5):[] });
  function read() { try { return normalize(JSON.parse(localStorage.getItem(KEY) || '{}')); } catch { return {...DEFAULT}; } }
  let state = read();
  const mode = () => root.dataset.theme==='dark'?'dark':'light';
  function readThemes(){try{const list=JSON.parse(localStorage.getItem(THEMES_KEY)||'[]');return Array.isArray(list)?list.filter(t=>typeof t?.name==='string'&&t.name.trim()&&t.name.length<=40&&t.settings&&['dark','light'].includes(t.mode)).slice(0,5).map(t=>({name:t.name,mode:t.mode,settings:normalize(t.settings)})):[];}catch{return [];}}
  let themes=readThemes();
  function status(text){$('appearanceSaveStatus').textContent=text;}
  function setMode(m){if(mode()!==m)$('themeToggle')?.click();}
  function renderThemes(){const list=$('ap58Themes');list.replaceChildren();if(!themes.length){const p=document.createElement('p');p.className='text-muted';p.textContent='Nenhum tema salvo.';list.append(p);}
    themes.forEach((t,i)=>{const row=document.createElement('div');row.className='ap58-theme';for(const c of [t.settings.accent,t.settings.secondary]){const swatch=document.createElement('i');swatch.style.backgroundColor=c;row.append(swatch);}const title=document.createElement('strong');title.textContent=t.name;row.append(title);for(const [label,action] of [['Aplicar',()=>{wallJob++;setMode(t.mode);update(t.settings);}],['Excluir',()=>{saveThemes(themes.filter((_,j)=>j!==i));}]]){const b=document.createElement('button');b.type='button';b.className='btn btn-secondary btn-sm';b.textContent=label;b.setAttribute('aria-label',label+' tema '+t.name);b.addEventListener('click',action);row.append(b);}list.append(row);});}
  function saveThemes(next){try{localStorage.setItem(THEMES_KEY,JSON.stringify(next));themes=next;renderThemes();status('Temas salvos neste navegador.');}catch{status('Não foi possível salvar o perfil. Libere espaço ou remova um tema salvo.');}}
  function syncAdvanced(){if(!advancedAvailable)return;for(const [prop,id,unit] of [['radius','ap58Radius',' px'],['glass','ap58Glass','%'],['glow','ap58Glow','%'],['wallStrength','ap58WallStrength','%']]){$(id).value=state[prop];$(id+'Value').textContent=state[prop]+unit;} $('ap58Density').value=state.density;$('ap58Sidebar').value=state.sidebar;$('ap58Animations').checked=state.animations;
    const preview=$('ap58WallPreview');preview.style.backgroundImage=state.wallpaper?`url("${state.wallpaper}")`:'';preview.classList.toggle('has-image',!!state.wallpaper);$('ap58WallRemove').disabled=!state.wallpaper;
    $('ap58Widgets').querySelectorAll('input').forEach(input=>input.checked=!state.hidden.includes(input.value));}
  function applyAdvanced(){root.style.setProperty('--ap58-radius',state.radius+'px');root.style.setProperty('--ap58-glass',state.glass+'%');root.style.setProperty('--ap58-glow',String(state.glow/100));root.style.setProperty('--ap58-wall',state.wallpaper?`url("${state.wallpaper}")`:'none');root.style.setProperty('--ap58-wall-veil',(100-state.wallStrength)+'%');root.dataset.ap58Wall=state.wallpaper?'on':'off';root.dataset.ap58Glass=state.glass?'on':'off';root.dataset.ap58Density=state.density;root.dataset.ap58Sidebar=state.sidebar;root.dataset.ap58Motion=state.animations?'on':'off';root.dataset.ap58Hide=state.hidden.join(' ');}
  async function optimizeWallpaper(file){if(!file||!['image/jpeg','image/png','image/webp'].includes(file.type)||file.size>12*1024*1024)throw Error('Escolha JPG, PNG ou WebP de até 12 MB.');const url=URL.createObjectURL(file);try{const img=new Image();img.src=url;await img.decode();if(!img.naturalWidth||!img.naturalHeight||img.naturalWidth*img.naturalHeight>50000000)throw Error('Imagem muito grande.');let scale=Math.min(1,1600/Math.max(img.naturalWidth,img.naturalHeight));const canvas=document.createElement('canvas'),ctx=canvas.getContext('2d');for(let i=0;i<7;i++){canvas.width=Math.max(1,Math.round(img.naturalWidth*scale));canvas.height=Math.max(1,Math.round(img.naturalHeight*scale));ctx.fillStyle='#111111';ctx.fillRect(0,0,canvas.width,canvas.height);ctx.drawImage(img,0,0,canvas.width,canvas.height);const data=canvas.toDataURL('image/jpeg',Math.max(.45,.84-i*.065));if(validWallpaper(data))return data;scale*=.78;}throw Error('Não foi possível otimizar esta imagem.');}finally{URL.revokeObjectURL(url);}}
  function validateTheme(payload){if(payload?.format!=='ztudioz-theme'||payload.version!==1||!['dark','light'].includes(payload.mode)||!payload.settings||typeof payload.settings!=='object'||Array.isArray(payload.settings)||!hex(payload.settings.accent)||!hex(payload.settings.secondary))throw Error('Arquivo de tema inválido.');if(payload.settings.wallpaper&&!validWallpaper(payload.settings.wallpaper))throw Error('Imagem de tema inválida.');return {mode:payload.mode,settings:normalize(payload.settings)};}

  const rgb = c => [1,3,5].map(i => parseInt(c.slice(i,i+2),16));
  const toHex = a => '#' + a.map(v => Math.round(v).toString(16).padStart(2,'0')).join('');
  const mix = (a,b,t) => toHex(rgb(a).map((v,i) => v*(1-t)+rgb(b)[i]*t));
  const lum = c => rgb(c).map(v => v/255).map(v => v<=.04045 ? v/12.92 : ((v+.055)/1.055)**2.4).reduce((s,v,i)=>s+v*[.2126,.7152,.0722][i],0);
  const contrast = (a,b) => (Math.max(lum(a),lum(b))+.05)/(Math.min(lum(a),lum(b))+.05);
  function readable(color, bg, dark) {
    const target = dark ? '#ffffff' : '#000000';
    for(let i=0;i<=100;i+=2) { const c = mix(color,target,i/100); if(contrast(c,bg)>=4.5) return c; }
    return target;
  }
  function apply() {
    const dark = root.dataset.theme ? root.dataset.theme === 'dark' : matchMedia('(prefers-color-scheme: dark)').matches;
    const tint = state.tint/100;
    const bases = dark ? {bg:'#101116','bg-elevated':'#171820',surface:'#1d1f29','surface-hover':'#272a36','surface-active':'#2a2f3a',border:'#303343','border-hover':'#3a4156'} : {bg:'#f6f7fb','bg-elevated':'#ffffff',surface:'#ffffff','surface-hover':'#f2f3f8','surface-active':'#eaecf4',border:'#dfe3ee','border-hover':'#cfd5e6'};
    // Keep backgrounds within a conservative range; highly saturated colors should not overwhelm content.
    const tinted = Object.fromEntries(Object.entries(bases).map(([k,v])=>[k,mix(v,state.accent,tint*(dark ? .65 : .55))]));
    const bg = tinted['surface-hover'];
    const a = readable(state.accent,bg,dark), b = readable(state.secondary,bg,dark);
    const hover = mix(a,dark?'#ffffff':'#000000',.12), active = mix(a,dark?'#ffffff':'#000000',.20);
    // Use a single foreground that is readable in all button states; opposite extremes are adjusted if needed.
    const on = dark ? '#000000' : '#ffffff';
    const buttonColor = c => readable(c,on,dark);
    const finalA=buttonColor(a), finalHover=buttonColor(hover), finalActive=buttonColor(active);
    const vars = {...tinted, accent:finalA,'accent-hover':finalHover,'accent-active':finalActive,'border-focus':finalA,
      'accent-blue':b,'accent-blue-hover':mix(b,dark?'#ffffff':'#000000',.12),
      'accent-glow':`rgba(${rgb(finalA).join(',')},.28)`,'accent-subtle':`rgba(${rgb(finalA).join(',')},.14)`,
      'accent-blue-subtle':`rgba(${rgb(b).join(',')},.14)`,
      'appearance-accent-rgb':rgb(finalA).join(','),'appearance-secondary-rgb':rgb(b).join(','),
      'appearance-accent-text':readable(finalA,mix(bg,finalA,.20),dark),
      'appearance-secondary-text':readable(b,mix(bg,b,.12),dark),'appearance-on-accent':on};
    for(const [k,v] of Object.entries(vars)) root.style.setProperty('--'+k,v);
    applyAdvanced();
    // A barra nativa do PWA permanece branca em qualquer tema.
    for(const meta of document.querySelectorAll('meta[name="theme-color"]')) meta.content = '#202124';
    panel.querySelectorAll('[data-appearance-mode]').forEach(btn=>btn.setAttribute('aria-pressed',String(btn.dataset.appearanceMode === (dark?'dark':'light'))));
  }
  function persist() {
    try { localStorage.setItem(KEY,JSON.stringify(state)); $('appearanceSaveStatus').textContent='Preferências salvas automaticamente neste navegador.'; }
    catch { $('appearanceSaveStatus').textContent='Não foi possível salvar. As alterações valem somente nesta sessão.'; }
  }
  function sync() {
    for(const [prop,id] of [['accent','appearanceAccent'],['secondary','appearanceSecondary']]) {
      $(id).value=state[prop]; $(id+'Hex').value=state[prop].toUpperCase(); $(id+'Hex').removeAttribute('aria-invalid');
    }
    $('appearanceTint').value=state.tint; $('appearanceTintValue').textContent=state.tint+'%';
    panel.querySelectorAll('[data-preset]').forEach(btn=>{const [,a,b]=PRESETS[Number(btn.dataset.preset)]; btn.setAttribute('aria-pressed',String(state.accent===a && state.secondary===b));});
    $('appearanceColorNote').textContent='Os tons podem ser ajustados para manter a legibilidade.';
    syncAdvanced();
  }
  function update(patch) { state=normalize({...state,...patch}); apply(); sync(); persist(); }
  PRESETS.forEach(([name,a,b],i)=>{
    const btn=document.createElement('button'); btn.type='button'; btn.className='appearance-preset'; btn.dataset.preset=String(i); btn.setAttribute('aria-pressed','false');
    const preview=document.createElement('span'); preview.className='appearance-sample'; preview.style.setProperty('--sample-a',a); preview.style.setProperty('--sample-b',b); preview.setAttribute('aria-hidden','true'); preview.append(document.createElement('i'),document.createElement('i'));
    btn.append(preview,document.createTextNode(name)); btn.addEventListener('click',()=>update({accent:a,secondary:b})); $('appearancePresets').append(btn);
  });
  for(const [prop,id] of [['accent','appearanceAccent'],['secondary','appearanceSecondary']]) {
    $(id).addEventListener('input',e=>update({[prop]:e.target.value}));
    const field=$(id+'Hex');
    function commit() { const value=hex(field.value.trim()); if(value) update({[prop]:value}); else { field.setAttribute('aria-invalid','true'); $('appearanceColorNote').textContent='Informe uma cor HEX válida, por exemplo #FF475E.'; } }
    field.addEventListener('change',commit); field.addEventListener('keydown',e=>{if(e.key==='Enter'){e.preventDefault();commit();}});
  }
  $('appearanceTint').addEventListener('input',e=>update({tint:Number(e.target.value)}));
  $('appearanceReset').addEventListener('click',()=>{wallJob++;update(DEFAULT);});
  panel.querySelectorAll('[data-appearance-mode]').forEach(btn=>btn.addEventListener('click',()=>{
    // Preserve the existing light/dark preference mechanism and its key.
    const desired=btn.dataset.appearanceMode;
    if(root.dataset.theme!==desired) $('themeToggle')?.click();
    apply();
  }));
  trigger.addEventListener('click',()=>{ if(!panel.open) { sync(); panel.showModal(); } });
  $('appearanceClose').addEventListener('click',()=>panel.close()); $('appearanceDone').addEventListener('click',()=>panel.close());
  panel.addEventListener('click',e=>{if(e.target===panel){const r=panel.getBoundingClientRect(); if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom) panel.close();}});
  panel.addEventListener('close',()=>trigger.focus());
  new MutationObserver(apply).observe(root,{attributes:true,attributeFilter:['data-theme']});
  window.addEventListener('storage',e=>{if(e.key===KEY){state=read();apply();sync();}});
  if(advancedAvailable){
  for(const [prop,id] of [['radius','ap58Radius'],['glass','ap58Glass'],['glow','ap58Glow'],['wallStrength','ap58WallStrength']])$(id).addEventListener('input',e=>update({[prop]:Number(e.target.value)}));
  for(const [prop,id] of [['density','ap58Density'],['sidebar','ap58Sidebar']])$(id).addEventListener('change',e=>update({[prop]:e.target.value}));
  $('ap58Animations').addEventListener('change',e=>update({animations:e.target.checked}));
  for(const [key,label] of Object.entries(WIDGETS)){const l=document.createElement('label');l.className='ap58-check';const input=document.createElement('input');input.type='checkbox';input.value=key;input.checked=true;l.append(input,document.createTextNode(label));$('ap58Widgets').append(l);input.addEventListener('change',()=>{const hidden=input.checked?state.hidden.filter(k=>k!==key):[...new Set([...state.hidden,key])];if(hidden.length===Object.keys(WIDGETS).length){input.checked=true;status('Mantenha pelo menos um bloco visível.');return;}update({hidden});});}
  $('ap58WidgetsReset').addEventListener('click',()=>update({hidden:[]}));
  $('ap58WallBtn').addEventListener('click',()=>$('ap58WallFile').click());
  $('ap58WallRemove').addEventListener('click',()=>{wallJob++;update({wallpaper:''});});
  $('ap58WallFile').addEventListener('change',async e=>{const file=e.target.files?.[0];e.target.value='';if(!file)return;const job=++wallJob;status('Otimizando imagem local…');try{const wallpaper=await optimizeWallpaper(file);if(job===wallJob)update({wallpaper});}catch(err){if(job===wallJob)status(err.message||'Não foi possível ler a imagem.');}});
  $('ap58Save').addEventListener('click',()=>{const name=$('ap58Name').value.trim();if(!name||name.length>40){status('Informe um nome de até 40 caracteres.');return;}if(themes.some(t=>t.name.toLowerCase()===name.toLowerCase())){status('Já existe um tema com este nome. Escolha outro ou exclua o anterior.');return;}if(themes.length>=5){status('Limite de cinco temas. Exclua um perfil antes de salvar outro.');return;}saveThemes([...themes,{name,mode:mode(),settings:normalize(state)}]);});
  $('ap58Export').addEventListener('click',()=>{const blob=new Blob([JSON.stringify({format:'ztudioz-theme',version:1,mode:mode(),settings:state},null,2)],{type:'application/json'});const url=URL.createObjectURL(blob);const a=document.createElement('a');a.href=url;a.download='ztudioz-tema.json';document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);});
  $('ap58ImportBtn').addEventListener('click',()=>$('ap58Import').click());
  $('ap58Import').addEventListener('change',async e=>{const file=e.target.files?.[0];e.target.value='';if(!file)return;const job=++wallJob;try{if(file.size>500000)throw Error('Arquivo de tema excede o limite.');const t=validateTheme(JSON.parse(await file.text()));if(t.settings.wallpaper){const image=new Image();image.src=t.settings.wallpaper;await image.decode();}if(job!==wallJob)return;setMode(t.mode);update(t.settings);status('Tema importado e aplicado. Use Salvar tema para guardar um perfil.');}catch(err){if(job===wallJob)status('Não foi possível importar: '+(err.message||'arquivo inválido'));}});
  window.addEventListener('storage',e=>{if(e.key===THEMES_KEY){themes=readThemes();renderThemes();}});
  renderThemes();
  }
  apply(); sync();
})();
