<?php
declare(strict_types=1);
// Browser redirects never prove payment. Strip provider query parameters before the Angular app
// (and its analytics) loads. The same-tab guest session retrieves the verified ERP order.
header('Cache-Control: no-store');
header('Referrer-Policy: no-referrer');
header('X-Robots-Tag: noindex, nofollow');
header('Location: /order', true, 303);
exit;
