<?php

namespace Lutherald;

if (!defined('ABSPATH')) wp_die('Cannot access this file directly.');

/**
 * GET /wp-json/lutherald/v1/verse?lookup=John 3:16
 * Browsers can't read BibleGateway directly, so the site fetches and caches it.
 */
class Rest
{
    public static function init()
    {
        add_action('rest_api_init', array(__CLASS__, 'register'));
    }

    public static function register()
    {
        register_rest_route('lutherald/v1', '/verse', array(
            'methods' => 'GET',
            'callback' => array(__CLASS__, 'verse'),
            'permission_callback' => '__return_true',
            'args' => array(
                'lookup' => array(
                    'required' => true,
                    'validate_callback' => array(__CLASS__, 'is_reference'),
                ),
            ),
        ));
    }

    public static function is_reference($value)
    {
        return is_string($value) && preg_match('/^[A-Za-z0-9 .,:;()\'\x{2013}\x{2014}-]{1,100}$/u', $value) === 1;
    }

    public static function verse($request)
    {
        $lookup = $request->get_param('lookup');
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
            return new \WP_Error('lutherald_unavailable', 'The reading is unavailable.', array('status' => 502));
        }

        return rest_ensure_response(array('html' => $html));
    }
}
