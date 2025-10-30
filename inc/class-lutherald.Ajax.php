<?php

namespace Lutherald;
if(!defined('ABSPATH')) wp_die('Cannot access this file directly.');

class Ajax{
    /**
     * Initialize Ajax handlers
     */
    public static function init(){
        // Register Ajax handlers for logged-in users
        add_action('wp_ajax_lutherald_get_verse', array(__CLASS__, 'get_bible_verse'));

        // Register Ajax handlers for non-logged-in users
        add_action('wp_ajax_nopriv_lutherald_get_verse', array(__CLASS__, 'get_bible_verse'));
    }

    /**
     * Ajax handler to fetch Bible verses
     * Replaces the old bible-reading-api.php functionality
     */
    public static function get_bible_verse(){
        // Verify nonce for security
        check_ajax_referer('lutherald_ajax_nonce', 'nonce');

        // Get the verse lookup parameter
        $lookup = isset($_POST['lookup']) ? sanitize_text_field($_POST['lookup']) : '';

        if(empty($lookup)){
            wp_send_json_error(array('message' => 'No verse given'), 400);
        }

        try{
            // Use the existing BibleGateway class to fetch the verse
            $verse_html = BibleGateway::get_verse($lookup);

            // Send success response with the verse HTML
            wp_send_json_success(array('html' => $verse_html));
        } catch (\Exception $e){
            // Send error response
            wp_send_json_error(array('message' => $e->getMessage()), 500);
        }
    }
}
