<?php
// Only handles valid-looking product URLs not present in the static package.
// The public ERP API is the source of truth; never proxy arbitrary hosts/paths.
function respondPage(int $status, string $file, bool $noindex = true): void {
    http_response_code($status);
    header('Content-Type: text/html; charset=utf-8');
    header('Cache-Control: no-store');
    if ($noindex) header('X-Robots-Tag: noindex, follow');
    if ($status === 503) header('Retry-After: 60');
    readfile(__DIR__ . '/' . $file);
    exit;
}
$path = parse_url($_SERVER['REQUEST_URI'] ?? '', PHP_URL_PATH);
if (!is_string($path) || !preg_match('#^/(ar/)?shop/([a-z0-9]+(?:-[a-z0-9]+)*)(?:/variant/([1-9][0-9]{0,9}))?$#D', $path, $match) || strlen($match[2]) > 120) {
    respondPage(404, '404.html');
}
if (!in_array($_SERVER['REQUEST_METHOD'] ?? '', ['GET', 'HEAD'], true)) {
    header('Allow: GET, HEAD');
    respondPage(405, '404.html');
}
if (!function_exists('curl_init')) respondPage(503, 'index.csr.html');
$locale = $match[1] === 'ar/' ? 'ar' : 'en';
$url = 'https://world.korafc.com/api/storefront/v1/products/' . rawurlencode($match[2]) . '?locale=' . $locale;
$ch = curl_init($url);
curl_setopt_array($ch, [
    CURLOPT_RETURNTRANSFER => true,
    CURLOPT_CONNECTTIMEOUT => 3,
    CURLOPT_TIMEOUT => 6,
    CURLOPT_FOLLOWLOCATION => false,
    CURLOPT_HTTPHEADER => ['Accept: application/json'],
    CURLOPT_SSL_VERIFYPEER => true,
    CURLOPT_SSL_VERIFYHOST => 2,
]);
$result = curl_exec($ch);
$status = (int)curl_getinfo($ch, CURLINFO_RESPONSE_CODE);
curl_close($ch);
$data = is_string($result) ? json_decode($result, true) : null;
if ($status === 404 && is_array($data) && ($data['message'] ?? null) === 'Product not found') {
    respondPage(404, '404.html');
}
if ($status === 200 && is_array($data) && ($data['slug'] ?? null) === $match[2] && ($data['locale'] ?? null) === $locale) {
    if (isset($match[3])) {
        if (!is_array($data['variants'] ?? null)) respondPage(503, 'index.csr.html');
        $found = false;
        foreach ($data['variants'] as $variant) {
            if (is_array($variant) && (string)($variant['productId'] ?? '') === $match[3]) $found = true;
        }
        if (!$found) respondPage(404, '404.html');
    }
    // Available but not prerendered yet: shoppers can buy via live Angular;
    // canonical/hreflang indexing begins after the next validated build.
    respondPage(200, 'index.csr.html');
}
respondPage(503, 'index.csr.html');
