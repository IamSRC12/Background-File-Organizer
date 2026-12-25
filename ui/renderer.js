const api = window.sortifyAPI;

// ─── App State ───────────────────────────────────────────────────────────────
let currentSettings = null;
let currentLogs = [];
let activeFilter = 'all';
let searchKeyword = '';

// Default Category Fallbacks
const defaultIcons = {
  Music:     'fa-music',
  Videos:    'fa-video',
  Images:    'fa-image',
  Documents: 'fa-file-lines',
  Apks:      'fa-robot',
  Archives:  'fa-file-zipper',
  Code:      'fa-code',
  Design:    'fa-cube',
  Misc:      'fa-box-open'
};

const defaultColors = {
  Music:     'purple-gradient',
  Videos:    'blue-gradient',
  Images:    'teal-gradient',
  Documents: 'orange-gradient',
  Apks:      'green-gradient',
  Archives:  'yellow-gradient',
  Code:      'indigo-gradient',
  Design:    'rose-gradient',
  Misc:      'slate-gradient'
};

const allowedIcons = new Set([
  'fa-music', 'fa-video', 'fa-image', 'fa-file-lines', 'fa-robot',
  'fa-file-zipper', 'fa-code', 'fa-cube', 'fa-box-open', 'fa-folder',
  'fa-film', 'fa-book', 'fa-gamepad', 'fa-database', 'fa-camera',
  'fa-headphones', 'fa-download'
]);

const allowedColors = new Set([
  'primary-gradient', 'purple-gradient', 'blue-gradient', 'teal-gradient',
  'orange-gradient', 'green-gradient', 'yellow-gradient', 'indigo-gradient',
  'rose-gradient', 'slate-gradient'
]);

function safeIconClass(icon) {
  return allowedIcons.has(icon) ? icon : 'fa-folder';
}

function safeColorClass(color) {
  return allowedColors.has(color) ? color : 'slate-gradient';
}

function createIcon(classes) {
  const icon = document.createElement('i');
  icon.className = classes;
  return icon;
}

function createEmptyState(iconClass, message) {
  const wrapper = document.createElement('div');
  wrapper.className = 'empty-state';
  wrapper.appendChild(createIcon(iconClass));
  const p = document.createElement('p');
  p.textContent = message;
  wrapper.appendChild(p);
  return wrapper;
}

function setButtonIconAndText(btn, iconClass, text) {
  btn.textContent = '';
  btn.appendChild(createIcon(iconClass));
  btn.appendChild(document.createTextNode(' ' + text));
}

// ─── Bootstrap ───────────────────────────────────────────────────────────────
document.addEventListener('DOMContentLoaded', async () => {
  initTheme();
  setupTabs();
  await loadSettings();
  await loadLogs();
  setupEventListeners();
  setupModal();

  api.onActivityLogUpdate((logs) => {
    currentLogs = logs;
    renderLogs();
    updateStats();
    renderDistributionBar();
  });

  api.onWatcherStatusChanged((isActive) => {
    updateWatcherStatusUI(isActive);
  });

  const watcherActive = await api.getWatcherStatus();
  updateWatcherStatusUI(watcherActive);
});

// ─── Theme ───────────────────────────────────────────────────────────────────
function initTheme() {
  const btn = document.getElementById('btn-theme-toggle');
  if (!btn) return;
  const icon = btn.querySelector('i');
  const label = btn.querySelector('span');
  const apply = (theme) => {
    document.documentElement.dataset.theme = theme;
    if (icon) icon.className = theme === 'light' ? 'fa-solid fa-sun' : 'fa-solid fa-moon';
    if (label) label.textContent = theme === 'light' ? 'Dark theme' : 'Light theme';
  };
  apply(document.documentElement.dataset.theme || 'dark');
  btn.addEventListener('click', () => {
    const next = document.documentElement.dataset.theme === 'light' ? 'dark' : 'light';
    apply(next);
    try { localStorage.setItem('sortify-theme', next); } catch (e) {}
  });
}

// ─── Tab Navigation ──────────────────────────────────────────────────────────
function setupTabs() {
  const navItems = document.querySelectorAll('.nav-item');
  const tabContents = document.querySelectorAll('.tab-content');

  navItems.forEach(item => {
    item.addEventListener('click', (e) => {
      e.preventDefault();
      const tabId = item.getAttribute('data-tab');
      navItems.forEach(n => n.classList.remove('active'));
      item.classList.add('active');
      tabContents.forEach(tab => {
        tab.id === tabId ? tab.classList.add('active') : tab.classList.remove('active');
      });
    });
  });
}

