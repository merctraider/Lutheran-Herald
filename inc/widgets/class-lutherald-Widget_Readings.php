<?php

namespace Lutherald;

if (!defined('ABSPATH')) wp_die('Cannot access this file directly.');

class Widget_Readings extends \WP_Widget
{
    //Construct
    function __construct()
    {
        parent::__construct(
            //ID
            'lutherald_Widget_Readings',

            //Widget Name
            __('Lectionary Readings'),

            array(
                'description' => __('Displays lectionary readings')
            )
        );
    }
    //Front end
    public function widget($args, $instance)
    {
        $header = isset($instance['display_header']) ? $instance['display_header'] : 'h2';
        $readings = isset($instance['readings_tag']) ? $instance['readings_tag'] : 'h3';

        echo Assets::placeholder('readings', array(
            'headerTag' => Assets::heading_tag($header, 'h2'),
            'readingsTag' => Assets::heading_tag($readings, 'h3'),
            'devotions' => !empty($instance['display_devotions']),
            'pagination' => isset($instance['pagination_position']) ? $instance['pagination_position'] : 'bottom',
        ));
    }

    // Creating widget Backend 
    public function form($instance)
    {
        $display_header = isset($instance['display_header']) ? $instance['display_header'] : 'h2';

        $display_header_field = new \Field($this->get_field_name('display_header'), 'First Header Level', $display_header);

        $heading_level_args = [
            'h1' => 'h1',
            'h2' => 'h2',
            'h3' => 'h3',
            'h4' => 'h4',
            'h5' => 'h5',
            'h6' => 'h6',
            'p' => 'p'
        ];

        $display_header_field->draw_dropdown($heading_level_args);


        $readings_tag = isset($instance['readings_tag']) ? $instance['readings_tag'] : 'h3';
        $readings_tag_field = new \Field($this->get_field_name('readings_tag'), 'Readings Heading Tag', $readings_tag);
        $readings_tag_field->draw_dropdown($heading_level_args);

        $display_devotions = isset($instance['display_devotions']) ? $instance['display_devotions'] : false;
        $display_devotions_field = new \Field($this->get_field_name('display_devotions'), 'Display Lutheran Herald Devotions?', $display_devotions);
        $display_devotions_field->draw_checkbox();

        $pagination_position = isset($instance['pagination_position']) ? $instance['pagination_position'] : 'bottom';
        $pagination_position_field  = new \Field($this->get_field_name('pagination_position'), 'Pagination Position', $pagination_position);
        $pagination_position_field->draw_dropdown(
            array(
                'top' => 'Top',
                'bottom' => 'Bottom',
                'none' => 'None'
            )
        );
    }

    // Updating widget replacing old instances with new
    public function update($new_instance, $old_instance)
    {
        $instance = $old_instance;
        $instance['display_header'] = $new_instance['display_header'];
        $instance['readings_tag'] = $new_instance['readings_tag'];
        $instance['pagination_position'] = $new_instance['pagination_position'];
        $instance['display_devotions'] = !empty($new_instance['display_devotions']) ? true : false;
        return $instance;
    }
}
