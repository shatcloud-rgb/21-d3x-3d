<?php
/**
 * D3X 3D — Динамический sitemap.xml
 * Включает: главная, все категории, все подкатегории (любой глубины), все опубликованные товары.
 */

const SITE_URL = 'https://d3x-3d.ru';

header('Content-Type: application/xml; charset=utf-8');
header('Cache-Control: public, max-age=3600');

function load_json(string $path) {
    if (!file_exists($path)) return null;
    $d = json_decode(file_get_contents($path), true);
    return is_array($d) ? $d : null;
}

$cats = (load_json(__DIR__ . '/data/categories.json')['categories'] ?? []);
$prod = (load_json(__DIR__ . '/data/products.json')['products'] ?? []);

// Только опубликованные товары попадают в sitemap
$prod = array_values(array_filter($prod, fn($p) => (($p['status'] ?? 'published') === 'published')));

$urls = [];

// Главная
$urls[] = ['loc' => SITE_URL . '/', 'priority' => '1.0', 'changefreq' => 'weekly'];

// Категории и подкатегории (рекурсивно)
function walk_cats(array $nodes, array $path, array &$urls) {
    foreach ($nodes as $n) {
        $id = $n['id'] ?? null;
        if (!$id) continue;
        $newPath = array_merge($path, [$id]);
        if (count($newPath) === 1) {
            $urls[] = ['loc' => SITE_URL . '/c/' . $id, 'priority' => '0.85', 'changefreq' => 'weekly'];
        } else {
            // /c/{root}/{sub}
            $urls[] = ['loc' => SITE_URL . '/c/' . $newPath[0] . '/' . $id, 'priority' => '0.7', 'changefreq' => 'weekly'];
        }
        if (!empty($n['subcategories'])) {
            walk_cats($n['subcategories'], $newPath, $urls);
        }
    }
}
walk_cats($cats, [], $urls);

// Товары
foreach ($prod as $p) {
    if (($p['status'] ?? 'published') !== 'published') continue;
    $id = $p['id'] ?? null;
    if (!$id) continue;
    $entry = [
        'loc' => SITE_URL . '/p/' . $id,
        'priority' => '0.6',
        'changefreq' => 'monthly'
    ];
    // image:image для Google Images
    $imgs = [];
    if (!empty($p['images']) && is_array($p['images'])) $imgs = $p['images'];
    if (!empty($p['image'])) $imgs[] = $p['image'];
    $imgs = array_values(array_unique(array_filter($imgs)));
    if ($imgs) $entry['images'] = $imgs;
    $urls[] = $entry;
}

echo '<?xml version="1.0" encoding="UTF-8"?>' . "\n";
echo '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:image="http://www.google.com/schemas/sitemap-image/1.1">' . "\n";
foreach ($urls as $u) {
    echo "  <url>\n";
    echo "    <loc>" . htmlspecialchars($u['loc'], ENT_XML1) . "</loc>\n";
    echo "    <changefreq>" . $u['changefreq'] . "</changefreq>\n";
    echo "    <priority>" . $u['priority'] . "</priority>\n";
    if (!empty($u['images'])) {
        foreach ($u['images'] as $img) {
            $abs = SITE_URL . '/' . ltrim($img, '/');
            echo "    <image:image><image:loc>" . htmlspecialchars($abs, ENT_XML1) . "</image:loc></image:image>\n";
        }
    }
    echo "  </url>\n";
}
echo '</urlset>';
