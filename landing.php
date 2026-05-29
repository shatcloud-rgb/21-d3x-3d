<?php
/**
 * D3X 3D — SEO-посадочные страницы
 * /c/aroma — категория
 * /c/aroma/skulls — подкатегория
 * /p/ar-01 — товар
 */

$catId = $_GET['cat'] ?? '';
$subId = $_GET['sub'] ?? '';
$productId = $_GET['product'] ?? '';

$catId = preg_replace('/[^a-z0-9_-]/', '', $catId);
$subId = preg_replace('/[^a-z0-9_-]/', '', $subId);
$productId = preg_replace('/[^a-z0-9_-]/', '', $productId);

// Загрузка данных
$catsData = json_decode(@file_get_contents(__DIR__ . '/data/categories.json'), true);
$prodsData = json_decode(@file_get_contents(__DIR__ . '/data/products.json'), true);
$categories = $catsData['categories'] ?? [];
$products = $prodsData['products'] ?? [];

// Только опубликованные товары видны на сайте
$products = array_values(array_filter($products, fn($p) => (($p['status'] ?? 'published') === 'published')));

// === Страница товара ===
if ($productId) {
    $product = null;
    foreach ($products as $p) { if ($p['id'] === $productId) { $product = $p; break; } }
    if (!$product) { http_response_code(404); echo '<h1>Товар не найден</h1><a href="/">На главную</a>'; exit; }

    $title = ($product['seoTitle'] ?? $product['title']) . ' — D3X 3D';
    $desc = $product['seoDescription'] ?? $product['desc'] ?? '';
    $keywords = $product['seoKeywords'] ?? '';
    $price = $product['price'] ?? 0;
    $images = $product['images'] ?? [];
    $image = $images[0] ?? ($product['image'] ?? '');

    $schema = json_encode([
        '@context' => 'https://schema.org',
        '@type' => 'Product',
        'name' => $product['title'],
        'description' => $product['desc'] ?? '',
        'sku' => $product['id'],
        'image' => $image ? 'https://d3x-3d.ru/' . ltrim($image, '/') : '',
        'brand' => ['@type' => 'Brand', 'name' => 'D3X'],
        'offers' => [
            '@type' => 'Offer',
            'priceCurrency' => 'RUB',
            'price' => $price,
            'availability' => 'https://schema.org/InStock',
            'url' => 'https://d3x-3d.ru/p/' . $productId
        ]
    ], JSON_UNESCAPED_UNICODE);

    renderPage($title, $desc, $keywords, 'https://d3x-3d.ru/p/' . $productId, $schema, function() use ($product, $price, $image, $images) {
        $emoji = $product['emoji'] ?? '📦';
        echo '<section class="py-16 md:py-24"><div class="max-w-5xl mx-auto px-6">';
        echo '<a href="/" class="text-white/50 text-sm hover:text-white">← Каталог</a>';
        echo '<div class="grid grid-cols-1 md:grid-cols-2 gap-10 mt-8">';
        // Фото
        echo '<div class="aspect-square rounded-3xl overflow-hidden bg-white/[0.03] grid place-items-center">';
        if ($image) {
            echo '<img src="/' . htmlspecialchars(ltrim($image, '/')) . '" alt="' . htmlspecialchars($product['title']) . '" class="w-full h-full object-cover">';
        } else {
            echo '<span class="text-7xl">' . $emoji . '</span>';
        }
        echo '</div>';
        // Инфо
        echo '<div class="flex flex-col justify-center">';
        echo '<h1 class="font-display text-3xl md:text-5xl font-bold">' . htmlspecialchars($product['title']) . '</h1>';
        echo '<p class="text-white/60 text-lg mt-4">' . htmlspecialchars($product['desc'] ?? '') . '</p>';
        // Характеристики
        $features = [];
        if (!empty($product['material']) && $product['material'] !== '—') $features[] = ['🧪 Материал', $product['material']];
        if (!empty($product['size']) && $product['size'] !== '—') $features[] = ['📐 Размер', $product['size']];
        if (!empty($product['hang']) && $product['hang'] !== '—') $features[] = ['📌 Тип', $product['hang']];
        if (!empty($product['scent']) && $product['scent'] !== '—') $features[] = ['💨 Аромат', $product['scent']];
        if ($features) {
            echo '<div class="grid grid-cols-2 gap-3 mt-6">';
            foreach ($features as [$k, $v]) {
                echo '<div class="bg-white/5 rounded-xl p-3"><div class="text-white/40 text-xs">' . $k . '</div><div class="font-semibold mt-1">' . htmlspecialchars($v) . '</div></div>';
            }
            echo '</div>';
        }
        echo '<div class="mt-8 flex items-center gap-4">';
        echo '<span class="font-display text-3xl font-bold text-d3x">' . number_format($price, 0, '', ' ') . ' ₽</span>';
        echo '<a href="https://t.me/d3x_studio" class="btn-primary px-6 py-3 rounded-full font-semibold" target="_blank">Заказать в Telegram</a>';
        echo '</div>';
        echo '</div></div></div></section>';
    });
    exit;
}

