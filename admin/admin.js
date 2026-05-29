/* ===============================
   D3X 3D — Admin JS
   =============================== */

const CAT_NAMES = {
    auto: 'Авто',
    decor: 'Декор',
    gifts: 'Подарок',
    services: 'Услуги',
    // Legacy
    aroma: 'Ароматизатор',
    accessories: 'Аксессуар',
    toppers: 'Топпер',
    clips: 'Клипса',
    cakes: 'Торт'
};

let PRODUCTS = [];
let CATEGORIES = [];
let filter = { q: '', cat: '', status: '' };

/* ===== API ===== */
async function api(action, options = {}) {
    const url = `index.php?action=${action}`;
    const res = await fetch(url, {
        method: options.method || 'GET',
        headers: options.body ? { 'Content-Type': 'application/json' } : {},
        body: options.body ? JSON.stringify(options.body) : undefined
    });
    return res.json();
}

async function uploadImage(file) {
    const fd = new FormData();
    fd.append('file', file);
    const res = await fetch('index.php?action=upload', { method: 'POST', body: fd });
    return res.json();
}

/* ===== Toast ===== */
let toastTimer = null;
function toast(message, isError = false) {
    const el = document.getElementById('toast');
    el.textContent = message;
    el.classList.toggle('is-error', isError);
    el.classList.add('is-visible');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.classList.remove('is-visible'), 2500);
}

/* ===== Rendering ===== */
function formatPrice(n) {
    return (n || 0).toLocaleString('ru-RU') + ' ₽';
}

// Глобальное состояние выделенных строк
const selection = new Set();

function statusBadge(status) {
    const map = {
        published: ['adm-status--published', '✅', 'Опубликован'],
        draft:     ['adm-status--draft', '📝', 'Черновик'],
        hidden:    ['adm-status--hidden', '🚫', 'Скрыт']
    };
    const [cls, ico, label] = map[status || 'published'] || map.published;
    return `<span class="adm-status ${cls}">${ico} ${label}</span>`;
}

function renderTable() {
    const body = document.getElementById('productsBody');
    const q = filter.q.toLowerCase();
    const cat = filter.cat;
    const status = filter.status || '';

    const list = PRODUCTS.filter((p) => {
        if (cat && p.cat !== cat) return false;
        if (q && !(p.title || '').toLowerCase().includes(q)) return false;
        if (status && (p.status || 'published') !== status) return false;
        return true;
    });

    document.getElementById('productCount').textContent = list.length;

    // Сбросим выбранные id, если они отфильтровались
    const visibleIds = new Set(list.map(p => p.id));
    [...selection].forEach(id => { if (!visibleIds.has(id)) selection.delete(id); });

    if (list.length === 0) {
        body.innerHTML = `
            <tr><td colspan="8">
                <div class="adm-empty">
                    <div class="adm-empty-ico">📦</div>
                    <div>${PRODUCTS.length === 0 ? 'Товаров пока нет — добавь первый' : 'Ничего не найдено'}</div>
                </div>
            </td></tr>
        `;
        updateBulkBar();
        return;
    }

    body.innerHTML = list.map((p) => {
        const c = CATEGORIES.find((c) => c.id === p.cat);
        const catTitle = c ? (c.short || c.title) : (CAT_NAMES[p.cat] || p.cat || '—');
        const isSel = selection.has(p.id);
        return `
        <tr data-id="${p.id}" class="${isSel ? 'is-selected' : ''}" draggable="true">
            <td>
                <input type="checkbox" class="adm-cb" data-row-cb ${isSel ? 'checked' : ''}>
            </td>
            <td>
                <div style="display:flex;align-items:center;gap:6px;">
                    <span class="adm-drag" title="Перетащить для изменения порядка">⋮⋮</span>
                    <div class="adm-row-img">
                        ${p.image ? `<img src="../${escapeHtml(p.image)}" alt="">` : escapeHtml(p.emoji || '📦')}
                    </div>
                </div>
            </td>
            <td>
                <div class="adm-row-title">${escapeHtml(p.title)}${mediaBadgesHTML(p)}</div>
                <div class="adm-row-desc">${escapeHtml(p.desc || '')}</div>
            </td>
            <td><span class="adm-badge">${escapeHtml(catTitle)}</span></td>
            <td><span class="adm-badge">${escapeHtml(p.tag || '—')}</span></td>
            <td>${statusBadge(p.status || 'published')}</td>
            <td class="adm-price">${formatPrice(p.price)}</td>
            <td>
                <div class="adm-row-actions">
                    <button class="adm-btn adm-btn--icon" data-edit title="Редактировать">✏️</button>
                    <button class="adm-btn adm-btn--icon danger" data-delete title="Удалить">🗑</button>
                </div>
            </td>
        </tr>
    `;}).join('');

    // Wire actions
    body.querySelectorAll('[data-edit]').forEach((btn) => {
        btn.addEventListener('click', (e) => {
            const id = e.target.closest('tr').dataset.id;
            openEdit(id);
        });
    });
    body.querySelectorAll('[data-delete]').forEach((btn) => {
        btn.addEventListener('click', async (e) => {
            const id = e.target.closest('tr').dataset.id;
            const p = PRODUCTS.find((x) => x.id === id);
            if (!confirm(`Удалить товар «${p.title}»?`)) return;
            const res = await api('delete', { method: 'POST', body: { id } });
            if (res.ok) {
                PRODUCTS = PRODUCTS.filter((x) => x.id !== id);
                renderTable();
                toast('Товар удалён');
            } else {
                toast(res.error || 'Ошибка удаления', true);
            }
        });
    });

    // Checkbox-выделение
    body.querySelectorAll('[data-row-cb]').forEach(cb => {
        cb.addEventListener('change', e => {
            const tr = e.target.closest('tr');
            const id = tr.dataset.id;
            if (e.target.checked) selection.add(id); else selection.delete(id);
            tr.classList.toggle('is-selected', e.target.checked);
            updateBulkBar();
            updateSelectAllState(list);
        });
        // Клик по строке (не кнопке/чекбоксу/драг-хендлу) — открывает редактирование
    });

    // Drag-and-drop reorder
    initRowDragDrop(body, list);

    updateBulkBar();
    updateSelectAllState(list);
}

function updateSelectAllState(list) {
    const all = document.getElementById('selectAll');
    if (!all) return;
    const total = list.length;
    const selVisible = list.filter(p => selection.has(p.id)).length;
    all.checked = total > 0 && selVisible === total;
    all.indeterminate = selVisible > 0 && selVisible < total;
}

function updateBulkBar() {
    const bar = document.getElementById('bulkBar');
    const cnt = document.getElementById('bulkCount');
    if (!bar || !cnt) return;
    if (selection.size > 0) {
        bar.hidden = false;
        cnt.textContent = selection.size;
    } else {
        bar.hidden = true;
    }
}

/* ===== Drag & Drop порядок товаров ===== */
let dragRowId = null;
function initRowDragDrop(body, list) {
    body.querySelectorAll('tr[draggable="true"]').forEach(tr => {
        tr.addEventListener('dragstart', e => {
            dragRowId = tr.dataset.id;
            tr.classList.add('is-dragging');
            e.dataTransfer.effectAllowed = 'move';
        });
        tr.addEventListener('dragend', () => {
            tr.classList.remove('is-dragging');
            body.querySelectorAll('.is-drag-over').forEach(x => x.classList.remove('is-drag-over'));
        });
        tr.addEventListener('dragover', e => {
            if (!dragRowId || dragRowId === tr.dataset.id) return;
            e.preventDefault();
            tr.classList.add('is-drag-over');
        });
        tr.addEventListener('dragleave', () => tr.classList.remove('is-drag-over'));
        tr.addEventListener('drop', async e => {
            e.preventDefault();
            tr.classList.remove('is-drag-over');
            if (!dragRowId || dragRowId === tr.dataset.id) return;
            const fromId = dragRowId;
            const toId = tr.dataset.id;
            dragRowId = null;

            // Локально перестроим
            const fromIdx = PRODUCTS.findIndex(p => p.id === fromId);
            const toIdx = PRODUCTS.findIndex(p => p.id === toId);
            if (fromIdx < 0 || toIdx < 0) return;
            const [moved] = PRODUCTS.splice(fromIdx, 1);
            PRODUCTS.splice(toIdx, 0, moved);
            renderTable();

            // Сохраним новый порядок на сервер
            const ids = PRODUCTS.map(p => p.id);
            const res = await api('reorder', { method: 'POST', body: { ids } });
            if (res.ok) toast('Порядок сохранён'); else toast('Ошибка сохранения порядка', true);
        });
    });
}

