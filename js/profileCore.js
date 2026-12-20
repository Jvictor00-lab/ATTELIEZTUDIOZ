// Personal profile only: no authentication or access to the collection database.
export const PROFILE_KEY = 'ztudioz_personal_profile_v1';
export const EMPTY_PROFILE = Object.freeze({name:'',handle:'',bio:'',specialty:'',avatar:'',cover:''});
const text = (value,limit) => typeof value === 'string' ? value.trim().slice(0,limit) : '';
const image = value => typeof value === 'string' && value.length <= 900000 && /^data:image\/jpeg;base64,[A-Za-z0-9+/]+={0,2}$/.test(value) ? value : '';
export function normalizeProfile(value) {
  const p = value && typeof value === 'object' ? value : {};
  return {name:text(p.name,80),handle:text(p.handle,40),specialty:text(p.specialty,80),bio:text(p.bio,500),avatar:image(p.avatar),cover:image(p.cover)};
}
export function readProfile(storage=globalThis.localStorage) {
  const raw=storage.getItem(PROFILE_KEY);
  if (!raw) return {...EMPTY_PROFILE};
  return normalizeProfile(JSON.parse(raw));
}
export function saveProfile(value,storage=globalThis.localStorage) {
  const profile=normalizeProfile(value);
  storage.setItem(PROFILE_KEY,JSON.stringify(profile));
  return profile;
}
export function initials(name) {
  return String(name||'').trim().split(/\s+/).filter(Boolean).slice(0,2).map(word=>Array.from(word)[0]).join('').toLocaleUpperCase('pt-BR') || 'Z';
}