// ─── Load Settings ────────────────────────────────────────────────────────────
async function loadSettings() {
  currentSettings = await api.getSettings();

  if (!Array.isArray(currentSettings.watchFolders)) {
    currentSettings.watchFolders = currentSettings.watchFolder ? [currentSettings.watchFolder] : [];
  }

  // 1. Settings Tab fields
  renderWatchFoldersList();
  updateDashboardFolders();
  document.getElementById('input-stability-delay').value = currentSettings.stabilityDelay || 2;
  document.getElementById('toggle-startup').checked = !!currentSettings.startupLaunch;
  document.getElementById('toggle-organize-on-launch').checked = !!currentSettings.organizeOnLaunch;
  document.getElementById('toggle-notifications').checked = currentSettings.notificationsEnabled !== false;

  // 2. Organizing Options Tab fields
  const targetMode = currentSettings.targetMode || 'in-place';
  const targetRadio = document.querySelector(`input[name="opt-target-mode"][value="${targetMode}"]`);
  if (targetRadio) targetRadio.checked = true;
  document.getElementById('input-custom-target-path').value = currentSettings.customTargetFolder || '';
  document.getElementById('custom-target-row').style.display = (targetMode === 'custom-folder') ? 'block' : 'none';

  const template = currentSettings.folderTemplate || 'standard';
  const tmplRadio = document.querySelector(`input[name="opt-template"][value="${template}"]`);
  if (tmplRadio) tmplRadio.checked = true;
  document.getElementById('input-custom-template-string').value = currentSettings.customTemplateString || '{category}/{ext}';
  document.getElementById('custom-template-input-row').style.display = (template === 'custom') ? 'block' : 'none';

  document.getElementById('select-date-format').value = currentSettings.dateFormat || 'DD MMMM YYYY';
  document.getElementById('select-date-source').value = currentSettings.dateSource || 'current';

  const dupHandling = currentSettings.duplicateHandling || 'rename';
  const dupRadio = document.querySelector(`input[name="opt-dup-handling"][value="${dupHandling}"]`);
  if (dupRadio) dupRadio.checked = true;

  document.getElementById('input-min-size').value = currentSettings.minFileSizeKB || 0;
  document.getElementById('input-max-size').value = currentSettings.maxFileSizeMB || 0;
  document.getElementById('input-excluded-patterns').value = (currentSettings.excludedFilenamePatterns || []).join(', ');

  document.getElementById('toggle-clean-names').checked = !!currentSettings.cleanFileNames;
  document.getElementById('toggle-lowercase-ext').checked = currentSettings.lowercaseExtensions !== false;
  document.getElementById('toggle-date-prefix').checked = !!currentSettings.autoDatePrefix;

  // 3. Render Rules & Stats
  renderCategoryCards();
  updateStats();
  renderDistributionBar();
}

// ─── Watch Folders List (Settings Tab) ───────────────────────────────────────
function renderWatchFoldersList() {
  const container = document.getElementById('watch-folders-list');
  if (!container) return;
  container.textContent = '';

  const folders = currentSettings.watchFolders || [];

  if (folders.length === 0) {
    const hint = document.createElement('div');
    hint.className = 'empty-folders-hint';
    hint.style.cssText = 'color:var(--text-muted); padding:10px; font-size:12px;';
    hint.appendChild(createIcon('fa-solid fa-circle-info'));
    hint.appendChild(document.createTextNode(' No folders configured. Add one below.'));
    container.appendChild(hint);
    return;
  }

  folders.forEach((folderPath, index) => {
    const item = document.createElement('div');
    item.className = 'watch-folder-item';

    const iconWrap = document.createElement('div');
    iconWrap.className = 'folder-item-icon';
    iconWrap.appendChild(createIcon('fa-solid fa-folder-open'));
    item.appendChild(iconWrap);

    const pathDiv = document.createElement('div');
    pathDiv.className = 'folder-item-path';
    pathDiv.title = folderPath;
    pathDiv.textContent = folderPath;
    item.appendChild(pathDiv);

    const openBtn = document.createElement('button');
    openBtn.className = 'folder-item-remove';
    openBtn.type = 'button';
    openBtn.title = 'Browse in Explorer';
    openBtn.style.cssText = 'color:var(--accent-cyan); margin-right:4px;';
    openBtn.appendChild(createIcon('fa-regular fa-folder-open'));
    openBtn.addEventListener('click', () => openFolderInExplorer(folderPath));
    item.appendChild(openBtn);

    const removeBtn = document.createElement('button');
    removeBtn.className = 'folder-item-remove';
    removeBtn.type = 'button';
    removeBtn.title = 'Remove this folder';
    removeBtn.appendChild(createIcon('fa-solid fa-xmark'));
    removeBtn.addEventListener('click', () => removeWatchFolder(index));
    item.appendChild(removeBtn);

    container.appendChild(item);
  });
}

