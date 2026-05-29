// Reveal on scroll
const _io = new IntersectionObserver((entries) => {
  entries.forEach(e => { if (e.isIntersecting) { e.target.classList.add('in'); _io.unobserve(e.target); } });
}, { threshold: 0.12 });
document.querySelectorAll('.reveal').forEach(el => _io.observe(el));

/**
 * Universal media gallery: photos (unlimited) + short videos 5–10s (unlimited).
 * Usage: place a <div class="media-card" data-media='[{"type":"image","src":"..."},{"type":"video","src":"...","poster":"..."}]'></div>
 * Or: use <template> children inside element.
 */
function renderMediaCard(root){
  let data = [];
  const raw = root.getAttribute('data-media');
  if (raw) { try { data = JSON.parse(raw); } catch(e){ console.warn('bad data-media', e); } }
  if (!data.length) return;

  const main = document.createElement('div'); main.className = 'media-main';
  const badge = document.createElement('div'); badge.className = 'media-badge';
  const photoCount = data.filter(d=>d.type==='image').length;
  const videoCount = data.filter(d=>d.type==='video').length;
  if (photoCount) badge.innerHTML += `<span class="chip rounded-full px-2.5 py-1 text-[10px] uppercase tracking-wider">📷 ${photoCount}</span>`;
  if (videoCount) badge.innerHTML += `<span class="chip rounded-full px-2.5 py-1 text-[10px] uppercase tracking-wider" style="color:#ff5b1f">▶ ${videoCount} видео</span>`;
  main.appendChild(badge);

  const counter = document.createElement('div'); counter.className = 'media-counter';
  counter.textContent = `1 / ${data.length}`;
  main.appendChild(counter);

  const items = data.map((m, i) => {
    const wrap = document.createElement('div');
    wrap.className = 'media-item' + (i===0?' active':'');
    if (m.type === 'video'){
      const v = document.createElement('video');
      v.src = m.src; v.muted = true; v.loop = true; v.playsInline = true; v.preload = 'metadata';
      if (m.poster) v.poster = m.poster;
      wrap.appendChild(v);
    } else {
      const img = document.createElement('img');
      img.src = m.src; img.alt = m.alt || '';
      img.loading = 'lazy';
      wrap.appendChild(img);
    }
    main.appendChild(wrap);
    return wrap;
  });

  const thumbs = document.createElement('div'); thumbs.className = 'media-thumbs';
  data.forEach((m, i) => {
    const t = document.createElement('button'); t.type='button';
    t.className = 'media-thumb' + (i===0?' active':'');
    if (m.type === 'video'){
      const v = document.createElement('video'); v.src=m.src; v.muted=true; v.playsInline=true; v.preload='metadata';
      t.appendChild(v);
      const p = document.createElement('span'); p.className='play'; p.textContent='▶'; t.appendChild(p);
    } else {
      const img = document.createElement('img'); img.src = m.src; img.loading='lazy'; t.appendChild(img);
    }
    t.addEventListener('click', () => activate(i));
    thumbs.appendChild(t);
  });

  function activate(i){
    items.forEach((el,idx)=>{
      el.classList.toggle('active', idx===i);
      const v = el.querySelector('video');
      if (v){ if (idx===i) v.play().catch(()=>{}); else { v.pause(); v.currentTime = 0; } }
    });
    thumbs.querySelectorAll('.media-thumb').forEach((el,idx)=>el.classList.toggle('active', idx===i));
    counter.textContent = `${i+1} / ${data.length}`;
  }
  // autoplay first video if first item is video
  const firstVideo = items[0].querySelector('video');
  if (firstVideo) firstVideo.play().catch(()=>{});

  root.appendChild(main);
  root.appendChild(thumbs);
}
document.querySelectorAll('.media-card[data-media]').forEach(renderMediaCard);

/* =============================================================
   ДИНАМИЧЕСКАЯ ЗАГРУЗКА ТОВАРОВ ИЗ АДМИНКИ
   Источник: data/products.json (обновляется через /admin/)
   Формат товара: { id, title, desc, price, images:[], videos:[], cat, tag }
============================================================= */
async function loadFeaturedProducts() {
  const grid = document.getElementById('featured-grid');
  const fallback = document.getElementById('featured-fallback');
  if (!grid) return;

  try {
    const res = await fetch('data/products.json?t=' + Date.now(), { cache: 'no-store' });
    if (!res.ok) throw new Error('no products.json');
    const data = await res.json();
    const allProducts = Array.isArray(data.products) ? data.products : [];
    // Только опубликованные товары
    const products = allProducts.filter(p => (p.status ?? 'published') === 'published');
    if (!products.length) throw new Error('empty');

    // Фильтр: только товары с фото/видео — это и есть «хиты»
    const withMedia = products.filter(p =>
      (Array.isArray(p.images) && p.images.length) ||
      (Array.isArray(p.videos) && p.videos.length) ||
      p.image
    );
    // Если нет ни одного с медиа — берём первые 6 любых
    const top = (withMedia.length ? withMedia : products).slice(0, 6);

    grid.innerHTML = top.map(p => productCardHTML(p)).join('');

    // Инициализируем все медиа-карточки в новых элементах
    grid.querySelectorAll('.media-card[data-media]').forEach(renderMediaCard);
    if (fallback) fallback.remove();
  } catch (e) {
    console.warn('[D3X] products.json not available, showing fallback:', e);
    grid.style.display = 'none';
    if (fallback) fallback.hidden = false;
  }
}

// Реестр товаров (для корзины — нужны быстрые lookup'ы)
let PRODUCTS_INDEX = {};

function productCardHTML(p) {
  PRODUCTS_INDEX[p.id] = p;

  const images = (Array.isArray(p.images) && p.images.length ? p.images : (p.image ? [p.image] : []));
  const videos = Array.isArray(p.videos) ? p.videos : [];
  const spin = Array.isArray(p.spin) ? p.spin : [];
  const altText = (p.imageAlt && String(p.imageAlt).trim()) ? p.imageAlt : (p.title || '');

  const media = [
    ...images.map(src => ({ type: 'image', src: normalizeUrl(src), alt: altText })),
    ...videos.map(src => ({ type: 'video', src: normalizeUrl(src) })),
  ];

  const visual = media.length
    ? `<div class="media-card cursor-pointer" data-open-product="${escapeHtml(p.id)}" data-media='${JSON.stringify(media).replace(/'/g, "&#39;")}'></div>`
    : `<div class="viz aspect-[4/5] grid place-items-center text-6xl cursor-pointer" data-open-product="${escapeHtml(p.id)}">${p.emoji || '📦'}</div>`;

  const hasSale = p.sale && p.oldPrice && p.oldPrice > p.price;
  const price = p.price ? `${Number(p.price).toLocaleString('ru-RU')} ₽` : '';
  const oldPrice = hasSale ? `<span class="text-white/40 text-sm line-through ml-2">${Number(p.oldPrice).toLocaleString('ru-RU')} ₽</span>` : '';
  const tag = p.tag ? `<div class="absolute top-4 left-4 chip rounded-full px-3 py-1 text-xs z-10">${escapeHtml(p.tag)}</div>` : '';
  const saleBadge = p.sale ? `<div class="absolute top-4 right-4 chip rounded-full px-3 py-1 text-xs z-10" style="background:#ff5b1f;color:#fff;border-color:transparent;">SALE</div>` : '';
  const spinBadge = spin.length ? `<div class="absolute bottom-4 left-4 chip rounded-full px-3 py-1 text-xs z-10" style="background:#3d3dff;color:#fff;border-color:transparent;">↻ 360°</div>` : '';

  // Product JSON-LD внутри карточки — для поисковиков
  const ld = {
    '@context': 'https://schema.org',
    '@type': 'Product',
    name: p.title || '',
    description: (p.desc || '').slice(0, 300),
    sku: p.id || '',
    image: images.length ? images.map(u => location.origin + (u.startsWith('/') ? u : '/' + u)) : undefined,
    brand: { '@type': 'Brand', name: 'D3X' },
    offers: {
      '@type': 'Offer',
      priceCurrency: 'RUB',
      price: Number(p.price || 0),
      availability: 'https://schema.org/InStock',
      url: location.origin + '/p/' + p.id
    }
  };
  const ldJson = JSON.stringify(ld).replace(/</g, '\\u003c');

  return `
    <article class="card rounded-3xl overflow-hidden group reveal in flex flex-col" data-id="${escapeHtml(p.id || '')}" itemscope itemtype="https://schema.org/Product">
      <meta itemprop="name" content="${escapeHtml(p.title || '')}">
      <meta itemprop="sku" content="${escapeHtml(p.id || '')}">
      <a href="/p/${escapeHtml(p.id)}" class="sr-only" data-noopen tabindex="-1" aria-hidden="true">${escapeHtml(p.title || '')}</a>
      <script type="application/ld+json">${ldJson}<\/script>
      <div class="relative">
        ${tag}${saleBadge}${spinBadge}
        ${visual}
      </div>
      <div class="p-6 flex flex-col flex-1">
        <h3 class="font-display text-xl font-bold cursor-pointer" data-open-product="${escapeHtml(p.id)}" itemprop="name">${escapeHtml(p.title || '')}</h3>
        <p class="text-white/55 text-sm mt-2 line-clamp-2 flex-1" itemprop="description">${escapeHtml(p.desc || '')}</p>
        <div class="mt-5 flex items-end justify-between gap-3">
          <div itemprop="offers" itemscope itemtype="https://schema.org/Offer">
            <meta itemprop="priceCurrency" content="RUB">
            <meta itemprop="availability" content="https://schema.org/InStock">
            <div class="font-display text-2xl font-bold"><span itemprop="price" content="${Number(p.price || 0)}">${price}</span>${oldPrice}</div>
          </div>
          <button type="button" data-add-cart="${escapeHtml(p.id)}" class="btn-primary inline-flex items-center gap-2 px-4 py-2.5 rounded-full text-sm font-semibold whitespace-nowrap">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor"><path d="M7 18c-1.1 0-1.99.9-1.99 2S5.9 22 7 22s2-.9 2-2-.9-2-2-2zM1 2v2h2l3.6 7.59-1.35 2.45c-.16.28-.25.61-.25.96 0 1.1.9 2 2 2h12v-2H7.42c-.14 0-.25-.11-.25-.25l.03-.12L8.1 13h7.45c.75 0 1.41-.41 1.75-1.03l3.58-6.49c.08-.14.12-.31.12-.48 0-.55-.45-1-1-1H5.21l-.94-2H1zm16 16c-1.1 0-1.99.9-1.99 2s.89 2 1.99 2 2-.9 2-2-.9-2-2-2z"/></svg>
            В корзину
          </button>
        </div>
      </div>
    </article>
  `;
}

