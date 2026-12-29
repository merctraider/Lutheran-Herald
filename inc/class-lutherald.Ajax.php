<?php

namespace Lutherald;

if (!defined('ABSPATH')) wp_die('Cannot access this file directly.');

/**
 * GET /wp-admin/admin-ajax.php?action=lutherald_verse&lookup=John 3:16
 * Browsers can't read BibleGateway directly, so the site fetches and caches it.
 * This goes through admin-ajax because some sites close the REST API to visitors.
 */
class Ajax
{
    public static function init()
    {
        add_action('wp_ajax_lutherald_verse', array(__CLASS__, 'verse'));
        add_action('wp_ajax_nopriv_lutherald_verse', array(__CLASS__, 'verse'));
    }

    public static function is_reference($value)
    {
        return is_string($value) && preg_match('/^[A-Za-z0-9 .,:;()\'\x{2013}\x{2014}-]{1,100}$/u', $value) === 1;
    }

    // No nonce: this only reads public text, and a nonce would expire in cached pages.
    public static function verse()
    {
        $lookup = isset($_GET['lookup']) ? wp_unslash($_GET['lookup']) : '';
        if (!self::is_reference($lookup)) {
            wp_send_json(array('message' => 'Invalid reference.'), 400);
        }

        $key = 'lutherald_verse_' . md5(BibleGateway::$version . '|' . $lookup);
        $html = get_transient($key);

        if ($html === false) {
            $html = BibleGateway::get_verse($lookup);
            if ($html === false) {
                // Remember failures briefly so an outage is not hammered.
                set_transient($key, '', 5 * MINUTE_IN_SECONDS);
            } else {
                set_transient($key, $html, MONTH_IN_SECONDS);
            }
        }

        if (!$html) {
            wp_send_json(array('message' => 'The reading is unavailable.'), 502);
        }

        wp_send_json(array('html' => $html));
    }
}