function updateDashboardFolders() {
  const el = document.getElementById('stat-watch-path');
  if (!el) return;
  const folders = currentSettings.watchFolders || [];
  if (folders.length === 0) {
    el.textContent = 'No folders configured';
  } else if (folders.length === 1) {
    el.textContent = folders[0];
  } else {
    el.textContent = `${folders.length} folders monitored`;
    el.title = folders.join('\n');
  }
}

function removeWatchFolder(index) {
  if (!currentSettings) return;
  currentSettings.watchFolders.splice(index, 1);
  renderWatchFoldersList();
  updateDashboardFolders();
  updateStats();
  saveSettingsSilently();
}

async function openFolderInExplorer(folderPath) {
  const ok = await api.openFolder(folderPath);
  if (!ok) {
    alert('Could not open folder.');
  }
}

// ─── Category Cards & Rules ──────────────────────────────────────────────────
function renderCategoryCards() {
  const container = document.getElementById('category-cards-container');
  if (!container) return;
  container.textContent = '';

  const categories = currentSettings.categories || {};
  const metadata = currentSettings.categoryMetadata || {};

  Object.keys(categories).forEach(category => {
    const extensions = Array.isArray(categories[category]) ? categories[category] : [];
    const meta = metadata[category] || {};
    const iconClass = safeIconClass(meta.icon || defaultIcons[category] || 'fa-folder');
    const colorClass = safeColorClass(meta.color || defaultColors[category] || 'slate-gradient');
    const isMisc = category === 'Misc';
    const isCustom = meta.custom === true;

    const card = document.createElement('div');
    card.className = 'category-card';

    const header = document.createElement('div');
    header.className = 'category-card-header';

    const titleWrap = document.createElement('div');
    titleWrap.className = 'category-title';

    const badgeIcon = document.createElement('div');
    badgeIcon.className = `category-badge-icon ${colorClass}`;
    badgeIcon.appendChild(createIcon(`fa-solid ${iconClass}`));
    titleWrap.appendChild(badgeIcon);

    const h3 = document.createElement('h3');
    h3.textContent = category;
    titleWrap.appendChild(h3);
    header.appendChild(titleWrap);

    const actions = document.createElement('div');
    actions.className = 'category-card-actions';

    const countBadge = document.createElement('span');
    countBadge.className = 'ext-count-badge';
    countBadge.textContent = `${extensions.length} types`;
    actions.appendChild(countBadge);

    if (isCustom) {
      const delBtn = document.createElement('button');
      delBtn.className = 'btn-card-icon';
      delBtn.type = 'button';
      delBtn.title = 'Delete custom category';
      delBtn.appendChild(createIcon('fa-solid fa-trash-can'));
      delBtn.addEventListener('click', () => deleteCategory(category));
      actions.appendChild(delBtn);
    }

    header.appendChild(actions);
    card.appendChild(header);

    const pathSection = document.createElement('div');
    pathSection.className = 'category-card-path';
    const pathLabel = document.createElement('label');
    pathLabel.textContent = 'Organization Path';
    pathSection.appendChild(pathLabel);

    const preview = document.createElement('div');
    preview.className = 'path-preview';
    const code = document.createElement('code');
    code.textContent = getPreviewPathTemplate(category);
    preview.appendChild(code);
    pathSection.appendChild(preview);
    card.appendChild(pathSection);

    const tagsSection = document.createElement('div');
    tagsSection.className = 'category-card-tags';

    if (!isMisc) {
      const tagsLabel = document.createElement('label');
      tagsLabel.textContent = 'File Extensions';
      tagsSection.appendChild(tagsLabel);

      const tagsWrapper = document.createElement('div');
      tagsWrapper.className = 'tags-wrapper';

      extensions.forEach(ext => {
        const tag = document.createElement('span');
        tag.className = 'tag';
        tag.appendChild(document.createTextNode(`${ext} `));
        const removeIcon = createIcon('fa-solid fa-xmark');
        removeIcon.addEventListener('click', () => removeExtension(category, ext));
        tag.appendChild(removeIcon);
        tagsWrapper.appendChild(tag);
      });

      const addGroup = document.createElement('div');
      addGroup.className = 'add-tag-group';

      const input = document.createElement('input');
      input.type = 'text';
      input.className = 'input-add-tag';
      input.placeholder = 'e.g. .ts';
      input.addEventListener('keydown', (event) => {
        if (event.key === 'Enter') {
          event.preventDefault();
          addExtension(category, input);
        }
      });
      addGroup.appendChild(input);

      const addBtn = document.createElement('button');
      addBtn.className = 'btn-add-tag';
      addBtn.type = 'button';
      addBtn.appendChild(createIcon('fa-solid fa-plus'));
      addBtn.addEventListener('click', () => addExtension(category, input));
      addGroup.appendChild(addBtn);

      tagsWrapper.appendChild(addGroup);
      tagsSection.appendChild(tagsWrapper);
    } else {
      const defaultLabel = document.createElement('label');
      defaultLabel.textContent = 'Default Route';
      tagsSection.appendChild(defaultLabel);

      const p = document.createElement('p');
      p.style.cssText = 'font-size:11.5px; color:var(--text-muted); line-height:1.4;';
      p.textContent = 'Catches all unrecognized file types and extensions not mapped above.';
      tagsSection.appendChild(p);
    }

    card.appendChild(tagsSection);
    container.appendChild(card);
  });
}