function normalizeUrl(src) {
  if (!src) return '';
  return src.startsWith('http') || src.startsWith('/') ? src : '/' + src;
}

function escapeHtml(str) {
  return String(str || '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

if (document.getElementById('featured-grid')) {
  loadFeaturedProducts();
}

/* =============================================================
   КАТАЛОГ ПО КАТЕГОРИЯМ
   Рендерит секции для каждой категории из data/categories.json,
   каждый якорь (#toppers, #clips, #cakes ...) ведёт к своей секции.
============================================================= */
async function loadCatalogSections() {
  const root = document.getElementById('cat-sections');
  if (!root) return;
  try {
    const [pRes, cRes] = await Promise.all([
      fetch('data/products.json?t=' + Date.now(), { cache: 'no-store' }),
      fetch('data/categories.json?t=' + Date.now(), { cache: 'no-store' })
    ]);
    const pData = pRes.ok ? await pRes.json() : { products: [] };
    const cData = cRes.ok ? await cRes.json() : { categories: [] };
    const allProducts = pData.products || [];
    // Только опубликованные товары видны на сайте
    const products = allProducts.filter(p => (p.status ?? 'published') === 'published');
    const categories = cData.categories || [];

    // Группировка устаревших категорий (если в БД остались товары со старыми cat'ами,
    // они подтянутся в правильную новую категорию по path[0] или маппингу)
    const groupMap = {
      aroma:   ['aroma'],
      toppers: ['toppers', 'cakes'],         // топперы + старые "cakes"
      auto:    ['auto', 'clips'],             // авто + старые клипсы
      home:    ['home', 'accessories', 'decor'], // дом = старые "accessories" и "decor"
      services:['services']
    };

    // Нормализуем path товаров: если товар попал в "родительскую" категорию через groupMap,
    // переписываем его path так, чтобы он начинался с реального parent-id.
    // Это нужно чтобы drill-down фильтр в категории работал по новой иерархии.
    const catParentByOldId = {};
    Object.entries(groupMap).forEach(([parent, oldIds]) => {
      oldIds.forEach(oid => { if (oid !== parent) catParentByOldId[oid] = parent; });
    });
    products.forEach(p => {
      const parent = catParentByOldId[p.cat];
      if (parent && (!Array.isArray(p.path) || p.path[0] !== parent)) {
        const tail = Array.isArray(p.path) && p.path.length ? p.path : [p.cat, p.subcat || ''].filter(Boolean);
        // Если path уже начинался со старого cat — заменим его на parent, добавив старый cat как уровень.
        p.path = [parent, ...tail.filter(seg => seg && seg !== parent)];
      }
    });

    root.innerHTML = categories.map(cat => {
      const includeIds = groupMap[cat.id] || [cat.id];
      const items = products.filter(p => includeIds.includes(p.cat));
      if (!items.length) return '';

      return `
        <section id="${escapeHtml(cat.id)}" class="reveal in" data-cat-section="${escapeHtml(cat.id)}" hidden>
          <button type="button" data-back-to-cats class="mb-6 inline-flex items-center gap-2 text-white/60 hover:text-white text-sm group transition">
            <span class="group-hover:-translate-x-1 transition">←</span> Все категории
          </button>
          <div class="flex items-end justify-between flex-wrap gap-3 mb-6">
            <div>
              <div class="text-d3x text-xs font-semibold tracking-widest uppercase">${escapeHtml(cat.tag || '')}</div>
              <h3 class="font-display text-3xl md:text-5xl font-bold mt-2">${escapeHtml(cat.emoji || '')} ${escapeHtml(cat.title || cat.short || '')}</h3>
              ${cat.description ? `<p class="text-white/55 text-sm mt-2 max-w-2xl">${escapeHtml(cat.description)}</p>` : ''}
            </div>
            <div class="text-white/40 text-sm">${items.length} ${pluralize(items.length, ['товар','товара','товаров'])}</div>
          </div>
          <div data-tree-filter="${escapeHtml(cat.id)}"></div>
          <div class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5 mt-6" data-cat-grid="${escapeHtml(cat.id)}">
            ${items.map(p => `<div data-path="${escapeHtml(JSON.stringify(p.path || [p.cat, p.subcat || ''].filter(Boolean)))}">${productCardHTML(p)}</div>`).join('')}
          </div>
        </section>
      `;
    }).join('');

    // Инициализация медиа-карточек
    root.querySelectorAll('.media-card[data-media]').forEach(renderMediaCard);

    // Иерархический drill-down фильтр для каждой категории
    root.querySelectorAll('[data-tree-filter]').forEach(host => {
      const catId = host.dataset.treeFilter;
      const cat = categories.find(c => c.id === catId);
      if (!cat) return;
      const grid = root.querySelector(`[data-cat-grid="${catId}"]`);
      // Стартовый путь = [catId]
      let currentPath = [catId];
      renderTreeFilter();

      function renderTreeFilter() {
        // breadcrumbs + текущий уровень chips
        let node = cat;
        const crumbs = [{ id: catId, title: cat.short || cat.title, emoji: cat.emoji || '' }];
        for (let i = 1; i < currentPath.length; i++) {
          const found = (node.subcategories || []).find(s => s.id === currentPath[i]);
          if (!found) break;
          node = found;
          crumbs.push({ id: found.id, title: found.title, emoji: found.emoji || '' });
        }

        const children = Array.isArray(node.subcategories) ? node.subcategories : [];

        // SEO-описание текущего узла (премиум-подача)
        const seoBlock = node.seoDescription
          ? `<div class="text-white/55 text-sm mt-1 mb-4 max-w-2xl">${escapeHtml(node.seoDescription)}</div>`
          : '';

        const crumbsHtml = crumbs.length > 1 ? `
          <div class="flex flex-wrap items-center gap-2 mb-2 text-sm">
            ${crumbs.map((c, i) => `
              <button data-crumb="${i}" class="chip rounded-full px-3 py-1 ${i === crumbs.length - 1 ? 'bg-d3x text-black border-transparent' : 'hover:text-white'}">${escapeHtml(c.emoji)} ${escapeHtml(c.title)}</button>
              ${i < crumbs.length - 1 ? '<span class="text-white/30">→</span>' : ''}
            `).join('')}
          </div>
        ` : '';

        const allCount = filterByPath(items, currentPath).length;
        const chipsHtml = children.length ? `
          <div class="flex flex-wrap gap-2 mb-2">
            <button data-drill="" class="chip rounded-full px-4 py-2 text-sm bg-d3x text-black border-transparent">Все · ${allCount}</button>
            ${children.map(s => {
              const subPath = [...currentPath, s.id];
              const count = filterByPath(items, subPath).length;
              if (!count) return '';
              const hasMore = (s.subcategories || []).length > 0;
              return `<button data-drill="${escapeHtml(s.id)}" class="chip rounded-full px-4 py-2 text-sm hover:text-white">${escapeHtml(s.emoji || '')} ${escapeHtml(s.title)} ${hasMore ? '<span class="opacity-50">›</span>' : ''} <span class="opacity-50">· ${count}</span></button>`;
            }).join('')}
          </div>
        ` : '';

        host.innerHTML = crumbsHtml + seoBlock + chipsHtml;

        host.querySelectorAll('[data-crumb]').forEach(btn => btn.addEventListener('click', () => {
          currentPath = currentPath.slice(0, +btn.dataset.crumb + 1);
          renderTreeFilter();
          applyFilter();
        }));
        host.querySelectorAll('[data-drill]').forEach(btn => btn.addEventListener('click', () => {
          const id = btn.dataset.drill;
          if (id) currentPath = [...currentPath, id];
          renderTreeFilter();
          applyFilter();
        }));
        applyFilter();
      }

      function applyFilter() {
        grid.querySelectorAll('[data-path]').forEach(card => {
          const productPath = JSON.parse(card.dataset.path || '[]');
          const match = currentPath.every((seg, i) => productPath[i] === seg);
          card.style.display = match ? '' : 'none';
        });
      }
    });
  } catch (e) {
    console.warn('[D3X] catalog sections failed:', e);
  }
}

// Считает товары, чей path начинается с заданного пути (префиксное совпадение)
function filterByPath(items, path) {
  return items.filter(p => {
    const productPath = Array.isArray(p.path) && p.path.length
      ? p.path
      : [p.cat, p.subcat || ''].filter(Boolean);
    return path.every((seg, i) => productPath[i] === seg);
  });
}

function pluralize(n, forms) {
  const mod10 = n % 10, mod100 = n % 100;
  if (mod10 === 1 && mod100 !== 11) return forms[0];
  if (mod10 >= 2 && mod10 <= 4 && (mod100 < 10 || mod100 >= 20)) return forms[1];
  return forms[2];
}

if (document.getElementById('cat-sections')) {
  loadCatalogSections().then(() => initCategoryView());
}

/* =============================================================
   ПОКАЗ ОДНОЙ КАТЕГОРИИ ПО КЛИКУ (главная: только плитки)
============================================================= */
function initCategoryView() {
  // Перехват кликов по карточкам категорий (ссылки на #aroma, #clips и т.д.)
  document.querySelectorAll('a[href^="#"]').forEach(a => {
    const hash = a.getAttribute('href') || '';
    if (hash.length < 2) return;
    const id = hash.slice(1);
    if (document.querySelector(`[data-cat-section="${CSS.escape(id)}"]`)) {
      a.addEventListener('click', e => {
        e.preventDefault();
        showOnlyCategory(id);
        history.pushState(null, '', '#' + id);
      });
    }
  });

  // Кнопки «← Все категории»
  document.addEventListener('click', e => {
    if (e.target.closest('[data-back-to-cats]')) {
      e.preventDefault();
      hideAllCategories();
      history.pushState(null, '', '#catalog');
      document.getElementById('catalog')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  });

  // Реакция на back/forward
  window.addEventListener('hashchange', () => syncCategoryFromHash());
  syncCategoryFromHash();
}

function syncCategoryFromHash() {
  const id = (location.hash || '').slice(1);
  if (id && document.querySelector(`[data-cat-section="${CSS.escape(id)}"]`)) {
    showOnlyCategory(id);
  } else {
    hideAllCategories();
  }
}

function showOnlyCategory(id) {
  const root = document.getElementById('cat-sections');
  if (!root) return;
  let found = null;
  root.querySelectorAll('[data-cat-section]').forEach(s => {
    if (s.dataset.catSection === id) { s.hidden = false; found = s; }
    else { s.hidden = true; }
  });
  if (found) {
    // Скроллим к секции с offset на шапку
    setTimeout(() => {
      const y = found.getBoundingClientRect().top + window.scrollY - 80;
      window.scrollTo({ top: y, behavior: 'smooth' });
    }, 50);
  }
}

function hideAllCategories() {
  document.querySelectorAll('[data-cat-section]').forEach(s => s.hidden = true);
}

/* =============================================================
   SEO: \u00a0JSON-LD ItemList \u0438\u0437 \u0434\u0435\u0440\u0435\u0432\u0430 \u043a\u0430\u0442\u0435\u0433\u043e\u0440\u0438\u0439 + \u043e\u0431\u044a\u0435\u0434\u0438\u043d\u0451\u043d\u043d\u044b\u0435 meta keywords
============================================================= */
async function injectCategorySeo() {
  try {
    const res = await fetch('data/categories.json?t=' + Date.now(), { cache: 'no-store' });
    if (!res.ok) return;
    const data = await res.json();
    const cats = data.categories || [];

    // Собираем все ключевые слова из всех узлов
    const allKw = new Set();
    function walk(nodes) {
      for (const n of nodes) {
        if (n.seoKeywords) n.seoKeywords.split(',').map(k => k.trim()).filter(Boolean).forEach(k => allKw.add(k));
        if (Array.isArray(n.subcategories)) walk(n.subcategories);
      }
    }
    walk(cats);

    // Обновляем meta keywords (объединяем с уже существующими)
    let meta = document.querySelector('meta[name="keywords"]');
    if (!meta) { meta = document.createElement('meta'); meta.name = 'keywords'; document.head.appendChild(meta); }
    const existing = (meta.content || '').split(',').map(k => k.trim()).filter(Boolean);
    const merged = Array.from(new Set([...existing, ...allKw]));
    meta.content = merged.join(', ');

    // JSON-LD: ItemList с категориями
    const itemList = {
      "@context": "https://schema.org",
      "@type": "ItemList",
      "name": "Премиум каталог D3X",
      "itemListElement": cats.map((c, i) => ({
        "@type": "ListItem",
        "position": i + 1,
        "name": c.seoTitle || c.title,
        "description": c.seoDescription || c.description || '',
        "url": location.origin + '/#' + c.id
      }))
    };
    const ld = document.createElement('script');
    ld.type = 'application/ld+json';
    ld.text = JSON.stringify(itemList);
    document.head.appendChild(ld);
  } catch (e) {
    console.warn('[D3X] SEO inject failed:', e);
  }
}
injectCategorySeo();

/* =============================================================
   ОТЗЫВЫ: data/reviews.json → фильтр + средний рейтинг + сетка
============================================================= */
const REVIEW_CATEGORY_LABELS = {
  aroma: 'Авто', accessories: 'Дом', toppers: 'Праздник', clips: 'Авто',
  decor: 'Декор', gifts: 'Подарки', services: '3D услуги', custom: 'Кастом'
};
// ЗАМЕНИ на URL своей организации в Y.Maps, когда зарегистрируешь карточку
const YA_MAPS_REVIEWS_URL = 'https://yandex.ru/maps/?ll=37.633600%2C55.779000&z=16&pt=37.633600,55.779000,pm2rdl';

let ALL_REVIEWS = [];
let REVIEW_FILTER = 'all';

async function loadReviews() {
  const grid = document.getElementById('reviews-grid');
  if (!grid) return;
  try {
    const res = await fetch('data/reviews.json?t=' + Date.now(), { cache: 'no-store' });
    if (!res.ok) throw new Error('no reviews.json');
    const data = await res.json();
    ALL_REVIEWS = Array.isArray(data.reviews) ? data.reviews : [];
    if (!ALL_REVIEWS.length) { grid.innerHTML = '<div class="text-white/40 col-span-full text-center py-8">Пока нет отзывов</div>'; return; }
    renderReviewsSummary();
    renderReviewsFilter();
    renderReviewsGrid();
  } catch (e) {
    console.warn('[D3X] reviews.json not available:', e);
    grid.innerHTML = '<div class="text-white/40 col-span-full text-center py-8">Отзывы временно недоступны</div>';
  }
}

function renderReviewsSummary() {
  const box = document.getElementById('reviews-summary');
  if (!box) return;
  const total = ALL_REVIEWS.length;
  const avg = total ? (ALL_REVIEWS.reduce((s, r) => s + (Number(r.rating) || 0), 0) / total) : 0;
  const stars = '★'.repeat(Math.round(avg)) + '☆'.repeat(5 - Math.round(avg));
  box.innerHTML = `
    <div class="font-display text-5xl font-bold text-d3x">${avg.toFixed(1)}</div>
    <div class="text-2xl tracking-widest mt-1" style="color:#ff7a3d;">${stars}</div>
    <div class="text-white/50 text-sm mt-2">${total} отзыв${total % 10 === 1 && total % 100 !== 11 ? '' : (total % 10 >= 2 && total % 10 <= 4 && (total % 100 < 10 || total % 100 >= 20) ? 'а' : 'ов')}</div>
    <a href="${YA_MAPS_REVIEWS_URL}" target="_blank" rel="noopener" class="text-d3x text-sm font-semibold hover:underline mt-3 inline-block">Все отзывы на Яндекс Картах →</a>
  `;
}

function renderReviewsFilter() {
  const box = document.getElementById('reviews-filter');
  if (!box) return;
  const cats = Array.from(new Set(ALL_REVIEWS.map(r => r.category).filter(Boolean)));
  const tabs = [
    { id: 'all', label: 'Все', count: ALL_REVIEWS.length },
    ...cats.map(c => ({
      id: c,
      label: REVIEW_CATEGORY_LABELS[c] || c,
      count: ALL_REVIEWS.filter(r => r.category === c).length
    }))
  ];
  box.innerHTML = tabs.map(t => `
    <button data-rfilter="${t.id}" class="chip rounded-full px-4 py-2 text-sm transition ${REVIEW_FILTER === t.id ? 'bg-d3x text-black border-transparent' : 'hover:text-white'}">
      ${t.label} <span class="opacity-50">· ${t.count}</span>
    </button>
  `).join('');
  box.querySelectorAll('[data-rfilter]').forEach(btn => {
    btn.addEventListener('click', () => {
      REVIEW_FILTER = btn.dataset.rfilter;
      renderReviewsFilter();
      renderReviewsGrid();
    });
  });
}

function reviewCardHTML(r) {
  const rating = Number(r.rating) || 5;
  const stars = '★'.repeat(rating) + '<span class="opacity-30">' + '★'.repeat(5 - rating) + '</span>';
  const initial = (r.name || '?').trim().charAt(0).toUpperCase();
  return `
    <article class="card rounded-3xl p-6 reveal in flex flex-col">
      <div class="flex items-center gap-3">
        <div class="w-11 h-11 rounded-full bg-d3x/15 grid place-items-center font-display font-bold text-d3x">${escapeHtml(initial)}</div>
        <div>
          <div class="font-display font-semibold">${escapeHtml(r.name || 'Аноним')}</div>
          <div class="text-xs text-white/40">${escapeHtml(r.date || '')}</div>
        </div>
        <div class="ml-auto text-d3x text-sm tracking-wider">${stars}</div>
      </div>
      ${r.product ? `<div class="mt-4 text-xs text-white/40 uppercase tracking-widest">${escapeHtml(r.product)}</div>` : ''}
      <p class="mt-3 text-white/75 text-[15px] leading-relaxed flex-1">${escapeHtml(r.text || '')}</p>
    </article>
  `;
}

function renderReviewsGrid() {
  const grid = document.getElementById('reviews-grid');
  if (!grid) return;
  const list = REVIEW_FILTER === 'all' ? ALL_REVIEWS : ALL_REVIEWS.filter(r => r.category === REVIEW_FILTER);
  const preview = list.slice(0, 4);
  grid.innerHTML = preview.map(reviewCardHTML).join('') ||
    '<div class="text-white/40 col-span-full text-center py-8">Нет отзывов в этой категории</div>';

  const wrap = document.getElementById('reviews-show-all-wrap');
  const label = document.getElementById('reviewsTotalLabel');
  if (wrap) {
    if (list.length > 4) {
      wrap.hidden = false;
      if (label) label.textContent = `(${list.length})`;
    } else {
      wrap.hidden = true;
    }
  }
}

function openReviewsModal() {
  const m = document.getElementById('reviewsModal');
  const inner = document.getElementById('reviews-modal-grid');
  if (!m || !inner) return;
  const list = REVIEW_FILTER === 'all' ? ALL_REVIEWS : ALL_REVIEWS.filter(r => r.category === REVIEW_FILTER);
  inner.innerHTML = list.map(reviewCardHTML).join('');
  m.classList.add('is-open');
  m.style.pointerEvents = 'auto';
  m.style.opacity = '1';
  m.setAttribute('aria-hidden', 'false');
  document.body.style.overflow = 'hidden';
}
function closeReviewsModal() {
  const m = document.getElementById('reviewsModal');
  if (!m) return;
  m.classList.remove('is-open');
  m.style.pointerEvents = 'none';
  m.style.opacity = '0';
  m.setAttribute('aria-hidden', 'true');
  document.body.style.overflow = '';
}

if (document.getElementById('reviews-grid')) {
  loadReviews();
  document.addEventListener('click', e => {
    if (e.target.closest('#reviewsShowAllBtn')) { openReviewsModal(); return; }
    if (e.target.closest('[data-reviews-close]')) { closeReviewsModal(); return; }
  });
  document.addEventListener('keydown', e => {
    if (e.key === 'Escape' && document.getElementById('reviewsModal')?.classList.contains('is-open')) closeReviewsModal();
  });
}

/* =============================================================
   КОРЗИНА (localStorage) + чекаут в Telegram
============================================================= */
const CART_KEY = 'd3x_cart_v2';
const CART_KEY_OLD = 'd3x_cart_v1';

const cart = {
  // items: { lineKey: { id, qty, colors: [...] } }
  // lineKey = id || id + '|' + colors.join(',')
  items: {},
  load() {
    try { this.items = JSON.parse(localStorage.getItem(CART_KEY) || '{}') || {}; } catch(_) { this.items = {}; }
    // Миграция со старого формата { id: qty } → { id: { id, qty, colors: [] } }
    if (!Object.keys(this.items).length) {
      try {
        const oldItems = JSON.parse(localStorage.getItem(CART_KEY_OLD) || '{}') || {};
        for (const [id, qty] of Object.entries(oldItems)) {
          if (typeof qty === 'number' && qty > 0) {
            this.items[id] = { id, qty, colors: [] };
          }
        }
      } catch (_) {}
    }
  },
  save() { localStorage.setItem(CART_KEY, JSON.stringify(this.items)); updateCartUI(); },
  // colors — массив из id цветов (можно пустой)
  add(id, qty = 1, colors = []) {
    const cleanColors = (colors || []).filter(Boolean);
    const key = cleanColors.length ? `${id}|${cleanColors.join(',')}` : id;
    if (this.items[key]) {
      this.items[key].qty += qty;
    } else {
      this.items[key] = { id, qty, colors: cleanColors };
    }
    this.save();
  },
  set(key, qty) {
    if (qty <= 0) delete this.items[key];
    else if (this.items[key]) this.items[key].qty = qty;
    this.save();
  },
  inc(key) { if (this.items[key]) this.set(key, this.items[key].qty + 1); },
  dec(key) { if (this.items[key]) this.set(key, this.items[key].qty - 1); },
  remove(key) { delete this.items[key]; this.save(); },
  clear() { this.items = {}; this.save(); },
  count() { return Object.values(this.items).reduce((s, item) => s + (item?.qty || 0), 0); },
  total() {
    return Object.values(this.items).reduce((s, item) => {
      const p = PRODUCTS_INDEX[item.id];
      if (!p) return s;
      const mult = colorMultiplier(item.colors);
      return s + Math.round((p.price || 0) * mult) * (item.qty || 0);
    }, 0);
  }
};
cart.load();

function formatRub(n) { return Number(n || 0).toLocaleString('ru-RU') + ' ₽'; }

function updateCartUI() {
  const badge = document.getElementById('cartBadge');
  if (badge) {
    const c = cart.count();
    badge.textContent = c;
    badge.style.transform = c > 0 ? 'scale(1)' : 'scale(0)';
  }
  // Обновляем drawer если открыт
  const drawer = document.getElementById('cartDrawer');
  if (drawer && drawer.classList.contains('is-open')) renderCartItems();
}

function openCart() {
  const drawer = document.getElementById('cartDrawer');
  if (!drawer) return;
  drawer.classList.add('is-open');
  drawer.style.pointerEvents = 'auto';
  drawer.style.opacity = '1';
  drawer.setAttribute('aria-hidden', 'false');
  const panel = document.getElementById('cartPanel');
  if (panel) panel.style.transform = 'translateX(0)';
  document.body.style.overflow = 'hidden';
  renderCartItems();
}

function closeCart() {
  const drawer = document.getElementById('cartDrawer');
  if (!drawer) return;
  drawer.classList.remove('is-open');
  drawer.style.pointerEvents = 'none';
  drawer.style.opacity = '0';
  drawer.setAttribute('aria-hidden', 'true');
  const panel = document.getElementById('cartPanel');
  if (panel) panel.style.transform = 'translateX(100%)';
  if (!document.getElementById('checkoutModal')?.classList.contains('is-open') &&
      !document.getElementById('productModal')?.classList.contains('is-open')) {
    document.body.style.overflow = '';
  }
}

function renderCartItems() {
  const box = document.getElementById('cartItems');
  const foot = document.getElementById('cartFoot');
  if (!box) return;
  const keys = Object.keys(cart.items);
  if (!keys.length) {
    box.innerHTML = `<div class="text-center text-white/50 py-12">
      <div class="text-5xl mb-3">🛒</div>
      <div class="font-display text-lg">Корзина пуста</div>
      <div class="text-sm mt-1">Добавьте товары из каталога</div>
    </div>`;
    foot.classList.add('hidden');
    return;
  }
  foot.classList.remove('hidden');
  box.innerHTML = keys.map(key => {
    const item = cart.items[key]; if (!item) return '';
    const p = PRODUCTS_INDEX[item.id]; if (!p) return '';
    const qty = item.qty;
    const colors = item.colors || [];
    const mult = colorMultiplier(colors);
    const unitPrice = Math.round((p.price || 0) * mult);
    const img = (p.images && p.images[0]) || p.image;
    const visual = img
      ? `<img src="${normalizeUrl(img)}" alt="" class="w-16 h-16 rounded-xl object-cover bg-black/30">`
      : `<div class="w-16 h-16 rounded-xl bg-white/5 flex items-center justify-center text-2xl">${p.emoji || '📦'}</div>`;
    const colorChips = colors.length ? `
      <div class="flex items-center gap-1 mt-1">
        ${colors.map(cid => {
          const cc = colorById(cid);
          if (!cc) return '';
          return `<span class="inline-block w-3.5 h-3.5 rounded-full" title="${escapeHtml(cc.name)}" style="background:${cc.hex};${cc.id === 'white' ? 'box-shadow:inset 0 0 0 1px rgba(255,255,255,0.2);' : ''}"></span>`;
        }).join('')}
        <span class="text-white/50 text-[11px] ml-1">${colors.length} цв.${mult > 1 ? ` ×${mult}` : ''}</span>
      </div>
    ` : '';
    return `
      <div class="flex items-center gap-3 p-3 rounded-2xl bg-white/[0.03] border border-white/5">
        ${visual}
        <div class="flex-1 min-w-0">
          <div class="font-display font-semibold truncate">${escapeHtml(p.title)}</div>
          ${colorChips}
          <div class="text-d3x font-bold text-sm mt-0.5">${formatRub(unitPrice * qty)}</div>
          <div class="flex items-center gap-2 mt-2">
            <button type="button" data-cart-dec="${escapeHtml(key)}" class="w-7 h-7 rounded-full bg-white/10 hover:bg-white/20 text-white">−</button>
            <span class="font-semibold min-w-[20px] text-center">${qty}</span>
            <button type="button" data-cart-inc="${escapeHtml(key)}" class="w-7 h-7 rounded-full bg-white/10 hover:bg-white/20 text-white">+</button>
          </div>
        </div>
        <button type="button" data-cart-remove="${escapeHtml(key)}" class="text-white/40 hover:text-d3x text-xl" aria-label="Удалить">✕</button>
      </div>
    `;
  }).join('');
  document.getElementById('cartTotal').textContent = formatRub(cart.total());

  box.querySelectorAll('[data-cart-inc]').forEach(b => b.addEventListener('click', () => cart.inc(b.dataset.cartInc)));
  box.querySelectorAll('[data-cart-dec]').forEach(b => b.addEventListener('click', () => cart.dec(b.dataset.cartDec)));
  box.querySelectorAll('[data-cart-remove]').forEach(b => b.addEventListener('click', () => cart.remove(b.dataset.cartRemove)));
}

/* === Чекаут === */
function openCheckout() {
  if (cart.count() === 0) { showToast('Корзина пуста'); return; }
  const m = document.getElementById('checkoutModal');
  if (!m) return;
  m.classList.add('is-open');
  m.style.pointerEvents = 'auto';
  m.style.opacity = '1';
  m.setAttribute('aria-hidden', 'false');
  document.body.style.overflow = 'hidden';
  renderCheckoutItems();
}

function closeCheckout() {
  const m = document.getElementById('checkoutModal');
  if (!m) return;
  m.classList.remove('is-open');
  m.style.pointerEvents = 'none';
  m.style.opacity = '0';
  m.setAttribute('aria-hidden', 'true');
  document.body.style.overflow = '';
}

function renderCheckoutItems() {
  const box = document.getElementById('checkoutItems');
  const totalEl = document.getElementById('checkoutTotal');
  if (!box) return;
  box.innerHTML = Object.values(cart.items).map(item => {
    const p = PRODUCTS_INDEX[item.id]; if (!p) return '';
    const colors = item.colors || [];
    const mult = colorMultiplier(colors);
    const unit = Math.round((p.price || 0) * mult);
    const colorPart = colors.length
      ? ` · ${colors.length} цв. (${colors.map(c => colorById(c)?.name || c).join(', ')})${mult > 1 ? ` ×${mult}` : ''}`
      : '';
    return `<div class="flex items-center justify-between text-white/70">
      <span>${p.emoji || '📦'} ${escapeHtml(p.title)}${escapeHtml(colorPart)} × ${item.qty}</span>
      <span class="font-semibold text-white">${formatRub(unit * item.qty)}</span>
    </div>`;
  }).join('');
  if (totalEl) totalEl.textContent = formatRub(cart.total());
}

async function fetchNextOrderNumber() {
  // Запрашиваем у сервера новый номер заказа.
  // Если сервер недоступен (нет PHP) — возвращаем локальный fallback из localStorage,
  // чтобы клиент всё равно увидел номер.
  try {
    const r = await fetch('order.php?next=1&t=' + Date.now(), { cache: 'no-store' });
    if (r.ok) {
      const j = await r.json();
      if (j && j.ok) return { number: j.number, code: j.code };
    }
  } catch (_) {}
  // Локальный fallback
  const KEY = 'd3x_local_order_no';
  let n = parseInt(localStorage.getItem(KEY) || '0', 10);
  if (!n || isNaN(n)) n = 1000;
  n += 1;
  localStorage.setItem(KEY, String(n));
  const yr = new Date().getFullYear();
  return { number: n, code: `D3X-${yr}-${String(n).padStart(4, '0')}` };
}

async function sendOrderToTelegram(formData) {
  // Заказ из корзины уходит через бот @d3x_orders_bot во все CHAT_IDS из js/config.js
  // (по умолчанию — личка владельца + @d3x_studio). Это поведение не меняем.
  const cfg = window.D3X_CONFIG;

  // Сначала получаем номер заказа (атомарно)
  const orderInfo = await fetchNextOrderNumber();

  if (!cfg || !cfg.BOT_TOKEN || !cfg.CHAT_IDS?.length) {
    showToast('Бот не настроен. Открываем чат…', true);
    setTimeout(() => window.open(cfg?.FALLBACK_TELEGRAM || 'https://t.me/d3x_studio', '_blank'), 700);
    return { ok: false, ...orderInfo };
  }
  const orderLines = Object.values(cart.items).map(item => {
    const p = PRODUCTS_INDEX[item.id]; if (!p) return '';
    const colors = item.colors || [];
    const mult = colorMultiplier(colors);
    const unit = Math.round((p.price || 0) * mult);
    const colorPart = colors.length
      ? `\n   🎨 Цвета (${colors.length}): ${colors.map(c => colorById(c)?.name || c).join(', ')}${mult > 1 ? ` — множитель ×${mult}` : ''}`
      : '';
    return `${p.emoji || '📦'} ${p.title} — ${item.qty} шт. × ${formatRub(unit)} = ${formatRub(unit * item.qty)}${colorPart}`;
  }).filter(Boolean).join('\n\n');

  const text = `🛒 <b>НОВЫЙ ЗАКАЗ D3X 3D</b>\n` +
    `🆔 Номер: <b>${escapeHtml(orderInfo.code)}</b>\n\n` +
    `${orderLines}\n\n` +
    `<b>Итого: ${formatRub(cart.total())}</b>\n\n` +
    `<b>Клиент:</b> ${escapeHtml(formData.name)}\n` +
    `<b>Телефон:</b> ${escapeHtml(formData.phone)}` +
    (formData.city ? `\n<b>Город/адрес:</b> ${escapeHtml(formData.city)}` : '') +
    (formData.comment ? `\n<b>Комментарий:</b> ${escapeHtml(formData.comment)}` : '');

  const url = `https://api.telegram.org/bot${cfg.BOT_TOKEN}/sendMessage`;
  const results = await Promise.allSettled(cfg.CHAT_IDS.map(chat_id =>
    fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ chat_id, text, parse_mode: 'HTML' })
    }).then(r => r.json())
  ));
  const ok = results.some(r => r.status === 'fulfilled' && r.value?.ok);
  if (!ok) {
    console.warn('Telegram order send failed', results);
    window.open(cfg.FALLBACK_TELEGRAM || 'https://t.me/d3x_studio', '_blank');
  }
  return { ok, ...orderInfo };
}

