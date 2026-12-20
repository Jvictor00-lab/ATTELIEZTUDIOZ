/**
 * UI Utilities - Common UI functions and components
 */

// DOM Helpers
export const $ = (selector, context = document) => context.querySelector(selector);
export const $$ = (selector, context = document) => [...context.querySelectorAll(selector)];

// Escape HTML
export const esc = (str) => String(str ?? '').replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);

// Escape for HTML attribute context (same as esc, explicit name for readability)
export const escAttr = (str) => esc(str);

// Allow only safe http(s) URLs for href/src. Returns '' for unsafe values.
export function sanitizeUrl(url) {
  if (!url || typeof url !== 'string') return '';
  try {
    const u = new URL(url, window.location.origin);
    if (u.protocol === 'http:' || u.protocol === 'https:') return u.href;
    return '';
  } catch {
    return '';
  }
}

// Mark trusted HTML fragments for the html`` tag.
export class SafeHTML {
  constructor(value) { this.value = String(value ?? ''); }
  toString() { return this.value; }
}
export const trusted = (value) => new SafeHTML(value);
export const isSafeHTML = (value) => value instanceof SafeHTML;

// Tagged template: escapes interpolated values by default.
// - SafeHTML/trusted() values are injected as-is
// - Arrays are joined (items escaped unless SafeHTML)
// - Objects are JSON-escaped for attribute-safe embedding only when wrapped in trusted()
export function html(strings, ...values) {
  let out = '';
  for (let i = 0; i < strings.length; i++) {
    out += strings[i];
    if (i < values.length) out += serializeHTMLValue(values[i]);
  }
  return new SafeHTML(out);
}

function serializeHTMLValue(value) {
  if (value === null || value === undefined || value === false) return '';
  if (value instanceof SafeHTML) return value.value;
  if (Array.isArray(value)) return value.map(serializeHTMLValue).join('');
  return esc(String(value));
}

// Toast Notifications
export function toast(message, type = 'info', duration = 3000) {
  const container = $('#toastContainer');
  if (!container) return;

  const el = document.createElement('div');
  el.className = `toast ${type}`;
  el.setAttribute('role', 'status');
  el.setAttribute('aria-live', 'polite');
  el.setAttribute('aria-atomic', 'true');
  el.innerHTML = `
    <svg class="toast-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" width="20" height="20">
      ${type === 'success' ? '<path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"/><polyline points="22 4 12 14.01 9 11.01"/>' : ''}
      ${type === 'error' ? '<circle cx="12" cy="12" r="10"/><line x1="15" y1="9" x2="9" y2="15"/><line x1="9" y1="9" x2="15" y2="15"/>' : ''}
      ${type === 'warning' ? '<path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"/><line x1="12" y1="9" x2="12" y2="13"/><line x1="12" y1="17" x2="12.01" y2="17"/>' : ''}
      ${type === 'info' ? '<circle cx="12" cy="12" r="10"/><line x1="12" y1="16" x2="12" y2="12"/><line x1="12" y1="8" x2="12.01" y2="8"/>' : ''}
    </svg>
    <span>${esc(message)}</span>
  `;

  container.appendChild(el);

  setTimeout(() => {
    el.classList.add('removing');
    setTimeout(() => el.remove(), 200);
  }, duration);
}

// Screen Reader Announcements (for dynamic updates)
export function announce(message, priority = 'polite') {
  const container = $('#toastContainer');
  if (!container) return;
  
  const el = document.createElement('div');
  el.className = 'sr-only';
  el.setAttribute('role', 'status');
  el.setAttribute('aria-live', priority);
  el.setAttribute('aria-atomic', 'true');
  el.textContent = message;
  container.appendChild(el);
  
  setTimeout(() => el.remove(), 1000);
}

