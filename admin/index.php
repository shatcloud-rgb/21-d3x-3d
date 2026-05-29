<?php
/**
 * D3X 3D — Админка
 * Управление товарами, загрузка фото, редактирование.
 */

session_start();

// ============ НАСТРОЙКИ ============
require __DIR__ . '/config.php';

const DATA_FILE = __DIR__ . '/../data/products.json';
const CATS_FILE = __DIR__ . '/../data/categories.json';
const HISTORY_DIR = __DIR__ . '/../data/history';
const HISTORY_INDEX = __DIR__ . '/../data/history/index.json';
const HISTORY_MAX = 30; // храним последние 30 правок
const UPLOADS_DIR = __DIR__ . '/../uploads';
const UPLOADS_URL = 'uploads/'; // относительно корня сайта

// ============ АУТЕНТИФИКАЦИЯ ============
function is_authed(): bool {
    return !empty($_SESSION['d3x_admin']) && $_SESSION['d3x_admin'] === true;
}

function login_required(): void {
    if (!is_authed()) {
        header('Location: login.php');
        exit;
    }
}

// ============ ХЕЛПЕРЫ ============
function json_response($data, int $code = 200): void {
    http_response_code($code);
    header('Content-Type: application/json; charset=utf-8');
    echo json_encode($data, JSON_UNESCAPED_UNICODE | JSON_PRETTY_PRINT);
    exit;
}

function load_products(): array {
    if (!file_exists(DATA_FILE)) {
        return ['products' => []];
    }
    $raw = file_get_contents(DATA_FILE);
    $data = json_decode($raw, true);
    if (!is_array($data) || !isset($data['products'])) {
        return ['products' => []];
    }
    return $data;
}

function save_products(array $data, string $action = 'edit', string $note = ''): bool {
    $dir = dirname(DATA_FILE);
    if (!is_dir($dir)) mkdir($dir, 0755, true);

    // Перед записью — кладём текущее состояние в историю
    history_snapshot($action, $note);

    $json = json_encode($data, JSON_UNESCAPED_UNICODE | JSON_PRETTY_PRINT);
    return file_put_contents(DATA_FILE, $json) !== false;
}

// ============ ИСТОРИЯ ИЗМЕНЕНИЙ ============
function history_snapshot(string $action, string $note = ''): void {
    if (!is_dir(HISTORY_DIR)) mkdir(HISTORY_DIR, 0755, true);
    if (!file_exists(DATA_FILE)) return; // нет смысла снимать пустоту

    $id = 'h-' . date('Ymd-His') . '-' . substr(bin2hex(random_bytes(2)), 0, 4);
    $snapPath = HISTORY_DIR . '/' . $id . '.json';
    @copy(DATA_FILE, $snapPath);

    // Обновляем индекс
    $idx = [];
    if (file_exists(HISTORY_INDEX)) {
        $raw = @file_get_contents(HISTORY_INDEX);
        $d = json_decode($raw, true);
        if (is_array($d)) $idx = $d;
    }
    array_unshift($idx, [
        'id'     => $id,
        'time'   => time(),
        'action' => $action,
        'note'   => $note,
        'count'  => count((load_products()['products'] ?? []))
    ]);
    // Чистим старое
    while (count($idx) > HISTORY_MAX) {
        $old = array_pop($idx);
        @unlink(HISTORY_DIR . '/' . ($old['id'] ?? '') . '.json');
    }
    file_put_contents(HISTORY_INDEX, json_encode($idx, JSON_UNESCAPED_UNICODE | JSON_PRETTY_PRINT));
}

function history_list(): array {
    if (!file_exists(HISTORY_INDEX)) return [];
    $raw = @file_get_contents(HISTORY_INDEX);
    $d = json_decode($raw, true);
    return is_array($d) ? $d : [];
}

function history_restore(string $id): bool {
    $path = HISTORY_DIR . '/' . preg_replace('/[^a-zA-Z0-9\-]/', '', $id) . '.json';
    if (!file_exists($path)) return false;
    // Перед откатом — снимок текущего
    history_snapshot('restore', 'Откат к ' . $id);
    return @copy($path, DATA_FILE);
}

function load_categories(): array {
    if (!file_exists(CATS_FILE)) {
        return ['categories' => []];
    }
    $raw = file_get_contents(CATS_FILE);
    $data = json_decode($raw, true);
    if (!is_array($data) || !isset($data['categories'])) {
        return ['categories' => []];
    }
    return $data;
}

function save_categories(array $data): bool {
    $dir = dirname(CATS_FILE);
    if (!is_dir($dir)) mkdir($dir, 0755, true);
    $json = json_encode($data, JSON_UNESCAPED_UNICODE | JSON_PRETTY_PRINT);
    return file_put_contents(CATS_FILE, $json) !== false;
}

function slugify(string $text): string {
    $text = mb_strtolower(trim($text));
    $map = [
        'а'=>'a','б'=>'b','в'=>'v','г'=>'g','д'=>'d','е'=>'e','ё'=>'e','ж'=>'zh','з'=>'z','и'=>'i','й'=>'y',
        'к'=>'k','л'=>'l','м'=>'m','н'=>'n','о'=>'o','п'=>'p','р'=>'r','с'=>'s','т'=>'t','у'=>'u','ф'=>'f',
        'х'=>'h','ц'=>'ts','ч'=>'ch','ш'=>'sh','щ'=>'sch','ъ'=>'','ы'=>'y','ь'=>'','э'=>'e','ю'=>'yu','я'=>'ya',
        ' '=>'-','_'=>'-'
    ];
    $text = strtr($text, $map);
    $text = preg_replace('/[^a-z0-9\-]/', '', $text);
    $text = preg_replace('/-+/', '-', $text);
    return trim($text, '-') ?: 'cat';
}

function sanitize_subcats($arr, int $depth = 0): array {
    // Анти-DoS: ограничим рекурсию 10 уровнями (практически «без лимита»)
    if ($depth > 10 || !is_array($arr)) return [];
    $out = [];
    foreach ($arr as $sub) {
        if (!is_array($sub)) continue;
        $title = sanitize_string($sub['title'] ?? '');
        if ($title === '') continue;
        $id = !empty($sub['id']) ? sanitize_string($sub['id']) : slugify($title);
        $out[] = [
            'id' => $id,
            'title' => $title,
            'emoji' => sanitize_string($sub['emoji'] ?? ''),
            'seoTitle' => sanitize_string($sub['seoTitle'] ?? ''),
            'seoDescription' => sanitize_string($sub['seoDescription'] ?? ''),
            'seoKeywords' => sanitize_string($sub['seoKeywords'] ?? ''),
            'subcategories' => sanitize_subcats($sub['subcategories'] ?? [], $depth + 1)
        ];
    }
    return $out;
}

function generate_id(string $cat): string {
    // Префиксы по новым категориям + бэк-совместимость со старыми
    $prefixes = [
        'auto' => 'au',
        'decor' => 'de',
        'gifts' => 'gi',
        'services' => 'sv',
        // Legacy
        'aroma' => 'ar',
        'accessories' => 'ac',
        'toppers' => 'tp',
        'clips' => 'cl',
        'cakes' => 'ck'
    ];
    if (isset($prefixes[$cat])) {
        $prefix = $prefixes[$cat];
    } else {
        // Универсальный префикс — две буквы из slug категории
        $slug = preg_replace('/[^a-z0-9]/i', '', $cat);
        $prefix = $slug !== '' ? strtolower(substr($slug, 0, 2)) : 'pr';
    }
    return $prefix . '-' . substr(bin2hex(random_bytes(3)), 0, 5);
}

function sanitize_string($v): string {
    return trim((string)$v);
}

// ============ API ДЛЯ АДМИНКИ ============
$action = $_GET['action'] ?? $_POST['action'] ?? null;

