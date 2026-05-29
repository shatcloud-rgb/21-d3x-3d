<?php
/**
 * Утилита для генерации хэша пароля.
 * Использование: /admin/hash.php?pw=новый_пароль
 *
 * ⚠️ УДАЛИ ЭТОТ ФАЙЛ ПОСЛЕ ИСПОЛЬЗОВАНИЯ.
 */

header('Content-Type: text/plain; charset=utf-8');

$pw = $_GET['pw'] ?? '';
if ($pw === '') {
    echo "Укажи пароль: /admin/hash.php?pw=твой_пароль\n";
    exit;
}

$hash = password_hash($pw, PASSWORD_BCRYPT, ['cost' => 10]);
echo "Хэш для пароля \"$pw\":\n\n";
echo $hash . "\n\n";
echo "Скопируй строку выше и вставь в admin/config.php в константу ADMIN_PASSWORD_HASH.\n";
echo "После этого удали файл admin/hash.php с сервера.\n";