/* === 360° spin viewer === */
function buildSpinViewer(frames) {
  if (!frames || !frames.length) return '';
  const id = 'spin-' + Math.random().toString(36).slice(2, 8);
  // первый кадр предзагружаем как видимый
  setTimeout(() => attachSpinControls(id, frames.map(normalizeUrl)), 0);
  return `
    <div class="relative aspect-square bg-black rounded-2xl overflow-hidden select-none" id="${id}" style="cursor:ew-resize;touch-action:pan-y;">
      <img id="${id}-img" src="${normalizeUrl(frames[0])}" alt="" class="w-full h-full object-contain pointer-events-none" draggable="false">
      <div class="absolute top-3 left-3 chip rounded-full px-3 py-1 text-xs" style="background:#3d3dff;color:#fff;border-color:transparent;">↻ 360° · потяни</div>
      <div class="absolute bottom-3 left-1/2 -translate-x-1/2 text-white/60 text-xs">кадр <span id="${id}-i">1</span>/${frames.length}</div>
    </div>
  `;
}

function attachSpinControls(id, frames) {
  const root = document.getElementById(id); if (!root) return;
  const img = document.getElementById(id + '-img');
  const ind = document.getElementById(id + '-i');
  let frame = 0, dragging = false, startX = 0, startFrame = 0;
  const W = root.clientWidth || 300;

  function setFrame(i) {
    frame = ((i % frames.length) + frames.length) % frames.length;
    img.src = frames[frame];
    if (ind) ind.textContent = frame + 1;
  }
  function down(x) { dragging = true; startX = x; startFrame = frame; }
  function move(x) {
    if (!dragging) return;
    const dx = x - startX;
    const delta = Math.round((dx / W) * frames.length * 1.5);
    setFrame(startFrame + delta);
  }
  function up() { dragging = false; }

  root.addEventListener('mousedown', e => down(e.clientX));
  window.addEventListener('mousemove', e => move(e.clientX));
  window.addEventListener('mouseup', up);
  root.addEventListener('touchstart', e => down(e.touches[0].clientX), { passive: true });
  root.addEventListener('touchmove', e => move(e.touches[0].clientX), { passive: true });
  root.addEventListener('touchend', up);

  // Авто-вращение пока пользователь не тронул
  let autoTimer = setInterval(() => { if (!dragging) setFrame(frame + 1); }, 120);
  root.addEventListener('mousedown', () => clearInterval(autoTimer), { once: true });
  root.addEventListener('touchstart', () => clearInterval(autoTimer), { once: true });
}

