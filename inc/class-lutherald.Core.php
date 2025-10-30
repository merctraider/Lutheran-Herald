<?php

namespace Lutherald;
if(!defined('ABSPATH')) wp_die('Cannot access this file directly.');
class Core{
    public static function after_setup_theme(){
        require_once plugin_dir_path(__FILE__) . 'calendar/class-lutherald-ChurchYear.php';
        require_once plugin_dir_path(__FILE__) . 'class-lutherald-BibleGateway.php';
        require_once plugin_dir_path(__FILE__) . 'class-Field.php';

        //Initialise shortcodes
        require_once plugin_dir_path(__FILE__) . 'class-lutherald.Shortcodes.php';
        Shortcodes::init();

        //Initialise Ajax handlers
        require_once plugin_dir_path(__FILE__) . 'class-lutherald.Ajax.php';
        Ajax::init();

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
        wp_enqueue_style('lutherald', plugin_dir_url(LUTHERALD_PLUGIN_DIR . 'css/style.css').'style.css', array(), LUTHERALD_PLUGIN_VERSION);
    }

    /**
     * Helper function to enqueue bibleretriever script with Ajax configuration
     * Call this when the script is needed (in widgets/shortcodes)
     */
    public static function enqueue_bibleretriever(){
        // Enqueue the script if not already enqueued
        if (!wp_script_is('bibleretriever', 'enqueued')) {
            wp_enqueue_script('bibleretriever', LUTHERALD_PLUGIN_URL . 'inc/js/bibleretriever.js', array('jquery'), LUTHERALD_PLUGIN_VERSION, true);

            // Pass Ajax URL and nonce to the script
            wp_localize_script('bibleretriever', 'lutheraldAjax', array(
                'ajaxurl' => admin_url('admin-ajax.php'),
                'nonce' => wp_create_nonce('lutherald_ajax_nonce')
            ));
        }
    }
}