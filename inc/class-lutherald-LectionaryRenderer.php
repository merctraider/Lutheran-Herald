<?php

namespace Lutherald;

/**
 * Renders the daily lectionary readings markup for a given date.
 * Kept independent of WP_Widget so it can be reused both by
 * Widget_Readings (server-rendered page load) and by
 * daily-readings-api.php (JS-driven day navigation).
 */
class LectionaryRenderer
{
    public static $allowed_tags = ['h1', 'h2', 'h3', 'h4', 'h5', 'h6', 'p'];
    public static $allowed_positions = ['top', 'bottom', 'none'];

    public static function sanitize_tag($tag, $default)
    {
        return \in_array($tag, self::$allowed_tags, true) ? $tag : $default;
    }

    public static function sanitize_position($position, $default)
    {
        return \in_array($position, self::$allowed_positions, true) ? $position : $default;
    }

    public static function render($current_date, $options = [])
    {
        $display_header = self::sanitize_tag(isset($options['display_header']) ? $options['display_header'] : 'h2', 'h2');
        $readings_tag = self::sanitize_tag(isset($options['readings_tag']) ? $options['readings_tag'] : 'h3', 'h3');
        $display_verse = isset($options['display_verse']) ? (bool) $options['display_verse'] : true;
        $display_devotions = isset($options['display_devotions']) ? (bool) $options['display_devotions'] : false;
        $pagination_position = self::sanitize_position(isset($options['pagination_position']) ? $options['pagination_position'] : 'bottom', 'bottom');

        $calendar_to_use = ChurchYear::create_church_year($current_date);
        $day_info = self::get_day_info($current_date, $calendar_to_use);

        $title = $day_info['display'];
        $first_reading = $day_info['readings'][0];
        $second_reading = $day_info['readings'][1];
        $color = $day_info['color'];

        $output = '';

        if ($pagination_position === 'top') {
            $output .= self::draw_pagination($current_date);
        }

        $feast_day = $calendar_to_use->get_festival($current_date);
        if ($feast_day != false) {
            $output .= '<p><script id="festival-data" type="application/json">' . \json_encode($feast_day) . '</script>';
            $output .= '<a id="festival-loader" href="#">Load readings for ' . $feast_day['display'] . '</a> </p>';
        }

        $output .= '<script id="lection-data" type="application/json">' . \json_encode($day_info) . '</script>';

        $output .= "<$display_header" . ' id="display" ' . ">$title</$display_header>";

        if (\array_key_exists('hymn', $day_info)) {
            $output .= '<span><strong>Chief Hymn:</strong> ' . BibleGateway::get_hymn($day_info['hymn']) . '</span>';
        }

        $output .= '<p><span class=' . $color . ' id="color">' . 'Liturgical Color: ' . \ucfirst($color) . '</span></p>';

        // Introit
        $output .= '<div id="introit">';
        if (\array_key_exists('introit', $day_info)) {
            $introit = $day_info['introit'];
            $output .= "<$readings_tag>Introit</$readings_tag>";
            $output .= "<div>$introit</div>";
        }

        $psalm_readings = [];
        if (\array_key_exists('psalm', $day_info)) {
            $psalm_readings = $day_info['psalm'];
        }
        if (\array_key_exists('daily_psalter', $day_info)) {
            $psalm_readings = \array_merge($psalm_readings, $day_info['daily_psalter']);
        }

        $output .= '<p>';
        $output .= self::render_psalms($psalm_readings, $readings_tag);
        $output .= '</p>';
        $output .= '</div>';

        // Collect
        $output .= '<div id="collect">';
        if (\array_key_exists('collect', $day_info)) {
            $collect = $day_info['collect'];
            $output .= "<$readings_tag>Collect</$readings_tag>";
            $output .= "<p>$collect</p>";
        }
        $output .= '</div>';

        if (\count((array) $day_info['readings']) > 2) {
            $OT_reading = $day_info['readings'][2];
            $output .= '<div id="third-reading">';
            $output .= "<$readings_tag>Old Testament Reading (TLH): $OT_reading</$readings_tag>";
            if ($display_verse) {
                $output .= '<p>' . BibleGateway::get_verse($OT_reading) . '</p>';
            } else {
                $output .= '<p data-bible="' . $OT_reading . '">Loading verse...</p>';
            }
            $output .= '</div>';
        }

        // First Reading
        $output .= '<div id="first-reading">';
        $output .= "<$readings_tag>First Reading: $first_reading</$readings_tag>";
        if ($display_verse) {
            $output .= '<p>' . BibleGateway::get_verse($first_reading) . '</p>';
        } else {
            $output .= '<p data-bible="' . $first_reading . '">Loading verse...</p>';
        }
        $output .= '</div>';

        // Gradual
        $output .= '<div id="gradual">';
        if (\array_key_exists('gradual', $day_info)) {
            $gradual = $day_info['gradual'];
            $output .= "<$readings_tag>Gradual</$readings_tag>";
            $output .= "<div>$gradual</div>";
        }
        $output .= '</div>';

        // Second Reading
        $output .= '<div id="second-reading">';
        $output .= "<$readings_tag>Second Reading: $second_reading</$readings_tag>";
        if ($display_verse) {
            $output .= '<p>' . BibleGateway::get_verse($second_reading) . '</p>';
        } else {
            $output .= '<p data-bible="' . $second_reading . '">Loading verse...</p>';
        }
        $output .= '</div>';

        if ($display_devotions) {
            $output .= "<$readings_tag>Devotion from the Lutheran Herald</$readings_tag>";
            $output .= '<div data-date="' . $current_date->format('Y-m-d') . '">The Devotion readings for today are not out yet. Check back later.</div>';
        }

        if (BibleGateway::$version === 'NKJV') {
            $output .= '<p><i>Scripture taken from the New King James Version®. Copyright © 1982 by Thomas Nelson. Used by permission. All rights reserved.</i></p>';
        }

        if ($pagination_position === 'bottom') {
            $output .= self::draw_pagination($current_date);
        }

        return $output;
    }