if ($action) {
    login_required();

    // --- GET PRODUCTS ---
    if ($action === 'list') {
        json_response(load_products());
    }

    // --- GET CATEGORIES ---
    if ($action === 'cats_list') {
        json_response(load_categories());
    }

    // --- SAVE CATEGORY (create or update) ---
    if ($action === 'cats_save' && $_SERVER['REQUEST_METHOD'] === 'POST') {
        $body = json_decode(file_get_contents('php://input'), true);
        if (!$body || !is_array($body)) json_response(['ok' => false, 'error' => 'Invalid body'], 400);

        $title = sanitize_string($body['title'] ?? '');
        if ($title === '') json_response(['ok' => false, 'error' => 'Название обязательно'], 400);

        $data = load_categories();
        $isNew = empty($body['id']);
        $id = $isNew ? slugify($title) : sanitize_string($body['id']);

        // если новая — проверим уникальность id, в случае дубля добавим суффикс
        if ($isNew) {
            $base = $id;
            $n = 2;
            $existing = array_column($data['categories'], 'id');
            while (in_array($id, $existing, true)) {
                $id = $base . '-' . $n++;
            }
        }

        // Подкатегории — РЕКУРСИВНОЕ дерево (любая вложенность)
        $subcats = sanitize_subcats($body['subcategories'] ?? []);

        $category = [
            'id' => $id,
            'title' => $title,
            'short' => sanitize_string($body['short'] ?? $title),
            'tag' => sanitize_string($body['tag'] ?? ''),
            'emoji' => sanitize_string($body['emoji'] ?? '📦'),
            'description' => sanitize_string($body['description'] ?? ''),
            'seoTitle' => sanitize_string($body['seoTitle'] ?? ''),
            'seoDescription' => sanitize_string($body['seoDescription'] ?? ''),
            'seoKeywords' => sanitize_string($body['seoKeywords'] ?? ''),
            'subcategories' => $subcats
        ];

        $found = false;
        foreach ($data['categories'] as $i => $c) {
            if ($c['id'] === $id) {
                $data['categories'][$i] = $category;
                $found = true;
                break;
            }
        }
        if (!$found) $data['categories'][] = $category;

        save_categories($data);
        json_response(['ok' => true, 'category' => $category]);
    }

    // --- DELETE CATEGORY ---
    if ($action === 'cats_delete' && $_SERVER['REQUEST_METHOD'] === 'POST') {
        $body = json_decode(file_get_contents('php://input'), true);
        $id = $body['id'] ?? null;
        if (!$id) json_response(['ok' => false, 'error' => 'No id'], 400);

        $data = load_categories();
        $data['categories'] = array_values(array_filter(
            $data['categories'],
            fn($c) => $c['id'] !== $id
        ));
        save_categories($data);

        // Товары с удалённой категорией остаются, но помечаются как "без категории"
        // (их cat = old id, но на сайте они просто не попадут ни в одну секцию).
        json_response(['ok' => true]);
    }

    // --- SAVE PRODUCT (create or update) ---
    if ($action === 'save' && $_SERVER['REQUEST_METHOD'] === 'POST') {
        $body = json_decode(file_get_contents('php://input'), true);
        if (!$body || !is_array($body)) json_response(['ok' => false, 'error' => 'Invalid body'], 400);

        $data = load_products();
        $isNew = empty($body['id']);
        $id = $isNew ? generate_id($body['cat'] ?? 'aroma') : sanitize_string($body['id']);

        // Массив картинок: БЕЗ ОГРАНИЧЕНИЙ. Обратная совместимость: поддерживаем старое поле image
        $images = [];
        if (!empty($body['images']) && is_array($body['images'])) {
            foreach ($body['images'] as $img) {
                $s = sanitize_string($img);
                if ($s !== '') $images[] = $s;
            }
        } elseif (!empty($body['image'])) {
            $images[] = sanitize_string($body['image']);
        }

        // Массив видео (короткие 5-10с): БЕЗ ОГРАНИЧЕНИЙ
        $videos = [];
        if (!empty($body['videos']) && is_array($body['videos'])) {
            foreach ($body['videos'] as $v) {
                $s = sanitize_string($v);
                if ($s !== '') $videos[] = $s;
            }
        }

        // 360° вращение: кадры в порядке (12-36 фото объекта с разных сторон)
        $spin = [];
        if (!empty($body['spin']) && is_array($body['spin'])) {
            foreach ($body['spin'] as $f) {
                $s = sanitize_string($f);
                if ($s !== '') $spin[] = $s;
            }
        }

        // Путь по дереву: ["clips","clips_body","lr"] — вложенность без лимита
        $path = [];
        if (!empty($body['path']) && is_array($body['path'])) {
            foreach ($body['path'] as $seg) {
                $s = sanitize_string($seg);
                if ($s !== '') $path[] = $s;
            }
        }
        $catId = $path[0] ?? sanitize_string($body['cat'] ?? 'aroma');
        $subId = $path[1] ?? sanitize_string($body['subcat'] ?? '');

        $product = [
            'id' => $id,
            'cat' => $catId,
            'subcat' => $subId,  // backwards compat — второй уровень
            'path' => $path,     // полный путь по дереву
            'emoji' => sanitize_string($body['emoji'] ?? ''),
            'image' => $images[0] ?? '',           // первая — основная для карточки
            'images' => $images,                    // массив ВСЕХ фото (без лимита)
            'videos' => $videos,                    // массив коротких видео (без лимита)
            'spin' => $spin,                        // 360° вращение (кадры по порядку)
            'tag' => sanitize_string($body['tag'] ?? ''),
            'title' => sanitize_string($body['title'] ?? ''),
            'desc' => sanitize_string($body['desc'] ?? ''),
            'price' => (int)($body['price'] ?? 0),
            'material' => sanitize_string($body['material'] ?? '—'),
            'size' => sanitize_string($body['size'] ?? '—'),
            'hang' => sanitize_string($body['hang'] ?? '—'),
            'scent' => sanitize_string($body['scent'] ?? '—'),
            'sale' => !empty($body['sale']),
            'oldPrice' => (int)($body['oldPrice'] ?? 0),
            'status' => in_array(($body['status'] ?? 'published'), ['draft','published','hidden'], true) ? $body['status'] : 'published',
            // SEO
            'seoTitle'       => sanitize_string($body['seoTitle'] ?? ''),
            'seoDescription' => sanitize_string($body['seoDescription'] ?? ''),
            'seoKeywords'    => sanitize_string($body['seoKeywords'] ?? ''),
            'imageAlt'       => sanitize_string($body['imageAlt'] ?? ''),
        ];

        if ($product['title'] === '') {
            json_response(['ok' => false, 'error' => 'Название обязательно'], 400);
        }

        $found = false;
        foreach ($data['products'] as $i => $p) {
            if ($p['id'] === $id) {
                $data['products'][$i] = $product;
                $found = true;
                break;
            }
        }
        if (!$found) $data['products'][] = $product;

        save_products($data, $found ? 'edit' : 'add', $product['title'] ?? '');
        json_response(['ok' => true, 'product' => $product]);
    }

    // --- DELETE PRODUCT ---
    if ($action === 'delete' && $_SERVER['REQUEST_METHOD'] === 'POST') {
        $body = json_decode(file_get_contents('php://input'), true);
        $id = $body['id'] ?? null;
        if (!$id) json_response(['ok' => false, 'error' => 'No id'], 400);

        $data = load_products();
        $data['products'] = array_values(array_filter(
            $data['products'],
            fn($p) => $p['id'] !== $id
        ));
        save_products($data, 'delete', 'id=' . $id);
        json_response(['ok' => true]);
    }

    // --- REORDER ---
    if ($action === 'reorder' && $_SERVER['REQUEST_METHOD'] === 'POST') {
        $body = json_decode(file_get_contents('php://input'), true);
        $ids = $body['ids'] ?? [];
        if (!is_array($ids)) json_response(['ok' => false, 'error' => 'Bad payload'], 400);

        $data = load_products();
        $map = [];
        foreach ($data['products'] as $p) $map[$p['id']] = $p;

        $reordered = [];
        foreach ($ids as $id) {
            if (isset($map[$id])) $reordered[] = $map[$id];
        }
        // append any products that weren't in the payload
        foreach ($data['products'] as $p) {
            if (!in_array($p['id'], $ids, true)) $reordered[] = $p;
        }
        $data['products'] = $reordered;
        save_products($data, 'reorder', count($ids) . ' позиций');
        json_response(['ok' => true]);
    }

    // --- UPLOAD IMAGE OR VIDEO ---
    // Принимает изображения (JPG/PNG/WEBP/GIF до 10MB)
    // и короткие видео (MP4/WEBM/MOV до 50MB) — рекомендуем 5-10с
    if ($action === 'upload' && $_SERVER['REQUEST_METHOD'] === 'POST') {
        if (empty($_FILES['file'])) json_response(['ok' => false, 'error' => 'No file'], 400);
        $file = $_FILES['file'];
        if ($file['error'] !== UPLOAD_ERR_OK) {
            json_response(['ok' => false, 'error' => 'Upload error: ' . $file['error']], 400);
        }
        $mime = mime_content_type($file['tmp_name']);
        $imgTypes   = ['image/jpeg' => 'jpg', 'image/png' => 'png', 'image/webp' => 'webp', 'image/gif' => 'gif'];
        $videoTypes = ['video/mp4' => 'mp4', 'video/webm' => 'webm', 'video/quicktime' => 'mov', 'video/x-m4v' => 'mp4'];

        $isImage = isset($imgTypes[$mime]);
        $isVideo = isset($videoTypes[$mime]);

        if (!$isImage && !$isVideo) {
            json_response(['ok' => false, 'error' => 'Только JPG/PNG/WEBP/GIF или MP4/WEBM/MOV'], 400);
        }
        $maxSize = $isVideo ? 50 * 1024 * 1024 : 10 * 1024 * 1024;
        if ($file['size'] > $maxSize) {
            $limit = $isVideo ? '50 МБ' : '10 МБ';
            json_response(['ok' => false, 'error' => 'Файл больше ' . $limit], 400);
        }
        $ext = $isImage ? $imgTypes[$mime] : $videoTypes[$mime];
        if (!is_dir(UPLOADS_DIR)) mkdir(UPLOADS_DIR, 0755, true);

        $name = bin2hex(random_bytes(6)) . '-' . time() . '.' . $ext;
        $target = UPLOADS_DIR . '/' . $name;
        if (!move_uploaded_file($file['tmp_name'], $target)) {
            json_response(['ok' => false, 'error' => 'Не удалось сохранить файл'], 500);
        }
        json_response(['ok' => true, 'url' => UPLOADS_URL . $name, 'type' => $isVideo ? 'video' : 'image']);
    }

    // --- BULK IMPORT ---
    // Массовый импорт товаров из JSON.
    // Принимает { products: [...], mode: 'append' | 'replace' }
    if ($action === 'bulk_import' && $_SERVER['REQUEST_METHOD'] === 'POST') {
        $body = json_decode(file_get_contents('php://input'), true);
        if (!$body || !is_array($body)) {
            json_response(['ok' => false, 'error' => 'Некорректный JSON'], 400);
        }
        $incoming = $body['products'] ?? null;
        $mode = ($body['mode'] ?? 'append') === 'replace' ? 'replace' : 'append';
        if (!is_array($incoming)) {
            json_response(['ok' => false, 'error' => 'Ожидается массив products'], 400);
        }

        $data = load_products();
        $existingIds = array_column($data['products'], 'id');
        $added = 0;
        $updated = 0;
        $errors = [];

        if ($mode === 'replace') {
            $data['products'] = [];
            $existingIds = [];
        }

        foreach ($incoming as $idx => $p) {
            if (!is_array($p)) { $errors[] = "Строка $idx: не объект"; continue; }
            $title = sanitize_string($p['title'] ?? '');
            if ($title === '') { $errors[] = "Строка $idx: нет title"; continue; }

            $cat = sanitize_string($p['cat'] ?? 'aroma');
            $id  = !empty($p['id']) ? sanitize_string($p['id']) : generate_id($cat);

            // Массив фото (без лимита)
            $images = [];
            if (!empty($p['images']) && is_array($p['images'])) {
                foreach ($p['images'] as $img) {
                    $s = sanitize_string($img);
                    if ($s !== '') $images[] = $s;
                }
            } elseif (!empty($p['image'])) {
                $images[] = sanitize_string($p['image']);
            }
            // Массив видео (без лимита)
            $videos = [];
            if (!empty($p['videos']) && is_array($p['videos'])) {
                foreach ($p['videos'] as $v) {
                    $s = sanitize_string($v);
                    if ($s !== '') $videos[] = $s;
                }
            }

            $pathArr = [];
            if (!empty($p['path']) && is_array($p['path'])) {
                foreach ($p['path'] as $seg) {
                    $s = sanitize_string($seg);
                    if ($s !== '') $pathArr[] = $s;
                }
            }

            $spinArr = [];
            if (!empty($p['spin']) && is_array($p['spin'])) {
                foreach ($p['spin'] as $f) {
                    $s = sanitize_string($f);
                    if ($s !== '') $spinArr[] = $s;
                }
            }

            $product = [
                'id'       => $id,
                'cat'      => $cat,
                'subcat'   => sanitize_string($p['subcat'] ?? ($pathArr[1] ?? '')),
                'path'     => $pathArr,
                'emoji'    => sanitize_string($p['emoji'] ?? ''),
                'image'    => $images[0] ?? '',
                'images'   => $images,
                'videos'   => $videos,
                'spin'     => $spinArr,
                'tag'      => sanitize_string($p['tag'] ?? ''),
                'title'    => $title,
                'desc'     => sanitize_string($p['desc'] ?? ''),
                'price'    => (int)($p['price'] ?? 0),
                'material' => sanitize_string($p['material'] ?? '—'),
                'size'     => sanitize_string($p['size'] ?? '—'),
                'hang'     => sanitize_string($p['hang'] ?? '—'),
                'scent'    => sanitize_string($p['scent'] ?? '—'),
                'sale'     => !empty($p['sale']),
                'oldPrice' => (int)($p['oldPrice'] ?? 0),
                'status'   => in_array(($p['status'] ?? 'published'), ['draft','published','hidden'], true) ? $p['status'] : 'published',
                'seoTitle' => sanitize_string($p['seoTitle'] ?? ''),
                'seoDescription' => sanitize_string($p['seoDescription'] ?? ''),
                'seoKeywords' => sanitize_string($p['seoKeywords'] ?? ''),
                'imageAlt' => sanitize_string($p['imageAlt'] ?? '')
            ];

            $foundIdx = array_search($id, $existingIds, true);
            if ($foundIdx !== false) {
                $data['products'][$foundIdx] = $product;
                $updated++;
            } else {
                $data['products'][] = $product;
                $existingIds[] = $id;
                $added++;
            }
        }

        save_products($data, 'import', "added=$added updated=$updated");
        json_response([
            'ok'      => true,
            'added'   => $added,
            'updated' => $updated,
            'total'   => count($data['products']),
            'errors'  => $errors
        ]);
    }

    // --- BULK UPDATE: массовое изменение (цена/статус) для нескольких товаров ---
    // body: { ids: [...], action: 'price_pct'|'price_set'|'status'|'cat', value: ... }
    if ($action === 'bulk_update' && $_SERVER['REQUEST_METHOD'] === 'POST') {
        $body = json_decode(file_get_contents('php://input'), true);
        $ids = $body['ids'] ?? [];
        $op  = $body['op'] ?? '';
        $val = $body['value'] ?? null;
        if (!is_array($ids) || !count($ids)) json_response(['ok' => false, 'error' => 'Не выбраны товары'], 400);

        $data = load_products();
        $changed = 0;
        foreach ($data['products'] as &$p) {
            if (!in_array($p['id'], $ids, true)) continue;
            switch ($op) {
                case 'price_pct': // val в %, например +10 или -15
                    $pct = (float)$val;
                    $p['price'] = max(0, (int)round(($p['price'] ?? 0) * (1 + $pct / 100)));
                    $changed++;
                    break;
                case 'price_set':
                    $p['price'] = max(0, (int)$val);
                    $changed++;
                    break;
                case 'status':
                    if (in_array($val, ['draft', 'published', 'hidden'], true)) {
                        $p['status'] = $val;
                        $changed++;
                    }
                    break;
                case 'cat':
                    if (is_string($val) && $val !== '') {
                        $p['cat'] = $val;
                        $p['path'] = [$val];
                        $p['subcat'] = '';
                        $changed++;
                    }
                    break;
                case 'sale_on':
                    $p['sale'] = true; $changed++;
                    break;
                case 'sale_off':
                    $p['sale'] = false; $changed++;
                    break;
            }
        }
        unset($p);
        save_products($data, 'bulk_' . $op, "$changed позиций");
        json_response(['ok' => true, 'changed' => $changed]);
    }

    // --- BULK DELETE ---
    if ($action === 'bulk_delete' && $_SERVER['REQUEST_METHOD'] === 'POST') {
        $body = json_decode(file_get_contents('php://input'), true);
        $ids = $body['ids'] ?? [];
        if (!is_array($ids) || !count($ids)) json_response(['ok' => false, 'error' => 'Не выбраны товары'], 400);
        $data = load_products();
        $before = count($data['products']);
        $data['products'] = array_values(array_filter($data['products'], fn($p) => !in_array($p['id'], $ids, true)));
        $deleted = $before - count($data['products']);
        save_products($data, 'bulk_delete', "$deleted позиций");
        json_response(['ok' => true, 'deleted' => $deleted]);
    }

    // --- ИСТОРИЯ ИЗМЕНЕНИЙ ---
    if ($action === 'history_list') {
        json_response(['history' => history_list()]);
    }
    if ($action === 'history_restore' && $_SERVER['REQUEST_METHOD'] === 'POST') {
        $body = json_decode(file_get_contents('php://input'), true);
        $id = $body['id'] ?? '';
        if (!$id) json_response(['ok' => false, 'error' => 'No id'], 400);
        if (!history_restore($id)) json_response(['ok' => false, 'error' => 'Snapshot not found'], 404);
        json_response(['ok' => true, 'restored' => $id]);
    }

    // --- DASHBOARD: статистика ---
    if ($action === 'dashboard_stats') {
        $prodData = load_products();
        $products = $prodData['products'] ?? [];
        $cats = (load_categories()['categories'] ?? []);
        $reviewsFile = __DIR__ . '/../data/reviews.json';
        $reviews = [];
        if (file_exists($reviewsFile)) {
            $r = json_decode(file_get_contents($reviewsFile), true);
            $reviews = $r['reviews'] ?? [];
        }
        $statusCount = ['published' => 0, 'draft' => 0, 'hidden' => 0];
        $totalValue = 0;
        $withMedia = 0; $noMedia = 0;
        $byCat = [];
        foreach ($products as $p) {
            $st = $p['status'] ?? 'published';
            if (!isset($statusCount[$st])) $statusCount[$st] = 0;
            $statusCount[$st]++;
            $totalValue += (int)($p['price'] ?? 0);
            $hasImg = (isset($p['images']) && is_array($p['images']) && count($p['images']))
                || !empty($p['image']);
            if ($hasImg) $withMedia++; else $noMedia++;
            $c = $p['cat'] ?? 'other';
            $byCat[$c] = ($byCat[$c] ?? 0) + 1;
        }
        // Посетители
        $visStats = null;
        $visFile = __DIR__ . '/../data/visitors.json';
        if (file_exists($visFile)) {
            $v = json_decode(file_get_contents($visFile), true);
            if (is_array($v)) {
                $today = date('Y-m-d');
                $visStats = [
                    'total'  => $v['total']  ?? 0,
                    'unique' => $v['unique'] ?? 0,
                    'today'  => $v['days'][$today] ?? 0,
                    'online' => count($v['sessions'] ?? [])
                ];
            }
        }
        json_response([
            'ok'         => true,
            'totalProducts' => count($products),
            'categories' => count($cats),
            'reviews'    => count($reviews),
            'status'     => $statusCount,
            'totalValue' => $totalValue,
            'withMedia'  => $withMedia,
            'noMedia'    => $noMedia,
            'byCat'      => $byCat,
            'visitors'   => $visStats,
            'orders'     => (function() {
                $f = __DIR__ . '/../data/orders.json';
                if (!file_exists($f)) return null;
                $d = json_decode(file_get_contents($f), true);
                if (!is_array($d)) return null;
                return [
                    'last'   => (int)($d['last'] ?? 0),
                    'total'  => (int)($d['total'] ?? 0),
                    'code'   => sprintf('D3X-%d-%04d', (int)($d['year'] ?? date('Y')), (int)($d['last'] ?? 0))
                ];
            })(),
            'history'    => array_slice(history_list(), 0, 5)
        ]);
    }

    // --- CSV EXPORT (только товары) ---
    if ($action === 'csv_export') {
        $data = load_products();
        $products = $data['products'] ?? [];
        $cols = ['id','cat','subcat','title','desc','price','oldPrice','sale','status','tag','emoji','material','size','hang','scent','image','imageAlt','seoTitle','seoDescription','seoKeywords'];
        header('Content-Type: text/csv; charset=utf-8');
        header('Content-Disposition: attachment; filename="d3x-products-' . date('Y-m-d') . '.csv"');
        $out = fopen('php://output', 'w');
        fwrite($out, "\xEF\xBB\xBF"); // BOM для Excel
        fputcsv($out, $cols, ';');
        foreach ($products as $p) {
            $row = [];
            foreach ($cols as $c) {
                $v = $p[$c] ?? '';
                if (is_bool($v)) $v = $v ? '1' : '0';
                $row[] = $v;
            }
            fputcsv($out, $row, ';');
        }
        fclose($out);
        exit;
    }

    // --- CSV IMPORT (товары) ---
    if ($action === 'csv_import' && $_SERVER['REQUEST_METHOD'] === 'POST') {
        if (empty($_FILES['file'])) json_response(['ok' => false, 'error' => 'Нет файла'], 400);
        $file = $_FILES['file'];
        if ($file['error'] !== UPLOAD_ERR_OK) json_response(['ok' => false, 'error' => 'Ошибка загрузки'], 400);
        $mode = ($_POST['mode'] ?? 'append') === 'replace' ? 'replace' : 'append';

        $f = fopen($file['tmp_name'], 'r');
        if (!$f) json_response(['ok' => false, 'error' => 'Не удалось открыть'], 400);

        // BOM
        $bom = fread($f, 3);
        if ($bom !== "\xEF\xBB\xBF") rewind($f);
        // Авто-детект разделителя
        $line = fgets($f);
        rewind($f);
        if ($bom === "\xEF\xBB\xBF") fread($f, 3);
        $sep = (substr_count($line, ';') > substr_count($line, ',')) ? ';' : ',';

        $headers = fgetcsv($f, 0, $sep);
        if (!$headers) { fclose($f); json_response(['ok' => false, 'error' => 'Пустой файл'], 400); }

        $data = load_products();
        $existingIds = array_column($data['products'], 'id');
        if ($mode === 'replace') { $data['products'] = []; $existingIds = []; }
        $added = 0; $updated = 0; $errors = [];

        $lineNo = 1;
        while (($row = fgetcsv($f, 0, $sep)) !== false) {
            $lineNo++;
            if (count($row) === 1 && $row[0] === null) continue;
            $assoc = [];
            foreach ($headers as $i => $h) {
                $assoc[trim($h)] = $row[$i] ?? '';
            }
            if (empty($assoc['title'])) { $errors[] = "Строка $lineNo: нет title"; continue; }

            $cat = sanitize_string($assoc['cat'] ?? '');
            if (!$cat) { $errors[] = "Строка $lineNo: нет cat"; continue; }
            $id = !empty($assoc['id']) ? sanitize_string($assoc['id']) : generate_id($cat);

            $product = [
                'id'       => $id,
                'cat'      => $cat,
                'subcat'   => sanitize_string($assoc['subcat'] ?? ''),
                'path'     => array_values(array_filter([$cat, $assoc['subcat'] ?? ''])),
                'emoji'    => sanitize_string($assoc['emoji'] ?? ''),
                'image'    => sanitize_string($assoc['image'] ?? ''),
                'images'   => array_values(array_filter([sanitize_string($assoc['image'] ?? '')])),
                'videos'   => [],
                'spin'     => [],
                'tag'      => sanitize_string($assoc['tag'] ?? ''),
                'title'    => sanitize_string($assoc['title']),
                'desc'     => sanitize_string($assoc['desc'] ?? ''),
                'price'    => (int)($assoc['price'] ?? 0),
                'material' => sanitize_string($assoc['material'] ?? '—'),
                'size'     => sanitize_string($assoc['size'] ?? '—'),
                'hang'     => sanitize_string($assoc['hang'] ?? '—'),
                'scent'    => sanitize_string($assoc['scent'] ?? '—'),
                'sale'     => !empty($assoc['sale']) && $assoc['sale'] !== '0',
                'oldPrice' => (int)($assoc['oldPrice'] ?? 0),
                'status'   => in_array(($assoc['status'] ?? 'published'), ['draft','published','hidden'], true)
                                ? $assoc['status'] : 'published',
                'seoTitle'       => sanitize_string($assoc['seoTitle'] ?? ''),
                'seoDescription' => sanitize_string($assoc['seoDescription'] ?? ''),
                'seoKeywords'    => sanitize_string($assoc['seoKeywords'] ?? ''),
                'imageAlt'       => sanitize_string($assoc['imageAlt'] ?? '')
            ];

            $foundIdx = array_search($id, $existingIds, true);
            if ($foundIdx !== false) {
                $data['products'][$foundIdx] = $product;
                $updated++;
            } else {
                $data['products'][] = $product;
                $existingIds[] = $id;
                $added++;
            }
        }
        fclose($f);

        save_products($data, 'csv_import', "added=$added updated=$updated");
        json_response(['ok' => true, 'added' => $added, 'updated' => $updated, 'errors' => $errors]);
    }

    // ============ ОТЗЫВЫ ============
    if ($action === 'reviews_list') {
        $file = __DIR__ . '/../data/reviews.json';
        if (!file_exists($file)) json_response(['reviews' => []]);
        $raw = file_get_contents($file);
        $data = json_decode($raw, true);
        json_response(['reviews' => $data['reviews'] ?? []]);
    }

    if ($action === 'reviews_save' && $_SERVER['REQUEST_METHOD'] === 'POST') {
        $body = json_decode(file_get_contents('php://input'), true);
        if (!$body || !is_array($body)) json_response(['ok' => false, 'error' => 'Invalid body'], 400);

        $name = sanitize_string($body['name'] ?? '');
        $text = sanitize_string($body['text'] ?? '');
        if ($name === '' || $text === '') json_response(['ok' => false, 'error' => 'Имя и текст обязательны'], 400);

        $review = [
            'id'       => !empty($body['id']) ? sanitize_string($body['id']) : ('rv-' . substr(bin2hex(random_bytes(3)), 0, 5)),
            'name'     => $name,
            'rating'   => max(1, min(5, (int)($body['rating'] ?? 5))),
            'date'     => sanitize_string($body['date'] ?? date('F Y')),
            'category' => sanitize_string($body['category'] ?? ''),
            'product'  => sanitize_string($body['product'] ?? ''),
            'text'     => $text
        ];

        $file = __DIR__ . '/../data/reviews.json';
        $data = file_exists($file) ? json_decode(file_get_contents($file), true) : ['reviews' => []];
        if (!is_array($data) || !isset($data['reviews'])) $data = ['reviews' => []];

        $found = false;
        foreach ($data['reviews'] as $i => $r) {
            if (($r['id'] ?? '') === $review['id']) { $data['reviews'][$i] = $review; $found = true; break; }
        }
        if (!$found) array_unshift($data['reviews'], $review); // новые сверху

        file_put_contents($file, json_encode($data, JSON_UNESCAPED_UNICODE | JSON_PRETTY_PRINT));
        json_response(['ok' => true, 'review' => $review]);
    }

    if ($action === 'reviews_delete' && $_SERVER['REQUEST_METHOD'] === 'POST') {
        $body = json_decode(file_get_contents('php://input'), true);
        $id = $body['id'] ?? null;
        if (!$id) json_response(['ok' => false, 'error' => 'No id'], 400);

        $file = __DIR__ . '/../data/reviews.json';
        $data = file_exists($file) ? json_decode(file_get_contents($file), true) : ['reviews' => []];
        $data['reviews'] = array_values(array_filter($data['reviews'] ?? [], fn($r) => ($r['id'] ?? '') !== $id));
        file_put_contents($file, json_encode($data, JSON_UNESCAPED_UNICODE | JSON_PRETTY_PRINT));
        json_response(['ok' => true]);
    }

    // ============ НАСТРОЙКИ САЙТА (HERO) ============
    if ($action === 'site_get') {
        $file = __DIR__ . '/../data/site.json';
        if (!file_exists($file)) json_response(['site' => ['hero' => []]]);
        $data = json_decode(file_get_contents($file), true);
        json_response(['site' => $data ?: ['hero' => []]]);
    }

    if ($action === 'site_save' && $_SERVER['REQUEST_METHOD'] === 'POST') {
        $body = json_decode(file_get_contents('php://input'), true);
        if (!$body || !is_array($body)) json_response(['ok' => false, 'error' => 'Invalid body'], 400);
        $site = [
            'hero' => [
                'title'      => sanitize_string($body['hero']['title'] ?? ''),
                'subtitle'   => sanitize_string($body['hero']['subtitle'] ?? ''),
                'ctaText'    => sanitize_string($body['hero']['ctaText'] ?? ''),
                'video'      => sanitize_string($body['hero']['video'] ?? ''),
                'badge'      => sanitize_string($body['hero']['badge'] ?? '')
            ],
            'telegram'     => sanitize_string($body['telegram'] ?? ''),
            'phone'        => sanitize_string($body['phone'] ?? ''),
            'phoneDisplay' => sanitize_string($body['phoneDisplay'] ?? ''),
            'email'        => sanitize_string($body['email'] ?? ''),
            'emailReal'    => sanitize_string($body['emailReal'] ?? ''),
            'yaMapsUrl'    => sanitize_string($body['yaMapsUrl'] ?? '')
        ];
        $file = __DIR__ . '/../data/site.json';
        if (!is_dir(dirname($file))) mkdir(dirname($file), 0755, true);
        file_put_contents($file, json_encode($site, JSON_UNESCAPED_UNICODE | JSON_PRETTY_PRINT));
        json_response(['ok' => true, 'site' => $site]);
    }

    // --- LOGOUT ---
    if ($action === 'logout') {
        $_SESSION = [];
        session_destroy();
        header('Location: login.php');
        exit;
    }

    json_response(['ok' => false, 'error' => 'Unknown action'], 404);
}