function escapeHtml(s) {
    return String(s || '').replace(/[&<>"']/g, (c) => ({
        '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
    }[c]));
}

/* ===== Modal ===== */
const modal = () => document.getElementById('editModal');
const form = () => document.getElementById('editForm');

function openEdit(id) {
    const p = PRODUCTS.find((x) => x.id === id);
    const isNew = !p;

    document.getElementById('modalTitle').textContent = isNew ? 'Добавить товар' : 'Редактирование товара';

    const f = form();
    f.reset();

    const set = (name, value) => {
        const el = f.querySelector(`[name="${name}"]`);
        if (el) {
            if (el.type === 'checkbox') el.checked = !!value;
            else el.value = value ?? '';
        }
    };

    const fallbackCat = (CATEGORIES[0] && CATEGORIES[0].id) || 'auto';
    set('id', p?.id || '');
    set('cat', p?.cat || fallbackCat);
    // Инициализируем путь из path[] или из cat+subcat для старых товаров
    const initPath = Array.isArray(p?.path) && p.path.length
        ? p.path.slice()
        : (p?.cat ? [p.cat, ...(p.subcat ? [p.subcat] : [])] : []);
    renderProductPathChain(initPath.length ? initPath : [p?.cat || fallbackCat]);
    set('emoji', p?.emoji || '');
    set('tag', p?.tag || '');
    set('title', p?.title || '');
    set('desc', p?.desc || '');
    set('price', p?.price || '');
    set('material', p?.material || '');
    set('size', p?.size || '');
    set('hang', p?.hang || '');
    set('scent', p?.scent || '');
    set('sale', !!p?.sale);
    set('oldPrice', p?.oldPrice || '');

    // Статус публикации (radio)
    const statusVal = p?.status || 'published';
    f.querySelectorAll('[name="status"]').forEach(r => { r.checked = (r.value === statusVal); });

    // SEO
    set('seoTitle', p?.seoTitle || '');
    set('seoDescription', p?.seoDescription || '');
    set('seoKeywords', p?.seoKeywords || '');
    set('imageAlt', p?.imageAlt || '');

    // Галерея: фото без лимита + видео + 360° вращение
    const images = Array.isArray(p?.images) && p.images.length
        ? p.images.slice()
        : (p?.image ? [p.image] : []);
    const videos = Array.isArray(p?.videos) ? p.videos.slice() : [];
    const spin = Array.isArray(p?.spin) ? p.spin.slice() : [];
    renderGallery(images, videos, spin);

    toggleOldPriceField();

    modal().classList.add('is-open');
    modal().setAttribute('aria-hidden', 'false');
}

function closeEdit() {
    modal().classList.remove('is-open');
    modal().setAttribute('aria-hidden', 'true');
}

function updateImagePreview(url) {
    // устаревшая функция, оставлена для совместимости
}

/* ===== Галерея: фото и видео без лимита ===== */
let galleryImages = [];
let galleryVideos = [];
let gallerySpin   = [];

function renderGallery(images, videos, spin) {
    galleryImages = Array.isArray(images) ? images.slice() : [];
    if (Array.isArray(videos)) galleryVideos = videos.slice();
    if (Array.isArray(spin)) gallerySpin = spin.slice();
    const box = document.getElementById('galleryBox');
    if (!box) return;

    // === ФОТО === (без лимита, первое = основное)
    const photoTiles = galleryImages.map((url, idx) => `
        <div class="adm-slot adm-slot--has" data-idx="${idx}" draggable="true" data-photo-drag="${idx}">
            <img class="adm-slot__img" src="../${escapeHtml(url)}" alt="">
            <button type="button" class="adm-slot__remove" data-remove-photo="${idx}" aria-label="Удалить">✕</button>
            <span class="adm-slot__badge ${idx === 0 ? 'adm-slot__badge--main' : ''}">${idx === 0 ? 'Основное' : 'Фото ' + (idx + 1)}</span>
        </div>
    `).join('');

    const addPhoto = `
        <label class="adm-slot">
            <input type="file" accept="image/*" hidden multiple data-upload-photo>
            <div class="adm-slot__empty">
                <span style="font-size:24px;">＋</span>
                <span>Добавить фото</span>
                <span style="font-size:10px;opacity:.6;margin-top:4px;">без лимита</span>
            </div>
        </label>
    `;

    // === ВИДЕО === (короткие 5–10с, без лимита количества)
    const videoTiles = galleryVideos.map((url, idx) => `
        <div class="adm-slot adm-slot--has adm-slot--video" data-vidx="${idx}">
            <video class="adm-slot__img" src="../${escapeHtml(url)}" muted playsinline></video>
            <button type="button" class="adm-slot__remove" data-remove-video="${idx}" aria-label="Удалить">✕</button>
            <span class="adm-slot__badge" style="background:#ff5b1f;">▶ Видео ${idx + 1}</span>
        </div>
    `).join('');

    const addVideo = `
        <label class="adm-slot">
            <input type="file" accept="video/mp4,video/webm,video/quicktime" hidden multiple data-upload-video>
            <div class="adm-slot__empty">
                <span style="font-size:24px;">▶</span>
                <span>Добавить видео</span>
                <span style="font-size:10px;opacity:.6;margin-top:4px;">5–10 сек, до 50 МБ</span>
            </div>
        </label>
    `;

    // === 360° ВРАЩЕНИЕ === (последовательность кадров, 12-36 рекомендовано)
    const spinTiles = gallerySpin.map((url, idx) => `
        <div class="adm-slot adm-slot--has" data-spinidx="${idx}" draggable="true" data-spin-drag="${idx}">
            <img class="adm-slot__img" src="../${escapeHtml(url)}" alt="">
            <button type="button" class="adm-slot__remove" data-remove-spin="${idx}" aria-label="Удалить">✕</button>
            <span class="adm-slot__badge" style="background:#3d3dff;">↻ ${idx + 1}</span>
        </div>
    `).join('');

    const addSpin = `
        <label class="adm-slot">
            <input type="file" accept="image/*" hidden multiple data-upload-spin>
            <div class="adm-slot__empty">
                <span style="font-size:24px;">↻</span>
                <span>Фото 360°</span>
                <span style="font-size:10px;opacity:.6;margin-top:4px;">12-36 кадров</span>
            </div>
        </label>
    `;

    box.innerHTML = `
        <div style="display:flex;flex-direction:column;gap:18px;width:100%;">
            <div>
                <div style="font-size:11px;text-transform:uppercase;letter-spacing:.1em;opacity:.6;margin-bottom:8px;">Фото (${galleryImages.length})</div>
                <div class="adm-gallery-grid">${photoTiles}${addPhoto}</div>
            </div>
            <div>
                <div style="font-size:11px;text-transform:uppercase;letter-spacing:.1em;opacity:.6;margin-bottom:8px;">Короткие видео (${galleryVideos.length})</div>
                <div class="adm-gallery-grid">${videoTiles}${addVideo}</div>
            </div>
            <div>
                <div style="font-size:11px;text-transform:uppercase;letter-spacing:.1em;opacity:.6;margin-bottom:8px;">360° вращение (${gallerySpin.length}) <span style="text-transform:none;opacity:.6;">— фото объекта с разных сторон, по порядку</span></div>
                <div class="adm-gallery-grid">${spinTiles}${addSpin}</div>
            </div>
        </div>
    `;

    // Загрузка фото (multiple)
    const photoInput = box.querySelector('[data-upload-photo]');
    if (photoInput) photoInput.addEventListener('change', async (e) => {
        const files = Array.from(e.target.files || []);
        if (!files.length) return;
        for (const file of files) {
            toast('Загрузка фото...');
            const res = await uploadImage(file);
            if (res.ok && res.type !== 'video') {
                galleryImages.push(res.url);
            } else if (res.ok && res.type === 'video') {
                toast('Это видео, добавьте в блок видео', true);
            } else {
                toast(res.error || 'Ошибка', true);
            }
        }
        renderGallery(galleryImages, galleryVideos, gallerySpin);
        toast('Фото добавлены');
    });

    // Загрузка видео (multiple, валидация длительности)
    const videoInput = box.querySelector('[data-upload-video]');
    if (videoInput) videoInput.addEventListener('change', async (e) => {
        const files = Array.from(e.target.files || []);
        if (!files.length) return;
        for (const file of files) {
            // Проверяем длительность
            const dur = await getVideoDuration(file).catch(() => null);
            if (dur && (dur < 1 || dur > 15)) {
                if (!confirm(`Видео ${dur.toFixed(1)}с — выходит за рекомендуемые 5–10с. Всё равно загрузить?`)) continue;
            }
            toast('Загрузка видео...');
            const res = await uploadImage(file);
            if (res.ok && res.type === 'video') {
                galleryVideos.push(res.url);
            } else {
                toast(res.error || 'Ошибка', true);
            }
        }
        renderGallery(galleryImages, galleryVideos, gallerySpin);
        toast('Видео добавлено');
    });

    // Удаление фото
    box.querySelectorAll('[data-remove-photo]').forEach((btn) => {
        btn.addEventListener('click', (e) => {
            const idx = parseInt(e.currentTarget.dataset.removePhoto, 10);
            galleryImages.splice(idx, 1);
            renderGallery(galleryImages, galleryVideos, gallerySpin);
        });
    });
    // Удаление видео
    box.querySelectorAll('[data-remove-video]').forEach((btn) => {
        btn.addEventListener('click', (e) => {
            const idx = parseInt(e.currentTarget.dataset.removeVideo, 10);
            galleryVideos.splice(idx, 1);
            renderGallery(galleryImages, galleryVideos, gallerySpin);
        });
    });

    // Загрузка кадров 360°
    const spinInput = box.querySelector('[data-upload-spin]');
    if (spinInput) spinInput.addEventListener('change', async (e) => {
        const files = Array.from(e.target.files || []);
        if (!files.length) return;
        // Сортируем файлы по имени для правильного порядка кадров
        files.sort((a, b) => a.name.localeCompare(b.name, undefined, { numeric: true }));
        for (const file of files) {
            toast('Загрузка кадра 360°...');
            const res = await uploadImage(file);
            if (res.ok && res.type !== 'video') {
                gallerySpin.push(res.url);
            } else if (res.ok) {
                toast('Сюда только фото', true);
            } else {
                toast(res.error || 'Ошибка', true);
            }
        }
        renderGallery(galleryImages, galleryVideos, gallerySpin);
        toast(`Добавлено кадров: ${files.length}`);
    });

    // Удаление кадра 360°
    box.querySelectorAll('[data-remove-spin]').forEach((btn) => {
        btn.addEventListener('click', (e) => {
            const idx = parseInt(e.currentTarget.dataset.removeSpin, 10);
            gallerySpin.splice(idx, 1);
            renderGallery(galleryImages, galleryVideos, gallerySpin);
        });
    });
    // Drag&drop порядок 360°
    let spinDragIdx = null;
    box.querySelectorAll('[data-spin-drag]').forEach((el) => {
        el.addEventListener('dragstart', () => { spinDragIdx = +el.dataset.spinDrag; el.style.opacity = '.4'; });
        el.addEventListener('dragend',   () => { el.style.opacity = '1'; });
        el.addEventListener('dragover', (e) => e.preventDefault());
        el.addEventListener('drop', (e) => {
            e.preventDefault();
            const dropIdx = +el.dataset.spinDrag;
            if (spinDragIdx === null || spinDragIdx === dropIdx) return;
            const moved = gallerySpin.splice(spinDragIdx, 1)[0];
            gallerySpin.splice(dropIdx, 0, moved);
            spinDragIdx = null;
            renderGallery(galleryImages, galleryVideos, gallerySpin);
        });
    });

    // Drag & drop реордер фото
    let dragIdx = null;
    box.querySelectorAll('[data-photo-drag]').forEach((el) => {
        el.addEventListener('dragstart', () => { dragIdx = parseInt(el.dataset.photoDrag, 10); el.style.opacity = '.4'; });
        el.addEventListener('dragend',   () => { el.style.opacity = '1'; });
        el.addEventListener('dragover', (e) => e.preventDefault());
        el.addEventListener('drop', (e) => {
            e.preventDefault();
            const dropIdx = parseInt(el.dataset.photoDrag, 10);
            if (dragIdx === null || dragIdx === dropIdx) return;
            const moved = galleryImages.splice(dragIdx, 1)[0];
            galleryImages.splice(dropIdx, 0, moved);
            dragIdx = null;
            renderGallery(galleryImages, galleryVideos, gallerySpin);
        });
    });
}

