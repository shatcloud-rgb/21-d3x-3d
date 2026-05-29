/* ===============================
   D3X 3D — Product Catalog + Cart
   =============================== */

const TG_LINK = 'https://t.me/d3x_3d';
const TG_ORDER_HANDLE = 'd3x_studio';
const TG_ORDER_LINK = `https://t.me/${TG_ORDER_HANDLE}`;
const CART_STORAGE_KEY = 'd3x_cart_v1';
// Устаревший ключ — используется только для очистки старых данных клиентов
const LEGACY_CUSTOMER_KEY = 'd3x_customer_v1';

// Товары загружаются из data/products.json (fallback — встроенный массив PRODUCTS_FALLBACK)
let PRODUCTS = [];
let CATEGORIES = []; // загружаются из data/categories.json

const PRODUCTS_FALLBACK = [
    // Ароматизаторы
    { id: 'ar-01', cat: 'aroma',        emoji: '💀', tag: 'Авто',       title: 'Ароматизатор «Череп»',         desc: 'Стиль и характер в твоём авто. Детализированная 3D форма, премиум аромат до 30 дней.', price: 700, material: 'PLA премиум', size: '7×10 см', hang: 'Подвесной', scent: 'Премиум микс' },
    { id: 'ar-02', cat: 'aroma',        emoji: '🐂', tag: 'Авто',       title: 'Ароматизатор «Бык»',           desc: 'Сила стиля в твоём авто. Детализированная 3D форма, насыщенный аромат.',             price: 700, material: 'PLA премиум', size: '7×9 см',  hang: 'Подвесной', scent: 'Дерево + мускус' },
    { id: 'ar-03', cat: 'aroma',        emoji: '🐍', tag: 'Авто',       title: 'Ароматизатор «Кобра»',         desc: 'Опасно стильный акцент. Агрессивный дизайн, премиальный аромат до 30 дней.',        price: 700, material: 'PLA премиум', size: '6×11 см', hang: 'Подвесной', scent: 'Цитрус + табак' },
    { id: 'ar-04', cat: 'aroma',        emoji: '🐺', tag: 'Авто',       title: 'Ароматизатор «Волк»',          desc: 'Сила, которую чувствуешь. Премиальный аксессуар для характерного салона.',          price: 700, material: 'PLA премиум', size: '8×10 см', hang: 'Подвесной', scent: 'Кожа + ваниль' },
    { id: 'ar-05', cat: 'aroma',        emoji: '🎃', tag: 'Лимитка',    title: 'Тыквенный череп',              desc: 'Стиль, который цепляет. Уникальный 3D дизайн, насыщенный аромат.',                  price: 700, material: 'PLA премиум', size: '8×9 см',  hang: 'Подвесной', scent: 'Специи + тыква' },
    { id: 'ar-06', cat: 'aroma',        emoji: '🧢', tag: 'Авто',       title: 'Череп в кепке',                desc: 'Стильный 3D ароматизатор. Дерзкий акцент для салона твоего авто.',                  price: 700, material: 'PLA премиум', size: '7×10 см', hang: 'Подвесной', scent: 'Фреш + дерево' },
    { id: 'ar-07', cat: 'aroma',        emoji: '☠️', tag: 'Авто',       title: 'Street Skull',                 desc: 'Дерзкий стиль и аромат. Для тех, кто выделяется из потока.',                        price: 700, material: 'PLA премиум', size: '7×10 см', hang: 'Подвесной', scent: 'Уличный фреш' },
    { id: 'ar-08', cat: 'aroma',        emoji: '🦴', tag: 'Авто',       title: 'Скелет',                       desc: 'Дерзкий стиль и насыщенный аромат. Премиум 3D печать.',                             price: 700, material: 'PLA премиум', size: '6×12 см', hang: 'Подвесной', scent: 'Мускус' },

    // Аксессуары
    { id: 'ac-01', cat: 'accessories',  emoji: '🥣', tag: 'Кухня',      title: 'Органайзер-миска 3 секции',    desc: 'Стильная чёрная менажница для подачи фруктов, орехов и закусок. Аккуратные секции и продуманные формы.', price: 1290, material: 'Пищевой PLA',  size: '26×10×4 см', hang: '—', scent: '—' },
    { id: 'ac-02', cat: 'accessories',  emoji: '🧽', tag: 'Кухня',      title: 'Органайзер для кухни',         desc: 'Держатель для губки и моющих средств со сливом воды в раковину.',                    price: 2490, material: 'Прочный PETG',  size: '24×14×12 см', hang: 'На раковину', scent: '—' },
    { id: 'ac-03', cat: 'accessories',  emoji: '🧼', tag: 'Ванная',     title: 'Мыльница с дренажем',          desc: 'Мыльница с решёткой и поддоном. Современный минималистичный дизайн.',                price: 450,  material: 'PETG',          size: '12×8×3 см',   hang: 'Настольная', scent: '—' },
    { id: 'ac-04', cat: 'accessories',  emoji: '💼', tag: 'Дом',        title: 'Органайзер для косметики',     desc: 'Ячейки и выдвижной ящик. Стильный настольный бокс для мелочей.',                    price: 2900, material: 'PLA премиум',   size: '22×15×12 см', hang: 'Настольный',  scent: '—' },
    { id: 'ac-05', cat: 'accessories',  emoji: '📱', tag: 'Офис',       title: 'Подставка для телефона',       desc: 'Минималистичный держатель. Удобный угол обзора для работы и просмотра.',             price: 350,  material: 'PLA',           size: '9×7×8 см',    hang: 'Настольная',  scent: '—' },
    { id: 'ac-06', cat: 'accessories',  emoji: '🦷', tag: 'Дом',        title: 'Диспенсер для зубочисток',     desc: 'Автоматический диспенсер с крышкой. Стильный интерьерный аксессуар.',                price: 450,  material: 'PLA',           size: '6×6×9 см',    hang: 'Настольный',  scent: '—' },
    { id: 'ac-07', cat: 'accessories',  emoji: '✏️', tag: 'Офис',       title: 'Органайзер для кистей',        desc: 'Настольный держатель с секциями. Для карандашей, кистей и ручек.',                  price: 500,  material: 'PLA',           size: '10×10×11 см', hang: 'Настольный',  scent: '—' },
    { id: 'ac-08', cat: 'accessories',  emoji: '🔑', tag: 'Прихожая',   title: 'Ключница «HOME»',              desc: 'Настенный органайзер для ключей с полкой. Стильный декоративный акцент.',           price: 1099, material: 'PLA премиум',   size: '28×9×6 см',   hang: 'Настенная',   scent: '—' },
    { id: 'ac-09', cat: 'accessories',  emoji: '✂️', tag: 'Офис',       title: 'Органайзер для стола',         desc: 'Многофункциональный держатель для ручек, карандашей и ножниц.',                     price: 1490, material: 'PLA',           size: '18×11×12 см', hang: 'Настольный',  scent: '—' },
    { id: 'ac-10', cat: 'accessories',  emoji: '🛏️', tag: 'Спальня',   title: 'Органайзер прикроватный',      desc: 'Стиль и порядок в деталях. Минималистичный держатель.',                             price: 3000, material: 'PLA премиум',   size: '30×12×10 см', hang: 'Настольный',  scent: '—' },

    // Топперы
    { id: 'tp-01', cat: 'toppers',      emoji: '👑', tag: 'Праздник',   title: 'Топпер «1 год у власти»',      desc: 'Декоративная надпись для торта. 3D печать с аккуратной детализацией.',              price: 150,  material: 'PLA пищ.',      size: '15×6 см',     hang: 'В торт',      scent: '—' },
    { id: 'tp-02', cat: 'toppers',      emoji: '🟩', tag: 'Детский',    title: 'Топпер «Minecraft»',           desc: 'Тематическое украшение для детского праздника. Игровой стиль.',                     price: 250,  material: 'PLA пищ.',      size: '12×10 см',    hang: 'В торт',      scent: '—' },
    { id: 'tp-03', cat: 'toppers',      emoji: '🥚', tag: 'Пасха',      title: 'Топпер «ХВ»',                  desc: 'Пасхальное украшение с золотым декором. Для кулича и торта.',                       price: 250,  material: 'PLA пищ.',      size: '8×10 см',     hang: 'В торт',      scent: '—' },
    { id: 'tp-04', cat: 'toppers',      emoji: '✝️', tag: 'Premium',    title: 'Топпер «ХВ» Premium',          desc: 'Расширенная пасхальная коллекция. Премиальный золотой декор.',                      price: 1499, material: 'PLA пищ.',      size: '15×18 см',    hang: 'В торт',      scent: '—' },
    { id: 'tp-05', cat: 'toppers',      emoji: '🏷️', tag: 'Магазин',   title: 'Держатели для ценников',       desc: 'Пластиковые минималистичные. Аксессуары для оформления витрин.',                    price: 99,   material: 'PETG',          size: '6×3 см',      hang: 'Зажим',       scent: '—' },

    // Клипсы
    { id: 'cl-01', cat: 'clips',        emoji: '🔧', tag: 'Land Rover', title: 'Клипсы Land Rover LR033144',   desc: 'Универсальные пластиковые фиксаторы для обшивки салона и бампера.',                 price: 120,  material: 'ABS',           size: '—',           hang: 'Клипса',      scent: '—' },
    { id: 'cl-02', cat: 'clips',        emoji: '⚙️', tag: 'Универсал',  title: 'Клипсы для обшивки',           desc: 'Прочный износостойкий пластик. Надёжная фиксация без люфта.',                       price: 150,  material: 'ABS',           size: '—',           hang: 'Клипса',      scent: '—' },
    { id: 'cl-03', cat: 'clips',        emoji: '🛠️', tag: 'Бампер',    title: 'Крепёж бампера',               desc: 'Для крепления бамперов и подкрылков. Подходят большинству авто.',                   price: 180,  material: 'ABS',           size: '—',           hang: 'Клипса',      scent: '—' },
    { id: 'cl-04', cat: 'clips',        emoji: '🔩', tag: 'Подкрылки',  title: 'Клипсы подкрылков',            desc: 'Устойчивость к перепадам температуры. Для ремонта и замены штатных.',               price: 150,  material: 'ABS',           size: '—',           hang: 'Клипса',      scent: '—' }
];