// === Страница категории ===
$category = null;
foreach ($categories as $c) {
    if ($c['id'] === $catId) { $category = $c; break; }
}

if (!$category) {
    http_response_code(404);
    echo '<!DOCTYPE html><html><head><title>404 — D3X</title></head><body><h1>Категория не найдена</h1><a href="/">На главную</a></body></html>';
    exit;
}

// Товары категории
$catProducts = array_values(array_filter($products, fn($p) => $p['cat'] === $catId));
if ($subId) {
    $catProducts = array_values(array_filter($catProducts, fn($p) => ($p['subcat'] ?? '') === $subId || (isset($p['path']) && in_array($subId, $p['path']))));
}

$title = $category['seoTitle'] ?? $category['title'] . ' — D3X 3D';
$desc = $category['seoDescription'] ?? $category['description'] ?? '';
$keywords = $category['seoKeywords'] ?? '';
$h1 = $category['title'];
$emoji = $category['emoji'] ?? '';
$description = $category['description'] ?? '';
$count = count($catProducts);
$canonical = 'https://d3x-3d.ru/c/' . $catId . ($subId ? '/' . $subId : '');

// Schema.org
$schemaItems = [];
foreach ($catProducts as $i => $p) {
    $schemaItems[] = [
        '@type' => 'ListItem',
        'position' => $i + 1,
        'item' => [
            '@type' => 'Product',
            'name' => $p['title'] ?? '',
            'url' => 'https://d3x-3d.ru/p/' . ($p['id'] ?? ''),
            'offers' => ['@type' => 'Offer', 'priceCurrency' => 'RUB', 'price' => $p['price'] ?? 0]
        ]
    ];
}
$schema = json_encode([
    '@context' => 'https://schema.org',
    '@type' => 'CollectionPage',
    'name' => $title,
    'description' => $desc,
    'url' => $canonical,
    'mainEntity' => ['@type' => 'ItemList', 'numberOfItems' => $count, 'itemListElement' => $schemaItems]
], JSON_UNESCAPED_UNICODE);