/* === Палитра цветов 3D-печати === */
const D3X_COLORS = [
  { id: 'red',    name: 'Красный',    hex: '#dc2626' },
  { id: 'orange', name: 'Оранжевый',  hex: '#ff5b1f' },
  { id: 'brown',  name: 'Коричневый', hex: '#92400e' },
  { id: 'yellow', name: 'Жёлтый',     hex: '#facc15' },
  { id: 'purple', name: 'Фиолетовый', hex: '#9333ea' },
  { id: 'white',  name: 'Белый',      hex: '#f5f5f7' },
  { id: 'black',  name: 'Чёрный',     hex: '#0a0a0b' },
  { id: 'blue',   name: 'Синий',      hex: '#2563eb' },
  { id: 'green',  name: 'Зелёный',    hex: '#22c55e' }
];

function colorById(id) { return D3X_COLORS.find(c => c.id === id) || null; }
function colorMultiplier() { return 1; }

/* === Product modal (полная карточка с галереей, 360°, описанием, корзиной) === */
function openProductModal(id) {
  const p = PRODUCTS_INDEX[id]; if (!p) return;
  const body = document.getElementById('productModalBody'); if (!body) return;

  const images = (Array.isArray(p.images) && p.images.length ? p.images : (p.image ? [p.image] : []));
  const videos = Array.isArray(p.videos) ? p.videos : [];
  const spin = Array.isArray(p.spin) ? p.spin : [];

  const media = [
    ...images.map(src => ({ type: 'image', src: normalizeUrl(src), alt: p.title })),
    ...videos.map(src => ({ type: 'video', src: normalizeUrl(src) })),
  ];
  const gallery = media.length
    ? `<div class="media-card" data-media='${JSON.stringify(media).replace(/'/g, "&#39;")}'></div>`
    : `<div class="viz aspect-[4/5] grid place-items-center text-7xl">${p.emoji || '📦'}</div>`;

  const spinHtml = spin.length ? `<div class="mt-4">${buildSpinViewer(spin)}</div>` : '';

  const features = [
    p.material && p.material !== '—' ? ['🧪 Материал', p.material] : null,
    p.size && p.size !== '—' ? ['📐 Размер', p.size] : null,
    p.hang && p.hang !== '—' ? ['📌 Тип', p.hang] : null,
    p.scent && p.scent !== '—' ? ['💨 Аромат', p.scent] : null
  ].filter(Boolean);

  const hasSale = p.sale && p.oldPrice && p.oldPrice > p.price;

  // Single color palette HTML
  const paletteChips = D3X_COLORS.map(c => `
    <button type="button" class="d3x-palette-chip" data-palette-color="${c.id}" title="${escapeHtml(c.name)}" aria-label="${escapeHtml(c.name)}" style="display:inline-flex;flex-direction:column;align-items:center;gap:4px;padding:6px;border:none;background:none;cursor:pointer;">
      <span style="width:32px;height:32px;border-radius:50%;background:${c.hex};display:block;${c.id === 'white' ? 'box-shadow:inset 0 0 0 1px rgba(255,255,255,0.3);' : ''}"></span>
      <span style="font-size:10px;color:rgba(255,255,255,0.7);">${escapeHtml(c.name)}</span>
    </button>
  `).join('');

  body.innerHTML = `
    <div class="grid grid-cols-1 md:grid-cols-2 gap-6 p-6 md:p-8">
      <div>
        ${gallery}
        ${spinHtml}
      </div>
      <div class="flex flex-col">
        <div class="flex items-start justify-between gap-3">
          ${p.tag ? `<div class="chip rounded-full px-3 py-1 text-xs">${escapeHtml(p.tag)}</div>` : '<span></span>'}
          <button type="button" data-product-close class="text-white/60 hover:text-white text-2xl leading-none">✕</button>
        </div>
        <h2 class="font-display text-3xl md:text-4xl font-bold mt-3">${escapeHtml(p.title)}</h2>
        <p class="text-white/65 mt-3 leading-relaxed">${escapeHtml(p.desc)}</p>
        ${features.length ? `<div class="mt-5 grid grid-cols-2 gap-2 text-sm">
          ${features.map(([k,v]) => `<div class="bg-white/5 rounded-xl p-3"><div class="text-white/40 text-xs">${k}</div><div class="font-semibold mt-1">${escapeHtml(v)}</div></div>`).join('')}
        </div>` : ''}
        <!-- Цена -->
        <div class="mt-6 flex items-baseline gap-3">
          <div class="font-display text-2xl font-bold" data-base-price>${formatRub(p.price)}</div>
          ${hasSale ? `<div class="text-white/40 line-through">${formatRub(p.oldPrice)}</div>` : ''}
          <div class="text-white/40 text-sm">/ шт.</div>
        </div>

        <!-- 4 кнопки Цвет -->
        <div class="mt-5" data-color-picker="${escapeHtml(p.id)}">
          <div style="display:flex;flex-wrap:wrap;gap:8px;">
            ${[1,2,3,4].map(i => `
              <div style="position:relative;" data-color-group="${i}">
                <button type="button" data-color-btn="${i}" class="inline-flex items-center gap-2 px-4 py-2 rounded-full text-sm font-semibold border border-white/20 bg-white/[0.04] hover:bg-white/[0.08] transition">
                  <span data-color-btn-sw="${i}" style="width:16px;height:16px;border-radius:50%;background:transparent;border:2px dashed rgba(255,255,255,0.3);"></span>
                  <span data-color-btn-label="${i}">Цвет ${i}</span>
                </button>
                <div data-color-popup="${i}" hidden style="position:absolute;left:0;top:100%;margin-top:6px;padding:14px;border-radius:16px;background:rgba(20,20,28,0.97);border:1px solid rgba(255,255,255,0.1);backdrop-filter:blur(8px);z-index:50;min-width:240px;">
                  <div style="font-size:11px;color:rgba(255,255,255,0.5);margin-bottom:8px;text-transform:uppercase;letter-spacing:0.08em;">Цвет ${i}</div>
                  <div style="display:flex;flex-wrap:wrap;gap:6px;">${paletteChips}</div>
                </div>
              </div>
            `).join('')}
          </div>
        </div>

        <!-- Калькулятор количества -->
        <div class="mt-5 flex flex-wrap items-center gap-4 p-4 rounded-2xl bg-white/[0.04] border border-white/10">
          <div class="text-white/60 text-xs uppercase tracking-widest">Количество</div>
          <div class="flex items-center gap-1 bg-black/40 rounded-full p-1" data-pm-qty="${escapeHtml(p.id)}">
            <button type="button" data-qty-dec class="w-9 h-9 rounded-full bg-white/10 hover:bg-white/20 text-white text-lg font-bold">−</button>
            <input type="number" min="1" max="999" value="1" data-qty-input class="w-14 text-center bg-transparent text-white font-display font-bold text-lg outline-none [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none">
            <button type="button" data-qty-inc class="w-9 h-9 rounded-full bg-white/10 hover:bg-white/20 text-white text-lg font-bold">+</button>
          </div>
          <div class="flex-1 text-right min-w-0">
            <div class="text-white/40 text-xs uppercase tracking-widest">Итого</div>
            <div class="font-display text-2xl font-bold text-d3x" data-qty-total>${formatRub(p.price)}</div>
          </div>
        </div>

        <div class="mt-5 flex flex-wrap gap-3">
          <button type="button" data-add-cart-qty="${escapeHtml(p.id)}" class="btn-primary inline-flex items-center gap-2 px-6 py-3.5 rounded-full font-semibold flex-1 justify-center">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor"><path d="M7 18c-1.1 0-1.99.9-1.99 2S5.9 22 7 22s2-.9 2-2-.9-2-2-2zM1 2v2h2l3.6 7.59-1.35 2.45c-.16.28-.25.61-.25.96 0 1.1.9 2 2 2h12v-2H7.42c-.14 0-.25-.11-.25-.25l.03-.12L8.1 13h7.45c.75 0 1.41-.41 1.75-1.03l3.58-6.49c.08-.14.12-.31.12-.48 0-.55-.45-1-1-1H5.21l-.94-2H1zm16 16c-1.1 0-1.99.9-1.99 2s.89 2 1.99 2 2-.9 2-2-.9-2-2-2z"/></svg>
            Добавить в корзину
          </button>
          <a href="https://t.me/d3x_studio?text=${encodeURIComponent('Здравствуйте! Интересует: ' + p.title)}" target="_blank" rel="noopener" class="btn-ghost inline-flex items-center gap-2 px-5 py-3.5 rounded-full font-semibold text-white">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor"><path d="M22 3 2 10.5l6 2 2.5 7L14 14l6 6 2-17Z"/></svg>
            Telegram
          </a>
        </div>
      </div>
    </div>
  `;

  // init media gallery inside modal
  body.querySelectorAll('.media-card[data-media]').forEach(renderMediaCard);

  // === Выбор цвета: 4 кнопки ===
  const picker = body.querySelector('[data-color-picker]');
  const colorState = [null, null, null, null]; // 4 слота

  function recalcAll() {
    const totalInput = body.querySelector('[data-qty-input]');
    const totalEl = body.querySelector('[data-qty-total]');
    const q = Math.max(1, Math.min(999, parseInt(totalInput.value, 10) || 1));
    totalInput.value = q;
    if (totalEl) totalEl.textContent = formatRub(p.price * q);
  }

  // Для каждой из 4 кнопок
  [1,2,3,4].forEach(i => {
    const btn = body.querySelector(`[data-color-btn="${i}"]`);
    const popup = body.querySelector(`[data-color-popup="${i}"]`);
    const sw = body.querySelector(`[data-color-btn-sw="${i}"]`);
    const label = body.querySelector(`[data-color-btn-label="${i}"]`);

    btn.addEventListener('click', () => {
      // Закрыть все другие попапы
      [1,2,3,4].forEach(j => {
        if (j !== i) { const pp = body.querySelector(`[data-color-popup="${j}"]`); if (pp) pp.hidden = true; }
      });
      popup.hidden = !popup.hidden;
    });

    popup.querySelectorAll('[data-palette-color]').forEach(chip => {
      chip.addEventListener('click', () => {
        colorState[i - 1] = chip.dataset.paletteColor;
        const c = colorById(colorState[i - 1]);
        if (c) {
          sw.style.background = c.hex;
          sw.style.border = c.id === 'white' ? '2px solid rgba(255,255,255,0.3)' : 'none';
          label.textContent = c.name;
        }
        popup.hidden = true;
        picker.dataset.state = JSON.stringify(colorState.filter(Boolean));
      });
    });
  });

  // Сохраняем начальное состояние
  picker.dataset.state = JSON.stringify([]);

  // Калькулятор количества
  const qtyBox = body.querySelector('[data-pm-qty]');
  if (qtyBox) {
    qtyBox.querySelector('[data-qty-inc]').addEventListener('click', () => { const inp = qtyBox.querySelector('[data-qty-input]'); inp.value = (parseInt(inp.value, 10) || 1) + 1; recalcAll(); });
    qtyBox.querySelector('[data-qty-dec]').addEventListener('click', () => { const inp = qtyBox.querySelector('[data-qty-input]'); inp.value = (parseInt(inp.value, 10) || 1) - 1; recalcAll(); });
    qtyBox.querySelector('[data-qty-input]').addEventListener('input', recalcAll);
  }

  recalcAll();

  const m = document.getElementById('productModal');
  m.classList.add('is-open');
  m.style.pointerEvents = 'auto';
  m.style.opacity = '1';
  m.setAttribute('aria-hidden', 'false');
  document.body.style.overflow = 'hidden';
}