// Начальное значение — fallback. Будет перезаписано после загрузки data/products.json
PRODUCTS = PRODUCTS_FALLBACK;

async function loadProducts() {
    try {
        const res = await fetch('data/products.json', { cache: 'no-store' });
        if (res.ok) {
            const data = await res.json();
            if (Array.isArray(data.products) && data.products.length) {
                PRODUCTS = data.products;
            }
        }
    } catch (_) { /* используем fallback */ }
}

const CATEGORIES_FALLBACK = [
    { id: 'aroma',       title: 'Ароматизаторы для авто',    short: 'Ароматизаторы', tag: '01 / Авто',                emoji: '💀', description: '3D ароматизаторы для машины с уникальным дизайном: черепа, волки, кобры. Аромат до 30 дней.' },
    { id: 'accessories', title: 'Аксессуары для дома',        short: 'Аксессуары',    tag: '02 / Дом, кухня, ванная',  emoji: '🏠', description: '3D-печатные органайзеры, мыльницы, подставки, ключницы. Функциональность + дизайн.' },
    { id: 'toppers',     title: 'Топперы для тортов',         short: 'Топперы',       tag: '03 / Праздник',            emoji: '🎂', description: 'Топперы для торта на 3D-принтере: пасхальные, праздничные, индивидуальные.' },
    { id: 'clips',       title: 'Автомобильные клипсы',       short: 'Клипсы',        tag: '04 / Авто крепёж',         emoji: '🔧', description: 'Пластиковые клипсы для обшивки салона, бампера и подкрылков. Прочный ABS.' }
];

async function loadCategories() {
    try {
        const res = await fetch('data/categories.json', { cache: 'no-store' });
        if (res.ok) {
            const data = await res.json();
            if (Array.isArray(data.categories) && data.categories.length) {
                CATEGORIES = data.categories;
                return;
            }
        }
    } catch (_) { /* fallback */ }
    CATEGORIES = CATEGORIES_FALLBACK;
}

const byCat = (cat) => PRODUCTS.filter((p) => p.cat === cat && (p.status ?? 'published') === 'published');
const byId = (id) => PRODUCTS.find((p) => p.id === id);

function formatPrice(price) {
    return price.toLocaleString('ru-RU') + ' ₽';
}

function escapeHtml(s) {
    return String(s || '').replace(/[&<>"']/g, (c) => ({
        '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
    }[c]));
}

/* ===============================
   Cart state
   =============================== */
const cart = {
    items: {},
    init() {
        try {
            const saved = localStorage.getItem(CART_STORAGE_KEY);
            if (saved) this.items = JSON.parse(saved) || {};
        } catch (_) {
            this.items = {};
        }
    },
    save() {
        localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(this.items));
    },
    add(id, qty = 1) {
        if (!byId(id)) return;
        this.items[id] = (this.items[id] || 0) + qty;
        this.save();
        updateAllCartUI();
    },
    set(id, qty) {
        if (qty <= 0) {
            delete this.items[id];
        } else {
            this.items[id] = qty;
        }
        this.save();
        updateAllCartUI();
    },
    inc(id) {
        this.set(id, (this.items[id] || 0) + 1);
    },
    dec(id) {
        this.set(id, (this.items[id] || 0) - 1);
    },
    remove(id) {
        delete this.items[id];
        this.save();
        updateAllCartUI();
    },
    clear() {
        this.items = {};
        this.save();
        updateAllCartUI();
    },
    totalCount() {
        return Object.values(this.items).reduce((s, n) => s + n, 0);
    },
    totalPrice() {
        return Object.entries(this.items).reduce((s, [id, n]) => {
            const p = byId(id);
            return s + (p ? p.price * n : 0);
        }, 0);
    }
};

/* ===============================
   Card rendering
   =============================== */