function getPreviewPathTemplate(category) {
  const tmpl = currentSettings.folderTemplate || 'standard';
  switch (tmpl) {
    case 'clean': return `[Root] / ${category} / file.ext`;
    case 'category-ext': return `[Root] / ${category} / [ext] / file.ext`;
    case 'date-category': return `[Root] / [Date] / ${category} / file.ext`;
    case 'year-month-category': return `[Root] / [YYYY] / [Month] / ${category} / file.ext`;
    case 'custom': return `[Root] / ${currentSettings.customTemplateString || '{category}/{ext}'} / file.ext`;
    case 'standard':
    default: return `[Root] / [Date] / ${category} / [ext] / file.ext`;
  }
}

function removeExtension(category, ext) {
  if (!currentSettings) return;
  const index = currentSettings.categories[category].indexOf(ext);
  if (index > -1) {
    currentSettings.categories[category].splice(index, 1);
    renderCategoryCards();
    updateStats();
    saveSettingsSilently();
  }
}

function addExtension(category, input) {
  if (!currentSettings || !input) return;
  let ext = input.value.trim().toLowerCase();
  if (!ext) return;
  if (!ext.startsWith('.')) ext = '.' + ext;

  let exists = false;
  Object.keys(currentSettings.categories).forEach(cat => {
    if (currentSettings.categories[cat].includes(ext)) exists = true;
  });

  if (exists) {
    alert(`Extension "${ext}" is already configured!`);
    input.value = '';
    return;
  }

  currentSettings.categories[category].push(ext);
  input.value = '';
  renderCategoryCards();
  updateStats();
  saveSettingsSilently();
}

function deleteCategory(category) {
  if (!currentSettings || !confirm(`Delete custom category "${category}"?`)) return;
  delete currentSettings.categories[category];
  delete currentSettings.categoryMetadata[category];
  renderCategoryCards();
  updateStats();
  saveSettingsSilently();
}

// ─── Modal for New Category ──────────────────────────────────────────────────
let selectedModalIcon = 'fa-folder';
let selectedModalColor = 'primary-gradient';

function setupModal() {
  const modal = document.getElementById('modal-create-category');
  const openBtn = document.getElementById('btn-open-create-category');
  const closeBtn = document.getElementById('btn-close-cat-modal');
  const cancelBtn = document.getElementById('btn-cancel-cat-modal');
  const saveBtn = document.getElementById('btn-save-new-category');

  if (!modal) return;

  const openModal = () => {
    modal.classList.add('open');
    document.getElementById('modal-input-cat-name').value = '';
    document.getElementById('modal-input-cat-exts').value = '';
  };
  const closeModal = () => modal.classList.remove('open');

  openBtn.addEventListener('click', openModal);
  closeBtn.addEventListener('click', closeModal);
  cancelBtn.addEventListener('click', closeModal);

  // Icon picker
  document.querySelectorAll('#modal-icon-picker .icon-option').forEach(opt => {
    opt.addEventListener('click', () => {
      document.querySelectorAll('#modal-icon-picker .icon-option').forEach(o => o.classList.remove('selected'));
      opt.classList.add('selected');
      selectedModalIcon = safeIconClass(opt.getAttribute('data-icon'));
    });
  });

  // Color picker
  document.querySelectorAll('#modal-color-picker .color-option').forEach(opt => {
    opt.addEventListener('click', () => {
      document.querySelectorAll('#modal-color-picker .color-option').forEach(o => o.classList.remove('selected'));
      opt.classList.add('selected');
      selectedModalColor = safeColorClass(opt.getAttribute('data-color'));
    });
  });

  // Save new category
  saveBtn.addEventListener('click', () => {
    const nameInput = document.getElementById('modal-input-cat-name');
    const extsInput = document.getElementById('modal-input-cat-exts');
    const catName = nameInput.value.trim();

    if (!catName) {
      alert('Please enter a category name.');
      return;
    }

    if (Object.prototype.hasOwnProperty.call(currentSettings.categories, catName)) {
      alert(`Category "${catName}" already exists.`);
      return;
    }

    const exts = extsInput.value
      .split(',')
      .map(e => e.trim().toLowerCase())
      .filter(Boolean)
      .map(e => e.startsWith('.') ? e : '.' + e);

    currentSettings.categories[catName] = exts;
    currentSettings.categoryMetadata[catName] = {
      icon: selectedModalIcon,
      color: selectedModalColor,
      custom: true
    };

    closeModal();
    renderCategoryCards();
    updateStats();
    saveSettingsSilently();
  });
}

