<?php
namespace Lutherald; 

if(!defined('ABSPATH')) wp_die('Cannot access this file directly.');

class Widget_Lectionary extends \WP_Widget{
    //Construct
    function __construct() {
        parent::__construct(
            //ID
            'lutherald_Widget_Lectionary',

            //Widget Name
            __('Lectionary Table'),

            array(
                'description' => __('Displays lectionary readings for every Sunday')               
            )
        );
    }
    public function widget( $args, $instance ) {
        echo Assets::placeholder('table');
    }

     // Creating widget Backend 
     public function form( $instance ) {

     }

    // Updating widget replacing old instances with new
    public function update( $new_instance, $old_instance ) {
        $instance = $old_instance;
        return $instance;
    }
}