function createCard(product) {
    const card = document.createElement('article');
    card.className = 'card reveal';
    card.dataset.id = product.id;

    // Основное изображение: первая картинка из images, иначе image, иначе emoji
    const mainImage = (Array.isArray(product.images) && product.images[0]) || product.image || '';
    const mediaContent = mainImage
        ? `<img class="card__img" src="${mainImage}" alt="${escapeHtml(product.title)}" loading="lazy">`
        : `<span class="card__emoji">${product.emoji || '📦'}</span>`;

    const saleBadge = product.sale
        ? `<span class="card__sale" aria-label="Скидка">%<small>акция</small></span>`
        : '';

    const priceBlock = product.sale && product.oldPrice && product.oldPrice > product.price
        ? `<div class="card__price-row">
                <span class="card__price">${formatPrice(product.price)}</span>
                <span class="card__old-price">${formatPrice(product.oldPrice)}</span>
           </div>`
        : `<div class="card__price">${formatPrice(product.price)}</div>`;

    card.innerHTML = `
        <div class="card__top">
            <button type="button" class="card__media" aria-label="Открыть описание: ${escapeHtml(product.title)}">
                <span class="card__tag">${escapeHtml(product.tag || '')}</span>
                ${saleBadge}
                ${mediaContent}
                <span class="card__zoom" aria-hidden="true">
                    <svg viewBox="0 0 24 24"><path d="M15.5 14h-.79l-.28-.27A6.471 6.471 0 0 0 16 9.5 6.5 6.5 0 1 0 9.5 16c1.61 0 3.09-.59 4.23-1.57l.27.28v.79l5 4.99L20.49 19l-4.99-5zm-6 0C7.01 14 5 11.99 5 9.5S7.01 5 9.5 5 14 7.01 14 9.5 11.99 14 9.5 14zm2.5-4h-2v2H9v-2H7V9h2V7h1v2h2v1z"/></svg>
                </span>
            </button>
            <div class="qty" data-qty>
                <button type="button" class="qty__btn" data-qty-inc aria-label="Увеличить">+</button>
                <span class="qty__value" data-qty-value>1</span>
                <button type="button" class="qty__btn" data-qty-dec aria-label="Уменьшить">−</button>
            </div>
        </div>
        <h3 class="card__title">${escapeHtml(product.title)}</h3>
        ${priceBlock}
        <button type="button" class="card__cart" data-add-cart>
            <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 18c-1.1 0-1.99.9-1.99 2S5.9 22 7 22s2-.9 2-2-.9-2-2-2zM1 2v2h2l3.6 7.59-1.35 2.45c-.16.28-.25.61-.25.96 0 1.1.9 2 2 2h12v-2H7.42c-.14 0-.25-.11-.25-.25l.03-.12L8.1 13h7.45c.75 0 1.41-.41 1.75-1.03l3.58-6.49c.08-.14.12-.31.12-.48 0-.55-.45-1-1-1H5.21l-.94-2H1zm16 16c-1.1 0-1.99.9-1.99 2s.89 2 1.99 2 2-.9 2-2-.9-2-2-2z"/></svg>
            В корзину
        </button>
    `;

    // Qty handlers
    const qtyValue = card.querySelector('[data-qty-value]');
    const qtyDecBtn = card.querySelector('[data-qty-dec]');
    let qty = 1;

    const updateQty = () => {
        qtyValue.textContent = qty;
        qtyDecBtn.disabled = qty <= 1;
    };
    updateQty();

    card.querySelector('[data-qty-inc]').addEventListener('click', (e) => {
        e.stopPropagation();
        if (qty < 99) qty++;
        updateQty();
    });
    qtyDecBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        if (qty > 1) qty--;
        updateQty();
    });

    // Media click → open modal
    card.querySelector('.card__media').addEventListener('click', () => openProductModal(product.id));

    // Add to cart
    card.querySelector('[data-add-cart]').addEventListener('click', (e) => {
        e.stopPropagation();
        cart.add(product.id, qty);
        showToast(`${product.title} добавлен в корзину`);
        qty = 1;
        updateQty();
    });

    return card;
}

function updateSeoMeta() {
    // Формируем описание и ключевые слова на основе актуальных категорий
    const catNames = CATEGORIES.map((c) => (c.short || c.title).toLowerCase());
    const productNames = PRODUCTS.map((p) => (p.title || '').toLowerCase()).filter(Boolean);

    const baseKeywords = [
        'ароматизатор', 'ароматизатор для авто', 'ароматизатор в машину', 'вонючка в авто', 'вонючки для авто',
        'автомобильный ароматизатор', '3d ароматизатор', 'подвесной ароматизатор', 'премиум ароматизатор',
        '3d печать', '3d печать на заказ', '3d аксессуары', 'аксессуары для дома', 'аксессуары для кухни',
        'топпер для торта', 'автомобильные клипсы', 'd3x', 'd3x 3d', 'd3x-3d.ru'
    ];
    const uniq = Array.from(new Set([...baseKeywords, ...catNames, ...productNames])).slice(0, 80);

    const kw = document.querySelector('meta[name="keywords"]');
    if (kw) kw.setAttribute('content', uniq.join(', '));

    const desc = document.querySelector('meta[name="description"]');
    if (desc && CATEGORIES.length) {
        const catList = CATEGORIES.map((c) => (c.short || c.title).toLowerCase()).join(', ');
        desc.setAttribute('content',
            `D3X 3D — ${catList}. Премиальная 3D печать, уникальные дизайны, аромат до 30 дней. Доставка по России.`
        );
    }

    // Обновляем BreadcrumbList и FAQPage если есть новые категории
    try {
        const breadcrumbs = {
            '@context': 'https://schema.org',
            '@type': 'BreadcrumbList',
            itemListElement: [
                { '@type': 'ListItem', position: 1, name: 'Главная', item: 'https://d3x-3d.ru/' },
                ...CATEGORIES.map((c, i) => ({
                    '@type': 'ListItem',
                    position: i + 2,
                    name: c.title,
                    item: `https://d3x-3d.ru/#${c.id}`
                }))
            ]
        };
        const oldBc = [...document.querySelectorAll('script[type="application/ld+json"]')]
            .find((s) => s.textContent.includes('BreadcrumbList'));
        if (oldBc) oldBc.textContent = JSON.stringify(breadcrumbs);
    } catch (_) {}
}

function renderCatalog() {
    const root = document.getElementById('catalog');
    if (!root) return;
    root.innerHTML = '';

    CATEGORIES.forEach((c, idx) => {
        const section = document.createElement('section');
        section.className = 'section' + (idx % 2 === 1 ? ' section--alt' : '');
        section.id = c.id;

        const title = escapeHtml(c.title || c.short || c.id);
        const desc = escapeHtml(c.description || '');
        const tag = escapeHtml(c.tag || `${String(idx + 1).padStart(2, '0')} / ${c.short || c.title}`);

        section.innerHTML = `
            <div class="container">
                <div class="section__head">
                    <div class="section__tag">${tag}</div>
                    <h2 class="section__title">${title}</h2>
                    ${desc ? `<p class="section__desc">${desc}</p>` : ''}
                </div>
                <div class="grid grid--4" data-grid="${escapeHtml(c.id)}"></div>
            </div>
        `;

        root.appendChild(section);

        const grid = section.querySelector('[data-grid]');
        const items = PRODUCTS.filter((p) => p.cat === c.id && (p.status ?? 'published') === 'published');
        items.forEach((p) => grid.appendChild(createCard(p)));

        // Если категория пустая — показываем заглушку
        if (items.length === 0) {
            grid.innerHTML = `<div style="grid-column:1/-1;padding:40px 20px;text-align:center;color:var(--text-dim);font-size:14px;">В этой категории пока нет товаров</div>`;
        }
    });

    renderDynamicNav();
}

function renderDynamicNav() {
    // Десктопное меню
    const nav = document.querySelector('.header .nav');
    if (nav) {
        const faqLink = '<a href="#faq" class="nav__link">FAQ</a>';
        const contactLink = '<a href="#contact" class="nav__link">Контакты</a>';
        const catLinks = CATEGORIES.slice(0, 4)
            .map((c) => `<a href="#${escapeHtml(c.id)}" class="nav__link">${escapeHtml(c.short || c.title)}</a>`)
            .join('');
        nav.innerHTML = catLinks + faqLink + contactLink;
    }

    // Мобильное меню
    const mnav = document.querySelector('.mmenu__nav');
    if (mnav) {
        const catLinks = CATEGORIES.map((c) => `
            <a href="#${escapeHtml(c.id)}" class="mmenu__link" data-mmenu-close>
                <span class="mmenu__ico">${escapeHtml(c.emoji || '📦')}</span>
                <span class="mmenu__text">
                    <b>${escapeHtml(c.title)}</b>
                    ${c.description ? `<small>${escapeHtml(c.description).slice(0, 60)}${c.description.length > 60 ? '…' : ''}</small>` : ''}
                </span>
            </a>
        `).join('');
        const staticLinks = `
            <a href="#faq" class="mmenu__link" data-mmenu-close>
                <span class="mmenu__ico">❓</span>
                <span class="mmenu__text"><b>FAQ</b><small>Частые вопросы</small></span>
            </a>
            <a href="#contact" class="mmenu__link" data-mmenu-close>
                <span class="mmenu__ico">📞</span>
                <span class="mmenu__text"><b>Контакты</b><small>Телефон, Telegram, доставка</small></span>
            </a>
        `;
        mnav.innerHTML = catLinks + staticLinks;
    }
}

