<?php

namespace Lutherald;

if (!defined('ABSPATH')) wp_die('Cannot access this file directly.');


class Shortcodes
{

    public static function init()
    {
        add_shortcode('introit', array(__CLASS__, 'lectionary_part'));
        add_shortcode('lection', array(__CLASS__, 'lectionary_part'));
        add_shortcode('collect', array(__CLASS__, 'lectionary_part'));
        add_shortcode('biblereadingsmin', array(__CLASS__, 'biblereadingsmin'));
        add_shortcode('lectionary_upcoming', array(__CLASS__, 'lectionary_upcoming'));
    }

    static function lectionary_upcoming($atts)
    {
        return self::linked_block('upcoming', $atts);
    }

    static function biblereadingsmin($atts)
    {
        return self::linked_block('summary', $atts);
    }

    private static function linked_block($type, $atts)
    {
        //Attributes: Entry URL
        $atts = shortcode_atts(
            array(
                'entry_url' => '/resources/daily-bible-reading',
            ),
            $atts
        );

        return Assets::placeholder($type, array('entryUrl' => esc_url_raw($atts['entry_url'])));
    }

    public static function lectionary_part($atts, $content, $tag)
    {
        $atts = shortcode_atts(
            array(
                'show_feast_day' => false,
                'readings_tag' => 'h3'
            ),
            $atts
        );

        return Assets::placeholder($tag, array(
            'feastDay' => filter_var($atts['show_feast_day'], FILTER_VALIDATE_BOOLEAN),
            'readingsTag' => Assets::heading_tag($atts['readings_tag'], 'h3'),
        ), $content);
    }
}