// Определение длительности видео без загрузки на сервер
function getVideoDuration(file) {
    return new Promise((resolve, reject) => {
        const v = document.createElement('video');
        v.preload = 'metadata';
        v.onloadedmetadata = () => { URL.revokeObjectURL(v.src); resolve(v.duration); };
        v.onerror = () => reject(new Error('Can\'t read video'));
        v.src = URL.createObjectURL(file);
    });
}

/* ===== Переключатель «Акция» ===== */
function toggleOldPriceField() {
    const checkbox = document.getElementById('f-sale');
    const field = document.getElementById('oldPriceField');
    if (!checkbox || !field) return;
    field.hidden = !checkbox.checked;
}

async function handleSave(e) {
    e.preventDefault();
    const f = form();
    const body = Object.fromEntries(new FormData(f).entries());
    body.price = parseInt(body.price, 10) || 0;
    body.oldPrice = parseInt(body.oldPrice, 10) || 0;
    body.sale = f.querySelector('[name="sale"]').checked;
    body.images = galleryImages.slice();
    body.videos = galleryVideos.slice();
    body.spin   = gallerySpin.slice();
    body.image = galleryImages[0] || '';
    body.path = productPath.slice();  // полный путь по дереву

    const saveBtn = document.getElementById('saveBtn');
    saveBtn.disabled = true;
    saveBtn.textContent = 'Сохранение...';

    const res = await api('save', { method: 'POST', body });

    saveBtn.disabled = false;
    saveBtn.textContent = 'Сохранить';

    if (!res.ok) {
        toast(res.error || 'Ошибка сохранения', true);
        return;
    }

    // Update local list
    const saved = res.product;
    const idx = PRODUCTS.findIndex((x) => x.id === saved.id);
    if (idx >= 0) PRODUCTS[idx] = saved;
    else PRODUCTS.push(saved);

    renderTable();
    closeEdit();
    toast('Сохранено');
}

/* ===============================
   Категории
   =============================== */
const catModal = () => document.getElementById('catModal');
const catForm = () => document.getElementById('catForm');

function switchTab(name) {
    document.querySelectorAll('.adm-tab').forEach((t) => {
        t.classList.toggle('is-active', t.dataset.tab === name);
    });
    document.querySelectorAll('.adm-pane').forEach((p) => {
        p.classList.toggle('is-active', p.dataset.pane === name);
    });
}

// Цепочка селектов по дереву: Кат → Подкат → Под-под → ...
let productPath = []; // текущий путь выбранных id по дереву

function refreshSubcatSelect(currentSubId) {
    // Обратная совместимость: просто перерисовываем цепочку.
    // Если передан только id второго уровня — добавим в path.
    const catSel = document.getElementById('f-cat');
    productPath = catSel?.value ? [catSel.value] : [];
    if (currentSubId) productPath.push(currentSubId);
    renderProductPathChain();
}

function renderProductPathChain(extraPath) {
    if (extraPath) productPath = extraPath.slice();
    const host = document.getElementById('subcatChain');
    const catSel = document.getElementById('f-cat');
    if (!host || !catSel) return;
    if (!catSel.value) { host.innerHTML = ''; return; }
    if (!productPath.length) productPath = [catSel.value];
    productPath[0] = catSel.value; // первый уровень — всегда текущая категория

    // Идём по дереву
    let node = CATEGORIES.find(c => c.id === productPath[0]);
    const selects = [];
    let level = 1;
    while (node && Array.isArray(node.subcategories) && node.subcategories.length) {
        const currentId = productPath[level] || '';
        const opts = '<option value="">— без подкатегории уровня ' + (level) + ' —</option>' +
            node.subcategories.map(s => `<option value="${escapeHtml(s.id)}" ${s.id === currentId ? 'selected' : ''}>${escapeHtml(s.emoji || '')} ${escapeHtml(s.title)}</option>`).join('');
        selects.push(`
            <select class="adm-input" data-path-level="${level}" style="margin-top:6px;">${opts}</select>
        `);
        if (!currentId) break;
        node = node.subcategories.find(s => s.id === currentId);
        level++;
    }
    host.innerHTML = selects.length
        ? `<p class="adm-hint" style="margin-bottom:4px;">Выбери вложенность (любяя глубина)</p>` + selects.join('')
        : '<p class="adm-hint">У этой категории нет подкатегорий</p>';

    host.querySelectorAll('[data-path-level]').forEach(sel => {
        sel.addEventListener('change', e => {
            const lvl = +e.target.dataset.pathLevel;
            productPath = productPath.slice(0, lvl);
            if (e.target.value) productPath.push(e.target.value);
            renderProductPathChain();
        });
    });
}