function renderGrid(elId, items) {
    const grid = document.getElementById(elId);
    if (!grid) return;
    items.forEach((item) => grid.appendChild(createCard(item)));
}

/* ===============================
   Product modal
   =============================== */
const modalEl = () => document.getElementById('productModal');
const modalBodyEl = () => document.getElementById('modalBody');

function openProductModal(id) {
    const p = byId(id);
    if (!p) return;

    const features = [];
    if (p.material && p.material !== '—') features.push(['🧱 Материал', p.material]);
    if (p.size && p.size !== '—') features.push(['📐 Размер', p.size]);
    if (p.hang && p.hang !== '—') features.push(['📎 Тип', p.hang]);
    if (p.scent && p.scent !== '—') features.push(['💨 Аромат', p.scent]);

    // Галерея: массив до 3 картинок
    const images = (Array.isArray(p.images) && p.images.length)
        ? p.images.slice(0, 3)
        : (p.image ? [p.image] : []);

    const heroContent = images.length
        ? `<img class="modal__img" id="modalMainImg" src="${images[0]}" alt="${escapeHtml(p.title)}">`
        : `<span class="modal__emoji">${p.emoji || '📦'}</span>`;

    const thumbs = images.length > 1
        ? `<div class="modal__thumbs" id="modalThumbs">
                ${images.map((u, i) => `
                    <button type="button" class="modal__thumb ${i === 0 ? 'is-active' : ''}" data-src="${u}" aria-label="Фото ${i + 1}">
                        <img src="${u}" alt="">
                    </button>
                `).join('')}
           </div>`
        : '';

    const saleBadge = p.sale ? `<span class="modal__sale">🔥 Акция</span>` : '';

    const priceBlock = p.sale && p.oldPrice && p.oldPrice > p.price
        ? `<div class="modal__price-row">
                <div class="modal__price">${formatPrice(p.price)}</div>
                <div class="modal__old-price">${formatPrice(p.oldPrice)}</div>
           </div>`
        : `<div class="modal__price">${formatPrice(p.price)}</div>`;

    modalBodyEl().innerHTML = `
        <div class="modal__hero">
            ${heroContent}
        </div>
        ${thumbs}
        <div class="modal__meta">
            <div class="modal__tag">${escapeHtml(p.tag || '')}</div>
            ${saleBadge}
        </div>
        <h2 class="modal__title" id="modalTitle">${escapeHtml(p.title)}</h2>
        <p class="modal__desc">${escapeHtml(p.desc || '')}</p>
        ${features.length ? `<div class="modal__features">
            ${features.map(([l, v]) => `<div class="modal__feature"><span>${l}:</span> <b>${escapeHtml(v)}</b></div>`).join('')}
        </div>` : ''}
        <div class="modal__foot">
            ${priceBlock}
            <button type="button" class="btn btn--primary btn--lg" id="modalAdd">
                <svg viewBox="0 0 24 24" width="20" height="20" fill="currentColor" aria-hidden="true"><path d="M7 18c-1.1 0-1.99.9-1.99 2S5.9 22 7 22s2-.9 2-2-.9-2-2-2zM1 2v2h2l3.6 7.59-1.35 2.45c-.16.28-.25.61-.25.96 0 1.1.9 2 2 2h12v-2H7.42c-.14 0-.25-.11-.25-.25l.03-.12L8.1 13h7.45c.75 0 1.41-.41 1.75-1.03l3.58-6.49c.08-.14.12-.31.12-.48 0-.55-.45-1-1-1H5.21l-.94-2H1zm16 16c-1.1 0-1.99.9-1.99 2s.89 2 1.99 2 2-.9 2-2-.9-2-2-2z"/></svg>
                В корзину
            </button>
        </div>
    `;

    document.getElementById('modalAdd').addEventListener('click', () => {
        cart.add(p.id, 1);
        showToast(`${p.title} добавлен в корзину`);
        closeProductModal();
    });

    // Переключение фото в галерее
    const mainImg = document.getElementById('modalMainImg');
    document.querySelectorAll('#modalThumbs .modal__thumb').forEach((thumb) => {
        thumb.addEventListener('click', () => {
            if (!mainImg) return;
            mainImg.src = thumb.dataset.src;
            document.querySelectorAll('#modalThumbs .modal__thumb').forEach((t) => t.classList.remove('is-active'));
            thumb.classList.add('is-active');
        });
    });

    modalEl().classList.add('is-open');
    modalEl().setAttribute('aria-hidden', 'false');
    document.body.classList.add('no-scroll');
}

function closeProductModal() {
    modalEl().classList.remove('is-open');
    modalEl().setAttribute('aria-hidden', 'true');
    if (!anyModalOpen()) document.body.classList.remove('no-scroll');
}

/* ===============================
   Cart drawer
   =============================== */
function openCart() {
    const drawer = document.getElementById('cartDrawer');
    drawer.classList.add('is-open');
    drawer.setAttribute('aria-hidden', 'false');
    document.body.classList.add('no-scroll');
    renderCartItems();
}

function closeCart() {
    const drawer = document.getElementById('cartDrawer');
    drawer.classList.remove('is-open');
    drawer.setAttribute('aria-hidden', 'true');
    if (!anyModalOpen()) document.body.classList.remove('no-scroll');
}

function renderCartItems() {
    const box = document.getElementById('cartItems');
    const foot = document.getElementById('cartFoot');
    const ids = Object.keys(cart.items);

    if (ids.length === 0) {
        box.innerHTML = `
            <div class="cart__empty">
                <div class="cart__empty-ico">🛒</div>
                <div class="cart__empty-title">Корзина пуста</div>
                <div class="cart__empty-text">Выберите товары из каталога — они появятся здесь.</div>
            </div>
        `;
        foot.classList.add('is-hidden');
        return;
    }

    foot.classList.remove('is-hidden');
    box.innerHTML = '';

    ids.forEach((id) => {
        const p = byId(id);
        if (!p) return;
        const qty = cart.items[id];

        const item = document.createElement('div');
        item.className = 'cart-item';
        item.innerHTML = `
            <div class="cart-item__media">${p.image ? `<img src="${p.image}" alt="">` : (p.emoji || '📦')}</div>
            <div class="cart-item__body">
                <div class="cart-item__title">${escapeHtml(p.title)}</div>
                <div class="cart-item__meta">
                    <span class="cart-item__price">${formatPrice(p.price * qty)}</span>
                    <div class="cart-item__qty">
                        <button type="button" data-dec aria-label="Уменьшить">−</button>
                        <span>${qty}</span>
                        <button type="button" data-inc aria-label="Увеличить">+</button>
                    </div>
                </div>
            </div>
            <button type="button" class="cart-item__remove" data-remove aria-label="Удалить">
                <svg viewBox="0 0 24 24"><path d="M6 19c0 1.1.9 2 2 2h8c1.1 0 2-.9 2-2V7H6v12zM19 4h-3.5l-1-1h-5l-1 1H5v2h14V4z"/></svg>
            </button>
        `;

        item.querySelector('[data-inc]').addEventListener('click', () => cart.inc(id));
        item.querySelector('[data-dec]').addEventListener('click', () => cart.dec(id));
        item.querySelector('[data-remove]').addEventListener('click', () => cart.remove(id));

        box.appendChild(item);
    });

    // Telegram checkout with order content
    const checkoutBtn = document.getElementById('cartCheckout');
    checkoutBtn.onclick = () => {
        closeCart();
        openCheckout();
    };
}

