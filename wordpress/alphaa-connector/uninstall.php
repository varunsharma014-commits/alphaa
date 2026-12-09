<?php
/**
 * Runs when the plugin is deleted from WordPress: removes everything Agent Winnie Connector stored.
 * Pages and posts published through Agent Winnie stay (they are your content); only the plugin's
 * own settings, markers and saved earlier versions go.
 */

if (!defined('WP_UNINSTALL_PLUGIN')) exit;

function alphaa_uninstall_site() {
  global $wpdb;
  $options = array(
    'alphaa_key', 'alphaa_account', 'alphaa_schema', 'alphaa_schema_prev', 'alphaa_llms', 'alphaa_llms_prev',
    'alphaa_robots', 'alphaa_changes', 'alphaa_indexnow', 'alphaa_meta', 'alphaa_sitemap', 'alphaa_headers',
    'alphaa_tracking', 'alphaa_tracking_prev', 'alphaa_visits', 'alphaa_reset',
  );
  foreach ($options as $o) delete_option($o);
  delete_transient('alphaa_activated');

  delete_post_meta_by_key('_alphaa');
  delete_post_meta_by_key('_alphaa_schema');
  // Ad click saved on WooCommerce orders kept as posts (before High-Performance Order Storage).
  delete_post_meta_by_key('_alphaa_click');

  // phpcs:disable WordPress.DB.DirectDatabaseQuery -- one-off clean-up on uninstall; no API deletes meta by key prefix.
  // Earlier versions kept for Undo: _alphaa_prev_<change id>.
  $wpdb->query($wpdb->prepare("DELETE FROM {$wpdb->postmeta} WHERE meta_key LIKE %s", $wpdb->esc_like('_alphaa_prev_') . '%'));
  // Used-request and used-link markers.
  $wpdb->query($wpdb->prepare(
    "DELETE FROM {$wpdb->options} WHERE option_name LIKE %s OR option_name LIKE %s OR option_name LIKE %s OR option_name LIKE %s",
    $wpdb->esc_like('_transient_alphaa_sig_') . '%',
    $wpdb->esc_like('_transient_timeout_alphaa_sig_') . '%',
    $wpdb->esc_like('_transient_alphaa_code_') . '%',
    $wpdb->esc_like('_transient_timeout_alphaa_code_') . '%'
  ));
  // WooCommerce orders in High-Performance Order Storage (their own meta table).
  $hpos = $wpdb->prefix . 'wc_orders_meta';
  if ($wpdb->get_var($wpdb->prepare('SHOW TABLES LIKE %s', $wpdb->esc_like($hpos))) === $hpos) {
    $wpdb->delete($hpos, array('meta_key' => '_alphaa_click')); // phpcs:ignore WordPress.DB.SlowDBQuery
  }
  // phpcs:enable
}

if (is_multisite()) {
  foreach (get_sites(array('fields' => 'ids', 'number' => 0)) as $alphaa_blog_id) {
    switch_to_blog($alphaa_blog_id);
    alphaa_uninstall_site();
    restore_current_blog();
  }
} else {
  alphaa_uninstall_site();
}