// ─── Settings & Customization Save ───────────────────────────────────────────
async function saveSettingsSilently() {
  await api.saveSettings(currentSettings);
}

async function saveGeneralSettings() {
  currentSettings.stabilityDelay = parseInt(document.getElementById('input-stability-delay').value, 10) || 2;
  currentSettings.startupLaunch = document.getElementById('toggle-startup').checked;
  currentSettings.organizeOnLaunch = document.getElementById('toggle-organize-on-launch').checked;
  currentSettings.notificationsEnabled = document.getElementById('toggle-notifications').checked;

  const btn = document.getElementById('btn-save-settings');
  await flashButtonSuccess(btn, 'Settings Saved!');
}

async function saveCustomizationSettings() {
  const targetMode = document.querySelector('input[name="opt-target-mode"]:checked').value;
  currentSettings.targetMode = targetMode;
  currentSettings.customTargetFolder = document.getElementById('input-custom-target-path').value.trim();

  const tmpl = document.querySelector('input[name="opt-template"]:checked').value;
  currentSettings.folderTemplate = tmpl;
  currentSettings.customTemplateString = document.getElementById('input-custom-template-string').value.trim();

  currentSettings.dateFormat = document.getElementById('select-date-format').value;
  currentSettings.dateSource = document.getElementById('select-date-source').value;

  const dup = document.querySelector('input[name="opt-dup-handling"]:checked').value;
  currentSettings.duplicateHandling = dup;

  currentSettings.minFileSizeKB = parseFloat(document.getElementById('input-min-size').value) || 0;
  currentSettings.maxFileSizeMB = parseFloat(document.getElementById('input-max-size').value) || 0;

  const patterns = document.getElementById('input-excluded-patterns').value
    .split(',')
    .map(p => p.trim())
    .filter(Boolean);
  currentSettings.excludedFilenamePatterns = patterns;

  currentSettings.cleanFileNames = document.getElementById('toggle-clean-names').checked;
  currentSettings.lowercaseExtensions = document.getElementById('toggle-lowercase-ext').checked;
  currentSettings.autoDatePrefix = document.getElementById('toggle-date-prefix').checked;

  renderCategoryCards();
  const btn = document.getElementById('btn-save-customization');
  await flashButtonSuccess(btn, 'Options Saved!');
}

async function flashButtonSuccess(btn, message) {
  const originalNodes = Array.from(btn.childNodes).map(n => n.cloneNode(true));
  setButtonIconAndText(btn, 'fa-solid fa-spinner fa-spin', 'Saving...');
  btn.disabled = true;

  const success = await api.saveSettings(currentSettings);

  setTimeout(() => {
    btn.disabled = false;
    if (success) {
      setButtonIconAndText(btn, 'fa-solid fa-check', message);
      btn.style.background = 'var(--color-success)';
      updateDashboardFolders();
    } else {
      setButtonIconAndText(btn, 'fa-solid fa-xmark', 'Save Failed');
      btn.style.background = 'var(--color-error)';
    }
    setTimeout(() => {
      btn.textContent = '';
      originalNodes.forEach(n => btn.appendChild(n));
      btn.style.background = '';
    }, 2000);
  }, 400);
}