// Modal Management
export function openModal(html, options = {}) {
  const {
    onSubmit,
    onOpen,
    onClose,
    size = 'md', // sm, md, lg, xl
    title = '',
    showClose = true,
    description = '' // for aria-describedby
  } = options;

  return new Promise((resolve) => {
    const overlay = document.createElement('div');
    overlay.className = 'modal-overlay';
    overlay.setAttribute('role', 'dialog');
    overlay.setAttribute('aria-modal', 'true');
    
    const titleId = 'modal-title-' + generateId();
    const descId = description ? 'modal-desc-' + generateId() : null;
    
    overlay.setAttribute('aria-labelledby', titleId);
    if (descId) overlay.setAttribute('aria-describedby', descId);

    const sizeClass = {
      sm: 'modal--sm',
      md: 'modal--md',
      lg: 'modal--lg',
      xl: 'modal--xl'
    }[size] || 'modal--md';

    const bodyHtml = isSafeHTML(html) ? html.toString() : String(html ?? '');

    overlay.innerHTML = `
      <div class="modal ${sizeClass}">
        <div class="modal-header">
          <h2 id="${titleId}" class="modal-title">${esc(title)}</h2>
          ${showClose ? '<button type="button" class="modal-close" aria-label="Fechar"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" width="20" height="20"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg></button>' : ''}
        </div>
        ${description ? `<div id="${descId}" class="sr-only">${esc(description)}</div>` : ''}
        <div class="modal-body">${bodyHtml}</div>
        ${onSubmit ? `<div class="modal-footer"><button type="button" class="btn btn-secondary modal-cancel">Cancelar</button><button type="button" class="btn btn-primary modal-submit">${esc(options.submitText || 'Salvar')}</button></div>` : ''}
      </div>
    `;

    const modal = overlay.querySelector('.modal');
    const closeBtn = overlay.querySelector('.modal-close');
    const cancelBtn = overlay.querySelector('.modal-cancel');
    const submitBtn = overlay.querySelector('.modal-submit');

    let isClosing = false;
    let submitting = false;
    const isTop = () => [...document.querySelectorAll('.modal-overlay')].at(-1) === overlay;

    const close = (result) => {
      if (isClosing || submitting) return;
      isClosing = true;
      
      // Remove event listeners before closing
      overlay.removeEventListener('keydown', trapFocus);
      document.removeEventListener('keydown', handleEscape);
      
      overlay.classList.remove('open');
      setTimeout(() => {
        // Restore focus to trigger element
        const wasTop = isTop();
        overlay.remove();
        if (wasTop && prevFocus?.isConnected) { try { prevFocus.focus(); } catch {} }
        try { onClose?.(); } catch (err) { console.error(err); }
        resolve(result);
      }, 200);
    };

    const handleSubmit = async (e) => {
      e.preventDefault();
      if (isClosing || submitting || !isTop()) return;
      const form = overlay.querySelector('form');
      if (form && !form.reportValidity()) return;
      const formData = new FormData(form || document.createElement('form'));
      submitting = true;
      const controls = [submitBtn, cancelBtn, closeBtn].filter(Boolean);
      const prior = controls.map(b => b.disabled);
      controls.forEach(b => b.disabled = true);
      overlay.setAttribute('aria-busy','true');
      try {
        const result = onSubmit ? await onSubmit(formData, overlay) : formData;
        submitting = false;
        if (result !== false) close(result);
      } catch (err) {
        toast(err.message, 'error');
        // Focus first invalid field if any
        const invalidField = overlay.querySelector('[aria-invalid="true"], .invalid');
        invalidField?.focus?.();
      } finally {
        submitting = false;
        controls.forEach((b,i) => b.disabled = prior[i]);
        overlay.removeAttribute('aria-busy');
      }
    };

    // Click outside to close
    const handleOverlayClick = (e) => {
      if (e.target === overlay) close(null);
    };
    overlay.addEventListener('click', handleOverlayClick);

    closeBtn?.addEventListener('click', () => close(null));
    cancelBtn?.addEventListener('click', () => close(null));
    submitBtn?.addEventListener('click', handleSubmit);

    // Form submit
    const form = overlay.querySelector('form');
    if (form) form.addEventListener('submit', handleSubmit);

    // Escape key
    const handleEscape = (e) => {
      if (e.key === 'Escape' && isTop()) {
        e.preventDefault();
        e.stopImmediatePropagation();
        close(null);
      }
    };
    document.addEventListener('keydown', handleEscape);

    // Focus management
    const prevFocus = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    document.body.appendChild(overlay);

    // Run page-specific setup while the modal is mounted and still interactive.
    // The returned Promise continues to resolve only when the modal closes,
    // preserving the existing openModal() contract for confirm/prompt/forms.
    try {
      const opening = onOpen?.(overlay);
      if (opening && typeof opening.catch === 'function') {
        opening.catch((err) => {
          console.error('[Modal] onOpen failed:', err);
          toast(err?.message || 'Falha ao inicializar o modal.', 'error');
        });
      }
    } catch (err) {
      console.error('[Modal] onOpen failed:', err);
      toast(err?.message || 'Falha ao inicializar o modal.', 'error');
    }

    requestAnimationFrame(() => { if (!isClosing) overlay.classList.add('open'); });

    const getFocusable = () => [...overlay.querySelectorAll('button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])')]
      .filter(el => !el.hasAttribute('disabled') && el.getAttribute('aria-hidden') !== 'true');

    const trapFocus = (e) => {
      if (e.key !== 'Tab' || !isTop()) return;
      const focusable = getFocusable();
      if (!focusable.length) return;
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
    };
    overlay.addEventListener('keydown', trapFocus);

    // Initial focus - prioritize first input, then first focusable element
    setTimeout(() => {
      if (isClosing || !isTop()) return;
      const firstInput = overlay.querySelector('input:not([type=hidden]):not([disabled]), textarea:not([disabled]), select:not([disabled])');
      const firstFocusable = firstInput || overlay.querySelector('button:not([disabled]), [href], [tabindex]:not([tabindex="-1"])');
      (firstFocusable || closeBtn || modal).focus?.();
    }, 50);
  });
}

