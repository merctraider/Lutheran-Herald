<?php

namespace Lutherald;

if (!defined('ABSPATH')) wp_die('Cannot access this file directly.');

class Widget_Calendar extends \WP_Widget
{
    //Construct
    function __construct()
    {
        parent::__construct(
            //ID
            'lutherald_Widget_Calendar',

            //Widget Name
            __('Church Calendar'),

            array(
                'description' => __('Displays the Church Calendar by month')
            )
        );
    }
    public function widget($args, $instance)
    {
        $entry_url = isset($instance['entry_url']) ? $instance['entry_url'] : 'resources/daily-bible-reading';

        echo Assets::placeholder('calendar', array('entryUrl' => esc_url_raw($entry_url)));
    }

    public function form($instance)
    {
        $entry_url = isset($instance['entry_url']) ? $instance['entry_url'] : 'resources/daily-bible-reading';
        $entry_url_field = new \Field($this->get_field_name('entry_url'), 'Calendar Base Link URL', $entry_url);
        $entry_url_field->draw_text_field();
    }

    // Updating widget replacing old instances with new
    public function update($new_instance, $old_instance)
    {
        $instance = $old_instance;
        $instance['entry_url'] = esc_url_raw($new_instance['entry_url']);
        return $instance;
    }
}
