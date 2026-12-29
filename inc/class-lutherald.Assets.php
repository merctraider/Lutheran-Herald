<?php

namespace Lutherald;

if (!defined('ABSPATH')) wp_die('Cannot access this file directly.');

/**
 * Loads the scripts and prints the placeholders they fill in.
 */
class Assets
{
    private static $data_files = array(
        'feasts'  => 'moveable_feasts.json',
        'ember'   => 'ember_days.json',
        'special' => 'specialfeasts.json',
        'psalter' => 'monthly_psalter.json',
        'hymnals' => 'hymnals.json',
    );

    private static $enqueued = false;

    public static function enqueue()
    {
        if (self::$enqueued) {
            return;
        }
        self::$enqueued = true;

        $data = array();
        foreach (self::$data_files as $key => $file) {
            // The modification time makes browsers refetch edited data.
            $data[$key] = add_query_arg(
                'v',
                filemtime(LUTHERALD_PLUGIN_DIR . 'inc/calendar/' . $file),
                LUTHERALD_PLUGIN_URL . 'inc/calendar/' . $file
            );
        }

        wp_enqueue_script('lutherald-church-year', LUTHERALD_PLUGIN_URL . 'inc/js/church-year.js', array(), LUTHERALD_PLUGIN_VERSION, true);
        wp_enqueue_script('lutherald', LUTHERALD_PLUGIN_URL . 'inc/js/lutherald.js', array('lutherald-church-year'), LUTHERALD_PLUGIN_VERSION, true);
        wp_add_inline_script('lutherald', 'window.LutheraldConfig = ' . wp_json_encode(array(
            'data'     => $data,
            'verseUrl' => admin_url('admin-ajax.php?action=lutherald_verse'),
            'version'  => BibleGateway::$version,
        )) . ';', 'before');
    }

    /**
     * @param string $type    Which renderer in lutherald.js to use.
     * @param array  $options Passed to the renderer.
     * @param string $content Shortcode content, placed inside the rendered block.
     */
    public static function placeholder($type, $options = array(), $content = '')
    {
        self::enqueue();

        $output = '<div data-lutherald="' . esc_attr($type) . '" data-options="' . esc_attr(wp_json_encode((object) $options)) . '">';
        if ($content !== '' && $content !== null) {
            $output .= '<template>' . $content . '</template>';
        }
        $output .= '<noscript>Please enable JavaScript to see the readings.</noscript></div>';

        return $output;
    }

    public static function heading_tag($tag, $default)
    {
        $allowed = array('h1', 'h2', 'h3', 'h4', 'h5', 'h6', 'p', 'div');
        return in_array(strtolower($tag), $allowed, true) ? strtolower($tag) : $default;
    }
}
