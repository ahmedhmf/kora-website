<?php
declare(strict_types=1);
header('Content-Type: application/json; charset=utf-8');
header('Cache-Control: no-store');
$file = dirname(__DIR__) . '/turnstile-keys.php';
$keys = is_file($file) ? require $file : [];
$key = is_array($keys) ? ($keys['checkout_site_key'] ?? '') : '';
if (!is_string($key) || $key === '' || $key === 'REPLACE_WITH_CHECKOUT_SITE_KEY') {
    http_response_code(503);
    echo json_encode(['message' => 'Checkout verification not configured']);
    exit;
}
echo json_encode(['siteKey' => $key]);
