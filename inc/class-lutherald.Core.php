<?php

namespace Lutherald;
if(!defined('ABSPATH')) wp_die('Cannot access this file directly.');
class Core{
    public static function after_setup_theme(){
        require_once plugin_dir_path(__FILE__) . 'class-lutherald-BibleGateway.php';
        require_once plugin_dir_path(__FILE__) . 'class-lutherald.Assets.php';
        require_once plugin_dir_path(__FILE__) . 'class-lutherald.Rest.php';
        require_once plugin_dir_path(__FILE__) . 'class-Field.php';

        //Initialise shortcodes
        require_once plugin_dir_path(__FILE__) . 'class-lutherald.Shortcodes.php';
        Shortcodes::init(); 
        Rest::init();
        
        add_action('wp_enqueue_scripts',array(__CLASS__,'enqueue'));
        add_action('widgets_init', array(__CLASS__, 'widgets_init'));

        if(is_admin()){
            require_once plugin_dir_path(__FILE__) . 'class-lutherald.Admin.php';
            Admin::init();
        }
    }

    // Register all the widgets 
    public static function widgets_init(){
        require_once plugin_dir_path(__FILE__) . 'widgets/class-lutherald-Widget_Readings.php';
        require_once plugin_dir_path(__FILE__) . 'widgets/class-lutherald-Widget_Lectionary.php';
        require_once plugin_dir_path(__FILE__) . 'widgets/class-lutherald-Widget_Calendar.php';
        register_widget('Lutherald\Widget_Readings');
        register_widget('Lutherald\Widget_Lectionary');
        register_widget('Lutherald\Widget_Calendar');
    }

    public static function enqueue(){
        wp_enqueue_style('lutherald', LUTHERALD_PLUGIN_URL . 'css/style.css', array(), LUTHERALD_PLUGIN_VERSION);
    }
}