// Loading State
export function setLoading(button, loading = true) {
  if (!button) return;
  if (loading) {
    if ('originalText' in button.dataset) return;
    button.dataset.originalText = button.innerHTML;
    button.innerHTML = `
      <svg class="spinner" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true" width="18" height="18" style="animation: spin 1s linear infinite;"><circle cx="12" cy="12" r="10" stroke-opacity="0.25"/><path d="M12 2a10 10 0 0 1 10 10" stroke="currentColor"/></svg>
      <span>Aguarde...</span>
    `;
    button.disabled = true;
  } else {
    if (!('originalText' in button.dataset)) return;
    button.innerHTML = button.dataset.originalText;
    button.disabled = false;
    delete button.dataset.originalText;
  }
}

// Add spinner animation
if (!document.getElementById('spinner-style')) {
  const style = document.createElement('style');
  style.id = 'spinner-style';
  style.textContent = '@keyframes spin { to { transform: rotate(360deg); } }';
  document.head.appendChild(style);
}

// Format date
export function formatDate(timestamp, options = {}) {
  const date = new Date(timestamp);
  return date.toLocaleDateString('pt-BR', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    ...options
  });
}

export function formatDateTime(timestamp) {
  const date = new Date(timestamp);
  return date.toLocaleString('pt-BR', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit'
  });
}

// Relative time
export function relativeTime(timestamp) {
  const diff = Date.now() - timestamp;
  const seconds = Math.floor(diff / 1000);
  const minutes = Math.floor(seconds / 60);
  const hours = Math.floor(minutes / 60);
  const days = Math.floor(hours / 24);

  if (days > 0) return `${days}d atrás`;
  if (hours > 0) return `${hours}h atrás`;
  if (minutes > 0) return `${minutes}min atrás`;
  return 'agora';
}

// Debounce
export function debounce(fn, delay) {
  let timeoutId;
  return (...args) => {
    clearTimeout(timeoutId);
    timeoutId = setTimeout(() => fn(...args), delay);
  };
}

// Unique array
export function uniq(arr) {
  return [...new Set(arr.filter(Boolean))];
}

// Generate ID
export function generateId() {
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 9);
}



// Prompt (replacement for window.prompt) using modal
export async function promptText({
  title = 'Informe um valor',
  label = 'Valor',
  placeholder = '',
  initialValue = '',
  confirmText = 'Salvar',
  cancelText = 'Cancelar',
  required = true,
  maxLength = 200
} = {}) {
  return await openModal(`
    <form id="promptTextForm">
      <div class="form-group">
        <label class="form-label" for="promptTextInput">${esc(label)}</label>
        <input id="promptTextInput" class="form-input" type="text" maxlength="${Number(maxLength) || 200}" value="${esc(String(initialValue ?? ''))}" placeholder="${esc(String(placeholder ?? ''))}" ${required ? 'required' : ''}>
      </div>
    </form>
  `, {
    title,
    description: 'Digite o valor solicitado e pressione Enter ou clique em ' + confirmText,
    size: 'sm',
    onSubmit: async (_formData, overlay) => {
      const input = overlay.querySelector('#promptTextInput');
      const value = String(input?.value ?? '').trim();
      if (required && !value) throw new Error('Preencha o campo para continuar.');
      return value;
    },
    submitText: confirmText
  });
}