function updateCartBadge() {
    const badge = document.getElementById('cartCount');
    const count = cart.totalCount();
    badge.textContent = count;
    badge.classList.toggle('is-visible', count > 0);
    if (count > 0) {
        badge.classList.remove('bump');
        void badge.offsetWidth; // restart animation
        badge.classList.add('bump');
    }
}

function updateCartTotal() {
    document.getElementById('cartTotal').textContent = formatPrice(cart.totalPrice());
}

function updateAllCartUI() {
    updateCartBadge();
    updateCartTotal();
    if (document.getElementById('cartDrawer').classList.contains('is-open')) {
        renderCartItems();
    }
}

/* ===============================
   Toast
   =============================== */
let toastTimer = null;
function showToast(text) {
    const toast = document.getElementById('toast');
    toast.innerHTML = `<span class="toast__ico">✓</span> ${text}`;
    toast.classList.add('is-visible');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toast.classList.remove('is-visible'), 2200);
}

/* ===============================
   Checkout modal
   =============================== */
const checkoutModalEl = () => document.getElementById('checkoutModal');
const successModalEl = () => document.getElementById('successModal');

/* ===== Order numbering =====
   Format: D3X-YYMMDD-XXXX
   Counter growing each order (stored in localStorage)
   =============================== */
const ORDER_COUNTER_KEY = 'd3x_order_counter_v1';

function nextOrderNumber() {
    let n = 0;
    try {
        n = parseInt(localStorage.getItem(ORDER_COUNTER_KEY) || '0', 10) || 0;
    } catch (_) { n = 0; }
    n += 1;
    try { localStorage.setItem(ORDER_COUNTER_KEY, String(n)); } catch (_) {}

    const d = new Date();
    const yy = String(d.getFullYear()).slice(-2);
    const mm = String(d.getMonth() + 1).padStart(2, '0');
    const dd = String(d.getDate()).padStart(2, '0');
    const seq = String(n).padStart(4, '0');
    return `D3X-${yy}${mm}${dd}-${seq}`;
}

function openCheckout() {
    if (cart.totalCount() === 0) {
        showToast('Корзина пуста');
        return;
    }

    renderCheckoutSummary();

    // Always start with a clean form — не показываем данные прошлых клиентов
    const form = document.getElementById('checkoutForm');
    form.reset();
    ['name', 'phone', 'email', 'city', 'address', 'comment'].forEach((key) => {
        const input = document.getElementById(`f-${key}`);
        if (input) {
            input.value = '';
            const field = input.closest('.field');
            if (field) field.classList.remove('has-error');
            const err = field && field.querySelector('[data-error]');
            if (err) err.textContent = '';
        }
    });

    checkoutModalEl().classList.add('is-open');
    checkoutModalEl().setAttribute('aria-hidden', 'false');
    document.body.classList.add('no-scroll');

    setTimeout(() => document.getElementById('f-name').focus(), 300);
}

function closeCheckout() {
    checkoutModalEl().classList.remove('is-open');
    checkoutModalEl().setAttribute('aria-hidden', 'true');
    if (!anyModalOpen()) document.body.classList.remove('no-scroll');
}

function renderCheckoutSummary() {
    const box = document.getElementById('checkoutItems');
    const totalEl = document.getElementById('checkoutTotal');
    box.innerHTML = '';

    Object.entries(cart.items).forEach(([id, qty]) => {
        const p = byId(id);
        if (!p) return;
        const row = document.createElement('div');
        row.className = 'checkout__item';
        row.innerHTML = `
            <div class="checkout__item-name">
                <span class="checkout__item-emoji">${p.image ? `<img src="${p.image}" alt="" style="width:24px;height:24px;border-radius:4px;object-fit:cover;">` : (p.emoji || '📦')}</span>
                <span class="checkout__item-title">${escapeHtml(p.title)}</span>
                <span class="checkout__item-qty">× ${qty}</span>
            </div>
            <div class="checkout__item-price">${formatPrice(p.price * qty)}</div>
        `;
        box.appendChild(row);
    });

    totalEl.textContent = formatPrice(cart.totalPrice());
}

/* ===== Validation ===== */
const validators = {
    name: (v) => {
        if (!v.trim()) return 'Укажите ФИО';
        if (v.trim().length < 2) return 'Слишком короткое имя';
        return '';
    },
    phone: (v) => {
        const digits = v.replace(/\D/g, '');
        if (!digits) return 'Укажите телефон';
        if (digits.length < 10 || digits.length > 15) return 'Некорректный телефон';
        return '';
    },
    email: (v) => {
        if (!v.trim()) return 'Укажите почту';
        if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v.trim())) return 'Некорректный email';
        return '';
    },
    city: (v) => (v.trim() ? '' : 'Укажите город'),
    address: (v) => {
        if (!v.trim()) return 'Укажите адрес';
        if (v.trim().length < 6) return 'Слишком короткий адрес';
        return '';
    }
};

function setFieldError(name, msg) {
    const input = document.getElementById(`f-${name}`);
    if (!input) return;
    const field = input.closest('.field');
    const errBox = field.querySelector('[data-error]');
    if (msg) {
        field.classList.add('has-error');
        errBox.textContent = msg;
    } else {
        field.classList.remove('has-error');
        errBox.textContent = '';
    }
}

function validateForm(data) {
    let firstError = null;
    Object.keys(validators).forEach((key) => {
        const err = validators[key](data[key] || '');
        setFieldError(key, err);
        if (err && !firstError) firstError = key;
    });
    return firstError;
}

/* ===== Build order text ===== */
function buildOrderText(data) {
    const orderLines = Object.entries(cart.items).map(([id, qty]) => {
        const p = byId(id);
        return `• ${p.title} × ${qty} шт. = ${formatPrice(p.price * qty)}`;
    });

    const lines = [
        '🛒 НОВЫЙ ЗАКАЗ D3X 3D',
        `№ ${data.orderNumber}`,
        '',
        '👤 Клиент',
        `ФИО: ${data.name}`,
        `Телефон: ${data.phone}`,
        `Почта: ${data.email}`,
        '',
        '📍 Доставка',
        `Город: ${data.city}`,
        `Адрес: ${data.address}`,
        '',
        '📦 Состав заказа',
        ...orderLines,
        '',
        `💰 Итого: ${formatPrice(cart.totalPrice())}`
    ];

    if (data.comment && data.comment.trim()) {
        lines.push('', '💬 Комментарий', data.comment.trim());
    }

    lines.push('', `Отправлено: ${new Date().toLocaleString('ru-RU')}`);

    return lines.join('\n');
}

async function sendToBot(text) {
    const cfg = window.D3X_CONFIG || {};
    // Поддержка старого CHAT_ID и нового CHAT_IDS
    const chatIds = Array.isArray(cfg.CHAT_IDS) && cfg.CHAT_IDS.length
        ? cfg.CHAT_IDS
        : (cfg.CHAT_ID ? [cfg.CHAT_ID] : []);

    if (!cfg.BOT_TOKEN || chatIds.length === 0) {
        return { ok: false, reason: 'not_configured' };
    }

    const url = `https://api.telegram.org/bot${cfg.BOT_TOKEN}/sendMessage`;

    const results = await Promise.all(
        chatIds.map(async (chatId) => {
            try {
                const res = await fetch(url, {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({
                        chat_id: chatId,
                        text: text,
                        parse_mode: 'HTML',
                        disable_web_page_preview: true
                    })
                });
                const data = await res.json().catch(() => ({}));
                if (!res.ok || !data.ok) {
                    return { chatId, ok: false, error: data.description || `HTTP ${res.status}` };
                }
                return { chatId, ok: true };
            } catch (err) {
                return { chatId, ok: false, error: err && err.message };
            }
        })
    );

    const anyOk = results.some((r) => r.ok);
    if (!anyOk) {
        return { ok: false, reason: 'api_error', results };
    }
    return { ok: true, results };
}