function closeProductModal() {
  const m = document.getElementById('productModal');
  if (!m) return;
  m.classList.remove('is-open');
  m.style.pointerEvents = 'none';
  m.style.opacity = '0';
  m.setAttribute('aria-hidden', 'true');
  document.body.style.overflow = '';
}

/* === Toast === */
let toastTimer = null;
function showToast(text, isError = false) {
  const t = document.getElementById('toast'); if (!t) return;
  t.textContent = text;
  t.style.background = isError ? '#dc2626' : '#ff5b1f';
  t.style.color = isError ? '#fff' : '#000';
  t.style.opacity = '1';
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { t.style.opacity = '0'; }, 2200);
}

/* === Global event delegation === */
document.addEventListener('click', e => {
  // Add to cart with quantity (из модалки)
  const addQtyBtn = e.target.closest('[data-add-cart-qty]');
  if (addQtyBtn) {
    const id = addQtyBtn.dataset.addCartQty;
    const p = PRODUCTS_INDEX[id];
    const qtyInput = document.querySelector(`[data-pm-qty="${CSS.escape(id)}"] [data-qty-input]`);
    const qty = Math.max(1, parseInt(qtyInput?.value, 10) || 1);
    // Получаем выбранный цвет из picker
    const pickerEl = document.querySelector(`[data-color-picker="${CSS.escape(id)}"]`);
    let colors = [];
    try { colors = JSON.parse(pickerEl?.dataset?.state || '[]').filter(Boolean); } catch(_) {}
    cart.add(id, qty, colors);
    showToast(`${p?.title || 'Товар'} × ${qty} в корзине`);
    return;
  }
  // Add to cart (quick add из карточки — 1 шт)
  const addBtn = e.target.closest('[data-add-cart]');
  if (addBtn) {
    const id = addBtn.dataset.addCart;
    const p = PRODUCTS_INDEX[id];
    cart.add(id, 1);
    showToast((p?.title || 'Товар') + ' добавлен в корзину');
    return;
  }
  // Open product modal
  const openP = e.target.closest('[data-open-product]');
  if (openP) { openProductModal(openP.dataset.openProduct); return; }
  // Cart drawer
  if (e.target.closest('#cartOpenBtn')) { openCart(); return; }
  if (e.target.closest('[data-cart-close]')) { closeCart(); return; }
  // Checkout modal
  if (e.target.closest('#cartCheckout')) { closeCart(); setTimeout(openCheckout, 200); return; }
  if (e.target.closest('[data-checkout-close]')) { closeCheckout(); return; }
  // Product modal close
  if (e.target.closest('[data-product-close]')) { closeProductModal(); return; }
});