// Confirm Dialog with accessibility
export function confirm(message, options = {}) {
  return openModal(`
    <div style="padding: var(--space-2) 0;">
      <p style="color: var(--text-secondary); line-height: 1.6;">${esc(message)}</p>
    </div>
  `, {
    title: options.title || 'Confirmar',
    description: options.description || 'Pressione Enter para confirmar ou Escape para cancelar',
    onSubmit: async () => true,
    submitText: options.confirmText || 'Confirmar',
    size: 'sm'
  });
}
// Copy to clipboard
export async function copyToClipboard(text, successMessage = 'Copiado!') {
  try {
    await navigator.clipboard.writeText(text);
    toast(successMessage, 'success');
    return true;
  } catch {
    // Fallback acessível (sem prompt nativo)
    await openModal(`
      <div class="form-group">
        <label class="form-label" for="copyFallbackInput">Copie o conteúdo abaixo</label>
        <textarea id="copyFallbackInput" class="form-textarea" rows="5" readonly style="width:100%;">${esc(String(text ?? ''))}</textarea>
        <p class="form-help">Selecione o texto e copie manualmente (Ctrl+C).</p>
      </div>
    `, { title: 'Copiar manualmente', size: 'md' });
    return false;
  }
}

// File validation
export function validateImageFile(file, maxSizeMB = 25) {
  if (!file.type.startsWith('image/')) {
    throw new Error(`${file.name}: apenas arquivos de imagem são permitidos`);
  }
  if (file.size > maxSizeMB * 1024 * 1024) {
    throw new Error(`${file.name}: tamanho máximo é ${maxSizeMB} MB`);
  }
  return true;
}

// Form validation accessibility helpers
export function setFieldError(input, message) {
  if (!input) return;
  const errorId = input.id + '-error';
  let errorEl = document.getElementById(errorId);
  
  if (!errorEl) {
    errorEl = document.createElement('div');
    errorEl.id = errorId;
    errorEl.className = 'form-error';
    errorEl.setAttribute('role', 'alert');
    errorEl.style.cssText = 'color: var(--error); font-size: var(--text-xs); margin-top: 4px;';
    input.insertAdjacentElement('afterend', errorEl);
  }
  
  errorEl.textContent = message;
  input.setAttribute('aria-invalid', 'true');
  input.setAttribute('aria-describedby', errorId);
}

export function clearFieldError(input) {
  if (!input) return;
  const errorId = input.id + '-error';
  const errorEl = document.getElementById(errorId);
  if (errorEl) errorEl.remove();
  input.removeAttribute('aria-invalid');
  input.removeAttribute('aria-describedby');
}

export function validateForm(form, rules) {
  // rules: { fieldName: { required: true, pattern: RegExp, custom: (value) => errorMessage } }
  let isValid = true;
  
  for (const [fieldName, rule] of Object.entries(rules)) {
    const input = form.querySelector(`[name="${fieldName}"]`);
    if (!input) continue;
    
    const value = input.value.trim();
    let error = null;
    
    if (rule.required && !value) {
      error = 'Este campo é obrigatório';
    } else if (rule.pattern && value && !rule.pattern.test(value)) {
      error = rule.patternMessage || 'Formato inválido';
    } else if (rule.custom) {
      error = rule.custom(value);
    }
    
    if (error) {
      setFieldError(input, error);
      isValid = false;
    } else {
      clearFieldError(input);
    }
  }
  
  return isValid;
}

export function setupFormValidation(form, rules) {
  // Real-time validation on blur
  for (const fieldName of Object.keys(rules)) {
    const input = form.querySelector(`[name="${fieldName}"]`);
    if (input) {
      input.addEventListener('blur', () => validateForm(form, { [fieldName]: rules[fieldName] }));
      input.addEventListener('input', () => {
        if (input.hasAttribute('aria-invalid')) {
          validateForm(form, { [fieldName]: rules[fieldName] });
        }
      });
    }
  }
  
  // Submit validation
  form.addEventListener('submit', (e) => {
    if (!validateForm(form, rules)) {
      e.preventDefault();
      // Focus first invalid field
      const firstInvalid = form.querySelector('[aria-invalid="true"]');
      firstInvalid?.focus?.();
    }
  });
}

// Create element from HTML string
export function createElement(html) {
  const template = document.createElement('template');
  template.innerHTML = html.trim();
  return template.content.firstElementChild;
}