function refreshCatSelects() {
    // Фильтр в таблице товаров
    const filterSel = document.getElementById('catFilter');
    if (filterSel) {
        const current = filterSel.value;
        filterSel.innerHTML = '<option value="">Все категории</option>' +
            CATEGORIES.map((c) => `<option value="${escapeHtml(c.id)}">${escapeHtml(c.short || c.title)}</option>`).join('');
        filterSel.value = current;
    }
    // Селект в форме товара
    const catSel = document.getElementById('f-cat');
    if (catSel) {
        const current = catSel.value;
        if (CATEGORIES.length === 0) {
            catSel.innerHTML = '<option value="">— нет категорий, создайте первую —</option>';
        } else {
            catSel.innerHTML = CATEGORIES.map((c) =>
                `<option value="${escapeHtml(c.id)}">${escapeHtml(c.emoji || '')} ${escapeHtml(c.title)}</option>`
            ).join('');
            catSel.value = current || CATEGORIES[0].id;
        }
    }
}

function renderCatsTable() {
    const body = document.getElementById('catsBody');
    const count = document.getElementById('catCount');
    count.textContent = CATEGORIES.length;

    if (CATEGORIES.length === 0) {
        body.innerHTML = `
            <tr><td colspan="6">
                <div class="adm-empty">
                    <div class="adm-empty-ico">🗂</div>
                    <div>Категорий ещё нет — создайте первую</div>
                </div>
            </td></tr>
        `;
        return;
    }

    body.innerHTML = CATEGORIES.map((c) => {
        const cnt = PRODUCTS.filter((p) => p.cat === c.id).length;
        return `
            <tr data-id="${escapeHtml(c.id)}">
                <td><div class="adm-row-img" style="font-size:28px;">${escapeHtml(c.emoji || '📦')}</div></td>
                <td>
                    <div class="adm-row-title">${escapeHtml(c.title)}</div>
                    <div class="adm-row-desc">${escapeHtml(c.description || '')}</div>
                </td>
                <td><code style="font-size:12px;color:var(--text-dim);">${escapeHtml(c.id)}</code></td>
                <td><span class="adm-badge">${escapeHtml(c.tag || '—')}</span></td>
                <td class="adm-price" style="font-size:14px;">${cnt}</td>
                <td>
                    <div class="adm-row-actions">
                        <button class="adm-btn adm-btn--icon" data-cat-edit title="Редактировать">✏️</button>
                        <button class="adm-btn adm-btn--icon danger" data-cat-delete title="Удалить">🗑</button>
                    </div>
                </td>
            </tr>
        `;
    }).join('');

    body.querySelectorAll('[data-cat-edit]').forEach((btn) => {
        btn.addEventListener('click', (e) => {
            const id = e.target.closest('tr').dataset.id;
            openCatEdit(id);
        });
    });
    body.querySelectorAll('[data-cat-delete]').forEach((btn) => {
        btn.addEventListener('click', async (e) => {
            const id = e.target.closest('tr').dataset.id;
            const c = CATEGORIES.find((x) => x.id === id);
            const cnt = PRODUCTS.filter((p) => p.cat === id).length;
            let msg = `Удалить категорию «${c.title}»?`;
            if (cnt > 0) msg += `\n\n⚠️ В этой категории ${cnt} товар(ов). После удаления они останутся в базе, но не будут показаны на сайте.`;
            if (!confirm(msg)) return;
            const res = await api('cats_delete', { method: 'POST', body: { id } });
            if (res.ok) {
                CATEGORIES = CATEGORIES.filter((x) => x.id !== id);
                refreshCatSelects();
                renderCatsTable();
                renderTable();
                toast('Категория удалена');
            } else {
                toast(res.error || 'Ошибка удаления', true);
            }
        });
    });
}

function openCatEdit(id) {
    const c = CATEGORIES.find((x) => x.id === id);
    const isNew = !c;
    document.getElementById('catModalTitle').textContent = isNew ? 'Новая категория' : 'Редактирование категории';

    const f = catForm();
    f.reset();
    const set = (name, val) => {
        const el = f.querySelector(`[name="${name}"]`);
        if (el) el.value = val ?? '';
    };
    set('id', c?.id || '');
    set('title', c?.title || '');
    set('short', c?.short || '');
    set('emoji', c?.emoji || '');
    set('tag', c?.tag || '');
    set('description', c?.description || '');
    set('seoTitle', c?.seoTitle || '');
    set('seoDescription', c?.seoDescription || '');
    set('seoKeywords', c?.seoKeywords || '');

    // Подкатегории
    currentSubcats = Array.isArray(c?.subcategories) ? c.subcategories.slice() : [];
    renderSubcatEditor();

    catModal().classList.add('is-open');
    catModal().setAttribute('aria-hidden', 'false');
}

/* ===== Редактор подкатегорий ===== */
let currentSubcats = [];

function renderSubcatEditor() {
    const box = document.getElementById('subcatList');
    if (!box) return;
    if (!currentSubcats.length) {
        box.innerHTML = '<div style="opacity:.5;font-size:13px;padding:8px 0;">Пока нет подкатегорий</div>';
        return;
    }
    box.innerHTML = currentSubcats.map((s, i) => subcatTreeHTML(s, [i], 0)).join('');
    bindSubcatTreeEvents();
}

// Рекурсивный рендер узла дерева
// pathIdx — массив индексов [0,1,2] в currentSubcats
function subcatTreeHTML(node, pathIdx, depth) {
    const id = pathIdx.join('-');
    const children = Array.isArray(node.subcategories) ? node.subcategories : [];
    const indent = depth * 16;
    const colorBar = depth === 0 ? 'border-left:3px solid var(--accent);' : `border-left:3px solid rgba(255,91,31,${Math.max(0.15, 0.6 - depth * 0.12)});`;
    const hasSeo = !!(node.seoTitle || node.seoDescription || node.seoKeywords);
    return `
        <div style="padding:8px 0 8px ${indent}px;${colorBar};margin-left:${depth ? depth * 12 : 0}px;">
            <div style="display:grid;grid-template-columns:60px 1fr auto auto auto;gap:6px;align-items:center;">
                <input type="text" class="adm-input" value="${escapeHtml(node.emoji || '')}" maxlength="6" placeholder="🔖" data-sn-emoji="${id}" style="text-align:center;">
                <input type="text" class="adm-input" value="${escapeHtml(node.title || '')}" placeholder="Подкатегория${depth > 0 ? ' (уровень ' + (depth + 1) + ')' : ''}" data-sn-title="${id}">
                <button type="button" class="adm-btn adm-btn--ghost" data-sn-seo="${id}" title="SEO" style="padding:6px 10px;font-size:12px;${hasSeo ? 'color:var(--accent-2);' : ''}">🔍</button>
                <button type="button" class="adm-btn adm-btn--ghost" data-sn-add="${id}" title="Добавить вложенную" style="padding:6px 10px;font-size:12px;">＋ влож</button>
                <button type="button" class="adm-btn adm-btn--ghost" data-sn-remove="${id}" title="Удалить">✕</button>
            </div>
            <div id="seo-${id}" style="display:none;margin-top:6px;padding:8px;background:rgba(255,91,31,0.04);border-radius:8px;">
                <input type="text" class="adm-input" value="${escapeHtml(node.seoTitle || '')}" placeholder="SEO title («Премиум ...» — 60 символов)" data-sn-seoTitle="${id}" style="margin-bottom:6px;">
                <textarea class="adm-input adm-textarea" rows="2" placeholder="SEO description (Премиум ... — 150 символов)" data-sn-seoDesc="${id}" style="margin-bottom:6px;">${escapeHtml(node.seoDescription || '')}</textarea>
                <input type="text" class="adm-input" value="${escapeHtml(node.seoKeywords || '')}" placeholder="SEO keywords через запятую (премиум ...)" data-sn-seoKw="${id}">
            </div>
            ${children.length ? `<div style="margin-top:6px;">${children.map((c, i) => subcatTreeHTML(c, [...pathIdx, i], depth + 1)).join('')}</div>` : ''}
        </div>
    `;
}

