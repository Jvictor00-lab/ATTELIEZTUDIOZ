/** Dashboard 4.1 — read-only widgets over the existing active items/history. */
import { DB } from './db.js';
import { esc, relativeTime, formatDateTime } from './ui.js';
import { byType, getItem } from './store.js';

const statuses = [
  ['planning', 'Planejando'], ['active', 'Em andamento'],
  ['done', 'Concluído'], ['other', 'Outros']
];
const labels = {resource:'Recurso externo',file:'Arquivo',folder:'Pasta',task:'Tarefa',goal:'Meta',idea:'Ideia',char:'Personagem', ref: 'Referência', pal: 'Paleta', proj: 'Projeto', study: 'Estudo' };
const actions = { create: 'Criado', update: 'Atualizado', delete: 'Excluído', restore: 'Restaurado', backup: 'Backup', import: 'Importação', purge: 'Exclusão definitiva' };
let selectedProjects = 'all';
let selectedDays = 7;

function statusKey(item) {
  return statuses.find(([key, label]) => key !== 'other' && item.status === label)?.[0] || 'other';
}

export function dashboardWidgets() {
  const projects = byType('proj');
  const counts = Object.fromEntries(statuses.map(([key]) => [key, projects.filter(p => statusKey(p) === key).length]));
  const total = projects.length;
  const completed = total ? Math.round(counts.done / total * 100) : 0;
  const favorites = ['ref', 'pal', 'proj', 'study'].reduce((n, type) => n + byType(type).filter(i => i.fav).length, 0);
  return `<section class="dash41" id="dashboard41" data-ap58-widget="activity" aria-label="Visão inteligente do estúdio">
    <div class="dash41-heading"><div><div class="dash41-kicker">ATELLIE ZTUDIOZ / VISÃO GERAL</div><h2>Seu ritmo criativo</h2><p>Um panorama atualizado do seu acervo e dos seus projetos.</p></div><span class="dash41-version">ZTUDIOZ · 6.3</span></div>
    <div class="dash41-overview">
      <article class="dash41-panel" aria-labelledby="dashStatusTitle">
        <div class="dash41-panel-head"><h3 id="dashStatusTitle">Andamento dos projetos</h3><a href="#projs" class="btn btn-ghost btn-sm">Ver projetos</a></div>
        <div class="dash41-progress-head"><div><strong id="dashCompletion">${completed}%</strong><span> concluídos</span></div><span>${counts.done} de ${total}</span></div>
        <div class="dash41-progress" role="progressbar" aria-label="Projetos concluídos" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${completed}"><span style="width:${completed}%"></span></div>
        <div class="dash41-status-grid">${statuses.map(([key, label]) => `<button type="button" class="dash41-status" data-dash-projects="${key}" aria-pressed="${selectedProjects === key}"><span class="dash41-dot ${key}"></span><span>${label}</span><strong>${counts[key]}</strong></button>`).join('')}</div>
        <p class="dash41-note">${total ? 'Selecione um status para ver os projetos abaixo.' : 'Crie o primeiro projeto para acompanhar seu progresso.'}</p>
      </article>
      <article class="dash41-panel" aria-labelledby="dashActivityTitle">
        <div class="dash41-panel-head"><h3 id="dashActivityTitle">Atividade do estúdio</h3><div class="dash41-switch" role="group" aria-label="Período de atividade"><button type="button" data-dash-days="7" aria-pressed="${selectedDays === 7}">7 dias</button><button type="button" data-dash-days="30" aria-pressed="${selectedDays === 30}">30 dias</button></div></div>
        <div id="dashChart" aria-live="polite"><p class="dash41-note">Carregando histórico…</p></div>
        <p class="dash41-note">Eventos registrados no histórico local (até 200 entradas).</p>
      </article>
    </div>
    <div class="dash41-links"><a class="dash41-link" href="#search?fav=1"><strong>${favorites}</strong><span>Itens favoritos</span><span aria-hidden="true">→</span></a><button type="button" class="dash41-link" data-action="dash-capture"><strong>+</strong><span>Captura rápida</span><span aria-hidden="true">→</span></button><button type="button" class="dash41-link" data-action="dash-new-study"><strong>+</strong><span>Novo estudo</span><span aria-hidden="true">→</span></button><a class="dash41-link" href="#board"><strong>▦</strong><span>Moodboards</span><span aria-hidden="true">→</span></a></div>
    <div class="dash41-lower">
      <article class="dash41-panel" aria-labelledby="dashProjectsTitle"><div class="dash41-panel-head"><h3 id="dashProjectsTitle">Retome seus projetos</h3><button class="btn btn-ghost btn-sm" data-action="new-proj" type="button">+ Novo</button></div>
        <div class="dash41-switch dash41-project-filters" role="group" aria-label="Filtrar projetos"><button type="button" data-dash-projects="all" aria-pressed="${selectedProjects === 'all'}">Recentes</button><button type="button" data-dash-projects="active" aria-pressed="${selectedProjects === 'active'}">Em andamento</button><button type="button" data-dash-projects="fav" aria-pressed="${selectedProjects === 'fav'}">Favoritos</button></div>
        <div id="dashProjects" class="dash41-project-list" aria-live="polite"></div>
        <a class="btn btn-ghost btn-sm dash41-all" href="#projs">Abrir todos os projetos</a>
      </article>
      <article class="dash41-panel" aria-labelledby="dashHistoryTitle"><div class="dash41-panel-head"><h3 id="dashHistoryTitle">Últimas atividades</h3><a class="btn btn-ghost btn-sm" href="#backup">Histórico</a></div><div id="dashHistory" class="dash41-history" aria-live="polite"><p class="dash41-note">Carregando histórico…</p></div></article>
    </div>
  </section>`;
}