// Render empty state
export function renderEmptyState(container, options = {}) {
  const {
    icon = '📭',
    title = 'Nada por aqui',
    text = 'Comece adicionando seu primeiro item.',
    actionHtml = ''
  } = options;

  container.innerHTML = `
    <div class="empty-state animate-fade-in">
      <div class="empty-state-icon" aria-hidden="true">${esc(icon)}</div>
      <h3 class="empty-state-title">${esc(title)}</h3>
      <p class="empty-state-text">${esc(text)}</p>
      ${actionHtml}
    </div>
  `;
}

// Toggle sidebar — handles desktop collapse and mobile drawer independently.
export function initSidebar() {
  const sidebar = $('#sidebar');
  const overlay = $('#sidebarOverlay');
  const toggleBtn = $('#sidebarToggle');
  const mobileBtn = $('#mobileMenuBtn');

  if (!sidebar || !overlay || !toggleBtn) return;

  const isMobile = () => window.matchMedia('(max-width: 1024px)').matches;
  const toggleText = toggleBtn.querySelector('.sidebar-toggle-text');
  let desktopCollapsed = sidebar.classList.contains('collapsed');
  let sidebarFocusTrap = null;
  let prevFocusBeforeSidebar = null;

  const getSidebarFocusable = () => [...sidebar.querySelectorAll(
    'button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])'
  )].filter(el => !el.hasAttribute('disabled') && el.getAttribute('aria-hidden') !== 'true');

  const trapSidebarFocus = (e) => {
    if (e.key !== 'Tab' || !sidebar.classList.contains('open')) return;
    const focusable = getSidebarFocusable();
    if (!focusable.length) return;
    const first = focusable[0];
    const last = focusable[focusable.length - 1];
    if (e.shiftKey && document.activeElement === first) {
      e.preventDefault();
      last.focus();
    } else if (!e.shiftKey && document.activeElement === last) {
      e.preventDefault();
      first.focus();
    }
  };

  const updateToggleLabel = () => {
    if (!toggleText) return;

    if (isMobile()) {
      toggleText.textContent = 'Fechar';
      toggleBtn.setAttribute('aria-label', 'Fechar menu lateral');
      toggleBtn.setAttribute('aria-expanded', String(sidebar.classList.contains('open')));
      return;
    }

    toggleText.textContent = desktopCollapsed ? 'Expandir' : 'Recolher';
    toggleBtn.setAttribute('aria-label', desktopCollapsed ? 'Expandir menu lateral' : 'Recolher menu lateral');
    toggleBtn.setAttribute('aria-expanded', String(!desktopCollapsed));
  };

  const openSidebar = () => {
    if (!isMobile() || sidebar.classList.contains('open')) return;

    prevFocusBeforeSidebar = document.activeElement instanceof HTMLElement
      ? document.activeElement
      : null;

    // A mobile drawer must always use its expanded navigation layout.
    sidebar.classList.remove('collapsed');
    sidebar.classList.add('open');
    overlay.classList.add('open');
    overlay.setAttribute('aria-hidden', 'false');
    mobileBtn?.setAttribute('aria-expanded', 'true');
    document.body.style.overflow = 'hidden';

    updateToggleLabel();
    sidebarFocusTrap = trapSidebarFocus;
    sidebar.addEventListener('keydown', sidebarFocusTrap);

    window.setTimeout(() => {
      getSidebarFocusable()[0]?.focus?.();
    }, 50);
  };

  const closeSidebar = (restoreFocus = true) => {
    sidebar.classList.remove('open');
    overlay.classList.remove('open');
    overlay.setAttribute('aria-hidden', 'true');
    mobileBtn?.setAttribute('aria-expanded', 'false');
    document.body.style.overflow = '';

    if (sidebarFocusTrap) {
      sidebar.removeEventListener('keydown', sidebarFocusTrap);
      sidebarFocusTrap = null;
    }

    updateToggleLabel();
    if (restoreFocus) {
      try { prevFocusBeforeSidebar?.focus?.(); } catch {}
    }
    prevFocusBeforeSidebar = null;
  };

  const syncViewportMode = () => {
    if (isMobile()) {
      // Ignore the desktop collapsed state while the drawer is in mobile mode.
      sidebar.classList.remove('collapsed');
      updateToggleLabel();
      return;
    }

    if (sidebar.classList.contains('open')) closeSidebar(false);
    sidebar.classList.toggle('collapsed', desktopCollapsed);
    updateToggleLabel();
  };

  // Desktop: collapse or expand. Mobile: close the drawer instead.
  toggleBtn.addEventListener('click', () => {
    if (isMobile()) {
      closeSidebar();
      return;
    }

    desktopCollapsed = !sidebar.classList.contains('collapsed');
    sidebar.classList.toggle('collapsed', desktopCollapsed);
    updateToggleLabel();
  });

  // Mobile drawer button.
  mobileBtn?.addEventListener('click', () => {
    if (sidebar.classList.contains('open')) closeSidebar();
    else openSidebar();
  });

  overlay.addEventListener('click', () => closeSidebar());

  // Close the drawer after navigating on a small screen.
  $$('.nav-link', sidebar).forEach(link => {
    link.addEventListener('click', () => {
      if (isMobile()) closeSidebar();
    });
  });

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && sidebar.classList.contains('open')) {
      closeSidebar();
    }
  });

  window.addEventListener('resize', syncViewportMode, { passive: true });
  syncViewportMode();
}