// ─── Category Distribution Breakdown Bar ────────────────────────────────────
function renderDistributionBar() {
  const barTrack = document.getElementById('dist-bar-track');
  const legendGrid = document.getElementById('dist-legend-grid');
  const totalLabel = document.getElementById('dist-total-label');
  if (!barTrack || !legendGrid) return;

  const categories = currentSettings ? currentSettings.categories : {};
  const metadata = currentSettings ? currentSettings.categoryMetadata : {};

  // Count success logs by category
  const counts = {};
  Object.keys(categories).forEach(c => { counts[c] = 0; });
  let totalOrganized = 0;

  currentLogs.forEach(l => {
    if (l.status === 'success') {
      totalOrganized++;
      const cat = l.category || 'Misc';
      counts[cat] = (counts[cat] || 0) + 1;
    }
  });

  if (totalLabel) totalLabel.textContent = `${totalOrganized} files organized`;

  barTrack.textContent = '';
  legendGrid.textContent = '';

  const catNames = Object.keys(counts);

  const appendLegendItem = (color, cat, count, pct) => {
    const leg = document.createElement('div');
    leg.className = 'dist-legend-item';

    const dot = document.createElement('span');
    dot.className = `dist-legend-dot ${color}`;
    leg.appendChild(dot);

    leg.appendChild(document.createTextNode(` ${cat}: `));

    const countSpan = document.createElement('span');
    countSpan.className = 'dist-legend-count';
    countSpan.textContent = `${count} (${pct}%)`;
    leg.appendChild(countSpan);

    legendGrid.appendChild(leg);
  };

  if (totalOrganized === 0) {
    const emptySeg = document.createElement('div');
    emptySeg.className = 'dist-bar-segment slate-gradient';
    emptySeg.style.width = '100%';
    emptySeg.style.opacity = '0.3';
    barTrack.appendChild(emptySeg);

    catNames.slice(0, 6).forEach(cat => {
      const meta = metadata[cat] || {};
      const color = safeColorClass(meta.color || defaultColors[cat] || 'slate-gradient');
      appendLegendItem(color, cat, 0, 0);
    });
    return;
  }

  catNames.forEach(cat => {
    const count = counts[cat] || 0;
    if (count > 0 || catNames.length <= 6) {
      const pct = Math.round((count / totalOrganized) * 100);
      const meta = metadata[cat] || {};
      const color = safeColorClass(meta.color || defaultColors[cat] || 'slate-gradient');

      if (count > 0) {
        const seg = document.createElement('div');
        seg.className = `dist-bar-segment ${color}`;
        seg.style.width = `${(count / totalOrganized) * 100}%`;
        seg.title = `${cat}: ${count} files (${pct}%)`;
        barTrack.appendChild(seg);
      }

      appendLegendItem(color, cat, count, pct);
    }
  });
}

// ─── Logs & Undo ─────────────────────────────────────────────────────────────
async function loadLogs() {
  currentLogs = await api.getLogs();
  renderLogs();
}

function normalizeStatus(status) {
  if (status === 'success' || status === 'info' || status === 'error') return status;
  return 'info';
}

function renderLogs() {
  const tableBody = document.getElementById('logs-table-body');
  const recentLogsContainer = document.getElementById('dashboard-recent-logs');

  const filteredLogs = currentLogs.filter(log => {
    if (activeFilter !== 'all' && log.status !== activeFilter) return false;
    if (searchKeyword) return (log.message || '').toLowerCase().includes(searchKeyword);
    return true;
  });

  tableBody.textContent = '';
  if (filteredLogs.length === 0) {
    const emptyRow = document.createElement('tr');
    emptyRow.className = 'empty-row';
    const td = document.createElement('td');
    td.colSpan = 4;
    td.appendChild(createEmptyState('fa-solid fa-clipboard-list', 'No matching logs found.'));
    emptyRow.appendChild(td);
    tableBody.appendChild(emptyRow);
  } else {
    filteredLogs.forEach(log => {
      const status = normalizeStatus(log.status);
      const row = document.createElement('tr');

      const timeTd = document.createElement('td');
      timeTd.className = 'timestamp-col';
      timeTd.textContent = formatLogTime(log.timestamp);
      row.appendChild(timeTd);

      const statusTd = document.createElement('td');
      const badge = document.createElement('span');
      badge.className = `log-status-badge ${status}`;
      const badgeIcon = status === 'success'
        ? 'fa-solid fa-circle-check'
        : status === 'error'
          ? 'fa-solid fa-circle-exclamation'
          : 'fa-solid fa-circle-info';
      badge.appendChild(createIcon(badgeIcon));
      badge.appendChild(document.createTextNode(' ' + status));
      statusTd.appendChild(badge);
      row.appendChild(statusTd);

      const msgTd = document.createElement('td');
      msgTd.textContent = log.message || '';
      row.appendChild(msgTd);

      const actionTd = document.createElement('td');
      actionTd.style.textAlign = 'right';
      const actionWrap = document.createElement('div');
      actionWrap.className = 'log-row-actions';
      actionWrap.style.justifyContent = 'flex-end';

      const targetPath = log.destination || log.source;
      if (targetPath) {
        const openBtn = document.createElement('button');
        openBtn.className = 'btn-table-action';
        openBtn.type = 'button';
        openBtn.title = 'Open containing folder';
        openBtn.appendChild(createIcon('fa-regular fa-folder-open'));
        openBtn.addEventListener('click', () => openPathInFolder(targetPath));
        actionWrap.appendChild(openBtn);
      }

      if (status === 'success' && log.destination) {
        const undoBtn = document.createElement('button');
        undoBtn.className = 'btn-table-action';
        undoBtn.type = 'button';
        undoBtn.title = 'Undo this file move';
        undoBtn.style.color = 'var(--accent-cyan)';
        undoBtn.appendChild(createIcon('fa-solid fa-rotate-left'));
        undoBtn.addEventListener('click', () => undoSpecificMove(log.destination));
        actionWrap.appendChild(undoBtn);
      }

      actionTd.appendChild(actionWrap);
      row.appendChild(actionTd);
      tableBody.appendChild(row);
    });
  }

  // Dashboard live panel – last 5
  recentLogsContainer.textContent = '';
  const recentLogs = currentLogs.filter(l => l.status === 'success' || l.status === 'error').slice(0, 5);

  if (recentLogs.length === 0) {
    recentLogsContainer.appendChild(createEmptyState('fa-solid fa-magnifying-glass', 'No recent file operations yet.'));
  } else {
    recentLogs.forEach(log => {
      const status = normalizeStatus(log.status);
      const logDiv = document.createElement('div');
      logDiv.className = 'live-log-item';

      const dot = document.createElement('span');
      dot.className = `live-log-dot ${status}`;
      logDiv.appendChild(dot);

      const content = document.createElement('div');
      content.className = 'live-log-content';

      const msg = document.createElement('p');
      msg.className = 'live-log-msg';
      msg.textContent = log.message || '';
      content.appendChild(msg);

      const time = document.createElement('span');
      time.className = 'live-log-time';
      time.textContent = formatLogTime(log.timestamp, true);
      content.appendChild(time);

      logDiv.appendChild(content);
      recentLogsContainer.appendChild(logDiv);
    });
  }
}