function buildOrderHtml(data) {
    const esc = (s) => String(s || '')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;');

    const orderLines = Object.entries(cart.items).map(([id, qty]) => {
        const p = byId(id);
        return `• ${esc(p.title)} × ${qty} шт. = <b>${formatPrice(p.price * qty)}</b>`;
    });

    const lines = [
        '🛒 <b>НОВЫЙ ЗАКАЗ D3X 3D</b>',
        `🔖 <b>№ ${esc(data.orderNumber)}</b>`,
        '',
        '👤 <b>Клиент</b>',
        `ФИО: ${esc(data.name)}`,
        `Телефон: ${esc(data.phone)}`,
        `Почта: ${esc(data.email)}`,
        '',
        '📍 <b>Доставка</b>',
        `Город: ${esc(data.city)}`,
        `Адрес: ${esc(data.address)}`,
        '',
        '📦 <b>Состав заказа</b>',
        ...orderLines,
        '',
        `💰 <b>Итого: ${formatPrice(cart.totalPrice())}</b>`
    ];

    if (data.comment && data.comment.trim()) {
        lines.push('', '💬 <b>Комментарий</b>', esc(data.comment.trim()));
    }

    lines.push('', `<i>Отправлено: ${new Date().toLocaleString('ru-RU')}</i>`);

    return lines.join('\n');
}

async function copyToClipboard(text) {
    try {
        if (navigator.clipboard && window.isSecureContext) {
            await navigator.clipboard.writeText(text);
            return true;
        }
        // Fallback
        const ta = document.createElement('textarea');
        ta.value = text;
        ta.style.position = 'fixed';
        ta.style.top = '-1000px';
        document.body.appendChild(ta);
        ta.select();
        const ok = document.execCommand('copy');
        document.body.removeChild(ta);
        return ok;
    } catch (_) {
        return false;
    }
}

async function submitCheckout(e) {
    e.preventDefault();
    const form = e.target;
    const formData = new FormData(form);
    const data = Object.fromEntries(formData.entries());

    const firstError = validateForm(data);
    if (firstError) {
        const el = document.getElementById(`f-${firstError}`);
        if (el) el.focus();
        showToast('Проверьте поля формы');
        return;
    }

    // Не сохраняем данные клиента — каждый клиент видит пустую форму
    // (убрано: saveCustomer для приватности)

    // Generate unique order number
    data.orderNumber = nextOrderNumber();

    const submitBtn = document.getElementById('checkoutSubmit');
    const originalHtml = submitBtn.innerHTML;
    submitBtn.disabled = true;
    submitBtn.innerHTML = `<span class="spinner"></span> Отправка заказа...`;

    const orderHtml = buildOrderHtml(data);
    const orderText = buildOrderText(data);

    // 1) Try sending via Telegram Bot
    const result = await sendToBot(orderHtml);

    submitBtn.disabled = false;
    submitBtn.innerHTML = originalHtml;

    if (result.ok) {
        // Success — order delivered
        showSuccess({
            mode: 'sent',
            text: orderText,
            orderNumber: data.orderNumber
        });
        cart.clear();
        return;
    }

    // 2) Fallback: copy to clipboard and open Telegram
    const copied = await copyToClipboard(orderText);

    if (result.reason === 'not_configured') {
        console.warn('[D3X] Telegram Bot не настроен. Заполните BOT_TOKEN и CHAT_IDS в js/config.js');
    } else {
        console.warn('[D3X] Ошибка отправки через бота:', result);
    }

    showSuccess({
        mode: 'fallback',
        text: orderText,
        orderNumber: data.orderNumber,
        copied
    });
}

function showSuccess({ mode, text, orderNumber, copied = true }) {
    const titleEl = document.querySelector('#successModal .success__title');
    const descEl = document.querySelector('#successModal .success__text');
    const actionsEl = document.querySelector('#successModal .success__actions');
    const icoEl = document.querySelector('#successModal .success__ico');

    document.getElementById('orderPreview').textContent = text;
    successModalEl().dataset.order = text;
    successModalEl().dataset.orderNumber = orderNumber || '';

    // Order number badge (insert right under title)
    const successRoot = document.querySelector('#successModal .success');
    let numberEl = successRoot.querySelector('.success__order');
    if (!numberEl) {
        numberEl = document.createElement('div');
        numberEl.className = 'success__order';
        titleEl.insertAdjacentElement('afterend', numberEl);
    }
    numberEl.innerHTML = orderNumber
        ? `<span class="success__order-label">Номер заказа</span>
           <span class="success__order-value" id="orderNumberValue">${orderNumber}</span>
           <button type="button" class="success__order-copy" id="orderNumberCopy" aria-label="Скопировать номер">
               <svg viewBox="0 0 24 24" width="14" height="14" fill="currentColor"><path d="M16 1H4c-1.1 0-2 .9-2 2v14h2V3h12V1zm3 4H8c-1.1 0-2 .9-2 2v14c0 1.1.9 2 2 2h11c1.1 0 2-.9 2-2V7c0-1.1-.9-2-2-2zm0 16H8V7h11v14z"/></svg>
           </button>`
        : '';

    if (mode === 'sent') {
        icoEl.textContent = '✓';
        icoEl.style.background = 'linear-gradient(135deg, var(--success) 0%, #12b983 100%)';
        titleEl.textContent = 'Заказ отправлен';
        descEl.innerHTML = `
            Ваш заказ успешно отправлен в <b>@d3x_studio</b>.<br>
            Сохраните номер заказа — по нему вас найдут при подтверждении.
        `;
        actionsEl.innerHTML = `
            <button type="button" class="btn btn--primary btn--lg" data-success-close>Отлично, спасибо</button>
            <a href="${window.D3X_CONFIG.FALLBACK_TELEGRAM}" target="_blank" rel="noopener" class="btn btn--ghost">
                <svg class="icon-tg" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 0C5.373 0 0 5.373 0 12s5.373 12 12 12 12-5.373 12-12S18.627 0 12 0zm5.894 8.221-1.97 9.28c-.145.658-.537.818-1.084.508l-3-2.21-1.446 1.394c-.16.16-.295.295-.605.295l.213-3.053 5.56-5.023c.242-.213-.054-.334-.373-.121l-6.869 4.326-2.96-.924c-.642-.204-.657-.643.136-.953l11.566-4.458c.538-.196 1.006.128.832.938z"/></svg>
                Написать напрямую
            </a>
        `;
    } else {
        icoEl.textContent = '!';
        icoEl.style.background = 'linear-gradient(135deg, #ffb03d 0%, #ff8a3d 100%)';
        titleEl.textContent = copied ? 'Заказ скопирован' : 'Отправьте заказ вручную';
        descEl.innerHTML = copied
            ? `Автоматическая отправка недоступна. Текст заказа <b>скопирован в буфер</b> — откройте чат с <b>@d3x_studio</b> и вставьте (<kbd>⌘</kbd>+<kbd>V</kbd>).`
            : `Автоматическая отправка недоступна. Скопируйте текст заказа ниже и отправьте в чат <b>@d3x_studio</b>.`;
        actionsEl.innerHTML = `
            <a href="${window.D3X_CONFIG.FALLBACK_TELEGRAM}" target="_blank" rel="noopener" class="btn btn--primary btn--lg" id="successTg">
                <svg class="icon-tg" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 0C5.373 0 0 5.373 0 12s5.373 12 12 12 12-5.373 12-12S18.627 0 12 0zm5.894 8.221-1.97 9.28c-.145.658-.537.818-1.084.508l-3-2.21-1.446 1.394c-.16.16-.295.295-.605.295l.213-3.053 5.56-5.023c.242-.213-.054-.334-.373-.121l-6.869 4.326-2.96-.924c-.642-.204-.657-.643.136-.953l11.566-4.458c.538-.196 1.006.128.832.938z"/></svg>
                Открыть @d3x_studio
            </a>
            <button type="button" class="btn btn--ghost" id="copyAgain">Скопировать снова</button>
        `;
        // Reattach handlers for new buttons
        const copyBtn = document.getElementById('copyAgain');
        if (copyBtn) {
            copyBtn.addEventListener('click', async () => {
                const ok = await copyToClipboard(successModalEl().dataset.order || '');
                showToast(ok ? 'Скопировано в буфер' : 'Не удалось скопировать');
            });
        }
    }

    // Copy order number button
    const copyNumBtn = document.getElementById('orderNumberCopy');
    if (copyNumBtn) {
        copyNumBtn.addEventListener('click', async () => {
            const ok = await copyToClipboard(successModalEl().dataset.orderNumber || '');
            showToast(ok ? 'Номер заказа скопирован' : 'Не удалось скопировать');
        });
    }

    // Reattach close handlers
    successModalEl().querySelectorAll('[data-success-close]').forEach((el) => {
        if (!el.dataset.wired) {
            el.addEventListener('click', closeSuccess);
            el.dataset.wired = '1';
        }
    });

    closeCheckout();
    openSuccess();
}