function getSubcatByPath(pathIdxStr) {
    const idxs = pathIdxStr.split('-').map(Number);
    let arr = currentSubcats;
    let node = null;
    for (const i of idxs) {
        node = arr[i];
        arr = node?.subcategories || (node && (node.subcategories = []));
    }
    return node;
}

function removeSubcatByPath(pathIdxStr) {
    const idxs = pathIdxStr.split('-').map(Number);
    const last = idxs.pop();
    let arr = currentSubcats;
    for (const i of idxs) {
        arr = arr[i].subcategories || [];
    }
    arr.splice(last, 1);
}

function bindSubcatTreeEvents() {
    const box = document.getElementById('subcatList');
    if (!box) return;
    box.querySelectorAll('[data-sn-emoji]').forEach(inp => inp.addEventListener('input', e => {
        const n = getSubcatByPath(e.target.dataset.snEmoji);
        if (n) n.emoji = e.target.value;
    }));
    box.querySelectorAll('[data-sn-title]').forEach(inp => inp.addEventListener('input', e => {
        const n = getSubcatByPath(e.target.dataset.snTitle);
        if (n) n.title = e.target.value;
    }));
    box.querySelectorAll('[data-sn-add]').forEach(btn => btn.addEventListener('click', e => {
        const n = getSubcatByPath(e.currentTarget.dataset.snAdd);
        if (!n) return;
        if (!Array.isArray(n.subcategories)) n.subcategories = [];
        n.subcategories.push({ id: '', title: '', emoji: '', subcategories: [] });
        renderSubcatEditor();
    }));
    box.querySelectorAll('[data-sn-remove]').forEach(btn => btn.addEventListener('click', e => {
        const path = e.currentTarget.dataset.snRemove;
        const n = getSubcatByPath(path);
        if (!n) return;
        const hasChildren = (n.subcategories || []).length > 0;
        const msg = hasChildren
            ? `Удалить «${n.title}» и все вложенные подкатегории?`
            : `Удалить подкатегорию «${n.title}»?`;
        if (!confirm(msg)) return;
        removeSubcatByPath(path);
        renderSubcatEditor();
    }));

    // SEO toggle
    box.querySelectorAll('[data-sn-seo]').forEach(btn => btn.addEventListener('click', e => {
        const id = e.currentTarget.dataset.snSeo;
        const blk = document.getElementById('seo-' + id);
        if (blk) blk.style.display = blk.style.display === 'none' ? 'block' : 'none';
    }));
    // SEO inputs binding
    box.querySelectorAll('[data-sn-seoTitle]').forEach(inp => inp.addEventListener('input', e => {
        const n = getSubcatByPath(e.target.dataset.snSeotitle || e.target.getAttribute('data-sn-seoTitle'));
        if (n) n.seoTitle = e.target.value;
    }));
    box.querySelectorAll('[data-sn-seoDesc]').forEach(inp => inp.addEventListener('input', e => {
        const n = getSubcatByPath(e.target.getAttribute('data-sn-seoDesc'));
        if (n) n.seoDescription = e.target.value;
    }));
    box.querySelectorAll('[data-sn-seoKw]').forEach(inp => inp.addEventListener('input', e => {
        const n = getSubcatByPath(e.target.getAttribute('data-sn-seoKw'));
        if (n) n.seoKeywords = e.target.value;
    }));
}

function closeCatEdit() {
    catModal().classList.remove('is-open');
    catModal().setAttribute('aria-hidden', 'true');
}

async function handleCatSave(e) {
    e.preventDefault();
    const body = Object.fromEntries(new FormData(catForm()).entries());
    // Рекурсивно отправляем всё дерево
    body.subcategories = serializeSubcatTree(currentSubcats);

    function serializeSubcatTree(arr) {
        return (arr || [])
            .filter(s => (s.title || '').trim() !== '')
            .map(s => ({
                id: s.id || '',
                title: s.title.trim(),
                emoji: s.emoji || '',
                seoTitle: s.seoTitle || '',
                seoDescription: s.seoDescription || '',
                seoKeywords: s.seoKeywords || '',
                subcategories: serializeSubcatTree(s.subcategories || [])
            }));
    }

    const btn = document.getElementById('catSaveBtn');
    btn.disabled = true;
    btn.textContent = 'Сохранение...';

    const res = await api('cats_save', { method: 'POST', body });

    btn.disabled = false;
    btn.textContent = 'Сохранить';

    if (!res.ok) {
        toast(res.error || 'Ошибка сохранения', true);
        return;
    }

    const saved = res.category;
    const idx = CATEGORIES.findIndex((x) => x.id === saved.id);
    if (idx >= 0) CATEGORIES[idx] = saved;
    else CATEGORIES.push(saved);

    refreshCatSelects();
    renderCatsTable();
    renderTable();
    closeCatEdit();
    toast('Сохранено');
}

/* ===== Init ===== */
async function init() {
    // Загружаем категории и товары параллельно
    const [catRes, prodRes] = await Promise.all([
        api('cats_list'),
        api('list')
    ]);
    CATEGORIES = catRes.categories || [];
    PRODUCTS = prodRes.products || [];

    refreshCatSelects();
    renderTable();
    renderCatsTable();

    // Переключение вкладок
    document.querySelectorAll('.adm-tab').forEach((tab) => {
        tab.addEventListener('click', () => switchTab(tab.dataset.tab));
    });
    const goCats = document.getElementById('goCats');
    if (goCats) goCats.addEventListener('click', (e) => {
        e.preventDefault();
        closeEdit();
        switchTab('categories');
    });

    // Add product
    document.getElementById('addBtn').addEventListener('click', () => openEdit(null));

    // Add category
    document.getElementById('addCatBtn').addEventListener('click', () => openCatEdit(null));

    // Search + filter
    document.getElementById('search').addEventListener('input', (e) => {
        filter.q = e.target.value;
        renderTable();
    });
    document.getElementById('catFilter').addEventListener('change', (e) => {
        filter.cat = e.target.value;
        renderTable();
    });
    // Фильтр по статусу
    const statusFilter = document.getElementById('statusFilter');
    if (statusFilter) {
        statusFilter.addEventListener('change', (e) => {
            filter.status = e.target.value;
            renderTable();
        });
    }

    // Select all
    const selectAllEl = document.getElementById('selectAll');
    if (selectAllEl) {
        selectAllEl.addEventListener('change', (e) => {
            const visible = filteredProducts();
            if (e.target.checked) visible.forEach(p => selection.add(p.id));
            else visible.forEach(p => selection.delete(p.id));
            renderTable();
        });
    }

    // Bulk clear
    document.getElementById('bulkClear')?.addEventListener('click', () => {
        selection.clear();
        renderTable();
    });

    // Bulk actions
    document.querySelectorAll('[data-bulk]').forEach(btn => {
        btn.addEventListener('click', () => handleBulkAction(btn.dataset.bulk));
    });

    // CSV export
    document.getElementById('exportCsvBtn')?.addEventListener('click', () => {
        window.location = 'index.php?action=csv_export';
    });

    // Modal close
    modal().querySelectorAll('[data-close]').forEach((el) => {
        el.addEventListener('click', closeEdit);
    });

    // Save form
    form().addEventListener('submit', handleSave);

    // Category modal: close + submit
    document.querySelectorAll('[data-cat-close]').forEach((el) => {
        el.addEventListener('click', closeCatEdit);
    });
    document.getElementById('catForm').addEventListener('submit', handleCatSave);

    // Кнопка «Добавить подкатегорию»
    const addSub = document.getElementById('addSubcatBtn');
    if (addSub) addSub.addEventListener('click', () => {
        currentSubcats.push({ id: '', title: '', emoji: '', subcategories: [] });
        renderSubcatEditor();
    });

    // Синхронизация цепочки при смене категории
    const catSel = document.getElementById('f-cat');
    if (catSel) catSel.addEventListener('change', () => renderProductPathChain([catSel.value]));

    // Переключение поля "старая цена" при тоггле акции
    const saleToggle = document.getElementById('f-sale');
    if (saleToggle) saleToggle.addEventListener('change', toggleOldPriceField);

    // ESC to close
    document.addEventListener('keydown', (e) => {
        if (e.key === 'Escape') {
            if (modal().classList.contains('is-open')) closeEdit();
            if (catModal().classList.contains('is-open')) closeCatEdit();
            const rm = document.getElementById('reviewModal');
            if (rm && rm.classList.contains('is-open')) closeReviewEdit();
        }
    });

    // Reviews + Site
    initReviewsModule();
    initSiteModule();
}