// Checkout form
document.addEventListener('submit', async e => {
  if (e.target.id !== 'checkoutForm') return;
  e.preventDefault();
  const btn = document.getElementById('checkoutSubmit');
  const fd = Object.fromEntries(new FormData(e.target).entries());
  if (!fd.name || !fd.phone) { showToast('Заполните имя и телефон', true); return; }
  btn.disabled = true; btn.textContent = 'Отправка...';
  const res = await sendOrderToTelegram(fd);
  btn.disabled = false; btn.textContent = 'Отправить в Telegram →';
  if (res.ok) {
    cart.clear();
    closeCheckout();
    showOrderSuccess(res);
  }
});

/* === Окно «Заказ принят» с номером === */
function showOrderSuccess(info) {
  // Создаём модалку on-the-fly
  const m = document.createElement('div');
  m.className = 'fixed inset-0 z-[80] flex items-center justify-center p-4';
  m.style.background = 'rgba(0,0,0,0.85)';
  m.style.backdropFilter = 'blur(8px)';
  m.innerHTML = `
    <div class="card rounded-3xl max-w-md w-full p-7 md:p-8 text-center" style="animation:scaleIn .4s cubic-bezier(.34,1.56,.64,1);">
      <div class="text-6xl mb-3">✅</div>
      <div class="font-display text-2xl md:text-3xl font-bold">Заказ принят!</div>
      <p class="text-white/65 mt-3">Свяжемся с тобой в течение 1-2 часов для подтверждения.</p>
      <div class="mt-6 p-4 rounded-2xl border border-d3x/30 bg-d3x/5">
        <div class="text-white/50 text-xs uppercase tracking-widest">Номер заказа</div>
        <div class="font-display text-3xl md:text-4xl font-bold accent-gradient mt-1" id="orderCodeBig">${escapeHtml(info.code)}</div>
        <div class="text-white/40 text-sm mt-2">Сохрани, чтобы быстрее тебя найти</div>
        <button type="button" id="copyOrderCode" class="mt-3 text-xs text-white/70 hover:text-white">📋 Скопировать номер</button>
      </div>
      <div class="mt-6 flex flex-wrap gap-3 justify-center">
        <a href="https://t.me/d3x_studio" target="_blank" rel="noopener" class="btn-primary inline-flex items-center gap-2 px-5 py-3 rounded-full font-semibold text-sm">
          <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor"><path d="M22 3 2 10.5l6 2 2.5 7L14 14l6 6 2-17Z"/></svg>
          Открыть Telegram
        </a>
        <button type="button" data-success-close class="btn-ghost inline-flex items-center gap-2 px-5 py-3 rounded-full font-semibold text-sm text-white">
          Закрыть
        </button>
      </div>
    </div>
  `;
  document.body.appendChild(m);
  document.body.style.overflow = 'hidden';

  const close = () => { m.remove(); document.body.style.overflow = ''; };
  m.addEventListener('click', e => { if (e.target === m || e.target.closest('[data-success-close]')) close(); });
  document.addEventListener('keydown', function esc(e) { if (e.key === 'Escape') { close(); document.removeEventListener('keydown', esc); } });

  const copyBtn = m.querySelector('#copyOrderCode');
  copyBtn?.addEventListener('click', async () => {
    try {
      await navigator.clipboard.writeText(info.code);
      copyBtn.textContent = '✓ Скопировано';
      setTimeout(() => { copyBtn.textContent = '📋 Скопировать номер'; }, 1500);
    } catch (_) { showToast('Не удалось скопировать', true); }
  });
}