/* ===== Success modal ===== */
function openSuccess() {
    successModalEl().classList.add('is-open');
    successModalEl().setAttribute('aria-hidden', 'false');
    document.body.classList.add('no-scroll');
}

function closeSuccess() {
    successModalEl().classList.remove('is-open');
    successModalEl().setAttribute('aria-hidden', 'true');
    if (!anyModalOpen()) document.body.classList.remove('no-scroll');
}

function anyModalOpen() {
    return (
        document.getElementById('productModal').classList.contains('is-open') ||
        document.getElementById('checkoutModal').classList.contains('is-open') ||
        document.getElementById('successModal').classList.contains('is-open') ||
        document.getElementById('cartDrawer').classList.contains('is-open') ||
        (document.getElementById('mobileMenu') && document.getElementById('mobileMenu').classList.contains('is-open'))
    );
}

/* ===============================
   Mobile menu
   =============================== */
function initMobileMenu() {
    const burger = document.getElementById('burgerBtn');
    const menu = document.getElementById('mobileMenu');
    if (!burger || !menu) return;

    const open = () => {
        menu.classList.add('is-open');
        menu.setAttribute('aria-hidden', 'false');
        burger.classList.add('is-open');
        burger.setAttribute('aria-expanded', 'true');
        document.body.classList.add('no-scroll');
    };
    const close = () => {
        menu.classList.remove('is-open');
        menu.setAttribute('aria-hidden', 'true');
        burger.classList.remove('is-open');
        burger.setAttribute('aria-expanded', 'false');
        if (!anyModalOpen()) document.body.classList.remove('no-scroll');
    };

    burger.addEventListener('click', () => {
        if (menu.classList.contains('is-open')) close(); else open();
    });
    menu.querySelectorAll('[data-mmenu-close]').forEach((el) => {
        el.addEventListener('click', close);
    });
    document.addEventListener('keydown', (e) => {
        if (e.key === 'Escape' && menu.classList.contains('is-open')) close();
    });
}

/* ===============================
   Fast anchor scroll
   =============================== */
function initFastAnchorScroll() {
    const HEADER_OFFSET = 72;

    document.querySelectorAll('a[href^="#"]').forEach((link) => {
        link.addEventListener('click', (e) => {
            const href = link.getAttribute('href');
            if (!href || href === '#') return;
            const target = document.querySelector(href);
            if (!target) return;
            e.preventDefault();
            const y = target.getBoundingClientRect().top + window.scrollY - HEADER_OFFSET;
            // Мгновенный переход — без анимации
            window.scrollTo({ top: y, behavior: 'auto' });
        });
    });
}

/* ===============================
   Scroll reveal
   =============================== */
function initReveal() {
    const elements = document.querySelectorAll('.reveal');
    if (!('IntersectionObserver' in window)) {
        elements.forEach((el) => el.classList.add('is-visible'));
        return;
    }
    const observer = new IntersectionObserver(
        (entries) => {
            entries.forEach((entry, idx) => {
                if (entry.isIntersecting) {
                    setTimeout(() => entry.target.classList.add('is-visible'), idx * 40);
                    observer.unobserve(entry.target);
                }
            });
        },
        { threshold: 0.1, rootMargin: '0px 0px -50px 0px' }
    );
    elements.forEach((el) => observer.observe(el));
}

/* ===============================
   Отзывы клиентов
   =============================== */
let REVIEWS = [];
let REVIEWS_FILTER = 'all';

const CATEGORY_LABELS = {
    aroma: 'Ароматизаторы',
    accessories: 'Аксессуары',
    toppers: 'Топперы',
    clips: 'Клипсы'
};

async function loadReviews() {
    try {
        const res = await fetch('data/reviews.json?t=' + Date.now());
        if (!res.ok) return;
        const data = await res.json();
        REVIEWS = data.reviews || [];
    } catch (e) {
        console.error('reviews load', e);
    }
}

function renderReviews() {
    if (!document.getElementById('reviewsGrid')) return;
    renderReviewsFilter();
    renderReviewsSummary();
    renderReviewsList();
    injectReviewsSchema();
}

function renderReviewsFilter() {
    const root = document.getElementById('reviewsFilter');
    if (!root) return;
    const counts = REVIEWS.reduce((acc, r) => {
        acc[r.category] = (acc[r.category] || 0) + 1;
        return acc;
    }, {});
    const buttons = [
        { id: 'all', label: 'Все отзывы', n: REVIEWS.length },
        { id: 'aroma', label: CATEGORY_LABELS.aroma, n: counts.aroma || 0 },
        { id: 'accessories', label: CATEGORY_LABELS.accessories, n: counts.accessories || 0 },
        { id: 'toppers', label: CATEGORY_LABELS.toppers, n: counts.toppers || 0 },
        { id: 'clips', label: CATEGORY_LABELS.clips, n: counts.clips || 0 }
    ].filter((b) => b.n > 0 || b.id === 'all');

    root.innerHTML = buttons.map((b) => `
        <button type="button" class="reviews__chip ${b.id === REVIEWS_FILTER ? 'is-active' : ''}" data-filter="${b.id}">
            ${escapeHtmlRv(b.label)} <span class="reviews__chip-n">${b.n}</span>
        </button>
    `).join('');

    root.querySelectorAll('[data-filter]').forEach((btn) => {
        btn.addEventListener('click', () => {
            REVIEWS_FILTER = btn.dataset.filter;
            renderReviewsFilter();
            renderReviewsList();
        });
    });
}

function renderReviewsSummary() {
    const root = document.getElementById('reviewsSummary');
    if (!root) return;
    const count = REVIEWS.length;
    const avg = count > 0
        ? (REVIEWS.reduce((s, r) => s + (Number(r.rating) || 0), 0) / count).toFixed(1)
        : '5.0';
    const starsFull = '★'.repeat(Math.round(Number(avg)));
    const starsEmpty = '☆'.repeat(5 - Math.round(Number(avg)));

    root.innerHTML = `
        <div class="reviews__rating">
            <div class="reviews__score">${avg}</div>
            <div class="reviews__score-stars">${starsFull}${starsEmpty}</div>
            <div class="reviews__score-count">${count} отзывов</div>
        </div>
        <div class="reviews__note">
            Все отзывы — реальных клиентов. Оставьте свой ниже или на
            <a href="https://yandex.ru/maps/?ll=37.633600%2C55.779000&z=16&pt=37.633600,55.779000,pm2rdl" target="_blank" rel="noopener" class="link">Яндекс Картах</a>.
        </div>
    `;
}