init();

/* ===============================
   Бейджи медиа в строке товара
   =============================== */
function mediaBadgesHTML(p) {
    const photos = Array.isArray(p.images) ? p.images.length : (p.image ? 1 : 0);
    const videos = Array.isArray(p.videos) ? p.videos.length : 0;
    const spin   = Array.isArray(p.spin)   ? p.spin.length   : 0;
    const parts = [];
    if (photos > 1) parts.push(`<span class="adm-badge" title="Фото">📷 ${photos}</span>`);
    if (videos) parts.push(`<span class="adm-badge" style="background:rgba(60,90,255,.18);color:#9bb0ff;" title="Видео">▶ ${videos}</span>`);
    if (spin) parts.push(`<span class="adm-badge" style="background:rgba(255,91,31,.18);color:#ffb98a;" title="360°">↻ ${spin}</span>`);
    return parts.length ? ' <span style="display:inline-flex;gap:4px;margin-left:6px;vertical-align:middle;">' + parts.join('') + '</span>' : '';
}

/* ===============================
   МОДУЛЬ: ОТЗЫВЫ
   =============================== */
let REVIEWS = [];

async function initReviewsModule() {
    const tab = document.querySelector('[data-tab="reviews"]');
    if (!tab) return;
    // Подгружаем при первом открытии вкладки или сразу:
    await loadReviewsList();

    document.getElementById('addReviewBtn')?.addEventListener('click', () => openReviewEdit(null));
    document.getElementById('reviewForm')?.addEventListener('submit', handleReviewSave);
    document.querySelectorAll('[data-review-close]').forEach(el => el.addEventListener('click', closeReviewEdit));
}

async function loadReviewsList() {
    const r = await api('reviews_list');
    REVIEWS = r.reviews || [];
    renderReviewsTable();
}

function renderReviewsTable() {
    const body = document.getElementById('reviewsBody');
    const count = document.getElementById('reviewsCount');
    if (!body) return;
    if (count) count.textContent = REVIEWS.length;
    if (!REVIEWS.length) {
        body.innerHTML = '<tr><td colspan="6" style="padding:30px;text-align:center;opacity:.5;">Пока нет отзывов</td></tr>';
        return;
    }
    body.innerHTML = REVIEWS.map(r => `
        <tr data-id="${escapeHtml(r.id)}">
            <td><div class="adm-row-title">${escapeHtml(r.name)}</div></td>
            <td><span class="adm-badge">${'★'.repeat(r.rating || 5)}</span></td>
            <td>${escapeHtml(r.date || '')}</td>
            <td>${escapeHtml(r.product || '—')}</td>
            <td><div class="adm-row-desc" style="max-width:400px;">${escapeHtml((r.text || '').slice(0, 120))}${(r.text || '').length > 120 ? '…' : ''}</div></td>
            <td>
                <div class="adm-row-actions">
                    <button class="adm-btn adm-btn--icon" data-rv-edit title="Редактировать">✏️</button>
                    <button class="adm-btn adm-btn--icon danger" data-rv-delete title="Удалить">🗑</button>
                </div>
            </td>
        </tr>
    `).join('');

    body.querySelectorAll('[data-rv-edit]').forEach(b => b.addEventListener('click', e => {
        const id = e.target.closest('tr').dataset.id;
        openReviewEdit(id);
    }));
    body.querySelectorAll('[data-rv-delete]').forEach(b => b.addEventListener('click', async e => {
        const id = e.target.closest('tr').dataset.id;
        if (!confirm('Удалить отзыв?')) return;
        const res = await api('reviews_delete', { method: 'POST', body: { id } });
        if (res.ok) { REVIEWS = REVIEWS.filter(x => x.id !== id); renderReviewsTable(); toast('Удалено'); }
        else toast(res.error || 'Ошибка', true);
    }));
}

function openReviewEdit(id) {
    const r = REVIEWS.find(x => x.id === id);
    document.getElementById('reviewModalTitle').textContent = r ? 'Редактирование отзыва' : 'Новый отзыв';
    const f = document.getElementById('reviewForm');
    f.reset();
    const set = (n, v) => { const el = f.querySelector(`[name="${n}"]`); if (el) el.value = v ?? ''; };
    set('id', r?.id || '');
    set('name', r?.name || '');
    set('rating', r?.rating || 5);
    set('date', r?.date || '');
    set('category', r?.category || '');
    set('product', r?.product || '');
    set('text', r?.text || '');
    const m = document.getElementById('reviewModal');
    m.classList.add('is-open');
    m.setAttribute('aria-hidden', 'false');
}

function closeReviewEdit() {
    const m = document.getElementById('reviewModal');
    if (m) { m.classList.remove('is-open'); m.setAttribute('aria-hidden', 'true'); }
}

async function handleReviewSave(e) {
    e.preventDefault();
    const body = Object.fromEntries(new FormData(e.target).entries());
    const btn = document.getElementById('reviewSaveBtn');
    btn.disabled = true; btn.textContent = 'Сохранение...';
    const res = await api('reviews_save', { method: 'POST', body });
    btn.disabled = false; btn.textContent = 'Сохранить';
    if (!res.ok) { toast(res.error || 'Ошибка', true); return; }
    const saved = res.review;
    const idx = REVIEWS.findIndex(x => x.id === saved.id);
    if (idx >= 0) REVIEWS[idx] = saved; else REVIEWS.unshift(saved);
    renderReviewsTable();
    closeReviewEdit();
    toast('Сохранено');
}

/* ===============================
   МОДУЛЬ: НАСТРОЙКИ САЙТА (HERO + контакты)
   =============================== */
async function initSiteModule() {
    const form = document.getElementById('siteForm');
    if (!form) return;
    const r = await api('site_get');
    const s = r.site || {};
    const hero = s.hero || {};
    const set = (n, v) => { const el = form.querySelector(`[name="${n}"]`); if (el) el.value = v ?? ''; };
    set('hero_badge', hero.badge);
    set('hero_title', hero.title);
    set('hero_subtitle', hero.subtitle);
    set('hero_video', hero.video);
    set('telegram', s.telegram);
    set('phone', s.phone);
    set('phoneDisplay', s.phoneDisplay);
    set('email', s.email);
    set('emailReal', s.emailReal);
    set('yaMapsUrl', s.yaMapsUrl);

    form.addEventListener('submit', async e => {
        e.preventDefault();
        const fd = Object.fromEntries(new FormData(form).entries());
        const body = {
            hero: { badge: fd.hero_badge, title: fd.hero_title, subtitle: fd.hero_subtitle, video: fd.hero_video },
            telegram: fd.telegram, phone: fd.phone, phoneDisplay: fd.phoneDisplay,
            email: fd.email, emailReal: fd.emailReal, yaMapsUrl: fd.yaMapsUrl
        };
        const btn = document.getElementById('siteSaveBtn');
        btn.disabled = true; btn.textContent = 'Сохранение...';
        const res = await api('site_save', { method: 'POST', body });
        btn.disabled = false; btn.textContent = 'Сохранить настройки';
        toast(res.ok ? 'Сохранено · обнови сайт чтобы увидеть' : (res.error || 'Ошибка'), !res.ok);
    });

    // Загрузка hero-видео файла
    document.getElementById('siteVideoUpload')?.addEventListener('change', async e => {
        const file = e.target.files?.[0]; if (!file) return;
        toast('Загрузка видео...');
        const res = await uploadImage(file);
        if (res.ok && res.type === 'video') {
            document.getElementById('hero_video').value = res.url;
            toast('Видео загружено. Нажми «Сохранить настройки»');
        } else {
            toast(res.error || 'Только видео', true);
        }
    });
}


/* ===============================
   Массовый импорт товаров из JSON
   =============================== */