renderPage($title, $desc, $keywords, $canonical, $schema, function() use ($category, $catProducts, $catId, $h1, $emoji, $description, $count) {
    echo '<section class="py-16 md:py-24"><div class="max-w-7xl mx-auto px-6">';
    echo '<a href="/" class="text-white/50 text-sm hover:text-white">← На главную</a>';
    echo '<div class="mt-6"><span class="text-5xl">' . $emoji . '</span>';
    echo '<h1 class="font-display text-4xl md:text-6xl font-bold mt-4">' . htmlspecialchars($h1) . '</h1>';
    echo '<p class="text-white/60 text-lg mt-4 max-w-2xl">' . htmlspecialchars($description) . '</p>';
    echo '<p class="text-white/40 text-sm mt-3">' . $count . ' товаров</p></div></div></section>';

    // Подкатегории
    if (!empty($category['subcategories'])) {
        echo '<section class="pb-10"><div class="max-w-7xl mx-auto px-6"><div class="flex flex-wrap gap-3">';
        foreach ($category['subcategories'] as $sub) {
            echo '<a href="/c/' . htmlspecialchars($catId) . '/' . htmlspecialchars($sub['id']) . '" class="px-4 py-2 rounded-full bg-white/5 border border-white/10 text-sm hover:border-white/30 transition">' . ($sub['emoji'] ?? '') . ' ' . htmlspecialchars($sub['title']) . '</a>';
        }
        echo '</div></div></section>';
    }

    // Товары
    echo '<section class="pb-20"><div class="max-w-7xl mx-auto px-6"><div class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">';
    foreach ($catProducts as $p) {
        $img = !empty($p['images'][0]) ? '<img src="' . htmlspecialchars($p['images'][0]) . '" alt="' . htmlspecialchars($p['title']) . '" class="w-full h-full object-cover" loading="lazy">' : '<span class="text-6xl">' . ($p['emoji'] ?? '📦') . '</span>';
        echo '<a href="/p/' . htmlspecialchars($p['id']) . '" class="card rounded-3xl overflow-hidden flex flex-col bg-white/[0.03] border border-white/5 hover:border-white/15 transition">';
        echo '<div class="aspect-[4/5] grid place-items-center">' . $img . '</div>';
        echo '<div class="p-6"><h3 class="font-display text-xl font-bold">' . htmlspecialchars($p['title']) . '</h3>';
        echo '<p class="text-white/55 text-sm mt-2">' . htmlspecialchars(mb_substr($p['desc'] ?? '', 0, 80)) . '</p>';
        echo '<div class="mt-4 font-display text-2xl font-bold text-d3x">' . number_format($p['price'] ?? 0, 0, '', ' ') . ' ₽</div>';
        echo '</div></a>';
    }
    echo '</div></div></section>';

    // SEO текст
    if (!empty($category['seoDescription'])) {
        echo '<section class="py-16 border-t border-white/5"><div class="max-w-3xl mx-auto px-6">';
        echo '<h2 class="font-display text-2xl font-bold mb-4">' . htmlspecialchars($category['seoTitle'] ?? $category['title']) . '</h2>';
        echo '<p class="text-white/60 leading-relaxed">' . htmlspecialchars($category['seoDescription']) . '</p>';
        if (!empty($category['seoKeywords'])) {
            echo '<div class="flex flex-wrap gap-2 mt-6">';
            foreach (explode(',', $category['seoKeywords']) as $kw) {
                $kw = trim($kw);
                if ($kw) echo '<span class="px-3 py-1 rounded-full bg-white/5 border border-white/10 text-xs text-white/50">' . htmlspecialchars($kw) . '</span>';
            }
            echo '</div>';
        }
        echo '</div></section>';
    }
});

// === Render helper ===
function renderPage($title, $desc, $keywords, $canonical, $schema, $bodyFn) {
?>
<!DOCTYPE html>
<html lang="ru">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title><?= htmlspecialchars($title) ?></title>
<meta name="description" content="<?= htmlspecialchars($desc) ?>">
<?php if ($keywords): ?><meta name="keywords" content="<?= htmlspecialchars($keywords) ?>"><?php endif; ?>
<link rel="canonical" href="<?= htmlspecialchars($canonical) ?>">
<meta property="og:title" content="<?= htmlspecialchars($title) ?>">
<meta property="og:description" content="<?= htmlspecialchars($desc) ?>">
<meta property="og:url" content="<?= htmlspecialchars($canonical) ?>">
<meta property="og:type" content="website">
<meta name="robots" content="index, follow">
<meta name="theme-color" content="#0a0a0b">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link href="https://fonts.googleapis.com/css2?family=Unbounded:wght@400;600;800;900&family=Inter:wght@400;500;600&display=swap" rel="stylesheet">
<link rel="stylesheet" href="/css/style.css">
<script type="application/ld+json"><?= $schema ?></script>
</head>
<body class="bg-[#0a0a0b] text-white font-sans min-h-screen">
<header class="sticky top-0 z-50 backdrop-blur-xl bg-black/70 border-b border-white/5">
  <div class="max-w-7xl mx-auto px-6 py-4 flex items-center justify-between">
    <a href="/" class="font-display text-xl font-bold">D3X<span class="text-d3x">.</span></a>
    <nav class="hidden md:flex gap-6 text-sm text-white/60">
      <a href="/#catalog" class="hover:text-white">Каталог</a>
      <a href="/c/aroma" class="hover:text-white">Ароматизаторы</a>
      <a href="/c/toppers" class="hover:text-white">Для тортов</a>
      <a href="/c/auto" class="hover:text-white">Для авто</a>
      <a href="/c/home" class="hover:text-white">Для дома</a>
      <a href="https://t.me/d3x_studio" target="_blank" class="hover:text-white">Telegram</a>
    </nav>
  </div>
</header>
<?php $bodyFn(); ?>
<footer class="border-t border-white/5 py-10 text-center text-xs text-white/40">
  © 2026 D3X · <a href="/" class="hover:text-white">На главную</a> · <a href="https://t.me/d3x_studio" class="hover:text-white">Telegram</a>
</footer>
</body>
</html>
<?php
}