function renderReviewsList() {
    const root = document.getElementById('reviewsGrid');
    if (!root) return;
    const list = REVIEWS_FILTER === 'all'
        ? REVIEWS
        : REVIEWS.filter((r) => r.category === REVIEWS_FILTER);

    if (list.length === 0) {
        root.innerHTML = `
            <div class="reviews__empty">
                <div class="reviews__empty-ico">💬</div>
                <div class="reviews__empty-title">В этой категории пока нет отзывов</div>
                <div class="reviews__empty-text">Будьте первым — напишите отзыв в форме ниже.</div>
            </div>`;
        return;
    }

    root.innerHTML = list.map((r) => {
        const initials = (r.name || '?').trim().charAt(0).toUpperCase();
        const stars = '★'.repeat(r.rating) + '☆'.repeat(5 - r.rating);
        const catLabel = CATEGORY_LABELS[r.category] || '';
        return `
            <article class="review">
                <div class="review__head">
                    <div class="review__avatar">${escapeHtmlRv(initials)}</div>
                    <div class="review__meta">
                        <div class="review__name">${escapeHtmlRv(r.name || 'Клиент')}</div>
                        <div class="review__sub">${escapeHtmlRv(r.date || '')}${r.product ? ' · ' + escapeHtmlRv(r.product) : (catLabel ? ' · ' + catLabel : '')}</div>
                    </div>
                    <div class="review__stars">${stars}</div>
                </div>
                <p class="review__text">${escapeHtmlRv(r.text || '')}</p>
            </article>
        `;
    }).join('');
}

function escapeHtmlRv(s) {
    return String(s || '').replace(/[&<>"']/g, (c) => ({
        '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
    }[c]));
}

function injectReviewsSchema() {
    document.querySelectorAll('script[data-rv-schema]').forEach((s) => s.remove());
    if (REVIEWS.length === 0) return;

    const avg = (REVIEWS.reduce((s, r) => s + (Number(r.rating) || 0), 0) / REVIEWS.length).toFixed(1);
    const data = {
        '@context': 'https://schema.org',
        '@type': 'Store',
        'name': 'D3X 3D',
        'url': 'https://d3x-3d.ru',
        'aggregateRating': {
            '@type': 'AggregateRating',
            'ratingValue': avg,
            'reviewCount': REVIEWS.length,
            'bestRating': 5,
            'worstRating': 1
        },
        'review': REVIEWS.map((r) => ({
            '@type': 'Review',
            'author': { '@type': 'Person', 'name': r.name || 'Клиент' },
            'reviewRating': { '@type': 'Rating', 'ratingValue': Number(r.rating) || 5, 'bestRating': 5, 'worstRating': 1 },
            'reviewBody': r.text || '',
            'datePublished': r.date || ''
        }))
    };

    const s = document.createElement('script');
    s.type = 'application/ld+json';
    s.dataset.rvSchema = '1';
    s.textContent = JSON.stringify(data);
    document.head.appendChild(s);
}

/* ===== Форма нового отзыва ===== */
function initReviewForm() {
    const form = document.getElementById('reviewForm');
    if (!form) return;

    form.addEventListener('submit', async (e) => {
        e.preventDefault();
        const data = Object.fromEntries(new FormData(form).entries());
        if (!data.name?.trim() || !data.text?.trim()) return;

        const btn = document.getElementById('reviewSubmit');
        btn.disabled = true;
        const orig = btn.textContent;
        btn.textContent = 'Отправляем...';

        const message = [
            '⭐ <b>Новый отзыв на сайт D3X 3D</b>',
            '',
            `👤 <b>Имя:</b> ${escapeHtmlRv(data.name)}`,
            `⭐ <b>Оценка:</b> ${'★'.repeat(Number(data.rating) || 5)}`,
            `📦 <b>Категория:</b> ${CATEGORY_LABELS[data.category] || data.category}`,
            data.product ? `🛒 <b>Товар:</b> ${escapeHtmlRv(data.product)}` : '',
            '',
            `💬 <b>Текст:</b>`,
            escapeHtmlRv(data.text),
            '',
            'Добавить на сайт — через админку → Отзывы.'
        ].filter(Boolean).join('\n');

        const cfg = window.D3X_CONFIG || {};
        let sent = false;
        if (cfg.BOT_TOKEN && Array.isArray(cfg.CHAT_IDS) && cfg.CHAT_IDS.length > 0) {
            try {
                const url = `https://api.telegram.org/bot${cfg.BOT_TOKEN}/sendMessage`;
                const results = await Promise.allSettled(cfg.CHAT_IDS.map((id) =>
                    fetch(url, {
                        method: 'POST',
                        headers: { 'Content-Type': 'application/json' },
                        body: JSON.stringify({ chat_id: id, text: message, parse_mode: 'HTML' })
                    }).then((r) => r.json())
                ));
                sent = results.some((r) => r.status === 'fulfilled' && r.value?.ok);
            } catch (err) { /* ignore */ }
        }

        btn.disabled = false;
        btn.textContent = orig;

        if (sent) {
            form.reset();
            alert('Спасибо! Ваш отзыв отправлен на модерацию и скоро появится на сайте.');
        } else {
            // Фоллбек — копируем и открываем чат
            try { await navigator.clipboard.writeText(message.replace(/<[^>]+>/g, '')); } catch (_) {}
            alert('Отзыв скопирован — отправьте его нам в Telegram.');
            window.open(cfg.FALLBACK_TELEGRAM || 'https://t.me/d3x_studio', '_blank');
        }
    });
}

/* ===============================
   Init
   =============================== */
document.addEventListener('DOMContentLoaded', async () => {
    cart.init();

    // Очищаем данные прошлых клиентов, если они остались от старой версии сайта
    try { localStorage.removeItem(LEGACY_CUSTOMER_KEY); } catch (_) {}

    // Загружаем актуальные категории и товары из JSON (обновляются через админку)
    await Promise.all([loadCategories(), loadProducts(), loadReviews()]);

    renderCatalog();
    renderReviews();
    initReviewForm();
    updateSeoMeta();

    initReveal();
    initFastAnchorScroll();
    initMobileMenu();
    updateAllCartUI();

    // Cart button
    document.getElementById('cartBtn').addEventListener('click', openCart);

    // Close handlers
    document.querySelectorAll('[data-close]').forEach((el) => {
        el.addEventListener('click', closeProductModal);
    });
    document.querySelectorAll('[data-cart-close]').forEach((el) => {
        el.addEventListener('click', closeCart);
    });
    document.querySelectorAll('[data-checkout-close]').forEach((el) => {
        el.addEventListener('click', closeCheckout);
    });
    document.querySelectorAll('[data-success-close]').forEach((el) => {
        el.addEventListener('click', closeSuccess);
    });

    // Checkout form
    document.getElementById('checkoutForm').addEventListener('submit', submitCheckout);

    // Live-clear errors on input
    document.querySelectorAll('#checkoutForm .field__input').forEach((input) => {
        input.addEventListener('input', () => {
            const field = input.closest('.field');
            if (field.classList.contains('has-error')) {
                setFieldError(input.name, '');
            }
        });
    });

    // ESC to close
    document.addEventListener('keydown', (e) => {
        if (e.key === 'Escape') {
            if (document.getElementById('successModal').classList.contains('is-open')) {
                closeSuccess();
            } else if (document.getElementById('checkoutModal').classList.contains('is-open')) {
                closeCheckout();
            } else {
                closeProductModal();
                closeCart();
            }
        }
    });
});