// Init UI
updateCartUI();

/* Mobile menu */
(function initMobileMenu() {
  const menu = document.getElementById('mobileMenu');
  if (!menu) return;
  const open = () => {
    menu.classList.add('is-open');
    menu.style.visibility = 'visible';
    menu.style.opacity = '1';
    menu.style.pointerEvents = 'auto';
    menu.setAttribute('aria-hidden', 'false');
    document.body.style.overflow = 'hidden';
  };
  const close = () => {
    menu.classList.remove('is-open');
    menu.style.opacity = '0';
    menu.style.pointerEvents = 'none';
    menu.setAttribute('aria-hidden', 'true');
    setTimeout(() => { if (!menu.classList.contains('is-open')) menu.style.visibility = 'hidden'; }, 350);
    document.body.style.overflow = '';
  };
  // Делегирование — работает даже если кнопка появляется/пересоздаётся
  document.addEventListener('click', e => {
    if (e.target.closest('#mobileMenuBtn')) { e.preventDefault(); open(); return; }
    if (e.target.closest('[data-mm-close]')) { close(); return; }
    // Клик по ссылке внутри меню — закрываем
    if (menu.classList.contains('is-open') && e.target.closest('[data-mm-link]')) {
      setTimeout(close, 50);
    }
  });
  document.addEventListener('keydown', e => { if (e.key === 'Escape' && menu.classList.contains('is-open')) close(); });
})();

/* =============================================================
   SITE SETTINGS (hero, контакты, ya.maps) — из data/site.json
============================================================= */
(async function loadSiteSettings() {
  try {
    const res = await fetch('data/site.json?t=' + Date.now(), { cache: 'no-store' });
    if (!res.ok) return;
    const s = await res.json();
    const hero = s.hero || {};
    if (hero.badge && document.getElementById('heroBadge'))
      document.getElementById('heroBadge').textContent = hero.badge;
    if (hero.title && document.getElementById('heroTitle'))
      document.getElementById('heroTitle').innerHTML = hero.title;
    if (hero.subtitle && document.getElementById('heroSubtitle'))
      document.getElementById('heroSubtitle').innerHTML = hero.subtitle;
    if (hero.video) {
      const v = document.getElementById('heroVideo');
      if (v) {
        const src = v.querySelector('source');
        if (src) src.src = normalizeUrl(hero.video);
        v.load();
        v.play().catch(()=>{});
      }
    }
    if (s.yaMapsUrl) window.YA_MAPS_REVIEWS_URL_OVERRIDE = s.yaMapsUrl;
    if (s.telegram) {
      document.querySelectorAll('a[href*="t.me/d3x_3d"], a[href*="t.me/d3x_studio"]').forEach(a => {
        if (!a.href.includes('?text=')) a.href = s.telegram;
      });
    }
    // Телефон/SMS из админки
    if (s.phone) {
      const tel = String(s.phone).replace(/[^+\d]/g, '');
      document.querySelectorAll('a[href^="tel:"]').forEach(a => a.href = 'tel:' + tel);
      document.querySelectorAll('a[href^="sms:"]').forEach(a => a.href = 'sms:' + tel);
      if (s.phoneDisplay) {
        document.querySelectorAll('[data-phone-display]').forEach(el => el.textContent = s.phoneDisplay);
      }
    }
    // Email
    if (s.emailReal || s.email) {
      const mail = s.emailReal || s.email;
      document.querySelectorAll('a[href^="mailto:"]').forEach(a => {
        const sub = a.href.includes('?') ? a.href.split('?')[1] : '';
        a.href = 'mailto:' + mail + (sub ? '?' + sub : '');
      });
    }
  } catch (e) {
    console.warn('[D3X] site.json not available:', e);
  }
})();