$catId = $_GET['cat'] ?? '';
$catId = preg_replace('/[^a-z0-9_-]/', '', $catId);

// Загрузка данных
$catsData = json_decode(@file_get_contents(__DIR__ . '/data/categories.json'), true);
$prodsData = json_decode(@file_get_contents(__DIR__ . '/data/products.json'), true);
$categories = $catsData['categories'] ?? [];
$products = $prodsData['products'] ?? [];

// Только опубликованные товары видны на сайте
$products = array_values(array_filter($products, fn($p) => (($p['status'] ?? 'published') === 'published')));

// Найти категорию
$category = null;
foreach ($categories as $c) {
    if ($c['id'] === $catId) { $category = $c; break; }
}

if (!$category) {
    http_response_code(404);
    echo '<!DOCTYPE html><html><head><title>404 — D3X</title></head><body><h1>Категория не найдена</h1><a href="/">На главную</a></body></html>';
    exit;
}

// Товары категории
$catProducts = array_filter($products, fn($p) => $p['cat'] === $catId);

$title = $category['seoTitle'] ?? $category['title'] . ' — D3X 3D';
$desc = $category['seoDescription'] ?? $category['description'] ?? '';
$keywords = $category['seoKeywords'] ?? '';
$h1 = $category['title'];
$emoji = $category['emoji'] ?? '';
$description = $category['description'] ?? '';
$count = count($catProducts);

// Schema.org для категории
$schemaProducts = [];
foreach ($catProducts as $p) {
    $schemaProducts[] = [
        '@type' => 'Product',
        'name' => $p['title'] ?? '',
        'description' => $p['desc'] ?? '',
        'sku' => $p['id'] ?? '',
        'brand' => ['@type' => 'Brand', 'name' => 'D3X'],
        'offers' => [
            '@type' => 'Offer',
            'priceCurrency' => 'RUB',
            'price' => $p['price'] ?? 0,
            'availability' => 'https://schema.org/InStock',
            'url' => 'https://d3x-3d.ru/p/' . ($p['id'] ?? '')
        ]
    ];
}
$schemaJson = json_encode([
    '@context' => 'https://schema.org',
    '@type' => 'CollectionPage',
    'name' => $title,
    'description' => $desc,
    'url' => 'https://d3x-3d.ru/c/' . $catId,
    'mainEntity' => [
        '@type' => 'ItemList',
        'numberOfItems' => $count,
        'itemListElement' => array_map(fn($p, $i) => [
            '@type' => 'ListItem',
            'position' => $i + 1,
            'item' => $p
        ], $schemaProducts, array_keys($schemaProducts))
    ]
], JSON_UNESCAPED_UNICODE);
?>
<!DOCTYPE html>
<html lang="ru">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title><?= htmlspecialchars($title) ?></title>
<meta name="description" content="<?= htmlspecialchars($desc) ?>">
<meta name="keywords" content="<?= htmlspecialchars($keywords) ?>">
<link rel="canonical" href="https://d3x-3d.ru/c/<?= htmlspecialchars($catId) ?>">
<meta property="og:title" content="<?= htmlspecialchars($title) ?>">
<meta property="og:description" content="<?= htmlspecialchars($desc) ?>">
<meta property="og:url" content="https://d3x-3d.ru/c/<?= htmlspecialchars($catId) ?>">
<meta property="og:type" content="website">
<meta name="robots" content="index, follow">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link href="https://fonts.googleapis.com/css2?family=Unbounded:wght@400;600;800;900&family=Inter:wght@400;500;600&display=swap" rel="stylesheet">
<link rel="stylesheet" href="/css/style.css">
<script type="application/ld+json"><?= $schemaJson ?></script>
</head>
<body class="bg-[#0a0a0b] text-white font-sans">