    public static function render_psalms($array, $readings_tag)
    {
        $output = "<$readings_tag" . ' id="psalter-title"' . ">Psalm Readings</$readings_tag>";
        $output .= '<div id="psalter-selection">';

        // Matins
        $output .= '<p> <strong>Matins: </strong>';

        if (\array_key_exists('matins', $array)) {
            $output .= '<b><em>';
            $matin_psalm = $array['matins'];
            if (\is_array($matin_psalm)) {
                foreach ($matin_psalm as $psalm) {
                    $output .= '<a href="#">' . $psalm . '</a> ';
                }
            } else {
                $output .= '<a href="#">' . $matin_psalm . '</a> ';
            }
            $output .= '</em></b>';
        }

        if (\array_key_exists('morning', $array)) {
            foreach ($array['morning'] as $psalm) {
                if (\is_numeric($psalm)) {
                    $psalm = "Psalm $psalm";
                }
                $output .= '<a href="#">' . $psalm . '</a> ';
            }
        }

        $output .= '</p>';

        // Vespers
        $output .= '<p> <strong>Vespers: </strong>';

        if (\array_key_exists('vespers', $array)) {
            $output .= '<b><em>';
            $vespers_psalm = $array['vespers'];
            if (\is_array($vespers_psalm)) {
                foreach ($vespers_psalm as $psalm) {
                    $output .= '<a href="#">' . $psalm . '</a> ';
                }
            } else {
                $output .= '<a href="#">' . $vespers_psalm . '</a> ';
            }
            $output .= '</em></b>';
        }

        if (\array_key_exists('evening', $array)) {
            foreach ($array['evening'] as $psalm) {
                if (\is_numeric($psalm)) {
                    $psalm = "Psalm $psalm";
                }
                $output .= '<a href="#">' . $psalm . '</a> ';
            }
        }

        $output .= '</p>';
        $output .= '</div>';
        $output .= '<div id="psalm-display"><p></p></div>';

        return $output;
    }

    public static function get_day_info($current_date, $calendar_to_use)
    {
        $day_info = $calendar_to_use->retrieve_day_info($current_date);
        if (!\array_key_exists('introit', $day_info)) {
            $day_info['daily_psalter'] = $calendar_to_use->get_monthly_psalter($current_date);
        }
        return $day_info;
    }

    /**
     * Day-to-day pagination. These are intentionally NOT real hrefs to
     * ?date=... pages: crawlers were following prev/next chains forever.
     * Navigation happens client-side via daily-readings-api.php instead.
     */
    public static function draw_pagination($current_date)
    {
        $tomorrow = clone $current_date;
        $tomorrow->modify('tomorrow');
        $yesterday = clone $current_date;
        $yesterday->modify('yesterday');

        $output = '<div class="pagination">';
        $output .= '<div class="nav-previous"><a href="#" class="lection-nav" data-date="' . $yesterday->format('Y-m-d') . '">&larr;' . $yesterday->format('M d Y') . '</a></div>';
        $output .= '<div class="current">' . $current_date->format('M d Y') . '</div>';
        $output .= '<div class="nav-next"><a href="#" class="lection-nav" data-date="' . $tomorrow->format('Y-m-d') . '">' . $tomorrow->format('M d Y') . '&rarr;</a></div>';
        $output .= '</div>';

        return $output;
    }
}
