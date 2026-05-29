<?php
/**
 * D3X 3D — Атомарный счётчик заказов
 * GET  /order.php?next=1   → выдаёт следующий номер заказа (увеличивает счётчик)
 * GET  /order.php          → возвращает текущий номер (без увеличения)
 *
 * Хранение: data/orders.json
 *  { last: 1234, total: 1234, year: 2026 }
 *
 * Номер заказа имеет формат: D3X-YYYY-NNNN (например D3X-2026-0042)
 * Также возвращается чистое число для удобства.
 */

header('Content-Type: application/json; charset=utf-8');
header('Cache-Control: no-store');
header('Access-Control-Allow-Origin: *');

const ORDERS_FILE = __DIR__ . '/data/orders.json';
const START_NUMBER = 1000; // первый номер начнётся с 1001

if (!is_dir(__DIR__ . '/data')) {
    @mkdir(__DIR__ . '/data', 0755, true);
}

function load_state(): array {
    if (!file_exists(ORDERS_FILE)) {
        return ['last' => START_NUMBER, 'total' => 0, 'year' => (int)date('Y')];
    }
    $d = json_decode(@file_get_contents(ORDERS_FILE), true);
    if (!is_array($d)) {
        return ['last' => START_NUMBER, 'total' => 0, 'year' => (int)date('Y')];
    }
    return array_merge(['last' => START_NUMBER, 'total' => 0, 'year' => (int)date('Y')], $d);
}

function save_state(array $d): void {
    $fp = fopen(ORDERS_FILE, 'c+');
    if (!$fp) return;
    flock($fp, LOCK_EX);
    ftruncate($fp, 0);
    rewind($fp);
    fwrite($fp, json_encode($d, JSON_UNESCAPED_UNICODE | JSON_PRETTY_PRINT));
    fflush($fp);
    flock($fp, LOCK_UN);
    fclose($fp);
}

function format_order_number(int $n, int $year): string {
    return sprintf('D3X-%d-%04d', $year, $n);
}

$action = $_GET['next'] ?? null;

// Атомарный инкремент с file-locking
if ($action) {
    $fp = fopen(ORDERS_FILE, 'c+');
    if (!$fp) {
        http_response_code(500);
        echo json_encode(['ok' => false, 'error' => 'cannot lock']);
        exit;
    }
    flock($fp, LOCK_EX);

    $raw = stream_get_contents($fp);
    $state = json_decode($raw, true);
    if (!is_array($state)) {
        $state = ['last' => START_NUMBER, 'total' => 0, 'year' => (int)date('Y')];
    }

    $currentYear = (int)date('Y');
    if (($state['year'] ?? 0) !== $currentYear) {
        // На новый год номера не сбрасываем — просто фиксируем текущий год
        $state['year'] = $currentYear;
    }

    $state['last'] = (int)($state['last'] ?? START_NUMBER) + 1;
    $state['total'] = (int)($state['total'] ?? 0) + 1;

    ftruncate($fp, 0);
    rewind($fp);
    fwrite($fp, json_encode($state, JSON_UNESCAPED_UNICODE | JSON_PRETTY_PRINT));
    fflush($fp);
    flock($fp, LOCK_UN);
    fclose($fp);

    echo json_encode([
        'ok'     => true,
        'number' => $state['last'],
        'code'   => format_order_number($state['last'], $state['year']),
        'total'  => $state['total']
    ], JSON_UNESCAPED_UNICODE);
    exit;
}

// GET без аргументов — просто текущее состояние
$state = load_state();
echo json_encode([
    'ok'     => true,
    'number' => (int)$state['last'],
    'code'   => format_order_number((int)$state['last'], (int)$state['year']),
    'total'  => (int)$state['total']
], JSON_UNESCAPED_UNICODE);