function showProjects(root) {
  const projects = byType('proj');
  const filtered = projects.filter(p => selectedProjects === 'all' || (selectedProjects === 'fav' ? p.fav : statusKey(p) === selectedProjects));
  root.querySelectorAll('[data-dash-projects]').forEach(btn => btn.setAttribute('aria-pressed', String(btn.dataset.dashProjects === selectedProjects)));
  root.querySelector('#dashProjects').innerHTML = filtered.length ? filtered.slice(0, 4).map(p => `<div class="dash41-project" data-id="${esc(p.id)}"><div class="dash41-project-info"><a class="dash41-item-name" href="${esc('#project?' + new URLSearchParams({id:p.id}))}">${esc(p.name || 'Sem título')}</a><span><span class="dash41-dot ${statusKey(p)}"></span> ${esc(p.status || 'Sem status')}${p.fav ? ' · ★ Favorito' : ''}</span></div><button type="button" class="dash41-fav" data-action="fav" aria-pressed="${!!p.fav}" aria-label="${p.fav ? 'Remover dos favoritos' : 'Favoritar'} ${esc(p.name || 'projeto')}" title="${p.fav ? 'Remover dos favoritos' : 'Favoritar'}">${p.fav ? '★' : '☆'}</button><button type="button" class="btn btn-ghost btn-sm" data-action="board" title="Abrir moodboard" aria-label="Abrir moodboard de ${esc(p.name || 'Sem título')}">Moodboard</button><button type="button" class="btn btn-ghost btn-sm" data-action="edit" aria-label="Editar ${esc(p.name || 'projeto')}">Editar</button></div>`).join('') : `<div class="dash41-empty"><p>${projects.length ? 'Nenhum projeto neste filtro.' : 'Seu próximo projeto começa aqui.'}</p><button class="btn btn-secondary btn-sm" data-action="${projects.length ? 'dash-all-projects' : 'new-proj'}" type="button">${projects.length ? 'Ver recentes' : 'Criar projeto'}</button></div>`;
}