/* =============================================================
   PARALLAX + MAGNETIC GLOW (cinematic feel)
============================================================= */
(function initParallax() {
  const layers = document.querySelectorAll('[data-parallax]');
  if (!layers.length) return;
  let ticking = false;
  function update() {
    const y = window.scrollY;
    layers.forEach(el => {
      const k = parseFloat(el.dataset.parallax) || 0.2;
      el.style.transform = `translate3d(0, ${y * k}px, 0)`;
    });
    ticking = false;
  }
  window.addEventListener('scroll', () => {
    if (!ticking) { requestAnimationFrame(update); ticking = true; }
  }, { passive: true });
})();

// Magnetic glow на блоках .glow-follow
document.addEventListener('mousemove', e => {
  document.querySelectorAll('.glow-follow').forEach(el => {
    const r = el.getBoundingClientRect();
    if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) return;
    el.style.setProperty('--mx', (e.clientX - r.left) + 'px');
    el.style.setProperty('--my', (e.clientY - r.top) + 'px');
  });
}, { passive: true });

// IntersectionObserver для .reveal — единая инициализация (страховка)
if (!window.__d3xRevealReady) {
  const io = new IntersectionObserver((entries) => {
    entries.forEach(e => { if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); } });
  }, { threshold: 0.12 });
  document.querySelectorAll('.reveal:not(.in)').forEach(el => io.observe(el));
  // Re-observe для динамически добавленных
  new MutationObserver(() => {
    document.querySelectorAll('.reveal:not(.in)').forEach(el => io.observe(el));
  }).observe(document.body, { childList: true, subtree: true });
  window.__d3xRevealReady = true;
}




/* =============================================================
   СЧЁТЧИК ПОСЕТИТЕЛЕЙ — counter.php (внизу страницы)
   Сначала bump (засчитываем визит), потом обновляем каждые 30с
============================================================= */
(function initVisitorCounter() {
  const root = document.getElementById('visitorCounter');
  if (!root) return;

  const formatNum = n => Number(n || 0).toLocaleString('ru-RU');
  const SESSION_KEY = 'd3x_session_bumped';

  function update(json) {
    if (!json) return;
    root.removeAttribute('data-loading');
    root.querySelectorAll('[data-vc]').forEach(el => {
      const k = el.dataset.vc;
      const v = json[k];
      if (v != null) {
        const old = el.textContent;
        const newVal = formatNum(v);
        if (old !== newVal) {
          el.textContent = newVal;
          el.classList.remove('vc-bump');
          void el.offsetWidth;
          el.classList.add('vc-bump');
        }
      }
    });
  }

  async function fetchStats(bump) {
    try {
      const url = 'counter.php' + (bump ? '?bump=1&t=' + Date.now() : '?t=' + Date.now());
      const r = await fetch(url, { cache: 'no-store' });
      if (!r.ok) throw new Error('counter http ' + r.status);
      return await r.json();
    } catch (e) {
      console.warn('[D3X] counter unavailable:', e);
      return null;
    }
  }

  // Один bump на сессию (sessionStorage), потом только poll
  const shouldBump = !sessionStorage.getItem(SESSION_KEY);
  fetchStats(shouldBump).then(d => {
    if (d) {
      update(d);
      if (shouldBump) sessionStorage.setItem(SESSION_KEY, '1');
    } else {
      // Локальный режим (нет PHP) — мягко скрываем блок
      root.style.display = 'none';
    }
  });

  // Poll каждые 30 секунд для обновления "онлайн" / "сегодня"
  setInterval(() => fetchStats(false).then(update), 30_000);
})();


/* =============================================================
   3D УСЛУГИ — модалка с калькулятором
   База: 30×30×35 мм = 70 ₽ (1 цвет, PLA, infill 30%, простая)
   31.5 см³ → 2.222 ₽/см³ — базовая ставка
============================================================= */
(function initServicesCalc() {
  const modal = document.getElementById('servicesModal');
  if (!modal) return;

  const RATE = 2.222; // ₽ за 1 см³ при базовых параметрах
  const COLOR_MULT = { 1: 1.0, 2: 2.0, 3: 2.5, 4: 3.0, 5: 3.5 };

  function open() {
    modal.classList.add('is-open');
    modal.style.pointerEvents = 'auto';
    modal.style.opacity = '1';
    modal.setAttribute('aria-hidden', 'false');
    document.body.style.overflow = 'hidden';
    recalc();
  }
  function close() {
    modal.classList.remove('is-open');
    modal.style.pointerEvents = 'none';
    modal.style.opacity = '0';
    modal.setAttribute('aria-hidden', 'true');
    if (!document.getElementById('cartDrawer')?.classList.contains('is-open') &&
        !document.getElementById('checkoutModal')?.classList.contains('is-open') &&
        !document.getElementById('productModal')?.classList.contains('is-open')) {
      document.body.style.overflow = '';
    }
  }

  function fmt(n) { return Math.max(1, Math.round(n)).toLocaleString('ru-RU') + ' ₽'; }
  function fmtNum(n) { return Math.max(1, Math.round(n)).toLocaleString('ru-RU'); }

  function getActive(groupId, attr) {
    const el = document.querySelector(`#${groupId} .calc-pill.is-active`);
    return el ? el.dataset[attr] : null;
  }
  function getActiveName(groupId) {
    const el = document.querySelector(`#${groupId} .calc-pill.is-active`);
    return el ? (el.dataset.name || el.textContent.trim()) : '';
  }

  function recalc() {
    const L = parseFloat(document.getElementById('calcL').value) || 0;
    const W = parseFloat(document.getElementById('calcW').value) || 0;
    const H = parseFloat(document.getElementById('calcH').value) || 0;
    const volCm3 = (L * W * H) / 1000; // мм³ → см³

    const colors = parseInt(getActive('calcColors', 'color') || '1', 10);
    const colorMult = COLOR_MULT[colors] || 1;
    const matMult = parseFloat(getActive('calcMaterial', 'mat') || '1');
    const matName = getActiveName('calcMaterial');
    const infillMult = parseFloat(getActive('calcInfill', 'infill') || '1');
    const infillName = getActiveName('calcInfill');
    const cxMult = parseFloat(getActive('calcComplexity', 'cx') || '1');
    const cxName = getActiveName('calcComplexity');

    const total = volCm3 * RATE * colorMult * matMult * infillMult * cxMult;

    document.getElementById('calcVolume').textContent = volCm3.toFixed(1);
    document.getElementById('calcTotal').textContent = fmt(total);
    document.getElementById('calcLow').textContent  = fmtNum(total * 0.9);
    document.getElementById('calcHigh').textContent = fmtNum(total * 1.2);

    document.getElementById('bdVolume').textContent = volCm3.toFixed(1) + ' см³';
    document.getElementById('bdColors').textContent = colors + (colors === 5 ? '+ цветов ×' : (colors === 1 ? ' цвет ×' : ' цвета ×')) + colorMult.toFixed(1);
    document.getElementById('bdMat').textContent = matName + ' ×' + matMult.toFixed(1);
    document.getElementById('bdInfill').textContent = infillName + ' ×' + infillMult.toFixed(1);
    document.getElementById('bdCx').textContent = cxName + ' ×' + cxMult.toFixed(1);

    // Готовый текст для Telegram
    const txt = `🧠 Расчёт 3D печати D3X\n\n` +
      `Габариты: ${L}×${W}×${H} мм\n` +
      `Объём: ${volCm3.toFixed(1)} см³\n` +
      `Цветов: ${colors}\n` +
      `Материал: ${matName}\n` +
      `Заполнение: ${infillName}\n` +
      `Сложность: ${cxName}\n\n` +
      `Примерная стоимость: ${fmt(total)}\n\n` +
      `Хочу обсудить детали:`;
    const tg = document.getElementById('calcTelegramBtn');
    if (tg) tg.href = 'https://t.me/d3x_studio?text=' + encodeURIComponent(txt);
    return txt;
  }

  // Переключение пилюль
  ['calcColors','calcMaterial','calcInfill','calcComplexity'].forEach(id => {
    const grp = document.getElementById(id);
    if (!grp) return;
    grp.addEventListener('click', e => {
      const btn = e.target.closest('.calc-pill');
      if (!btn) return;
      grp.querySelectorAll('.calc-pill').forEach(b => b.classList.remove('is-active'));
      btn.classList.add('is-active');
      recalc();
    });
  });
  // Изменения размеров
  ['calcL','calcW','calcH'].forEach(id => {
    const el = document.getElementById(id);
    if (el) el.addEventListener('input', recalc);
  });
  // Копирование расчёта
  document.getElementById('calcCopyBtn')?.addEventListener('click', async () => {
    const txt = recalc();
    try {
      await navigator.clipboard.writeText(txt);
      showToast('Расчёт скопирован');
    } catch { showToast('Не удалось скопировать', true); }
  });

  // Открытие/закрытие через делегирование
  document.addEventListener('click', e => {
    if (e.target.closest('[data-open-services]')) {
      e.preventDefault();
      open();
      return;
    }
    if (e.target.closest('[data-services-close]')) { close(); return; }
  });
  document.addEventListener('keydown', e => {
    if (e.key === 'Escape' && modal.classList.contains('is-open')) close();
  });

  // Поддержка хеша #services — тоже открывает модалку
  function checkHash() {
    if (location.hash === '#services') {
      open();
      // Чистим хеш чтобы можно было повторно открыть
      history.replaceState(null, '', location.pathname + location.search);
    }
  }
  window.addEventListener('hashchange', checkHash);
  setTimeout(checkHash, 600); // даём prio динамической загрузке категорий

  // Стартовый расчёт
  recalc();
})();
