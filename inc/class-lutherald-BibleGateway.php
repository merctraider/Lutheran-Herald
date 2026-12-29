<?php

namespace Lutherald;

if (!defined('ABSPATH')) wp_die('Cannot access this file directly.');

class BibleGateway{

    public static $version = 'NKJV'; 
    public static $apocrypha_version = 'DRA';
    public static $apocryphal_books = ['Ecclesiasticus', 'Tobit', 'Judith', 'Baruch', 'Wisdom', 'Maccabees'];

    /**
     * @return string|false Sanitised HTML, or false if it could not be fetched.
     */
    public static function get_verse($lookup){
        $output = '';
        //Check if book belongs to the apocrypha
        if(self::is_apocrypha($lookup)){
            $version = self::$apocrypha_version;
            $output = '<strong>('. self::$apocrypha_version . ') </strong>';
        } else {
            $version = self::$version;
        }

        $url = 'https://www.biblegateway.com/passage/?search=' . rawurlencode($lookup) . '&version=' . $version;
        $response = wp_remote_get($url, array('timeout' => 10));
        if(is_wp_error($response) || wp_remote_retrieve_response_code($response) !== 200){
            return false;
        }

        //The parser rejects pages over 600 kB unless told otherwise
        defined('MAX_FILE_SIZE') || define('MAX_FILE_SIZE', 3000000);
        require_once dirname(__FILE__) .'/simple_html_dom.php';
        $content = str_get_html(wp_remote_retrieve_body($response));
        $passage = $content ? $content->find('div.passage-text', 0) : null;
        if(!$passage){
            return false;
        }

        $psalm = strpos($lookup, 'Psalm') !== false;
        $text = '';
        foreach($passage->find('p') as $verse){
            foreach($verse->find('sup') as $footnote){
                $footnote->innertext = '';
            }

            //Psalms keep their line layout
            $text .= $psalm ? $verse->outertext : $verse->plaintext;
        }

        return $text === '' ? false : wp_kses_post($output . $text);
    }

    public static function is_apocrypha($lookup){
        foreach(self::$apocryphal_books as $book){
            if(strpos($lookup, $book) !== false){
                return true; 
            }
        }

        return false; 
    }
}
