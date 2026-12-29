<?php 
if (!defined('ABSPATH')) wp_die('Cannot access this file directly.');
if (!current_user_can('manage_options')) wp_die('You are not allowed to edit the feasts.');

$path = dirname(__FILE__) . '/moveable_feasts.json';
$array = json_decode(file_get_contents($path), true);
$fields_to_edit = ['collect', 'introit', 'gradual'];

if (!empty($_POST)) {
    check_admin_referer('lutherald_save_feasts');
    $posted = wp_unslash($_POST);

    //Only existing weeks and the editable fields can change
    foreach ($array as $season => $weeks) {
        foreach ($weeks as $i => $week) {
            foreach ($fields_to_edit as $field) {
                if (!isset($posted[$season][$i][$field]) || !is_string($posted[$season][$i][$field])) {
                    continue;
                }
                $value = str_replace("\r\n", "\n", $posted[$season][$i][$field]);
                $current = isset($week[$field]) ? $week[$field] : '';
                if ($value !== str_replace("\r\n", "\n", $current)) {
                    $array[$season][$i][$field] = wp_kses_post($value);
                }
            }
        }
    }

    //Write to a temporary file first so a failed save can't truncate the data
    $json = wp_json_encode($array, JSON_PRETTY_PRINT | JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE);
    $temporary = $path . '.tmp';
    if ($json && file_put_contents($temporary, $json) === strlen($json) && rename($temporary, $path)) {
        echo '<div class="notice notice-success"><p>Saved.</p></div>';
    } else {
        echo '<div class="notice notice-error"><p>Could not save. Check that the plugin folder is writable.</p></div>';
    }
}

$season_names = array_keys($array);
$season_select_field = new \Field('seasons', 'Season', $season_names[0]);
$season_select_field->draw_dropdown(array_combine($season_names, $season_names));
?> 

<form method="post">
    <?php 
        wp_nonce_field('lutherald_save_feasts');
        foreach ($array as $season_name => $weeks) {
            echo '<div class="season_section" id="' . esc_attr($season_name) . '">';
            echo '<h2>' . esc_html($season_name) . '</h2>';
            foreach ($weeks as $i => $week) {
                echo '<div class="week">';
                echo '<h3>' . esc_html($week['display']) . '</h3>';
                echo '<table class="form-table"><tbody>';

                foreach ($fields_to_edit as $field_name) {
                    $value = isset($week[$field_name]) ? $week[$field_name] : '';
                    $name = $season_name . "[$i][$field_name]";
                    echo '<tr><th>' . esc_html($field_name) . '</th><td>';
                    echo '<textarea class="widefat" rows="3" name="' . esc_attr($name) . '">' . esc_textarea($value) . '</textarea>';
                    echo '</td></tr>';
                }
                echo '</tbody></table>';
                echo '</div>';
            }
            echo '</div>';
        }
        submit_button();
    ?>
</form>

<script>
    jQuery(function($){
        var select = $('select[name="seasons"]');
        function show(){
            $('.season_section').hide();
            $('#' + select.val()).show();
        }
        select.on('change', show);
        show();
    });
</script>