function openPathInFolder(targetPath) {
  api.openPath(targetPath);
}

async function undoSpecificMove(dstPath) {
  const history = await api.getUndoHistory();
  const match = history.find(h => h.destinationPath === dstPath && !h.undone);
  if (match) {
    const res = await api.undoMove(match.id);
    if (res.success) {
      alert(`Restored "${res.fileName}" back to original location.`);
    } else {
      alert(`Undo failed: ${res.message}`);
    }
  } else {
    alert('No active undo record found for this file.');
  }
}

function formatLogTime(isoString, timeOnly = false) {
  try {
    const date = new Date(isoString);
    const timeParts = date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' });
    if (timeOnly) return timeParts;
    const dateParts = date.toLocaleDateString([], { month: 'short', day: '2-digit' });
    return `${dateParts} ${timeParts}`;
  } catch {
    return String(isoString || '');
  }
}

function updateStats() {
  const successLogs = currentLogs.filter(log => log.status === 'success');
  document.getElementById('stat-files-count').textContent = successLogs.length;
  document.getElementById('stat-folders-count').textContent =
    (currentSettings && currentSettings.watchFolders) ? currentSettings.watchFolders.length : 0;

  if (currentSettings && currentSettings.categories) {
    const catKeys = Object.keys(currentSettings.categories);
    document.getElementById('stat-categories-count').textContent = catKeys.length;
    let totalExts = 0;
    catKeys.forEach(k => { totalExts += (currentSettings.categories[k] || []).length; });
    document.getElementById('stat-exts-count').textContent = `${totalExts} total extensions`;
  }

  const lastLog = currentLogs.find(l => l.status === 'success');
  if (lastLog) {
    document.getElementById('stat-last-action').textContent = (lastLog.category || 'Organized') + ' File';
    document.getElementById('stat-last-time').textContent = formatLogTime(lastLog.timestamp);
  } else {
    document.getElementById('stat-last-action').textContent = 'Idle';
    document.getElementById('stat-last-time').textContent = 'Awaiting files';
  }
}

// ─── Watcher Status ───────────────────────────────────────────────────────────
function updateWatcherStatusUI(isActive) {
  const statusDot  = document.getElementById('status-dot');
  const statusText = document.getElementById('status-text');
  const toggleBtn  = document.getElementById('btn-toggle-service');

  if (isActive) {
    statusDot.className = 'status-dot online';
    statusText.textContent = 'Organizer Active';
    setButtonIconAndText(toggleBtn, 'fa-solid fa-pause', 'Pause Service');
    toggleBtn.className = 'status-toggle-btn btn-secondary';
  } else {
    statusDot.className = 'status-dot offline';
    statusText.textContent = 'Organizer Paused';
    setButtonIconAndText(toggleBtn, 'fa-solid fa-play', 'Resume Service');
    toggleBtn.className = 'status-toggle-btn btn-primary';
  }
}

