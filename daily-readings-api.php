<?php

if (!isset($_GET['date'])) {
    http_response_code(400);
    exit('No date given');
}

require_once dirname(__FILE__) . '/inc/calendar/class-lutherald-ChurchYear.php';
require_once dirname(__FILE__) . '/inc/class-lutherald-BibleGateway.php';
require_once dirname(__FILE__) . '/inc/class-lutherald-LectionaryRenderer.php';

try {
    $current_date = new \DateTime($_GET['date']);
} catch (\Exception $e) {
    http_response_code(400);
    exit('Invalid date');
}

$options = [
    'display_header' => isset($_GET['display_header']) ? $_GET['display_header'] : 'h2',
    'readings_tag' => isset($_GET['readings_tag']) ? $_GET['readings_tag'] : 'h3',
    // Verses are always loaded asynchronously here via bible-reading-api.php,
    // same as the rest of the client-side rendering pipeline.
    'display_verse' => false,
    'display_devotions' => isset($_GET['display_devotions']) && $_GET['display_devotions'] === '1',
    'pagination_position' => isset($_GET['pagination_position']) ? $_GET['pagination_position'] : 'bottom',
];

header('Content-Type: text/html; charset=utf-8');

try {
    echo \Lutherald\LectionaryRenderer::render($current_date, $options);
} catch (\Exception $e) {
    http_response_code(404);
    exit('No readings found for that date');
}