(function () {
    const openBtn = document.getElementById('importBtn');
    const modal = document.getElementById('importModal');
    if (!openBtn || !modal) return;

    const open = () => { modal.classList.add('is-open'); modal.setAttribute('aria-hidden', 'false'); };
    const close = () => { modal.classList.remove('is-open'); modal.setAttribute('aria-hidden', 'true'); };

    openBtn.addEventListener('click', open);
    modal.querySelectorAll('[data-import-close]').forEach((el) => el.addEventListener('click', close));

    // Файл -> textarea
    document.getElementById('importFile').addEventListener('change', (e) => {
        const file = e.target.files?.[0];
        if (!file) return;
        const reader = new FileReader();
        reader.onload = (ev) => {
            document.getElementById('importText').value = ev.target.result;
        };
        reader.readAsText(file);
    });

    // Запуск импорта
    document.getElementById('importRun').addEventListener('click', async () => {
        const raw = document.getElementById('importText').value.trim();
        const mode = document.getElementById('importMode').value;
        const result = document.getElementById('importResult');
        const btn = document.getElementById('importRun');

        if (!raw) {
            result.textContent = 'Вставьте JSON или загрузите файл.';
            result.style.color = 'var(--danger)';
            return;
        }

        let parsed;
        try {
            parsed = JSON.parse(raw);
        } catch (err) {
            result.textContent = 'Ошибка парсинга JSON: ' + err.message;
            result.style.color = 'var(--danger)';
            return;
        }

        const products = Array.isArray(parsed) ? parsed : parsed.products;
        if (!Array.isArray(products)) {
            result.textContent = 'Нужен массив products или просто массив.';
            result.style.color = 'var(--danger)';
            return;
        }

        if (mode === 'replace' && !confirm(`Заменить ВСЕ товары на ${products.length} новых? Это необратимо.`)) {
            return;
        }

        btn.disabled = true;
        btn.textContent = 'Импорт...';
        result.textContent = '';

        const res = await api('bulk_import', { method: 'POST', body: { products, mode } });

        btn.disabled = false;
        btn.textContent = 'Импортировать';

        if (!res.ok) {
            result.innerHTML = '❌ ' + (res.error || 'Ошибка импорта');
            result.style.color = 'var(--danger)';
            return;
        }

        const msg = `✅ Импорт завершён: добавлено ${res.added}, обновлено ${res.updated}, всего в базе ${res.total}.`;
        const errTxt = res.errors && res.errors.length
            ? '<br><small style="color:var(--danger)">Ошибки: ' + res.errors.slice(0, 5).join('; ') + '</small>'
            : '';
        result.innerHTML = msg + errTxt;
        result.style.color = 'var(--success)';
        toast(`Импортировано: +${res.added}, обновлено ${res.updated}`);

        // Обновим список товаров
        const prodRes = await api('list');
        PRODUCTS = prodRes.products || [];
        renderTable();
    });
})();


/* ===============================
   Статистика посетителей в админке
   =============================== */
async function loadVisitorStats() {
    const root = document.getElementById('visitorStats');
    if (!root) return;
    try {
        const res = await fetch('../counter.php?t=' + Date.now(), { cache: 'no-store' });
        if (!res.ok) throw new Error('counter http ' + res.status);
        const j = await res.json();
        root.querySelectorAll('[data-stat]').forEach(card => {
            const k = card.dataset.stat;
            const num = card.querySelector('[data-num]');
            if (num && j[k] != null) num.textContent = Number(j[k]).toLocaleString('ru-RU');
        });
        const hint = document.getElementById('visitorStatsHint');
        if (hint) hint.style.display = 'none';
    } catch (e) {
        const hint = document.getElementById('visitorStatsHint');
        if (hint) hint.style.display = 'block';
    }
}

// Подгружаем стату при клике на вкладку "Сайт"
document.addEventListener('click', e => {
    const tab = e.target.closest('[data-tab="site"]');
    if (tab) loadVisitorStats();
});

// И на старте если вкладка site уже активна
if (document.querySelector('[data-tab="site"]')?.classList.contains('is-active')) {
    loadVisitorStats();
}


/* ===============================
   ОТФИЛЬТРОВАННЫЕ ТОВАРЫ (для select-all и bulk)
   =============================== */
function filteredProducts() {
    const q = (filter.q || '').toLowerCase();
    return PRODUCTS.filter(p => {
        if (filter.cat && p.cat !== filter.cat) return false;
        if (filter.status && (p.status || 'published') !== filter.status) return false;
        if (q && !(p.title || '').toLowerCase().includes(q)) return false;
        return true;
    });
}

/* ===============================
   МАССОВЫЕ ДЕЙСТВИЯ
   =============================== */
async function handleBulkAction(op) {
    const ids = [...selection];
    if (!ids.length) { toast('Не выбраны товары', true); return; }

    let payload = { ids, op };
    let confirmMsg = null;

    if (op === 'delete') {
        if (!confirm(`Удалить ${ids.length} товар(ов)? Это действие сохранится в истории и его можно откатить.`)) return;
        const res = await api('bulk_delete', { method: 'POST', body: { ids } });
        if (res.ok) {
            PRODUCTS = PRODUCTS.filter(p => !ids.includes(p.id));
            selection.clear();
            renderTable();
            toast(`Удалено: ${res.deleted}`);
        } else toast(res.error || 'Ошибка', true);
        return;
    }

    if (op === 'price_pct') {
        const v = prompt(`Изменить цену на % для ${ids.length} товар(ов).\nПример: 10 → +10%, -15 → -15%`, '10');
        if (v === null) return;
        const num = parseFloat(v);
        if (isNaN(num)) { toast('Не число', true); return; }
        payload.value = num;
    } else if (op === 'price_set') {
        const v = prompt(`Установить цену в ₽ для ${ids.length} товар(ов):`, '700');
        if (v === null) return;
        const num = parseInt(v, 10);
        if (isNaN(num) || num < 0) { toast('Не число', true); return; }
        payload.value = num;
    } else if (op === 'status') {
        const v = prompt(`Установить статус (published / draft / hidden) для ${ids.length} шт.:`, 'published');
        if (v === null) return;
        if (!['published','draft','hidden'].includes(v)) { toast('Неверный статус', true); return; }
        payload.value = v;
    } else if (op === 'cat') {
        const list = CATEGORIES.map((c,i) => `${i+1}. ${c.title} [${c.id}]`).join('\n');
        const v = prompt(`Перенести в категорию (введи ID):\n\n${list}`, CATEGORIES[0]?.id || '');
        if (v === null) return;
        if (!CATEGORIES.find(c => c.id === v)) { toast('Категория не найдена', true); return; }
        payload.value = v;
    } else if (op === 'sale_on' || op === 'sale_off') {
        // ничего не нужно
    } else {
        toast('Неизвестное действие', true);
        return;
    }

    const res = await api('bulk_update', { method: 'POST', body: payload });
    if (res.ok) {
        toast(`Обновлено: ${res.changed}`);
        await loadProductsLocal();
        renderTable();
    } else {
        toast(res.error || 'Ошибка', true);
    }
}

async function loadProductsLocal() {
    const r = await api('list');
    if (Array.isArray(r.products)) PRODUCTS = r.products;
}

/* ===============================
   ДАШБОРД
   =============================== */
