<?php
/**
 * Runs when the plugin is deleted from WordPress: removes everything Agent Winnie Connector stored.
 * Pages and posts published through Agent Winnie stay (they are your content); only the plugin's
 * own settings, markers and saved earlier versions go.
 */

if (!defined('WP_UNINSTALL_PLUGIN')) exit;

function agent_winnie_uninstall_site() {
  global $wpdb;
  $options = array(
    'agent_winnie_key', 'agent_winnie_account', 'agent_winnie_schema', 'agent_winnie_schema_prev', 'agent_winnie_llms', 'agent_winnie_llms_prev',
    'agent_winnie_robots', 'agent_winnie_changes', 'agent_winnie_indexnow', 'agent_winnie_meta', 'agent_winnie_sitemap', 'agent_winnie_headers',
    'agent_winnie_tracking', 'agent_winnie_tracking_prev', 'agent_winnie_visits', 'agent_winnie_leads', 'agent_winnie_reset',
  );
  foreach ($options as $o) delete_option($o);
  delete_transient('agent_winnie_activated');

  delete_post_meta_by_key('_agent_winnie');
  delete_post_meta_by_key('_agent_winnie_schema');
  // Ad click saved on WooCommerce orders kept as posts (before High-Performance Order Storage).
  delete_post_meta_by_key('_agent_winnie_click');

  // phpcs:disable WordPress.DB.DirectDatabaseQuery -- one-off clean-up on uninstall; no API deletes meta by key prefix.
  // Earlier versions kept for Undo: _agent_winnie_prev_<change id>.
  $wpdb->query($wpdb->prepare("DELETE FROM {$wpdb->postmeta} WHERE meta_key LIKE %s", $wpdb->esc_like('_agent_winnie_prev_') . '%'));
  // Used-request and used-link markers.
  $wpdb->query($wpdb->prepare(
    "DELETE FROM {$wpdb->options} WHERE option_name LIKE %s OR option_name LIKE %s OR option_name LIKE %s OR option_name LIKE %s",
    $wpdb->esc_like('_transient_agent_winnie_sig_') . '%',
    $wpdb->esc_like('_transient_timeout_agent_winnie_sig_') . '%',
    $wpdb->esc_like('_transient_agent_winnie_code_') . '%',
    $wpdb->esc_like('_transient_timeout_agent_winnie_code_') . '%'
  ));
  // WooCommerce orders in High-Performance Order Storage (their own meta table).
  $hpos = $wpdb->prefix . 'wc_orders_meta';
  if ($wpdb->get_var($wpdb->prepare('SHOW TABLES LIKE %s', $wpdb->esc_like($hpos))) === $hpos) {
    $wpdb->delete($hpos, array('meta_key' => '_agent_winnie_click')); // phpcs:ignore WordPress.DB.SlowDBQuery
  }
  // phpcs:enable
}

if (is_multisite()) {
  foreach (get_sites(array('fields' => 'ids', 'number' => 0)) as $agent_winnie_blog_id) {
    switch_to_blog($agent_winnie_blog_id);
    agent_winnie_uninstall_site();
    restore_current_blog();
  }
} else {
  agent_winnie_uninstall_site();
}