// ============ СТРАНИЦА АДМИНКИ ============
login_required();
?><!DOCTYPE html>
<html lang="ru">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>D3X 3D — Админка</title>
    <link href="https://fonts.googleapis.com/css2?family=Unbounded:wght@400;600;800&family=Inter:wght@300;400;500;600&display=swap" rel="stylesheet">
    <link rel="stylesheet" href="admin.css">
</head>
<body>
    <header class="adm-header">
        <div class="adm-header__inner">
            <div class="adm-logo">
                <span class="adm-logo__mark">D3X</span>
                <span class="adm-logo__sub">Админка</span>
            </div>
            <div class="adm-header__actions">
                <a href="../index.html" target="_blank" class="adm-btn adm-btn--ghost">Открыть сайт ↗</a>
                <a href="?action=logout" class="adm-btn adm-btn--ghost">Выйти</a>
            </div>
        </div>
    </header>

    <main class="adm-main">
        <!-- Вкладки -->
        <div class="adm-tabs">
            <button class="adm-tab is-active" data-tab="dashboard">📊 Дашборд</button>
            <button class="adm-tab" data-tab="products">📦 Товары</button>
            <button class="adm-tab" data-tab="categories">🗂 Категории</button>
            <button class="adm-tab" data-tab="reviews">⭐ Отзывы</button>
            <button class="adm-tab" data-tab="history">⏱ История</button>
            <button class="adm-tab" data-tab="site">⚙️ Сайт</button>
        </div>

        <!-- TAB: Дашборд -->
        <section class="adm-pane is-active" data-pane="dashboard">
            <div class="adm-toolbar">
                <div class="adm-toolbar__left">
                    <h1 class="adm-title">Дашборд</h1>
                </div>
                <div class="adm-toolbar__right">
                    <button type="button" id="dashRefreshBtn" class="adm-btn adm-btn--ghost">🔄 Обновить</button>
                </div>
            </div>

            <div id="dashCards" class="adm-dash-grid"></div>

            <div class="adm-dash-row">
                <div class="adm-card">
                    <div class="adm-card__title">📦 Товары по категориям</div>
                    <div id="dashByCat" class="adm-bars"></div>
                </div>
                <div class="adm-card">
                    <div class="adm-card__title">⏱ Последние действия</div>
                    <div id="dashHistory" class="adm-history-list"></div>
                </div>
            </div>
        </section>

        <!-- TAB: Товары -->
        <section class="adm-pane" data-pane="products">
            <div class="adm-toolbar">
                <div class="adm-toolbar__left">
                    <h1 class="adm-title">Товары</h1>
                    <div class="adm-count" id="productCount">0</div>
                </div>
                <div class="adm-toolbar__right">
                    <input type="search" id="search" class="adm-search" placeholder="🔍 Поиск по названию...">
                    <select id="catFilter" class="adm-select">
                        <option value="">Все категории</option>
                    </select>
                    <select id="statusFilter" class="adm-select">
                        <option value="">Все статусы</option>
                        <option value="published">✅ Опубликован</option>
                        <option value="draft">📝 Черновик</option>
                        <option value="hidden">🚫 Скрыт</option>
                    </select>
                    <button class="adm-btn adm-btn--ghost" id="exportCsvBtn" title="Скачать CSV">📤 CSV</button>
                    <button class="adm-btn adm-btn--ghost" id="importBtn" title="Массовый импорт товаров из JSON/CSV">📥 Импорт</button>
                    <button class="adm-btn adm-btn--primary" id="addBtn">＋ Добавить товар</button>
                </div>
            </div>

            <!-- Bulk toolbar (появляется при выделении) -->
            <div class="adm-bulk-bar" id="bulkBar" hidden>
                <div class="adm-bulk-bar__count">
                    Выделено: <b id="bulkCount">0</b>
                    <button type="button" id="bulkClear" class="adm-bulk-bar__clear">×</button>
                </div>
                <div class="adm-bulk-bar__actions">
                    <button type="button" class="adm-btn adm-btn--ghost" data-bulk="price_pct">% Цена</button>
                    <button type="button" class="adm-btn adm-btn--ghost" data-bulk="price_set">₽ Установить</button>
                    <button type="button" class="adm-btn adm-btn--ghost" data-bulk="status">📝 Статус</button>
                    <button type="button" class="adm-btn adm-btn--ghost" data-bulk="cat">🗂 Категория</button>
                    <button type="button" class="adm-btn adm-btn--ghost" data-bulk="sale_on">🔥 Акция вкл.</button>
                    <button type="button" class="adm-btn adm-btn--ghost" data-bulk="sale_off">Акция выкл.</button>
                    <button type="button" class="adm-btn adm-btn--danger-ghost" data-bulk="delete">🗑 Удалить</button>
                </div>
            </div>

            <div class="adm-table-wrap">
                <table class="adm-table">
                    <thead>
                        <tr>
                            <th class="adm-th-check"><input type="checkbox" id="selectAll" class="adm-cb"></th>
                            <th class="adm-th-img">Фото</th>
                            <th>Название</th>
                            <th>Категория</th>
                            <th>Тег</th>
                            <th>Статус</th>
                            <th class="adm-th-num">Цена</th>
                            <th class="adm-th-actions"></th>
                        </tr>
                    </thead>
                    <tbody id="productsBody"></tbody>
                </table>
            </div>
        </section>

        <!-- TAB: Категории -->
        <section class="adm-pane" data-pane="categories">
            <div class="adm-toolbar">
                <div class="adm-toolbar__left">
                    <h1 class="adm-title">Категории</h1>
                    <div class="adm-count" id="catCount">0</div>
                </div>
                <div class="adm-toolbar__right">
                    <button class="adm-btn adm-btn--primary" id="addCatBtn">＋ Добавить категорию</button>
                </div>
            </div>

            <div class="adm-table-wrap">
                <table class="adm-table">
                    <thead>
                        <tr>
                            <th class="adm-th-img">Иконка</th>
                            <th>Название</th>
                            <th>ID (slug)</th>
                            <th>Тег</th>
                            <th class="adm-th-num">Товаров</th>
                            <th class="adm-th-actions"></th>
                        </tr>
                    </thead>
                    <tbody id="catsBody"></tbody>
                </table>
            </div>

            <p class="adm-hint" style="margin-top:16px;">
                💡 Категории автоматически появляются на сайте и в форме добавления товара.
                Название, описание и иконка используются в SEO для поисковиков.
            </p>
        </section>

        <!-- TAB: Отзывы -->
        <section class="adm-pane" data-pane="reviews">
            <div class="adm-toolbar">
                <div class="adm-toolbar__left">
                    <h1 class="adm-title">Отзывы</h1>
                    <div class="adm-count" id="reviewsCount">0</div>
                </div>
                <div class="adm-toolbar__right">
                    <button class="adm-btn adm-btn--primary" id="addReviewBtn">＋ Добавить отзыв</button>
                </div>
            </div>
            <div class="adm-table-wrap">
                <table class="adm-table">
                    <thead>
                        <tr>
                            <th>Имя</th>
                            <th>Оценка</th>
                            <th>Дата</th>
                            <th>Товар</th>
                            <th>Текст</th>
                            <th class="adm-th-actions"></th>
                        </tr>
                    </thead>
                    <tbody id="reviewsBody"></tbody>
                </table>
            </div>
        </section>

        <!-- TAB: История -->
        <section class="adm-pane" data-pane="history">
            <div class="adm-toolbar">
                <div class="adm-toolbar__left">
                    <h1 class="adm-title">История изменений</h1>
                    <div class="adm-count" id="historyCount">0</div>
                </div>
                <div class="adm-toolbar__right">
                    <button type="button" id="historyRefreshBtn" class="adm-btn adm-btn--ghost">🔄 Обновить</button>
                </div>
            </div>
            <p class="adm-hint" style="margin-bottom:14px;">Каждое сохранение автоматически создаёт snapshot. Хранится последние 30. Откат восстанавливает состояние товаров без потери текущего (он тоже сохраняется в историю).</p>
            <div class="adm-table-wrap">
                <table class="adm-table">
                    <thead>
                        <tr>
                            <th>Время</th>
                            <th>Действие</th>
                            <th>Заметка</th>
                            <th class="adm-th-num">Товаров</th>
                            <th class="adm-th-actions"></th>
                        </tr>
                    </thead>
                    <tbody id="historyBody"></tbody>
                </table>
            </div>
        </section>

        <!-- TAB: Сайт (настройки) -->
        <section class="adm-pane" data-pane="site">
            <div class="adm-toolbar">
                <div class="adm-toolbar__left">
                    <h1 class="adm-title">Настройки сайта</h1>
                </div>
            </div>
            <form id="siteForm" class="adm-form" style="max-width:760px;">
                <div class="adm-field adm-field--full">
                    <label class="adm-label" style="color:var(--accent-2);font-weight:600;">🎬 Главный экран (Hero)</label>
                </div>
                <div class="adm-field adm-field--full">
                    <label class="adm-label">Бейдж (верхняя подпись)</label>
                    <input type="text" name="hero_badge" class="adm-input" placeholder="Премиум-производство · Доставка по РФ">
                </div>
                <div class="adm-field adm-field--full">
                    <label class="adm-label">Главный заголовок</label>
                    <input type="text" name="hero_title" class="adm-input" placeholder="Кастомные изделия, которые цепляют взгляд.">
                </div>
                <div class="adm-field adm-field--full">
                    <label class="adm-label">Подзаголовок</label>
                    <textarea name="hero_subtitle" class="adm-input adm-textarea" rows="2" placeholder="Премиумный кастомный аксессуар — с характером, со светом, с эмоцией."></textarea>
                </div>
                <div class="adm-field adm-field--full">
                    <label class="adm-label">Фоновое видео (mp4/webm, без звука, ≤ 6 МБ)</label>
                    <div style="display:flex;gap:8px;align-items:center;">
                        <input type="text" name="hero_video" id="hero_video" class="adm-input" placeholder="assets/media/hero.mp4">
                        <label class="adm-btn adm-btn--ghost" style="cursor:pointer;">
                            Загрузить…
                            <input type="file" accept="video/*" hidden id="siteVideoUpload">
                        </label>
                    </div>
                    <p class="adm-hint">URL видео или загрузи файл. Будет играть на фоне главного экрана в loop.</p>
                </div>

                <div class="adm-field adm-field--full" style="border-top:1px solid var(--border);padding-top:14px;margin-top:6px;">
                    <label class="adm-label" style="color:var(--accent-2);font-weight:600;">📞 Контакты</label>
                </div>
                <div class="adm-field">
                    <label class="adm-label">Telegram ссылка</label>
                    <input type="text" name="telegram" class="adm-input" placeholder="https://t.me/d3x_studio">
                </div>
                <div class="adm-field">
                    <label class="adm-label">Телефон (для tel: и sms:)</label>
                    <input type="text" name="phone" class="adm-input" placeholder="+79771313696">
                    <p class="adm-hint">Формат E.164: «+79771313696». Используется для звонков и SMS.</p>
                </div>
                <div class="adm-field">
                    <label class="adm-label">Телефон (для отображения)</label>
                    <input type="text" name="phoneDisplay" class="adm-input" placeholder="+7 977 131-36-96">
                </div>
                <div class="adm-field">
                    <label class="adm-label">Email (отображаемый)</label>
                    <input type="text" name="email" class="adm-input" placeholder="hello@d3x-3d.ru">
                </div>
                <div class="adm-field">
                    <label class="adm-label">Email (почта приёма)</label>
                    <input type="text" name="emailReal" class="adm-input" placeholder="hello_d3x-3d@d3x-3d.ru">
                    <p class="adm-hint">На сайте показывается «Отображаемый», но клик пишет на «Почту приёма».</p>
                </div>
                <div class="adm-field adm-field--full">
                    <label class="adm-label">Яндекс Карты (ссылка для отзывов)</label>
                    <input type="text" name="yaMapsUrl" class="adm-input" placeholder="https://yandex.ru/maps/org/...">
                </div>

                <div class="adm-form__foot">
                    <button type="submit" class="adm-btn adm-btn--primary" id="siteSaveBtn">Сохранить настройки</button>
                </div>
            </form>

            <!-- Статистика посетителей -->
            <div style="max-width:760px;margin-top:32px;padding-top:24px;border-top:1px solid var(--border);">
                <label class="adm-label" style="color:var(--accent-2);font-weight:600;font-size:15px;">📊 Статистика посетителей</label>
                <p class="adm-hint" style="margin-bottom:14px;">Счётчик показывается в футере сайта. Данные обновляются автоматически.</p>
                <div class="adm-stats-grid" id="visitorStats" style="display:grid;grid-template-columns:repeat(auto-fit,minmax(140px,1fr));gap:12px;">
                    <div class="adm-stat-card" data-stat="online">
                        <div class="adm-stat-num" data-num>—</div>
                        <div class="adm-stat-label">Сейчас онлайн</div>
                    </div>
                    <div class="adm-stat-card" data-stat="todayUnique">
                        <div class="adm-stat-num" data-num>—</div>
                        <div class="adm-stat-label">Сегодня уникальных</div>
                    </div>
                    <div class="adm-stat-card" data-stat="today">
                        <div class="adm-stat-num" data-num>—</div>
                        <div class="adm-stat-label">Просмотров сегодня</div>
                    </div>
                    <div class="adm-stat-card" data-stat="unique">
                        <div class="adm-stat-num" data-num>—</div>
                        <div class="adm-stat-label">Всего уникальных</div>
                    </div>
                    <div class="adm-stat-card" data-stat="total">
                        <div class="adm-stat-num" data-num>—</div>
                        <div class="adm-stat-label">Всего просмотров</div>
                    </div>
                </div>
                <p class="adm-hint" id="visitorStatsHint" style="margin-top:12px;display:none;color:#ff8080;">Счётчик ещё не активен. Нужен PHP на сервере.</p>
            </div>
        </section>
    </main>

    <!-- Review modal -->
    <div class="adm-modal" id="reviewModal" aria-hidden="true">
        <div class="adm-modal__backdrop" data-review-close></div>
        <div class="adm-modal__dialog">
            <div class="adm-modal__head">
                <h2 class="adm-modal__title" id="reviewModalTitle">Новый отзыв</h2>
                <button type="button" class="adm-modal__close" data-review-close>✕</button>
            </div>
            <form class="adm-form" id="reviewForm">
                <input type="hidden" name="id">
                <div class="adm-field">
                    <label class="adm-label">Имя <span>*</span></label>
                    <input type="text" name="name" class="adm-input" required placeholder="Александр">
                </div>
                <div class="adm-field">
                    <label class="adm-label">Оценка (1–5)</label>
                    <input type="number" name="rating" class="adm-input" min="1" max="5" value="5">
                </div>
                <div class="adm-field">
                    <label class="adm-label">Дата</label>
                    <input type="text" name="date" class="adm-input" placeholder="март 2026">
                </div>
                <div class="adm-field">
                    <label class="adm-label">Категория (id)</label>
                    <input type="text" name="category" class="adm-input" placeholder="aroma">
                </div>
                <div class="adm-field adm-field--full">
                    <label class="adm-label">Товар (опционально)</label>
                    <input type="text" name="product" class="adm-input" placeholder="Ароматизатор «Череп»">
                </div>
                <div class="adm-field adm-field--full">
                    <label class="adm-label">Текст отзыва <span>*</span></label>
                    <textarea name="text" class="adm-input adm-textarea" rows="4" required placeholder="Что понравилось, как доставили..."></textarea>
                </div>
                <div class="adm-form__foot">
                    <button type="button" class="adm-btn adm-btn--ghost" data-review-close>Отмена</button>
                    <button type="submit" class="adm-btn adm-btn--primary" id="reviewSaveBtn">Сохранить</button>
                </div>
            </form>
        </div>
    </div>

    <!-- Edit modal -->
    <div class="adm-modal" id="editModal" aria-hidden="true">
        <div class="adm-modal__backdrop" data-close></div>
        <div class="adm-modal__dialog">
            <div class="adm-modal__head">
                <h2 class="adm-modal__title" id="modalTitle">Редактирование товара</h2>
                <button type="button" class="adm-modal__close" data-close aria-label="Закрыть">✕</button>
            </div>
            <form class="adm-form" id="editForm">
                <input type="hidden" name="id">

                <div class="adm-field adm-field--full">
                    <label class="adm-label">Медиа товара <span style="font-weight:400;color:var(--text-dim)">(фото — без лимита, видео 5–10 сек, серия кадров для 360°)</span></label>
                    <div class="adm-gallery" id="galleryBox">
                        <!-- слоты подставляет JS -->
                    </div>
                    <p class="adm-hint">Первое фото — основное, показывается в карточке. Остальные — доступны в описании товара. JPG / PNG / WEBP до 10 МБ.</p>
                </div>

                <div class="adm-field">
                    <label class="adm-label">Название <span>*</span></label>
                    <input type="text" name="title" class="adm-input" required>
                </div>

                <div class="adm-field">
                    <label class="adm-label">Цена (₽) <span>*</span></label>
                    <input type="number" name="price" class="adm-input" min="0" required>
                </div>

                <div class="adm-field adm-field--full">
                    <label class="adm-label">Статус публикации</label>
                    <div class="adm-status-group" data-status-group>
                        <label class="adm-status-pill">
                            <input type="radio" name="status" value="published" checked>
                            <span>✅ Опубликован</span>
                        </label>
                        <label class="adm-status-pill">
                            <input type="radio" name="status" value="draft">
                            <span>📝 Черновик</span>
                        </label>
                        <label class="adm-status-pill">
                            <input type="radio" name="status" value="hidden">
                            <span>🚫 Скрыт</span>
                        </label>
                    </div>
                    <p class="adm-hint">Черновик и скрытые товары не показываются на сайте.</p>
                </div>

                <div class="adm-field adm-field--full">
                    <label class="adm-toggle">
                        <input type="checkbox" name="sale" id="f-sale">
                        <span class="adm-toggle__track"><span class="adm-toggle__dot"></span></span>
                        <span class="adm-toggle__label">🔥 Акция — показать красный бейдж «Скидка» на товаре</span>
                    </label>
                </div>

                <div class="adm-field adm-field--full" id="oldPriceField" hidden>
                    <label class="adm-label">Старая цена (зачёркнутая)</label>
                    <input type="number" name="oldPrice" class="adm-input" min="0" placeholder="1000 — необязательно, будет зачёркнута рядом с новой">
                    <p class="adm-hint">Оставь пустым, если просто хочешь показать бейдж без указания скидки.</p>
                </div>

                <div class="adm-field">
                    <label class="adm-label">Категория <span>*</span></label>
                    <select name="cat" id="f-cat" class="adm-input" required></select>
                    <p class="adm-hint">Товар появится в этой секции на сайте. <a href="#" id="goCats" style="color:var(--accent-2)">Управлять категориями →</a></p>
                </div>

                <div class="adm-field">
                    <label class="adm-label">Подкатегории (любая вложенность)</label>
                    <div id="subcatChain"></div>
                    <p class="adm-hint">Цепочка автоматически расширяется до нужной глубины. Управляется внутри категории.</p>
                </div>

                <div class="adm-field">
                    <label class="adm-label">Тег (Авто, Кухня и т.п.)</label>
                    <input type="text" name="tag" class="adm-input" placeholder="Авто">
                </div>

                <div class="adm-field">
                    <label class="adm-label">Эмодзи (если нет фото)</label>
                    <input type="text" name="emoji" class="adm-input" maxlength="6" placeholder="💀">
                </div>

                <div class="adm-field">
                    <label class="adm-label">Материал</label>
                    <input type="text" name="material" class="adm-input" placeholder="PLA премиум">
                </div>

                <div class="adm-field adm-field--full">
                    <label class="adm-label">Описание</label>
                    <textarea name="desc" class="adm-input adm-textarea" rows="3" placeholder="Краткое описание товара..."></textarea>
                </div>

                <div class="adm-field">
                    <label class="adm-label">Размер</label>
                    <input type="text" name="size" class="adm-input" placeholder="7×10 см">
                </div>

                <div class="adm-field">
                    <label class="adm-label">Тип крепления</label>
                    <input type="text" name="hang" class="adm-input" placeholder="Подвесной">
                </div>

                <div class="adm-field adm-field--full">
                    <label class="adm-label">Аромат (только для ароматизаторов)</label>
                    <input type="text" name="scent" class="adm-input" placeholder="Премиум микс">
                </div>

                <div class="adm-field adm-field--full" style="border-top:1px solid var(--border);padding-top:14px;margin-top:6px;">
                    <label class="adm-label" style="color:var(--accent-2);font-weight:600;">🔍 SEO товара (для Яндекса и Google)</label>
                    <p class="adm-hint" style="margin-bottom:8px;">Если пусто — будут использованы название и описание товара.</p>
                </div>
                <div class="adm-field adm-field--full">
                    <label class="adm-label">SEO title (60-65 символов, оптимально с ключом)</label>
                    <input type="text" name="seoTitle" class="adm-input" maxlength="80" placeholder="Ароматизатор «Череп» — купить · D3X 3D печать">
                </div>
                <div class="adm-field adm-field--full">
                    <label class="adm-label">SEO description (150-160 символов)</label>
                    <textarea name="seoDescription" class="adm-input adm-textarea" rows="2" maxlength="220" placeholder="Премиум 3D ароматизатор «Череп» в авто. Авторский дизайн, аромат до 30 дней. Доставка по РФ от 1 шт."></textarea>
                </div>
                <div class="adm-field adm-field--full">
                    <label class="adm-label">SEO keywords (через запятую)</label>
                    <input type="text" name="seoKeywords" class="adm-input" placeholder="ароматизатор череп, 3d ароматизатор, авторский ароматизатор авто">
                </div>
                <div class="adm-field adm-field--full">
                    <label class="adm-label">Alt-текст основного фото (для Google Images)</label>
                    <input type="text" name="imageAlt" class="adm-input" placeholder="3D ароматизатор Череп премиум для авто — D3X">
                    <p class="adm-hint">Используется для всех фото товара. Если пусто — берётся название.</p>
                </div>

                <div class="adm-form__foot">
                    <button type="button" class="adm-btn adm-btn--ghost" data-close>Отмена</button>
                    <button type="submit" class="adm-btn adm-btn--primary" id="saveBtn">Сохранить</button>
                </div>
            </form>
        </div>
    </div>

    <!-- Category modal -->
    <div class="adm-modal" id="catModal" aria-hidden="true">
        <div class="adm-modal__backdrop" data-cat-close></div>
        <div class="adm-modal__dialog">
            <div class="adm-modal__head">
                <h2 class="adm-modal__title" id="catModalTitle">Новая категория</h2>
                <button type="button" class="adm-modal__close" data-cat-close aria-label="Закрыть">✕</button>
            </div>
            <form class="adm-form" id="catForm">
                <input type="hidden" name="id">

                <div class="adm-field">
                    <label class="adm-label">Название <span>*</span></label>
                    <input type="text" name="title" class="adm-input" required placeholder="Например, Брелоки">
                    <p class="adm-hint">Отображается на сайте в заголовке секции и меню. Используется в SEO.</p>
                </div>

                <div class="adm-field">
                    <label class="adm-label">Короткое имя</label>
                    <input type="text" name="short" class="adm-input" placeholder="Брелоки">
                    <p class="adm-hint">Для меню и кнопок. Если пусто — берётся полное название.</p>
                </div>

                <div class="adm-field">
                    <label class="adm-label">Иконка (эмодзи)</label>
                    <input type="text" name="emoji" class="adm-input" maxlength="6" placeholder="🔑">
                </div>

                <div class="adm-field">
                    <label class="adm-label">Тег (подзаголовок)</label>
                    <input type="text" name="tag" class="adm-input" placeholder="05 / Авто, Дом">
                </div>

                <div class="adm-field adm-field--full">
                    <label class="adm-label">Описание категории</label>
                    <textarea name="description" class="adm-input adm-textarea" rows="3" placeholder="Премиум 3D ароматизаторы..."></textarea>
                    <p class="adm-hint">Показывается под заголовком секции на сайте.</p>
                </div>

                <div class="adm-field adm-field--full" style="border-top:1px solid var(--border);padding-top:14px;margin-top:6px;">
                    <label class="adm-label" style="color:var(--accent-2);font-weight:600;">🔍 SEO для поисковиков</label>
                    <p class="adm-hint" style="margin-bottom:10px;">Заполнить везде слово «премиум» — для топа в Яндексе и Google.</p>
                </div>

                <div class="adm-field adm-field--full">
                    <label class="adm-label">SEO title (60-65 символов)</label>
                    <input type="text" name="seoTitle" class="adm-input" maxlength="80" placeholder="Премиум 3D ароматизаторы в авто — D3X">
                </div>

                <div class="adm-field adm-field--full">
                    <label class="adm-label">SEO description (150-160 символов)</label>
                    <textarea name="seoDescription" class="adm-input adm-textarea" rows="2" maxlength="200" placeholder="Премиальные 3D ароматизаторы для авто: черепа, волки, кобры. Авторский дизайн, аромат до 30 дней."></textarea>
                </div>

                <div class="adm-field adm-field--full">
                    <label class="adm-label">SEO keywords (через запятую)</label>
                    <input type="text" name="seoKeywords" class="adm-input" placeholder="премиум ароматизаторы в авто, 3d ароматизатор череп, премиум авто акс">
                </div>

                <div class="adm-field adm-field--full">
                    <label class="adm-label">Подкатегории (без лимита)</label>
                    <div id="subcatList" style="display:flex;flex-direction:column;gap:8px;"></div>
                    <button type="button" class="adm-btn adm-btn--ghost" id="addSubcatBtn" style="margin-top:8px;align-self:flex-start;">＋ Добавить подкатегорию</button>
                    <p class="adm-hint">Например, для «Авто»: Клипсы кузова, Эмблемы, Декор салона. Можно добавлять сколько угодно.</p>
                </div>

                <div class="adm-form__foot">
                    <button type="button" class="adm-btn adm-btn--ghost" data-cat-close>Отмена</button>
                    <button type="submit" class="adm-btn adm-btn--primary" id="catSaveBtn">Сохранить</button>
                </div>
            </form>
        </div>
    </div>

    <!-- Toast -->
    <!-- Import Modal -->
    <div class="adm-modal" id="importModal" aria-hidden="true">
        <div class="adm-modal__backdrop" data-import-close></div>
        <div class="adm-modal__dialog">
            <div class="adm-modal__head">
                <h2 class="adm-modal__title">Массовый импорт товаров</h2>
                <button type="button" class="adm-modal__close" data-import-close aria-label="Закрыть">✕</button>
            </div>
            <div class="adm-form" style="grid-template-columns:1fr;">
                <p class="adm-hint" style="font-size:13px;line-height:1.6;">
                    Загрузите JSON-файл с массивом товаров или вставьте JSON в поле ниже.
                    Формат — такой же, как в <code>data/products.json</code>.
                    <br><br>
                    <b>Режимы:</b> <br>
                    • <b>Добавить</b> — новые товары добавятся к существующим, товары с совпадающим id обновятся. <br>
                    • <b>Заменить всё</b> — старые товары удалятся, загрузится только то, что в файле.
                </p>

                <div class="adm-field adm-field--full">
                    <label class="adm-label">Загрузить файл</label>
                    <input type="file" id="importFile" accept=".json,application/json,.csv" class="adm-input">
                    <p class="adm-hint">Поддержка: JSON или CSV (Excel). Для CSV — разделитель ; или , (авто).</p>
                </div>

                <div class="adm-field adm-field--full">
                    <label class="adm-label">Или вставьте JSON сюда</label>
                    <textarea id="importText" class="adm-input adm-textarea" rows="12" placeholder='{"products":[{"title":"Пример","cat":"aroma","price":700,"emoji":"💀"}]}' style="font-family:SF Mono,Consolas,monospace;font-size:12px;"></textarea>
                </div>

                <div class="adm-field adm-field--full">
                    <label class="adm-label">Режим импорта</label>
                    <select id="importMode" class="adm-input">
                        <option value="append">Добавить (безопасно)</option>
                        <option value="replace">Заменить всё (удалит существующие)</option>
                    </select>
                </div>

                <div class="adm-form__foot">
                    <button type="button" class="adm-btn adm-btn--ghost" data-import-close>Отмена</button>
                    <button type="button" class="adm-btn adm-btn--primary" id="importRun">Импортировать</button>
                </div>

                <div id="importResult" class="adm-hint" style="font-size:13px;margin-top:8px;"></div>
            </div>
        </div>
    </div>

    <div class="adm-toast" id="toast"></div>

    <script src="admin.js"></script>
    <script>
    // Включаем проверку орфографии для всех полей ввода
    document.querySelectorAll('input[type="text"], textarea').forEach(el => {
        el.setAttribute('spellcheck', 'true');
        el.setAttribute('lang', 'ru');
    });
    // Для динамически создаваемых полей (модалки)
    new MutationObserver(mutations => {
        mutations.forEach(m => {
            m.addedNodes.forEach(node => {
                if (node.nodeType === 1) {
                    node.querySelectorAll && node.querySelectorAll('input[type="text"], textarea').forEach(el => {
                        el.setAttribute('spellcheck', 'true');
                        el.setAttribute('lang', 'ru');
                    });
                    if (node.matches && node.matches('input[type="text"], textarea')) {
                        node.setAttribute('spellcheck', 'true');
                        node.setAttribute('lang', 'ru');
                    }
                }
            });
        });
    }).observe(document.body, { childList: true, subtree: true });
    </script>
</body>
</html>
