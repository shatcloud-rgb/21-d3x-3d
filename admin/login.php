<?php
session_start();
require __DIR__ . '/config.php';

$error = '';

if ($_SERVER['REQUEST_METHOD'] === 'POST') {
    $login = trim($_POST['login'] ?? '');
    $password = $_POST['password'] ?? '';

    // Небольшая задержка против перебора
    usleep(random_int(200000, 500000));

    // Нормализуем хэш: password_verify в PHP ожидает префикс $2y$
    $hash = ADMIN_PASSWORD_HASH;
    if (strpos($hash, '$2b$') === 0) {
        $hash = '$2y$' . substr($hash, 4);
    }

    if ($login === ADMIN_LOGIN && password_verify($password, $hash)) {
        session_regenerate_id(true);
        $_SESSION['d3x_admin'] = true;
        header('Location: index.php');
        exit;
    }
    $error = 'Неверный логин или пароль';
}

if (!empty($_SESSION['d3x_admin'])) {
    header('Location: index.php');
    exit;
}
?><!DOCTYPE html>
<html lang="ru">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>Вход — D3X 3D Админка</title>
    <link href="https://fonts.googleapis.com/css2?family=Unbounded:wght@400;700;800&family=Inter:wght@400;500;600&display=swap" rel="stylesheet">
    <link rel="stylesheet" href="admin.css">
</head>
<body class="adm-login-body">
    <div class="adm-login">
        <div class="adm-login__card">
            <div class="adm-logo adm-logo--center">
                <span class="adm-logo__mark">D3X</span>
                <span class="adm-logo__sub">Админка</span>
            </div>
            <h1 class="adm-login__title">Вход в панель</h1>
            <?php if ($error): ?>
                <div class="adm-alert"><?= htmlspecialchars($error) ?></div>
            <?php endif; ?>
            <form method="post" class="adm-login__form">
                <div class="adm-field adm-field--full">
                    <label class="adm-label">Логин</label>
                    <input type="text" name="login" class="adm-input" autofocus required autocomplete="username">
                </div>
                <div class="adm-field adm-field--full">
                    <label class="adm-label">Пароль</label>
                    <input type="password" name="password" class="adm-input" required autocomplete="current-password">
                </div>
                <button type="submit" class="adm-btn adm-btn--primary adm-btn--block">Войти</button>
            </form>
            <p class="adm-login__hint">
                По умолчанию: <code>admin</code> / <code>d3x2026</code><br>
                Обязательно смени пароль после первого входа.
            </p>
        </div>
    </div>
</body>
</html>
