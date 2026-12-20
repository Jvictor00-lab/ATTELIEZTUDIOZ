import { esc, toast, setPageTitle } from './ui.js';
import { getItems } from './store.js';
import { EMPTY_PROFILE, PROFILE_KEY, readProfile, saveProfile, initials } from './profileCore.js';
let current={...EMPTY_PROFILE};
const avatarMarkup = (p,css='') => p.avatar ? `<img class="${css}" src="${esc(p.avatar)}" alt="">` : `<span class="${css}">${esc(initials(p.name))}</span>`;
function refreshShortcut(){
  const el=document.getElementById('profileShortcut');
  if(el){el.innerHTML=avatarMarkup(current,'zt-profile-avatar-small');el.title=current.name?`Minha conta — ${current.name}`:'Minha conta';el.setAttribute('aria-label',el.title);}
}
export function initProfile(){
  try{current=readProfile();}catch{current={...EMPTY_PROFILE};}
  refreshShortcut();
  window.addEventListener('storage',e=>{if(e.key===PROFILE_KEY){try{current=readProfile();refreshShortcut();}catch{}}});
}
// Decode only supported raster images and persist a bounded, re-encoded JPEG.
async function preparePhoto(file,kind){
  if(!file || !['image/png','image/jpeg','image/webp'].includes(file.type) || file.size>10*1024*1024) throw Error('Escolha uma imagem PNG, JPEG ou WebP de até 10 MB.');
  const url=URL.createObjectURL(file);
  try{
    const img=new Image();img.src=url;await img.decode();
    if(!img.naturalWidth||!img.naturalHeight||img.naturalWidth*img.naturalHeight>40000000)throw Error('Imagem muito grande ou inválida (máximo de 40 megapixels).');
    const w=kind==='avatar'?320:960,h=kind==='avatar'?320:320;
    const scale=Math.max(w/img.naturalWidth,h/img.naturalHeight);
    const c=document.createElement('canvas');c.width=w;c.height=h;const ctx=c.getContext('2d');
    ctx.fillStyle='#17171b';ctx.fillRect(0,0,w,h);const iw=img.naturalWidth*scale,ih=img.naturalHeight*scale;
    ctx.drawImage(img,(w-iw)/2,(h-ih)/2,iw,ih);
    const data=c.toDataURL('image/jpeg',.83);if(data.length>900000)throw Error('Não foi possível reduzir esta imagem.');return data;
  }finally{URL.revokeObjectURL(url);}
}
export function renderProfile(){
  setPageTitle('Minha conta','Seu perfil pessoal · Atellie ZtudioZ');
  const root=document.getElementById('content');
  let loadError=false;try{current=readProfile();}catch{loadError=true;}
  const p={...current};const draft={...p};
  const stats=[['ref','Referências','#refs'],['proj','Projetos','#projs'],['char','Personagens','#characters'],['idea','Ideias','#ideas'],['pal','Paletas','#pals'],['study','Estudos','#library']];
  const records=getItems().filter(i=>!i.deletedAt);
  root.innerHTML=`<section class="zt-profile" id="profile701">
    <article class="zt-profile-card zt-profile-hero"><div class="zt-profile-cover" id="profileCover"></div><div class="zt-profile-identity"><div class="zt-profile-avatar" id="profileAvatar"></div><div class="zt-profile-name"><span class="zt-profile-kicker">MEU ESPAÇO CRIATIVO</span><h2 id="profileDisplayName"></h2><p id="profileDisplayHandle"></p></div><span class="zt-profile-local">Perfil local</span></div><div class="zt-profile-summary"><p id="profileDisplayBio"></p><p id="profileDisplaySpecialty"></p></div></article>
    <div class="zt-profile-grid"><article class="zt-profile-card zt-profile-panel"><h3>Editar perfil</h3><p class="text-muted">Personalize sua identidade no Atellie.</p>
    <form id="profileForm"><div class="zt-profile-photo-actions"><label class="btn btn-secondary zt-profile-upload">Alterar foto<input id="profilePhotoInput" type="file" accept="image/png,image/jpeg,image/webp"></label><button type="button" class="btn btn-ghost" id="profileRemovePhoto">Remover foto</button><label class="btn btn-secondary zt-profile-upload">Alterar capa<input id="profileCoverInput" type="file" accept="image/png,image/jpeg,image/webp"></label><button type="button" class="btn btn-ghost" id="profileRemoveCover">Remover capa</button></div><p class="text-muted zt-profile-hint">PNG, JPEG ou WebP · até 10 MB por imagem · recorte central automático.</p>
      <div class="zt-profile-fields"><label>Nome de exibição<input class="form-input" name="name" maxlength="80" placeholder="Seu nome" value="${esc(p.name)}"></label><label>Nome artístico<input class="form-input" name="handle" maxlength="40" placeholder="Seu apelido" value="${esc(p.handle)}"></label><label class="zt-profile-wide">Área de interesse<input class="form-input" name="specialty" maxlength="80" placeholder="Ex.: Ilustração, personagens, cenários" value="${esc(p.specialty)}"></label><label class="zt-profile-wide">Biografia<textarea class="form-textarea" name="bio" rows="4" maxlength="500" placeholder="Conte um pouco sobre seu universo criativo…">${esc(p.bio)}</textarea></label></div>
      <div class="zt-profile-footer"><span id="profileStatus" role="status"></span><button class="btn btn-primary" type="submit" id="profileSave">Salvar perfil</button></div></form></article>
      <aside class="zt-profile-side"><article class="zt-profile-card zt-profile-panel"><h3>Meu acervo</h3><p class="text-muted">Contagens dos materiais ativos.</p><div class="zt-profile-stats">${stats.map(([type,label,href])=>`<a href="${href}"><strong>${records.filter(i=>i.type===type).length}</strong><span>${label}</span></a>`).join('')}</div></article><article class="zt-profile-card zt-profile-panel"><h3>Conta e preferências</h3><p class="text-muted">Seu perfil é local. Não altera o usuário ou a senha do servidor e não é enviado à nuvem.</p><div class="zt-profile-links"><a class="btn btn-secondary" href="#cloud">Sincronização →</a><button type="button" class="btn btn-secondary" id="profileAppearance">Personalizar aparência →</button><a class="btn btn-secondary" href="#backup">Backup do acervo →</a></div><p class="zt-profile-hint text-muted">A foto e as informações do perfil não fazem parte do backup geral. Permanecem neste navegador e endereço.</p></article></aside></div>
    </section>`;
  const section=root.querySelector('#profile701'),form=section.querySelector('#profileForm'),status=section.querySelector('#profileStatus');
  const find=id=>section.querySelector('#'+id);
  let processing=false;
  function preview(){
    find('profileAvatar').innerHTML=avatarMarkup(draft);
    find('profileCover').innerHTML=draft.cover?`<img src="${esc(draft.cover)}" alt="">`:'';
    find('profileDisplayName').textContent=draft.name||'Seu perfil';
    find('profileDisplayHandle').textContent=draft.handle||'Adicione seu nome artístico';
    find('profileDisplayBio').textContent=draft.bio||'Seu universo criativo, organizado.';
    find('profileDisplaySpecialty').textContent=draft.specialty||'';
  }
  function updateDraft(){for(const key of ['name','handle','specialty','bio'])draft[key]=form.elements[key].value;preview();}
  preview();if(loadError)status.textContent='Não foi possível ler o perfil salvo. Verifique o armazenamento do navegador.';
  form.addEventListener('input',e=>{if(e.target.type!=='file')updateDraft();});
  for(const [id,kind,remove] of [['profilePhotoInput','avatar','profileRemovePhoto'],['profileCoverInput','cover','profileRemoveCover']]){
    find(id).addEventListener('change',async e=>{
      const file=e.target.files[0];if(!file||processing)return;
      processing=true;find('profileSave').disabled=true;for(const el of section.querySelectorAll('input[type=file],#profileRemovePhoto,#profileRemoveCover'))el.disabled=true;
      status.textContent='Processando imagem…';
      try{draft[kind]=await preparePhoto(file,kind);if(section.isConnected){preview();status.textContent='Imagem pronta. Salve para aplicar.';}}catch(err){if(section.isConnected)status.textContent=err.message;}
      finally{processing=false;e.target.value='';if(section.isConnected){find('profileSave').disabled=false;for(const el of section.querySelectorAll('input[type=file],#profileRemovePhoto,#profileRemoveCover'))el.disabled=false;}}
    });
    find(remove).addEventListener('click',()=>{if(processing)return;draft[kind]='';preview();status.textContent='Salve para aplicar a remoção.';});
  }
  form.addEventListener('submit',e=>{e.preventDefault();if(processing)return;updateDraft();try{current=saveProfile(draft);Object.assign(draft,current);preview();refreshShortcut();status.textContent='Perfil salvo neste navegador.';toast('Perfil atualizado!','success');}catch{status.textContent='Não foi possível salvar. Verifique o espaço ou as permissões do navegador.';toast('Perfil não salvo.','error');}});
  find('profileAppearance').addEventListener('click',()=>document.getElementById('appearanceToggle')?.click());
}