function localDay(date) { return `${date.getFullYear()}-${date.getMonth()}-${date.getDate()}`; }
function showChart(root, history) {
  const days = Array.from({length: selectedDays}, (_, i) => { const date = new Date(); date.setDate(date.getDate() - selectedDays + 1 + i); return { date, count: 0 }; });
  const lookup = new Map(days.map(day => [localDay(day.date), day]));
  for (const entry of history) { const day = lookup.get(localDay(new Date(entry.created))); if (day) day.count++; }
  const total = days.reduce((sum, day) => sum + day.count, 0);
  const max = Math.max(1, ...days.map(day => day.count));
  const fmt = date => date.toLocaleDateString('pt-BR', {day:'2-digit', month:'2-digit'});
  root.querySelectorAll('[data-dash-days]').forEach(btn => btn.setAttribute('aria-pressed', String(Number(btn.dataset.dashDays) === selectedDays)));
  root.querySelector('#dashChart').innerHTML = `<div class="dash41-progress-head"><div><strong id="dashActivityTotal">${total}</strong><span> eventos</span></div><span>${selectedDays} dias</span></div><div class="dash41-chart" role="img" aria-label="${esc(days.map(day => `${fmt(day.date)}: ${day.count} evento(s)`).join('; '))}">${days.map(day => `<div class="dash41-bar-track" title="${fmt(day.date)}: ${day.count} evento(s)"><span class="dash41-bar" style="height:${Math.max(3, day.count/max*100)}%" data-count="${day.count}"></span></div>`).join('')}</div><div class="dash41-chart-axis"><span>${fmt(days[0].date)}</span><span>Hoje</span></div>${total ? '' : '<p class="dash41-note">Nenhuma atividade registrada neste período.</p>'}`;
}

function showHistory(root, history) {
  root.querySelector('#dashHistory').innerHTML = history.length ? history.slice(0, 6).map(entry => {
    const item = entry.itemId ? getItem(entry.itemId) : null;
    const title = entry.itemName || (labels[entry.itemType] || 'Atellie ZtudioZ');
    return `<div class="dash41-event"${item ? ` data-id="${esc(item.id)}"` : ''}><span class="dash41-event-marker" aria-hidden="true"></span><div class="dash41-event-text"><span>${esc(actions[entry.action] || entry.action || 'Atividade')}${labels[entry.itemType] ? ' · ' + labels[entry.itemType] : ''}</span>${item ? `<button type="button" class="dash41-item-name" data-action="view">${esc(title)}</button>` : `<strong>${esc(title)}</strong>`}</div><time datetime="${Number.isFinite(new Date(entry.created).getTime()) ? new Date(entry.created).toISOString() : ''}" title="${esc(formatDateTime(entry.created))}">${esc(relativeTime(entry.created))}</time></div>`;
  }).join('') : '<div class="dash41-empty"><p>Ainda não há atividades registradas. Suas próximas alterações aparecerão aqui.</p></div>';
}

export function mountDashboardWidgets(root) {
  if (!root) return;
  showProjects(root);
  let history = null;
  root.addEventListener('click', event => {
    const project = event.target.closest('[data-dash-projects]');
    if (project) { selectedProjects = project.dataset.dashProjects; showProjects(root); return; }
    if (event.target.closest('[data-action="dash-all-projects"]')) { selectedProjects = 'all'; showProjects(root); return; }
    const period = event.target.closest('[data-dash-days]');
    if (period) {
      selectedDays = Number(period.dataset.dashDays);
      root.querySelectorAll('[data-dash-days]').forEach(btn => btn.setAttribute('aria-pressed', String(btn === period)));
      if (history) showChart(root, history);
    }
  });
  DB.getHistory(200).then(entries => {
    // Never write into a newer dashboard or another route after an async read.
    if (!root.isConnected) return;
    history = Array.isArray(entries) ? entries.filter(e => e && Number.isFinite(new Date(e.created).getTime())) : [];
    showChart(root, history); showHistory(root, history);
  }).catch(error => {
    console.warn('Dashboard history unavailable:', error);
    if (!root.isConnected) return;
    root.querySelector('#dashChart').innerHTML = '<p class="dash41-note">Histórico indisponível. Os demais indicadores continuam funcionando.</p>';
    root.querySelector('#dashHistory').innerHTML = '<p class="dash41-note">Não foi possível ler o histórico local.</p>';
  });
}
