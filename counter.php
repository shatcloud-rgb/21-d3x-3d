<?php
/**
 * D3X 3D — Простой счётчик посетителей
 * Хранит данные в data/visitors.json
 *  - total       — всего просмотров
 *  - unique      — уникальные посетители (по IP за всё время)
 *  - today       — просмотры сегодня
 *  - todayUnique — уникальные сегодня
 *  - online      — активны за последние 5 минут
 *  - days        — { 'YYYY-MM-DD': кол-во } для графика
 *
 * GET /counter.php       → JSON { total, unique, today, online, ... }
 * GET /counter.php?bump  → инкремент + JSON
 */

header('Content-Type: application/json; charset=utf-8');
header('Cache-Control: no-store');

const STORE = __DIR__ . '/data/visitors.json';
const ONLINE_TTL = 300; // 5 минут

if (!is_dir(__DIR__ . '/data')) mkdir(__DIR__ . '/data', 0755, true);

function load_store(): array {
    if (!file_exists(STORE)) return base_store();
    $raw = @file_get_contents(STORE);
    $d = json_decode($raw, true);
    if (!is_array($d)) return base_store();
    return array_merge(base_store(), $d);
}

function base_store(): array {
    return [
        'total' => 0,
        'unique' => 0,
        'days' => [],
        'ips' => [],
        'sessions' => [], // [ip => last_ts] для подсчёта онлайн
    ];
}

function save_store(array $d): void {
    $fp = fopen(STORE, 'c+');
    if (!$fp) return;
    flock($fp, LOCK_EX);
    ftruncate($fp, 0);
    rewind($fp);
    fwrite($fp, json_encode($d, JSON_UNESCAPED_UNICODE));
    flock($fp, LOCK_UN);
    fclose($fp);
}

function client_ip(): string {
    foreach (['HTTP_CF_CONNECTING_IP', 'HTTP_X_FORWARDED_FOR', 'HTTP_X_REAL_IP', 'REMOTE_ADDR'] as $k) {
        if (!empty($_SERVER[$k])) {
            $ip = trim(explode(',', $_SERVER[$k])[0]);
            if (filter_var($ip, FILTER_VALIDATE_IP)) return $ip;
        }
    }
    return '0.0.0.0';
}

function clean_old(array &$d): void {
    $now = time();
    // Удаляем старые сессии (> 5 мин) — для онлайн
    foreach ($d['sessions'] as $ip => $ts) {
        if ($now - $ts > ONLINE_TTL) unset($d['sessions'][$ip]);
    }
    // Храним статистику только за 90 дней
    if (count($d['days']) > 100) {
        ksort($d['days']);
        $d['days'] = array_slice($d['days'], -90, null, true);
    }
}

$store = load_store();
$today = date('Y-m-d');
$ip = client_ip();
$ipHash = md5($ip . '|' . ($_SERVER['HTTP_USER_AGENT'] ?? ''));

// Не считаем ботов
$ua = $_SERVER['HTTP_USER_AGENT'] ?? '';
$isBot = $ua === '' || preg_match('~bot|crawl|spider|slurp|preview|fetch|curl|wget|headless~i', $ua);

if (isset($_GET['bump']) && !$isBot) {
    $store['total']++;
    $store['days'][$today] = ($store['days'][$today] ?? 0) + 1;

    if (!isset($store['ips'][$ipHash])) {
        $store['ips'][$ipHash] = $today;
        $store['unique']++;
    }
    $store['sessions'][$ipHash] = time();
    clean_old($store);
    save_store($store);
}

// Если просто запрос — почистим устаревшие сессии и вернём
clean_old($store);

// Считаем уникальных за сегодня по дате первого визита
$todayUnique = 0;
foreach ($store['ips'] as $h => $firstDay) {
    if ($firstDay === $today) $todayUnique++;
}

echo json_encode([
    'total'       => $store['total'],
    'unique'      => $store['unique'],
    'today'       => $store['days'][$today] ?? 0,
    'todayUnique' => $todayUnique,
    'online'      => count($store['sessions']),
    'days'        => array_slice($store['days'], -7, null, true), // последние 7 дней для мини-графика
], JSON_UNESCAPED_UNICODE);