async function loadDashboard() {
    const cards = document.getElementById('dashCards');
    const byCatBox = document.getElementById('dashByCat');
    const histBox = document.getElementById('dashHistory');
    if (!cards) return;
    cards.innerHTML = '<div style="opacity:.5;padding:20px;">Загрузка...</div>';

    let r;
    try { r = await api('dashboard_stats'); }
    catch (e) { cards.innerHTML = '<div style="color:#ff8080;padding:20px;">Не удалось загрузить статистику</div>'; return; }
    if (!r.ok) { cards.innerHTML = '<div style="color:#ff8080;padding:20px;">Ошибка загрузки</div>'; return; }

    const v = r.visitors || {};
    const formatN = n => Number(n || 0).toLocaleString('ru-RU');
    const formatRub = n => formatN(n) + ' ₽';

    cards.innerHTML = `
        <div class="adm-dash-card">
            <div class="adm-dash-card__num">${formatN(r.totalProducts)}</div>
            <div class="adm-dash-card__label">Всего товаров</div>
            <div class="adm-dash-card__sub">
                <span>✅ <b>${formatN(r.status?.published || 0)}</b></span>
                <span>📝 <b>${formatN(r.status?.draft || 0)}</b></span>
                <span>🚫 <b>${formatN(r.status?.hidden || 0)}</b></span>
            </div>
        </div>
        <div class="adm-dash-card">
            <div class="adm-dash-card__num">${formatN(r.categories)}</div>
            <div class="adm-dash-card__label">Категорий</div>
        </div>
        <div class="adm-dash-card">
            <div class="adm-dash-card__num">${formatN(r.reviews)}</div>
            <div class="adm-dash-card__label">Отзывов</div>
        </div>
        <div class="adm-dash-card">
            <div class="adm-dash-card__num">${formatRub(r.totalValue)}</div>
            <div class="adm-dash-card__label">Сумма каталога</div>
        </div>
        <div class="adm-dash-card">
            <div class="adm-dash-card__num">${formatN(r.withMedia)} / ${formatN(r.totalProducts)}</div>
            <div class="adm-dash-card__label">С фото</div>
            <div class="adm-dash-card__sub"><span>Без фото: <b>${formatN(r.noMedia)}</b></span></div>
        </div>
        ${v ? `
        <div class="adm-dash-card">
            <div class="adm-dash-card__num">${formatN(v.online)}</div>
            <div class="adm-dash-card__label">Сейчас на сайте</div>
            <div class="adm-dash-card__sub">
                <span>Сегодня: <b>${formatN(v.today)}</b></span>
                <span>Всего: <b>${formatN(v.total)}</b></span>
            </div>
        </div>` : ''}
        ${r.orders ? `
        <div class="adm-dash-card">
            <div class="adm-dash-card__num">${formatN(r.orders.total)}</div>
            <div class="adm-dash-card__label">Заказов всего</div>
            <div class="adm-dash-card__sub">
                <span>Последний: <b>${escapeHtml(r.orders.code)}</b></span>
            </div>
        </div>` : ''}
    `;

    // Bars: товары по категориям
    if (byCatBox) {
        const entries = Object.entries(r.byCat || {});
        const max = Math.max(1, ...entries.map(([,n]) => n));
        const titleById = {};
        CATEGORIES.forEach(c => { titleById[c.id] = c.short || c.title; });
        if (!entries.length) {
            byCatBox.innerHTML = '<div style="opacity:.5;font-size:13px;padding:10px;">Нет данных</div>';
        } else {
            byCatBox.innerHTML = entries
                .sort(([,a], [,b]) => b - a)
                .map(([id, n]) => `
                    <div class="adm-bar">
                        <div class="adm-bar__label">${escapeHtml(titleById[id] || id)}</div>
                        <div class="adm-bar__track"><div class="adm-bar__fill" style="width:${Math.round(n/max*100)}%;"></div></div>
                        <div class="adm-bar__num">${n}</div>
                    </div>
                `).join('');
        }
    }

    // Последние действия
    if (histBox) {
        if (!r.history || !r.history.length) {
            histBox.innerHTML = '<div style="opacity:.5;font-size:13px;padding:10px;">История пуста</div>';
        } else {
            histBox.innerHTML = r.history.map(h => `
                <div class="adm-history-item">
                    <span class="adm-history-item__time">${formatTimestamp(h.time)}</span>
                    <span>
                        <span class="adm-history-item__action">${escapeHtml(actionLabel(h.action))}</span>
                        ${h.note ? `<span class="adm-history-item__note"> · ${escapeHtml(h.note)}</span>` : ''}
                    </span>
                    <span class="adm-history-item__time">${h.count || ''}</span>
                </div>
            `).join('');
        }
    }
}

function formatTimestamp(ts) {
    if (!ts) return '';
    const d = new Date(ts * 1000);
    return d.toLocaleString('ru-RU', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' });
}

function actionLabel(a) {
    const map = {
        add: '➕ Добавлен',
        edit: '✏️ Изменён',
        delete: '🗑 Удалён',
        reorder: '↕ Порядок',
        import: '📥 Импорт',
        csv_import: '📥 Импорт CSV',
        bulk_delete: '🗑 Массовое удаление',
        bulk_price_pct: '% Цены изменены',
        bulk_price_set: '₽ Цены установлены',
        bulk_status: '📝 Статусы изменены',
        bulk_cat: '🗂 Категории изменены',
        bulk_sale_on: '🔥 Акции включены',
        bulk_sale_off: 'Акции выключены',
        restore: '↩ Откат'
    };
    return map[a] || a;
}

/* ===============================
   ИСТОРИЯ ИЗМЕНЕНИЙ
   =============================== */
async function loadHistory() {
    const body = document.getElementById('historyBody');
    const cnt = document.getElementById('historyCount');
    if (!body) return;
    body.innerHTML = '<tr><td colspan="5" style="opacity:.5;text-align:center;padding:20px;">Загрузка...</td></tr>';

    const r = await api('history_list');
    const list = r.history || [];
    cnt.textContent = list.length;

    if (!list.length) {
        body.innerHTML = `<tr><td colspan="5">
            <div class="adm-empty">
                <div class="adm-empty-ico">⏱</div>
                <div>История пока пуста — она появится после первых правок</div>
            </div>
        </td></tr>`;
        return;
    }

    body.innerHTML = list.map(h => `
        <tr data-id="${escapeHtml(h.id)}">
            <td><span style="font-family:'SF Mono',Consolas,monospace;font-size:12px;color:var(--text-muted);">${formatTimestamp(h.time)}</span></td>
            <td><span class="adm-badge">${escapeHtml(actionLabel(h.action))}</span></td>
            <td style="color:var(--text-muted);font-size:13px;">${escapeHtml(h.note || '')}</td>
            <td class="adm-price" style="font-size:14px;">${h.count || 0}</td>
            <td>
                <div class="adm-row-actions">
                    <button type="button" class="adm-btn adm-btn--ghost" data-restore title="Откатить к этому состоянию">↩ Откат</button>
                </div>
            </td>
        </tr>
    `).join('');

    body.querySelectorAll('[data-restore]').forEach(btn => {
        btn.addEventListener('click', async (e) => {
            const id = e.target.closest('tr').dataset.id;
            if (!confirm(`Откатить состояние товаров к этой версии?\n\nТекущее состояние тоже сохранится в истории, можно вернуть обратно.`)) return;
            const r = await api('history_restore', { method: 'POST', body: { id } });
            if (r.ok) {
                toast('Откат выполнен');
                await loadProductsLocal();
                renderTable();
                loadHistory();
            } else {
                toast(r.error || 'Ошибка отката', true);
            }
        });
    });
}

/* ===============================
   ВКЛАДКИ — подгрузка данных при открытии
   =============================== */
document.addEventListener('click', e => {
    const tab = e.target.closest('.adm-tab');
    if (!tab) return;
    const t = tab.dataset.tab;
    if (t === 'dashboard') loadDashboard();
    if (t === 'history') loadHistory();
});

// Кнопки обновления
document.getElementById('dashRefreshBtn')?.addEventListener('click', loadDashboard);
document.getElementById('historyRefreshBtn')?.addEventListener('click', loadHistory);

// Если стартовая вкладка = dashboard, грузим сразу
if (document.querySelector('[data-pane="dashboard"]')?.classList.contains('is-active')) {
    setTimeout(loadDashboard, 200);
}

/* ===============================
   CSV-ИМПОРТ (через ту же модалку Import)
   Если файл .csv — отправляем как FormData в csv_import
   =============================== */
(function patchImportRun() {
    const btn = document.getElementById('importRun');
    if (!btn) return;
    const fileInput = document.getElementById('importFile');
    const textarea = document.getElementById('importText');
    const modeSel = document.getElementById('importMode');
    const result = document.getElementById('importResult');

    btn.addEventListener('click', async () => {
        const file = fileInput?.files?.[0];
        const mode = modeSel?.value || 'append';

        // CSV ветка
        if (file && /\.csv$/i.test(file.name)) {
            result.innerHTML = '⏳ Импорт CSV...';
            const fd = new FormData();
            fd.append('file', file);
            fd.append('mode', mode);
            try {
                const res = await fetch('index.php?action=csv_import', { method: 'POST', body: fd });
                const j = await res.json();
                if (!j.ok) {
                    result.innerHTML = `❌ ${j.error || 'Ошибка'}`;
                    return;
                }
                result.innerHTML = `✅ CSV: добавлено <b>${j.added}</b>, обновлено <b>${j.updated}</b>` +
                    (j.errors?.length ? `<br><span style="color:#ff8080">Ошибок: ${j.errors.length}</span>` : '');
                await loadProductsLocal();
                renderTable();
            } catch (e) {
                result.innerHTML = '❌ ' + e.message;
            }
        }
    }, { capture: true }); // ставим до основного обработчика, чтобы перехватить CSV
})();