// ─── Event Listeners ──────────────────────────────────────────────────────────
function setupEventListeners() {
  // Add watch folder
  document.getElementById('btn-add-watch-folder').addEventListener('click', async () => {
    const defaultPath = (currentSettings.watchFolders && currentSettings.watchFolders.length > 0)
      ? currentSettings.watchFolders[currentSettings.watchFolders.length - 1]
      : null;
    const selectedPath = await api.selectFolder(defaultPath);
    if (selectedPath) {
      if (!currentSettings.watchFolders) currentSettings.watchFolders = [];
      if (currentSettings.watchFolders.includes(selectedPath)) {
        alert('This folder is already being monitored.');
        return;
      }
      currentSettings.watchFolders.push(selectedPath);
      renderWatchFoldersList();
      updateDashboardFolders();
      updateStats();
      saveSettingsSilently();
    }
  });

  // Dedicated Target Folder select
  document.getElementById('btn-select-target-folder').addEventListener('click', async () => {
    const selectedPath = await api.selectFolder();
    if (selectedPath) {
      document.getElementById('input-custom-target-path').value = selectedPath;
      currentSettings.customTargetFolder = selectedPath;
    }
  });

  // Target Mode radio change
  document.querySelectorAll('input[name="opt-target-mode"]').forEach(radio => {
    radio.addEventListener('change', (e) => {
      document.getElementById('custom-target-row').style.display = (e.target.value === 'custom-folder') ? 'block' : 'none';
    });
  });

  // Template radio change
  document.querySelectorAll('input[name="opt-template"]').forEach(radio => {
    radio.addEventListener('change', (e) => {
      document.getElementById('custom-template-input-row').style.display = (e.target.value === 'custom') ? 'block' : 'none';
    });
  });

  // Save buttons
  document.getElementById('btn-save-settings').addEventListener('click', saveGeneralSettings);
  document.getElementById('btn-save-customization').addEventListener('click', saveCustomizationSettings);

  // Clear Logs
  document.getElementById('btn-clear-logs').addEventListener('click', async () => {
    if (confirm('Clear all activity logs?')) {
      const success = await api.clearLogs();
      if (success) {
        currentLogs = [];
        renderLogs();
        updateStats();
        renderDistributionBar();
      }
    }
  });

  // Export CSV
  document.getElementById('btn-export-csv').addEventListener('click', async () => {
    await api.exportLogs('csv');
  });

  // Export JSON
  document.getElementById('btn-export-json').addEventListener('click', async () => {
    await api.exportLogs('json');
  });

  // Toggle Service
  document.getElementById('btn-toggle-service').addEventListener('click', async () => {
    const isActive = await api.toggleWatcher();
    updateWatcherStatusUI(isActive);
  });

  // Manual Scan
  const triggerManualScan = async (btnId) => {
    const btn = document.getElementById(btnId);
    const originalNodes = Array.from(btn.childNodes).map(n => n.cloneNode(true));
    setButtonIconAndText(btn, 'fa-solid fa-spinner fa-spin', 'Organizing...');
    btn.disabled = true;
    await api.triggerManualScan();
    setTimeout(() => {
      btn.disabled = false;
      setButtonIconAndText(btn, 'fa-solid fa-check', 'Complete!');
      setTimeout(() => {
        btn.textContent = '';
        originalNodes.forEach(n => btn.appendChild(n));
      }, 2000);
    }, 1000);
  };

  document.getElementById('btn-manual-scan-dash').addEventListener('click', () => triggerManualScan('btn-manual-scan-dash'));
  document.getElementById('btn-manual-scan-settings').addEventListener('click', () => triggerManualScan('btn-manual-scan-settings'));

  // Undo Last Move on Dashboard
  document.getElementById('btn-undo-last-dash').addEventListener('click', async () => {
    const res = await api.undoMove();
    if (res.success) {
      alert(`Restored "${res.fileName}" back to original location.`);
      renderLogs();
      updateStats();
    } else {
      alert(`Undo: ${res.message}`);
    }
  });

  // Open watch folder
  document.getElementById('btn-open-watch-folder').addEventListener('click', async () => {
    const folders = currentSettings && currentSettings.watchFolders;
    if (folders && folders.length > 0) {
      const ok = await api.openFolder(folders[0]);
      if (!ok) alert('Could not open folder.');
    } else {
      alert('No folder configured.');
    }
  });

  // Open tracker text file
  document.getElementById('btn-open-tracker').addEventListener('click', async () => {
    await api.openTrackerFile();
  });

  // Logs search
  document.getElementById('input-log-search').addEventListener('input', (e) => {
    searchKeyword = e.target.value.toLowerCase().trim();
    renderLogs();
  });

  // Log filter badges
  const filterBadges = document.querySelectorAll('.filter-badge');
  filterBadges.forEach(badge => {
    badge.addEventListener('click', () => {
      filterBadges.forEach(b => b.classList.remove('active'));
      badge.classList.add('active');
      activeFilter = badge.getAttribute('data-filter');
      renderLogs();
    });
  });
}