<!-- Header -->
<header class="sticky top-0 z-50 backdrop-blur-xl bg-black/70 border-b border-white/5">
  <div class="max-w-7xl mx-auto px-6 py-4 flex items-center justify-between">
    <a href="/" class="font-display text-xl font-bold">D3X<span class="text-d3x">.</span></a>
    <nav class="hidden md:flex gap-6 text-sm text-white/60">
      <a href="/#catalog" class="hover:text-white">Каталог</a>
      <a href="https://t.me/d3x_studio" target="_blank" class="hover:text-white">Telegram</a>
    </nav>
  </div>
</header>

<!-- Hero -->
<section class="py-16 md:py-24">
  <div class="max-w-7xl mx-auto px-6">
    <a href="/" class="text-white/50 text-sm hover:text-white">← На главную</a>
    <div class="mt-6">
      <span class="text-5xl"><?= $emoji ?></span>
      <h1 class="font-display text-4xl md:text-6xl font-bold mt-4"><?= htmlspecialchars($h1) ?></h1>
      <p class="text-white/60 text-lg mt-4 max-w-2xl"><?= htmlspecialchars($description) ?></p>
      <p class="text-white/40 text-sm mt-3"><?= $count ?> товаров в категории</p>
    </div>
  </div>
</section>

<!-- Products grid -->
<section class="pb-20">
  <div class="max-w-7xl mx-auto px-6">
    <div class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
      <?php foreach ($catProducts as $p): ?>
      <article class="card rounded-3xl overflow-hidden flex flex-col bg-white/[0.03] border border-white/5 hover:border-white/15 transition" itemscope itemtype="https://schema.org/Product">
        <div class="aspect-[4/5] grid place-items-center text-6xl bg-gradient-to-br from-white/[0.02] to-transparent">
          <?php if (!empty($p['images'][0])): ?>
            <img src="<?= htmlspecialchars($p['images'][0]) ?>" alt="<?= htmlspecialchars($p['title']) ?>" class="w-full h-full object-cover" loading="lazy" itemprop="image">
          <?php else: ?>
            <?= $p['emoji'] ?? '📦' ?>
          <?php endif; ?>
        </div>
        <div class="p-6 flex flex-col flex-1">
          <h3 class="font-display text-xl font-bold" itemprop="name"><?= htmlspecialchars($p['title']) ?></h3>
          <p class="text-white/55 text-sm mt-2 flex-1" itemprop="description"><?= htmlspecialchars($p['desc'] ?? '') ?></p>
          <div class="mt-4 flex items-center justify-between" itemprop="offers" itemscope itemtype="https://schema.org/Offer">
            <meta itemprop="priceCurrency" content="RUB">
            <meta itemprop="availability" content="https://schema.org/InStock">
            <span class="font-display text-2xl font-bold text-d3x" itemprop="price" content="<?= $p['price'] ?? 0 ?>"><?= number_format($p['price'] ?? 0, 0, '', ' ') ?> ₽</span>
            <a href="https://t.me/d3x_studio" class="btn-primary px-4 py-2 rounded-full text-sm font-semibold" target="_blank">Заказать</a>
          </div>
        </div>
      </article>
      <?php endforeach; ?>
    </div>
  </div>
</section>

<!-- SEO text -->
<?php if (!empty($category['seoDescription'])): ?>
<section class="py-16 border-t border-white/5">
  <div class="max-w-3xl mx-auto px-6">
    <h2 class="font-display text-2xl font-bold mb-4"><?= htmlspecialchars($title) ?></h2>
    <div class="text-white/60 leading-relaxed space-y-4">
      <p><?= htmlspecialchars($category['seoDescription']) ?></p>
      <?php if (!empty($category['seoKeywords'])): ?>
      <p class="text-white/40 text-sm">Ключевые слова: <?= htmlspecialchars($category['seoKeywords']) ?></p>
      <?php endif; ?>
    </div>
  </div>
</section>
<?php endif; ?>

<!-- Footer -->
<footer class="border-t border-white/5 py-10 text-center text-xs text-white/40">
  © 2026 D3X · <a href="/" class="hover:text-white">На главную</a> · <a href="https://t.me/d3x_studio" class="hover:text-white">Telegram</a>
</footer>

<script src="/assets/d3x.js?v=21"></script>
</body>
</html>