// Theme toggle
export function initTheme() {
  const toggleBtn = $('#themeToggle');
  if (!toggleBtn) return;
  const sunIcon = toggleBtn.querySelector('.icon-sun');
  const moonIcon = toggleBtn.querySelector('.icon-moon');
  const THEME_KEY = 'atelie_theme';

  const applyTheme = (dark) => {
    document.documentElement.dataset.theme = dark ? 'dark' : 'light';
    document.documentElement.style.colorScheme = dark ? 'dark' : 'light';
    if (sunIcon) sunIcon.style.display = dark ? 'block' : 'none';
    if (moonIcon) moonIcon.style.display = dark ? 'none' : 'block';
    toggleBtn.setAttribute('aria-label', dark ? 'Alternar para tema claro' : 'Alternar para tema escuro');
    toggleBtn.title = dark ? 'Tema claro' : 'Tema escuro';
  };

  // Migração: chave legada "theme" -> "atelie_theme"
  let saved = null;
  try {
    saved = localStorage.getItem(THEME_KEY);
    if (!saved) {
      const legacy = localStorage.getItem('theme');
      if (legacy === 'dark' || legacy === 'light') {
        localStorage.setItem(THEME_KEY, legacy);
        saved = legacy;
      }
      if (legacy) localStorage.removeItem('theme');
    }
  } catch {
    saved = null;
  }

  const prefersDark = window.matchMedia('(prefers-color-scheme: dark)').matches;
  const isDark = saved ? saved === 'dark' : prefersDark;
  applyTheme(isDark);

  toggleBtn.addEventListener('click', () => {
    const newDark = !(document.documentElement.dataset.theme === 'dark');
    try {
      localStorage.setItem(THEME_KEY, newDark ? 'dark' : 'light');
      localStorage.removeItem('theme');
    } catch {
      // ignore storage failures
    }
    applyTheme(newDark);
  });

  window.matchMedia('(prefers-color-scheme: dark)').addEventListener('change', (e) => {
    let hasExplicit = false;
    try { hasExplicit = !!localStorage.getItem(THEME_KEY); } catch { hasExplicit = false; }
    if (!hasExplicit) applyTheme(e.matches);
  });
}

// Global search
export function initGlobalSearch(onSearch) {
  const input = $('#globalSearch');
  if (!input) return;

  const debouncedSearch = debounce((value) => {
    onSearch(value.toLowerCase().trim());
  }, 150);

  input.addEventListener('input', (e) => {
    debouncedSearch(e.target.value);
  });

  input.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      input.blur();
      input.value = '';
      onSearch('');
    }
  });
}

// Active nav link
export function setActiveNav(view) {
  $$('.nav-link').forEach(link => {
    const isActive = link.dataset.view === view;
    link.classList.toggle('active', isActive);
    link.setAttribute('aria-current', isActive ? 'page' : 'false');
  });
}

// Page title update
export function setPageTitle(title, subtitle = '') {
  const titleEl = $('#pageTitle');
  const subtitleEl = $('#pageSubtitle');
  if (titleEl) titleEl.textContent = title;
  if (subtitleEl) subtitleEl.textContent = subtitle;
  document.title = title === 'Atellie ZtudioZ' ? title : `${title} — Atellie ZtudioZ`;
}

// Initialize all UI
export function initUI() {
  initSidebar();
  initTheme();
}

// Debug namespace (optional, non-essential)
globalThis.UI = {
  $,
  $$,
  esc,
  toast,
  openModal,
  confirm,
  setLoading,
  formatDate,
  formatDateTime,
  relativeTime,
  debounce,
  uniq,
  generateId,
  copyToClipboard,
  validateImageFile,
  createElement,
  renderEmptyState,
  setActiveNav,
  setPageTitle,
  initUI
};