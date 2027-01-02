<?php
/**
 * Plugin Name:       Agent Winnie Connector
 * Plugin URI:        https://agentwinnie.ai/integrations/wordpress
 * Description:       Lets your Agent Winnie agent publish the pages, structured data and llms.txt you approve — and undo them in one tap. Visitor counting and lead tracking are optional and off until you turn them on.
 * Version:           1.9.1
 * Requires at least: 5.7
 * Requires PHP:      7.4
 * Author:            Agent Winnie
 * Author URI:        https://agentwinnie.ai
 * License:           GPL-2.0-or-later
 * License URI:       https://www.gnu.org/licenses/gpl-2.0.html
 * Text Domain:       agent-winnie-connector
 */

if (!defined('ABSPATH')) exit;

define('AGENT_WINNIE_VERSION', '1.9.1');
if (!defined('AGENT_WINNIE_API')) define('AGENT_WINNIE_API', 'https://agentwinnie.ai');

/* ─── Helpers ─────────────────────────────────────────────────────────── */

function agent_winnie_key() { return (string) get_option('agent_winnie_key', ''); }
function agent_winnie_site_id() { $k = agent_winnie_key(); $p = strpos($k, '.'); return $p ? substr($k, 0, $p) : ''; }
function agent_winnie_home_path() { $p = wp_parse_url(home_url('/'), PHP_URL_PATH); return $p ? rtrim($p, '/') : ''; }
function agent_winnie_request_path() {
  $p = wp_parse_url(isset($_SERVER['REQUEST_URI']) ? esc_url_raw(wp_unslash($_SERVER['REQUEST_URI'])) : '/', PHP_URL_PATH);
  $home = agent_winnie_home_path();
  if ($home && strpos($p, $home) === 0) $p = substr($p, strlen($home));
  return $p ? $p : '/';
}

/** Pages and posts Agent Winnie publishes belong to the site's first administrator (a signed request has no logged-in user). */
function agent_winnie_author_id() {
  $ids = get_users(array('role' => 'administrator', 'orderby' => 'ID', 'order' => 'ASC', 'number' => 1, 'fields' => 'ID'));
  return $ids ? intval($ids[0]) : 0;
}

/**
 * Visitor data is opt-in. Both switches are OFF until the site owner ticks them under
 * Settings → Agent Winnie; nothing about a visitor leaves the site, and no tracking script or
 * cookie is added, while they are off. Connecting the site does not turn either on.
 */
/** "Count visits from AI assistants". */
function agent_winnie_visits_on() { return get_option('agent_winnie_visits', '0') === '1'; }
/** "Track leads and ad clicks": Google Analytics 4, the Meta Pixel, lead events, the ad-click cookie and order attribution. */
function agent_winnie_leads_on() { return get_option('agent_winnie_leads', '0') === '1'; }
/** False only when the WP Consent API plugin is active and this visitor has not agreed to the category ("statistics" or "marketing"). */
function agent_winnie_has_consent($category) { return function_exists('wp_has_consent') ? (bool) wp_has_consent($category) : true; }
// Tells the WP Consent API this plugin follows it.
add_filter('wp_consent_api_registered_' . plugin_basename(__FILE__), '__return_true');

function agent_winnie_changes() { $c = get_option('agent_winnie_changes', array()); return is_array($c) ? $c : array(); }
function agent_winnie_log_change($op, $data) {
  $c = agent_winnie_changes();
  $id = $op . '-' . wp_generate_password(10, false, false);
  $c[$id] = array_merge(array('op' => $op, 'at' => time()), $data);
  if (count($c) > 200) $c = array_slice($c, -200, null, true);
  update_option('agent_winnie_changes', $c, false);
  return $id;
}

/* ─── Signed REST API (only Agent Winnie, holding your key, can call it) ────── */

function agent_winnie_verify(WP_REST_Request $req) {
  $key = agent_winnie_key();
  if (!$key) return new WP_Error('agent_winnie_not_connected', 'Agent Winnie is not connected on this site yet.', array('status' => 403));
  $ts = (string) $req->get_header('x-agent-winnie-timestamp');
  $nonce = (string) $req->get_header('x-agent-winnie-nonce');
  $sig = (string) $req->get_header('x-agent-winnie-signature-v2');
  if (!ctype_digit($ts) || !preg_match('/^[a-f0-9]{32}$/', $nonce) || $sig === '' || abs(time() - intval($ts)) > 300) return new WP_Error('agent_winnie_stale', 'Request expired.', array('status' => 401));
  // The signature covers the endpoint, the time, a one-time number and the body, so a signed
  // request is good for the endpoint it was made for and nothing else.
  $endpoint = preg_replace('#^/agent-winnie/v1/#', '', $req->get_route());
  $want = hash_hmac('sha256', implode("\n", array('v2', $ts, $nonce, $endpoint, $req->get_body())), $key);
  if (!hash_equals($want, $sig)) return new WP_Error('agent_winnie_sig', 'Bad signature.', array('status' => 401));
  // Replay guard, for every endpoint: a signature is good once inside its 5 minute window.
  // WordPress asks this callback twice for one request (once more for the Allow header), hence
  // the per-request memo.
  static $passed = array();
  if (isset($passed[$sig])) return true;
  $seen = 'agent_winnie_sig_' . substr(hash('sha256', $sig), 0, 40);
  if (get_transient($seen)) return new WP_Error('agent_winnie_replay', 'This request was already used.', array('status' => 401));
  set_transient($seen, 1, 660);
  $passed[$sig] = true;
  return true;
}

add_action('rest_api_init', function () {
  $routes = array(
    'status' => 'agent_winnie_rest_status',
    'page'   => 'agent_winnie_rest_page',
    'schema' => 'agent_winnie_rest_schema',
    'llms'   => 'agent_winnie_rest_llms',
    'robots' => 'agent_winnie_rest_robots',
    'undo'   => 'agent_winnie_rest_undo',
    'post'   => 'agent_winnie_rest_post',
    'meta'   => 'agent_winnie_rest_meta',
    'sitemap' => 'agent_winnie_rest_sitemap',
    'headers' => 'agent_winnie_rest_headers',
    'tracking' => 'agent_winnie_rest_tracking',
    'update' => 'agent_winnie_rest_update',
    'orders' => 'agent_winnie_rest_orders',
    'forget' => 'agent_winnie_rest_forget',
  );
  foreach ($routes as $route => $cb) {
    register_rest_route('agent-winnie/v1', '/' . $route, array(
      'methods' => 'POST',
      'callback' => $cb,
      'permission_callback' => 'agent_winnie_verify',
    ));
  }
});

function agent_winnie_rest_status() {
  return array(
    'ok' => true,
    'version' => AGENT_WINNIE_VERSION,
    'wp' => get_bloginfo('version'),
    'schema' => (bool) get_option('agent_winnie_schema'),
    'llms' => (bool) get_option('agent_winnie_llms'),
    'robots' => (bool) get_option('agent_winnie_robots'),
    'physicalRobots' => file_exists(ABSPATH . 'robots.txt'),
    'physicalLlms' => file_exists(ABSPATH . 'llms.txt'),
    'searchVisible' => (bool) get_option('blog_public'),
    'indexnow' => (string) get_option('agent_winnie_indexnow', ''),
    'seoPlugin' => agent_winnie_seo_plugin(),
    'sitemap' => agent_winnie_sitemap_url(),
    'woo' => class_exists('WooCommerce'),
    // The owner's two opt-in switches (Settings → Agent Winnie). Agent Winnie cannot change them.
    'visitsOn' => agent_winnie_visits_on(),
    'leadsOn' => agent_winnie_leads_on(),
  );
}

// The owner reset the connection key in Agent Winnie (1.8.1): this site stops trusting the key it holds,
// and Settings → Agent Winnie asks to connect again. Everything already published stays as it is.
function agent_winnie_rest_forget() {
  agent_winnie_drop_key();
  return array('ok' => true);
}
function agent_winnie_drop_key() {
  delete_option('agent_winnie_key');
  delete_option('agent_winnie_account');
  update_option('agent_winnie_reset', 1, false);
}

function agent_winnie_seo_plugin() {
  if (defined('WPSEO_VERSION')) return 'yoast';
  if (defined('RANK_MATH_VERSION')) return 'rankmath';
  if (defined('AIOSEO_VERSION')) return 'aioseo';
  return '';
}

function agent_winnie_sitemap_url() {
  $seo = agent_winnie_seo_plugin();
  if ($seo === 'yoast' || $seo === 'rankmath') return home_url('/sitemap_index.xml');
  if ($seo === 'aioseo') return home_url('/sitemap.xml');
  // WordPress's own sitemap, when it is on (core asks its "wp_sitemaps_enabled" filter itself).
  if (function_exists('get_sitemap_url') && function_exists('wp_sitemaps_get_server')) {
    $server = wp_sitemaps_get_server();
    if ($server && $server->sitemaps_enabled()) return (string) get_sitemap_url('index');
  }
  return '';
}

/** Post id for a URL on this site; 0 for a front page that lists posts. */
function agent_winnie_resolve_url($url) {
  $path = wp_parse_url($url, PHP_URL_PATH);
  $home = agent_winnie_home_path();
  if ($home && strpos((string) $path, $home) === 0) $path = substr($path, strlen($home));
  if (!$path || $path === '/') return get_option('show_on_front') === 'page' ? intval(get_option('page_on_front')) : 0;
  return intval(url_to_postid($url));
}

function agent_winnie_rest_page(WP_REST_Request $req) {
  $p = $req->get_json_params();
  $title = isset($p['title']) ? sanitize_text_field($p['title']) : '';
  $html = isset($p['html']) ? wp_kses_post($p['html']) : '';
  if (!$title || !$html) return new WP_Error('agent_winnie_bad', 'Missing title or content.', array('status' => 400));
  $post_id = wp_insert_post(wp_slash(array(
    'post_type' => 'page',
    'post_status' => 'publish',
    'post_author' => agent_winnie_author_id(),
    'post_title' => $title,
    'post_content' => $html,
    'post_name' => isset($p['slug']) ? sanitize_title($p['slug']) : sanitize_title($title),
  )), true);
  if (is_wp_error($post_id)) return $post_id;
  update_post_meta($post_id, '_agent_winnie', 1);
  if (!empty($p['jsonld']) && is_array($p['jsonld'])) update_post_meta($post_id, '_agent_winnie_schema', wp_slash(wp_json_encode($p['jsonld'])));
  $id = agent_winnie_log_change('page', array('post_id' => $post_id));
  return array('ok' => true, 'id' => $id, 'url' => get_permalink($post_id));
}

function agent_winnie_rest_post(WP_REST_Request $req) {
  $p = $req->get_json_params();
  $title = isset($p['title']) ? sanitize_text_field($p['title']) : '';
  $html = isset($p['html']) ? wp_kses_post($p['html']) : '';
  if (!$title || !$html) return new WP_Error('agent_winnie_bad', 'Missing title or content.', array('status' => 400));
  $post_id = wp_insert_post(wp_slash(array(
    'post_type' => 'post',
    'post_status' => 'publish',
    'post_author' => agent_winnie_author_id(),
    'post_title' => $title,
    'post_content' => $html,
    'post_excerpt' => isset($p['excerpt']) ? sanitize_text_field($p['excerpt']) : '',
  )), true);
  if (is_wp_error($post_id)) return $post_id;
  update_post_meta($post_id, '_agent_winnie', 1);
  if (!empty($p['jsonld']) && is_array($p['jsonld'])) update_post_meta($post_id, '_agent_winnie_schema', wp_slash(wp_json_encode($p['jsonld'])));
  // Featured image, fetched from Agent Winnie's signed URL into the media library.
  if (!empty($p['image']['url'])) {
    require_once ABSPATH . 'wp-admin/includes/media.php';
    require_once ABSPATH . 'wp-admin/includes/file.php';
    require_once ABSPATH . 'wp-admin/includes/image.php';
    $att = media_sideload_image(esc_url_raw($p['image']['url']), $post_id, isset($p['image']['alt']) ? sanitize_text_field($p['image']['alt']) : $title, 'id');
    if (!is_wp_error($att)) {
      set_post_thumbnail($post_id, $att);
      update_post_meta($att, '_wp_attachment_image_alt', wp_slash(isset($p['image']['alt']) ? sanitize_text_field($p['image']['alt']) : $title));
    }
  }
  $id = agent_winnie_log_change('post', array('post_id' => $post_id));
  return array('ok' => true, 'id' => $id, 'url' => get_permalink($post_id));
}

// Refresh a post or page that already exists (same URL): new title, content and excerpt.
// What was there before is kept in post meta so Undo can put it back; WordPress also keeps its own revision.
function agent_winnie_rest_update(WP_REST_Request $req) {
  $p = $req->get_json_params();
  $url = isset($p['url']) ? esc_url_raw($p['url']) : '';
  $title = isset($p['title']) ? sanitize_text_field($p['title']) : '';
  $html = isset($p['html']) ? wp_kses_post($p['html']) : '';
  if (!$url || !$title || !$html) return new WP_Error('agent_winnie_bad', 'Missing address, title or content.', array('status' => 400));
  $pid = agent_winnie_resolve_url($url);
  $post = $pid ? get_post($pid) : null;
  if (!$post || !in_array($post->post_type, array('post', 'page'), true) || $post->post_status !== 'publish') return new WP_Error('agent_winnie_unknown', 'There is no published post or page at that address.', array('status' => 404));
  $prev = array(
    'post_id' => $pid,
    'title' => $post->post_title,
    'content' => $post->post_content,
    'excerpt' => $post->post_excerpt,
    'schema' => get_post_meta($pid, '_agent_winnie_schema', true),
  );
  $data = array('ID' => $pid, 'post_title' => $title, 'post_content' => $html);
  if (isset($p['excerpt']) && $p['excerpt'] !== '') $data['post_excerpt'] = sanitize_text_field($p['excerpt']);
  $r = wp_update_post(wp_slash($data), true);
  if (is_wp_error($r)) return $r;
  // Structured data only on pages Agent Winnie published (others keep whatever their theme / SEO plugin adds).
  if (get_post_meta($pid, '_agent_winnie', true) && !empty($p['jsonld']) && is_array($p['jsonld'])) update_post_meta($pid, '_agent_winnie_schema', wp_slash(wp_json_encode($p['jsonld'])));
  $id = agent_winnie_log_change('update', array('post_id' => $pid));
  update_post_meta($pid, '_agent_winnie_prev_' . $id, wp_slash($prev));
  return array('ok' => true, 'id' => $id, 'url' => get_permalink($pid));
}

// Page title + meta description. Written where the site's SEO plugin reads
// them (Yoast / Rank Math), otherwise served by this plugin.
function agent_winnie_rest_meta(WP_REST_Request $req) {
  $p = $req->get_json_params();
  $url = isset($p['url']) ? esc_url_raw($p['url']) : home_url('/');
  $title = isset($p['title']) ? sanitize_text_field($p['title']) : '';
  $desc = isset($p['description']) ? sanitize_text_field($p['description']) : '';
  if (!$title && !$desc) return new WP_Error('agent_winnie_bad', 'Nothing to change.', array('status' => 400));
  $pid = agent_winnie_resolve_url($url);
  $seo = agent_winnie_seo_plugin();
  $prev = array();
  if ($pid && ($seo === 'yoast' || $seo === 'rankmath')) {
    $tk = $seo === 'yoast' ? '_yoast_wpseo_title' : 'rank_math_title';
    $dk = $seo === 'yoast' ? '_yoast_wpseo_metadesc' : 'rank_math_description';
    $prev = array('store' => 'postmeta', 'post_id' => $pid, 'tk' => $tk, 'dk' => $dk, 'title' => get_post_meta($pid, $tk, true), 'desc' => get_post_meta($pid, $dk, true));
    if ($title) update_post_meta($pid, $tk, wp_slash($title));
    if ($desc) update_post_meta($pid, $dk, wp_slash($desc));
  } else {
    $key = $pid ? 'p' . $pid : 'home';
    $all = get_option('agent_winnie_meta', array());
    if (!is_array($all)) $all = array();
    $prev = array('store' => 'option', 'key' => $key, 'value' => isset($all[$key]) ? $all[$key] : null);
    $all[$key] = array('title' => $title, 'description' => $desc);
    update_option('agent_winnie_meta', $all, true);
  }
  $id = agent_winnie_log_change('meta', array('prev' => $prev));
  return array('ok' => true, 'id' => $id, 'url' => $pid ? get_permalink($pid) : home_url('/'), 'via' => $seo ? $seo : 'agent-winnie');
}

function agent_winnie_rest_sitemap() {
  update_option('agent_winnie_sitemap', 1, false);
  $id = agent_winnie_log_change('sitemap', array());
  return array('ok' => true, 'id' => $id, 'url' => agent_winnie_sitemap_url() ? agent_winnie_sitemap_url() : get_sitemap_url('index'));
}

function agent_winnie_rest_headers() {
  update_option('agent_winnie_headers', 1, false);
  $id = agent_winnie_log_change('headers', array());
  return array('ok' => true, 'id' => $id, 'url' => home_url('/'));
}

// Google Analytics 4 + Meta Pixel IDs set up through Agent Winnie (Growth plan). Empty IDs turn it off.
// The IDs are only stored here: nothing is loaded on the site unless the owner has ticked
// "Track leads and ad clicks" under Settings → Agent Winnie. The answer says whether it is on.
function agent_winnie_rest_tracking(WP_REST_Request $req) {
  $p = $req->get_json_params();
  $ga4 = isset($p['ga4']) ? strtoupper(trim((string) $p['ga4'])) : '';
  $pixel = isset($p['pixel']) ? preg_replace('/\s+/', '', (string) $p['pixel']) : '';
  if ($ga4 !== '' && !preg_match('/^G-[A-Z0-9]{4,15}$/', $ga4)) return new WP_Error('agent_winnie_bad', 'That Google Analytics ID doesn\'t look right.', array('status' => 400));
  if ($pixel !== '' && !preg_match('/^\d{10,20}$/', $pixel)) return new WP_Error('agent_winnie_bad', 'That Meta Pixel ID doesn\'t look right.', array('status' => 400));
  update_option('agent_winnie_tracking_prev', get_option('agent_winnie_tracking', array()), false);
  update_option('agent_winnie_tracking', array('ga4' => $ga4, 'pixel' => $pixel, 'events' => !empty($p['events'])), true);
  $id = agent_winnie_log_change('tracking', array());
  return array('ok' => true, 'id' => $id, 'url' => home_url('/'), 'leadsOn' => agent_winnie_leads_on());
}

function agent_winnie_rest_schema(WP_REST_Request $req) {
  $p = $req->get_json_params();
  if (empty($p['blocks']) || !is_array($p['blocks'])) return new WP_Error('agent_winnie_bad', 'No structured data sent.', array('status' => 400));
  update_option('agent_winnie_schema_prev', get_option('agent_winnie_schema', ''), false);
  update_option('agent_winnie_schema', wp_json_encode($p['blocks']), true);
  $id = agent_winnie_log_change('schema', array());
  return array('ok' => true, 'id' => $id, 'url' => home_url('/'));
}

function agent_winnie_rest_llms(WP_REST_Request $req) {
  $p = $req->get_json_params();
  $text = isset($p['text']) ? (string) $p['text'] : '';
  if (!$text) return new WP_Error('agent_winnie_bad', 'Empty llms.txt.', array('status' => 400));
  update_option('agent_winnie_llms_prev', get_option('agent_winnie_llms', ''), false);
  update_option('agent_winnie_llms', wp_strip_all_tags($text, false), false);
  $id = agent_winnie_log_change('llms', array());
  return array('ok' => true, 'id' => $id, 'url' => home_url('/llms.txt'), 'shadowed' => file_exists(ABSPATH . 'llms.txt'));
}

function agent_winnie_rest_robots() {
  update_option('agent_winnie_robots', 1, false);
  $id = agent_winnie_log_change('robots', array());
  return array('ok' => true, 'id' => $id, 'url' => home_url('/robots.txt'), 'shadowed' => file_exists(ABSPATH . 'robots.txt'));
}

function agent_winnie_rest_undo(WP_REST_Request $req) {
  $p = $req->get_json_params();
  $c = agent_winnie_changes();
  $id = isset($p['id']) ? (string) $p['id'] : '';
  if (!$id || !isset($c[$id])) return new WP_Error('agent_winnie_unknown', 'Nothing to undo with that id.', array('status' => 404));
  $ch = $c[$id];
  switch ($ch['op']) {
    case 'page':   wp_trash_post(intval($ch['post_id'])); break; // Trash, not delete — restorable from WordPress.
    case 'schema': update_option('agent_winnie_schema', get_option('agent_winnie_schema_prev', ''), true); break;
    case 'llms':   update_option('agent_winnie_llms', get_option('agent_winnie_llms_prev', ''), false); break;
    case 'robots': update_option('agent_winnie_robots', 0, false); break;
    case 'post':   wp_trash_post(intval($ch['post_id'])); break;
    case 'sitemap': update_option('agent_winnie_sitemap', 0, false); break;
    case 'headers': update_option('agent_winnie_headers', 0, false); break;
    case 'tracking': update_option('agent_winnie_tracking', get_option('agent_winnie_tracking_prev', array()), true); break;
    case 'update':
      $pid = intval($ch['post_id']);
      $pv = get_post_meta($pid, '_agent_winnie_prev_' . $id, true);
      if (!is_array($pv)) return new WP_Error('agent_winnie_unknown', 'The earlier version is no longer stored on this site. WordPress keeps it under Revisions on that post.', array('status' => 404));
      $r = wp_update_post(wp_slash(array('ID' => $pid, 'post_title' => $pv['title'], 'post_content' => $pv['content'], 'post_excerpt' => $pv['excerpt'])), true);
      if (is_wp_error($r)) return $r;
      if (isset($pv['schema']) && $pv['schema'] !== '') update_post_meta($pid, '_agent_winnie_schema', wp_slash($pv['schema']));
      delete_post_meta($pid, '_agent_winnie_prev_' . $id);
      break;
    case 'meta':
      $pv = isset($ch['prev']) ? $ch['prev'] : array();
      if (isset($pv['store']) && $pv['store'] === 'postmeta') {
        update_post_meta(intval($pv['post_id']), $pv['tk'], wp_slash($pv['title']));
        update_post_meta(intval($pv['post_id']), $pv['dk'], wp_slash($pv['desc']));
      } elseif (isset($pv['store']) && $pv['store'] === 'option') {
        $all = get_option('agent_winnie_meta', array());
        if ($pv['value'] === null) unset($all[$pv['key']]); else $all[$pv['key']] = $pv['value'];
        update_option('agent_winnie_meta', $all, true);
      }
      break;
  }
  unset($c[$id]);
  update_option('agent_winnie_changes', $c, false);
  return array('ok' => true);
}

/* ─── WooCommerce orders for ad ROAS (1.6.0) ──────────────────────────── */

// The ad click a visitor arrived with (cookie agent_winnie_clk, set by the tracking script; never for
// Global Privacy Control browsers), cleaned to ids and UTM words only.
function agent_winnie_click_cookie() {
  if (empty($_COOKIE['agent_winnie_clk']) || !agent_winnie_leads_on() || !agent_winnie_has_consent('marketing')) return null;
  // JSON: decoded first, then every value is checked against a pattern or sanitized below.
  $raw = json_decode(wp_unslash((string) $_COOKIE['agent_winnie_clk']), true); // phpcs:ignore WordPress.Security.ValidatedSanitizedInput.InputNotSanitized
  if (!is_array($raw)) return null;
  $out = array();
  foreach (array('g', 'b', 'w', 'f', 'fbc') as $k) {
    if (isset($raw[$k]) && is_string($raw[$k]) && preg_match('/^[A-Za-z0-9._\-]{6,300}$/', $raw[$k])) $out[$k] = $raw[$k];
  }
  foreach (array('s', 'm', 'c') as $k) {
    if (isset($raw[$k]) && is_string($raw[$k])) $out[$k] = substr(sanitize_text_field($raw[$k]), 0, 200);
  }
  if (isset($raw['t']) && is_numeric($raw['t'])) $out['t'] = (int) $raw['t'];
  $fbc = isset($_COOKIE['_fbc']) ? sanitize_text_field(wp_unslash($_COOKIE['_fbc'])) : '';
  if ($fbc !== '' && preg_match('/^fb\.\d\.\d{10,16}\.[A-Za-z0-9._\-]{6,300}$/', $fbc)) $out['fbc'] = $fbc;
  return count($out) ? $out : null;
}
function agent_winnie_save_order_click($order) {
  if (!is_object($order) || !method_exists($order, 'update_meta_data')) return;
  $c = agent_winnie_click_cookie();
  if ($c) $order->update_meta_data('_agent_winnie_click', wp_json_encode($c));
}
add_action('woocommerce_checkout_create_order', 'agent_winnie_save_order_click', 10, 1);
add_action('woocommerce_store_api_checkout_update_order_meta', 'agent_winnie_save_order_click', 10, 1);

// Paid orders from the last N days (max 90): total minus refunds, currency, date and the ad click /
// UTM it came from. Only attributed orders are listed; the rest are a count and a sum. No names,
// emails, addresses or products ever leave the site.
function agent_winnie_rest_orders(WP_REST_Request $req) {
  if (!class_exists('WooCommerce') || !function_exists('wc_get_orders')) return array('ok' => true, 'woo' => false);
  // Order figures are part of lead and ad tracking: nothing is reported unless the owner turned it on.
  if (!agent_winnie_leads_on()) return array('ok' => true, 'woo' => true, 'leadsOn' => false, 'currency' => get_woocommerce_currency(), 'all' => array('count' => 0, 'total' => 0), 'orders' => array());
  $p = $req->get_json_params();
  $days = isset($p['days']) ? max(1, min(90, intval($p['days']))) : 31;
  $orders = wc_get_orders(array(
    'status' => array('wc-processing', 'wc-completed'),
    'date_created' => '>' . (time() - $days * DAY_IN_SECONDS),
    'limit' => 1000,
    'type' => 'shop_order',
  ));
  $all = array('count' => 0, 'total' => 0.0);
  $list = array();
  foreach ($orders as $o) {
    if (!is_object($o) || !method_exists($o, 'get_total')) continue;
    $total = (float) $o->get_total() - (float) $o->get_total_refunded();
    if ($total <= 0) continue;
    $all['count']++;
    $all['total'] += $total;
    $click = json_decode((string) $o->get_meta('_agent_winnie_click'), true);
    if (!is_array($click)) $click = array();
    // WooCommerce's own order attribution (8.5+) when our cookie wasn't there.
    if (!isset($click['m'])) {
      $src = (string) $o->get_meta('_wc_order_attribution_utm_source');
      $med = (string) $o->get_meta('_wc_order_attribution_utm_medium');
      $cmp = (string) $o->get_meta('_wc_order_attribution_utm_campaign');
      if ($med !== '') { $click['s'] = substr(sanitize_text_field($src), 0, 200); $click['m'] = substr(sanitize_text_field($med), 0, 200); if ($cmp !== '') $click['c'] = substr(sanitize_text_field($cmp), 0, 200); }
    }
    if (!count($click)) continue;
    $created = $o->get_date_created();
    $list[] = array(
      'id' => (string) $o->get_id(),
      'at' => $created ? $created->date('c') : '',
      'total' => round($total, 2),
      'currency' => (string) $o->get_currency(),
      'click' => $click,
    );
  }
  $all['total'] = round($all['total'], 2);
  return array('ok' => true, 'woo' => true, 'currency' => get_woocommerce_currency(), 'all' => $all, 'orders' => $list);
}

/* ─── What visitors and crawlers see ─────────────────────────────────── */

// Structured data in <head>: site-wide blocks plus any page-specific FAQ.
add_action('wp_head', function () {
  $out = array();
  $site = json_decode((string) get_option('agent_winnie_schema', ''), true);
  if (is_array($site)) $out = $site;
  if (is_singular()) {
    $page = json_decode((string) get_post_meta(get_the_ID(), '_agent_winnie_schema', true), true);
    if (is_array($page)) $out = array_merge($out, $page);
  }
  foreach ($out as $block) {
    if (!is_array($block)) continue;
    // JSON_HEX_TAG / JSON_HEX_AMP: a "</script>" inside a value can never close the block.
    echo "\n<script type=\"application/ld+json\">" . wp_json_encode($block, JSON_UNESCAPED_UNICODE | JSON_HEX_TAG | JSON_HEX_AMP) . "</script>\n"; // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped
  }
}, 5);

// Google Analytics 4 / Meta Pixel, when set up through Agent Winnie.
// The same ID loaded some other way can't be seen from here, so Agent Winnie checks the live HTML first.
// Lead events: phone taps, email taps and form sends. The Pixel is skipped when the visitor's
// browser sends Global Privacy Control.
// Consent: with the WP Consent API plugin active, Google Analytics, lead events and the visitor count
// wait for "statistics"; the Meta Pixel, the ad-click cookie and passing a lead to Meta wait for
// "marketing". Nothing is requested from Google, Meta or Agent Winnie before that, and it stops
// again when the visitor withdraws consent. Checked in the browser, so cached pages are right too.
// Everything is registered and enqueued (no script tags are echoed); each tag carries
// data-agent-winnie-tracking so Agent Winnie can tell its own tags from ones the site already had.
function agent_winnie_inline_handle($handle, $js, $footer = false) {
  $deps = wp_script_is('wp-consent-api', 'registered') ? array('wp-consent-api') : array();
  if (!wp_script_is('agent-winnie-consent', 'registered')) {
    wp_register_script('agent-winnie-consent', false, $deps, AGENT_WINNIE_VERSION, false);
    wp_add_inline_script('agent-winnie-consent', agent_winnie_consent_js());
  }
  wp_register_script($handle, false, array('agent-winnie-consent'), AGENT_WINNIE_VERSION, $footer);
  wp_enqueue_script($handle);
  wp_add_inline_script($handle, $js);
}
/**
 * window.agentWinnieConsent: has(category) = may this run now; when(category, fn) = run fn once, now
 * or as soon as the visitor agrees; change(fn) = call fn whenever the visitor's choice changes.
 * Without the WP Consent API plugin there is nothing to ask, so has() is true.
 */
function agent_winnie_consent_js() {
  return "window.agentWinnieConsent=(function(on){var has=function(k){if(!on)return true;if(typeof window.wp_has_consent!=='function')return false;if(window.waitfor_consent_hook&&typeof window.wp_consent_type==='undefined')return false;return window.wp_has_consent(k)===true;};"
    . "var fns=[],go=function(){setTimeout(function(){for(var i=0;i<fns.length;i++)fns[i]();},0);};if(on){document.addEventListener('wp_listen_for_consent_change',go);document.addEventListener('wp_consent_type_defined',go);document.addEventListener('DOMContentLoaded',go);window.addEventListener('load',go);}"
    . "return{has:has,change:function(f){fns.push(f);},when:function(k,f){var done=false,t=function(){if(!done&&has(k)){done=true;f();}};t();if(!done)fns.push(t);}};})(" . wp_json_encode(function_exists('wp_has_consent')) . ");";
}
add_action('wp_enqueue_scripts', function () {
  // Opt-in: nothing below is added to the site unless the owner ticked "Track leads and ad clicks".
  if (!agent_winnie_leads_on()) return;
  $t = get_option('agent_winnie_tracking', array());
  if (!is_array($t)) return;
  $ga4 = isset($t['ga4']) ? (string) $t['ga4'] : '';
  $pixel = isset($t['pixel']) ? (string) $t['pixel'] : '';
  $events = !empty($t['events']);
  if ($ga4 === '' && $pixel === '' && !$events) return;
  if ($ga4 !== '') {
    // Google's loader is added by this script, once the visitor's consent allows it.
    agent_winnie_inline_handle('agent-winnie-ga4', "(function(id,w){w.when('statistics',function(){window.dataLayer=window.dataLayer||[];window.gtag=window.gtag||function(){window.dataLayer.push(arguments);};var s=document.createElement('script');s.async=true;s.src='https://www.googletagmanager.com/gtag/js?id='+encodeURIComponent(id);document.head.appendChild(s);window.gtag('js',new Date());window.gtag('config',id);});w.change(function(){window['ga-disable-'+id]=!w.has('statistics');});})(" . wp_json_encode($ga4) . ",window.agentWinnieConsent);");
  }
  if ($pixel !== '') {
    $js = "if(navigator.globalPrivacyControl!==true)(function(w){w.when('marketing',function(){!function(f,b,e,v,n,t,s){if(f.fbq)return;n=f.fbq=function(){n.callMethod?n.callMethod.apply(n,arguments):n.queue.push(arguments)};if(!f._fbq)f._fbq=n;n.push=n;n.loaded=!0;n.version='2.0';n.queue=[];t=b.createElement(e);t.async=!0;t.src=v;s=b.getElementsByTagName(e)[0];s.parentNode.insertBefore(t,s)}(window,document,'script','https://connect.facebook.net/en_US/fbevents.js');fbq('init'," . wp_json_encode($pixel) . ");fbq('track','PageView');w.change(function(){fbq('consent',w.has('marketing')?'grant':'revoke');});});})(window.agentWinnieConsent);";
    agent_winnie_inline_handle('agent-winnie-pixel', $js);
  }
  // Lead events (and the ?agent_winnie_test= self-test, under its own event names so it never counts as a lead). Each also sends Agent Winnie a beacon with the kind of
  // event and an event id, so the agent can see tracking works and Meta can dedupe a server copy.
  // Events go through whatever Google tag / Pixel the page has, including ones loaded by Tag Manager.
  $cfg = array('id' => agent_winnie_site_id(), 'api' => AGENT_WINNIE_API . '/api/tag/event', 'events' => $events);
  $js = "(function(c,w){var gpc=navigator.globalPrivacyControl===true;window.dataLayer=window.dataLayer||[];if(!window.gtag)window.gtag=function(){window.dataLayer.push(arguments);};"
    // Remembers the ad click a visitor arrived with (same code as CLICK_CAPTURE_JS in Agent Winnie's lib/roas/rules.ts). Nothing for GPC browsers or
    // without marketing consent (WP Consent API); withdrawing that consent deletes the cookie.
    . "var clk=function(){return null;};if(!gpc)w.when('marketing',function(){var read=(function(){var now=Date.now(),q=location.search,c=null;var g=function(n){var m=q.match(new RegExp('[?&]'+n+'=([^&#]{1,300})'));try{return m?decodeURIComponent(m[1]):'';}catch(e){return '';}};var n={g:g('gclid'),b:g('gbraid'),w:g('wbraid'),f:g('fbclid'),s:g('utm_source'),m:g('utm_medium'),c:g('utm_campaign')};try{var raw=(document.cookie.match(/(?:^|; )agent_winnie_clk=([^;]*)/)||[])[1];c=raw?JSON.parse(decodeURIComponent(raw)):null;}catch(e){c=null;}if(n.g||n.b||n.w||n.f||n.m){c={t:now};for(var k in n)if(n[k])c[k]=String(n[k]).slice(0,300);try{document.cookie='agent_winnie_clk='+encodeURIComponent(JSON.stringify(c))+'; max-age=7776000; path=/; SameSite=Lax'+(location.protocol==='https:'?'; Secure':'');}catch(e){}}if(c&&(!c.t||now-c.t>7776000000))c=null;return function(){var o=c?JSON.parse(JSON.stringify(c)):null;var f=(document.cookie.match(/(?:^|; )_fbc=([^;]{1,300})/)||[])[1];if(f){o=o||{};o.fbc=f;}return o;};})();clk=function(){return w.has('marketing')?read():null;};w.change(function(){if(!w.has('marketing'))document.cookie='agent_winnie_clk=; max-age=0; path=/';});});"
    . "var beacon=function(k,eid,tok){if(!c.id||!w.has('statistics'))return;try{var b=JSON.stringify({id:c.id,k:k,eid:eid,u:location.origin+location.pathname,gpc:gpc||!w.has('marketing')?1:0,t:tok||undefined,c:k==='test'?undefined:(clk()||undefined)});if(navigator.sendBeacon)navigator.sendBeacon(c.api,b);else fetch(c.api,{method:'POST',body:b,keepalive:true,mode:'no-cors'});}catch(e){}};"
    . "var send=function(m){var eid='a'+Date.now().toString(36)+Math.random().toString(36).slice(2,8);var lead=m==='form'||m==='hubspot'||m==='typeform'||m==='calendly';if(w.has('statistics'))try{window.gtag('event','generate_lead',{method:m});}catch(e){}try{if(window.fbq&&!gpc&&w.has('marketing'))fbq('track',lead?'Lead':'Contact',{method:m},{eventID:eid});}catch(e){}beacon(m,eid);};"
    . "var tok=(location.search.match(/[?&]agent_winnie_test=([A-Za-z0-9._-]{8,80})/)||[])[1];if(tok)w.when('statistics',function(){setTimeout(function(){var eid='a'+Date.now().toString(36)+Math.random().toString(36).slice(2,8);try{window.gtag('event','winnie_test',{debug_mode:true});}catch(e){}try{if(window.fbq&&!gpc&&w.has('marketing'))fbq('trackCustom','WinnieTest',{},{eventID:eid});}catch(e){}beacon('test',eid,tok);},2500);});"
    . "if(!c.events)return;"
    . "document.addEventListener('click',function(e){var a=e.target&&e.target.closest?e.target.closest('a[href]'):null;if(!a)return;var h=(a.getAttribute('href')||'').toLowerCase();if(h.indexOf('tel:')===0)send('phone');else if(h.indexOf('mailto:')===0)send('email');},true);"
    . "document.addEventListener('submit',function(e){var f=e.target;if(f&&f.querySelector&&f.querySelector('input[type=email],input[type=tel],textarea'))send('form');},true);"
    . "window.addEventListener('message',function(e){var o=e.origin||'',d=e.data;try{if(typeof d==='string'&&d.charAt(0)==='{')d=JSON.parse(d);}catch(x){}if(!d)return;if(d.type==='hsFormCallback'&&d.eventName==='onFormSubmitted')send('hubspot');else if(/calendly\.com$/.test(o)&&d.event==='calendly.event_scheduled')send('calendly');else if(/typeform\.com$/.test(o)&&(d.type==='form-submit'||d.event==='form-submit'))send('typeform');});"
    . "})(" . wp_json_encode($cfg) . ",window.agentWinnieConsent);";
  agent_winnie_inline_handle('agent-winnie-events', $js);
}, 2);

// data-agent-winnie-tracking on the tags above.
add_filter('wp_inline_script_attributes', function ($attr) {
  if (isset($attr['id']) && preg_match('/^agent-winnie-(ga4|pixel|events)-js-/', (string) $attr['id'])) $attr['data-agent-winnie-tracking'] = true;
  return $attr;
});

// Titles/descriptions set through Agent Winnie when no SEO plugin handles them.
function agent_winnie_current_meta() {
  if (agent_winnie_seo_plugin()) return null;
  $all = get_option('agent_winnie_meta', array());
  if (!is_array($all) || !$all) return null;
  if (is_front_page() && !is_page()) return isset($all['home']) ? $all['home'] : null;
  $pid = get_queried_object_id();
  return ($pid && isset($all['p' . $pid])) ? $all['p' . $pid] : null;
}
add_filter('pre_get_document_title', function ($t) {
  $m = agent_winnie_current_meta();
  return ($m && !empty($m['title'])) ? $m['title'] : $t;
}, 99);
add_action('wp_head', function () {
  $m = agent_winnie_current_meta();
  if ($m && !empty($m['description'])) echo '<meta name="description" content="' . esc_attr($m['description']) . '" />' . "\n";
}, 1);

// Basic security headers, when the owner approved them. HSTS only over HTTPS
// and without includeSubDomains, so it can't break a subdomain.
add_action('send_headers', function () {
  if (!get_option('agent_winnie_headers') || headers_sent()) return;
  header('X-Content-Type-Options: nosniff');
  header('X-Frame-Options: SAMEORIGIN');
  header('Referrer-Policy: strict-origin-when-cross-origin');
  if (is_ssl()) header('Strict-Transport-Security: max-age=31536000');
});

// Make sure WordPress's built-in sitemap is on when the owner approved it.
add_filter('wp_sitemaps_enabled', function ($on) { return get_option('agent_winnie_sitemap') ? true : $on; }, 99);

// /llms.txt and the IndexNow key file, served without touching the filesystem.
add_action('parse_request', function () {
  $path = agent_winnie_request_path();
  if ($path === '/llms.txt') {
    $text = (string) get_option('agent_winnie_llms', '');
    if (!$text) return;
    header('Content-Type: text/plain; charset=utf-8');
    header('Cache-Control: public, max-age=3600');
    header('X-Content-Type-Options: nosniff');
    // Plain text (never HTML): tags are stripped, entities would corrupt the file.
    echo wp_strip_all_tags($text, false); // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped
    exit;
  }
  // WordPress only routes /robots.txt itself with pretty permalinks; serve it
  // here too so the AI-bot rules apply on sites using plain permalinks.
  if ($path === '/robots.txt' && get_option('agent_winnie_robots') && !get_option('permalink_structure')) {
    do_robots(); exit;
  }
  $ix = (string) get_option('agent_winnie_indexnow', '');
  if ($ix && $path === '/' . $ix . '.txt') {
    header('Content-Type: text/plain; charset=utf-8');
    echo esc_html(sanitize_key($ix)); exit;
  }
}, 0);

// Let AI search assistants in, without undoing the site's own rules.
// Nothing is added unless the site's "User-agent: *" group shuts every bot out ("Disallow: /").
// Then the assistants get one group that repeats the site's other rules for everyone (so its own
// Disallow lines still hold for them) minus that blanket line. An assistant the site already
// names in a group of its own is left exactly as the site set it.
function agent_winnie_robots_rules($output) {
  $bots = array('OAI-SearchBot', 'ChatGPT-User', 'Claude-SearchBot', 'Claude-User', 'PerplexityBot', 'Perplexity-User');
  $named = array(); $star = array(); $agents = array(); $open = false;
  foreach (preg_split('/\r\n|\r|\n/', (string) $output) as $line) {
    $line = trim(preg_replace('/#.*$/', '', $line));
    if ($line === '' || strpos($line, ':') === false) continue;
    list($k, $v) = array_map('trim', explode(':', $line, 2));
    $k = strtolower($k);
    if ($k === 'user-agent') {
      if (!$open) { $agents = array(); $open = true; }
      $agents[] = strtolower($v);
      $named[strtolower($v)] = true;
    } elseif ($k === 'sitemap') {
      continue;
    } else {
      $open = false;
      if (($k === 'allow' || $k === 'disallow') && in_array('*', $agents, true)) $star[] = array($k, $v);
    }
  }
  $blocked = false; $keep = array();
  foreach ($star as $r) {
    if ($r[0] === 'disallow' && ($r[1] === '/' || $r[1] === '/*')) { $blocked = true; continue; }
    if ($r[1] !== '') $keep[] = ($r[0] === 'allow' ? 'Allow: ' : 'Disallow: ') . $r[1];
  }
  if (!$blocked) return '';
  $who = '';
  foreach ($bots as $b) if (!isset($named[strtolower($b)])) $who .= "User-agent: $b\n";
  if ($who === '') return '';
  return "\n# Added by Agent Winnie: let AI search assistants read this site\n" . $who . ($keep ? implode("\n", array_unique($keep)) : 'Allow: /') . "\n";
}
add_filter('robots_txt', function ($output, $public) {
  if (!$public || !get_option('agent_winnie_robots')) return $output;
  return $output . agent_winnie_robots_rules($output);
}, 99, 2);

// Count visitors that arrive from an AI assistant. Sends only the assistant's
// name and the page path — no cookies, no IP, nothing about the visitor.
// Opt-in: off until the owner ticks "Count visits from AI assistants" under Settings → Agent Winnie,
// and for visitors who have not agreed to statistics when the WP Consent API plugin is active.
add_action('wp_enqueue_scripts', function () {
  $site = agent_winnie_site_id();
  if (!$site || !agent_winnie_visits_on()) return;
  $cfg = array('s' => $site, 'api' => esc_url_raw(AGENT_WINNIE_API . '/api/connect/visit'));
  $js = '(function(c,w){w.when("statistics",function(){try{var r=document.referrer||"",u=(new URLSearchParams(location.search)).get("utm_source")||"",m=(r+" "+u).match(/chatgpt\.com|chat\.openai\.com|perplexity\.ai|claude\.ai|gemini\.google\.com|copilot\.microsoft\.com/i);if(!m)return;var k="agent_winnie_v_"+m[0];try{if(sessionStorage.getItem(k))return;sessionStorage.setItem(k,"1")}catch(e){}navigator.sendBeacon(c.api,JSON.stringify({s:c.s,src:m[0].toLowerCase(),p:location.pathname}))}catch(e){}})})(' . wp_json_encode($cfg) . ',window.agentWinnieConsent);';
  agent_winnie_inline_handle('agent-winnie-visit', $js, true);
}, 20);

/* ─── Settings screen: connect in one tap, or paste your key ─────────── */

add_action('admin_menu', function () {
  add_options_page('Agent Winnie', 'Agent Winnie', 'manage_options', 'agent-winnie', 'agent_winnie_settings_page');
});

add_filter('plugin_action_links_' . plugin_basename(__FILE__), function ($links) {
  array_unshift($links, '<a href="' . esc_url(admin_url('options-general.php?page=agent-winnie')) . '">Connect</a>');
  return $links;
});

// Right after activation, open the Agent Winnie screen so the next step is one tap away.
register_activation_hook(__FILE__, function () {
  if (!agent_winnie_key()) set_transient('agent_winnie_activated', 1, 60);
});
add_action('admin_init', function () {
  if (!get_transient('agent_winnie_activated')) return;
  delete_transient('agent_winnie_activated');
  // phpcs:ignore WordPress.Security.NonceVerification.Recommended -- only read to skip the redirect when several plugins were activated at once; nothing is changed from it.
  if (isset($_GET['activate-multi']) || wp_doing_ajax() || is_network_admin() || !current_user_can('manage_options')) return;
  wp_safe_redirect(admin_url('options-general.php?page=agent-winnie'));
  exit;
});

// The settings screen's few styles, registered as an admin style (nothing inline in the markup).
add_action('admin_enqueue_scripts', function ($hook) {
  if ($hook !== 'settings_page_agent-winnie') return;
  wp_register_style('agent-winnie-admin', false, array(), AGENT_WINNIE_VERSION);
  wp_enqueue_style('agent-winnie-admin');
  wp_add_inline_style('agent-winnie-admin', '.agent-winnie-wrap{max-width:640px}.agent-winnie-lead{font-size:14px}.agent-winnie-card{max-width:none;padding:16px 20px}.agent-winnie-card h2{margin-top:0}.agent-winnie-h{font-size:14px;margin-top:24px}.agent-winnie-muted{color:#646970}.agent-winnie-key{width:100%}.agent-winnie-who{font-size:14px;background:#f6f7f7;border-left:4px solid #2271b1;padding:10px 12px}');
});

/** POST to Agent Winnie's connect address. Returns array(HTTP status, decoded body) or an error message. */
function agent_winnie_hello_call($extra) {
  $payload = array_merge(array(
    'siteUrl' => home_url('/'),
    'restUrl' => rest_url('agent-winnie/v1/'),
    'version' => AGENT_WINNIE_VERSION,
  ), $extra);
  $res = wp_remote_post(AGENT_WINNIE_API . '/api/connect/wp/hello', array(
    'timeout' => 20,
    'headers' => array('Content-Type' => 'application/json'),
    'body' => wp_json_encode($payload),
  ));
  if (is_wp_error($res)) return $res->get_error_message();
  $body = json_decode(wp_remote_retrieve_body($res), true);
  return array(intval(wp_remote_retrieve_response_code($res)), is_array($body) ? $body : array());
}

/**
 * Tell Winnie about this site. With a key (pasted), or with a connect code from a connect link:
 * Agent Winnie then answers with the key, so nothing is pasted. Returns true, an error message, or a
 * WP_Error 'agent_winnie_rekey' when Agent Winnie says that key no longer works (it was reset there).
 * The key is saved only when Agent Winnie accepts it. Agent Winnie may answer a pasted key with a newer key
 * for the same site (1.8.1); that one is kept.
 */
function agent_winnie_hello($key, $code = '') {
  $r = agent_winnie_hello_call($code ? array('code' => $code) : array('key' => $key));
  if (!is_array($r)) return $r;
  list($status, $body) = $r;
  if ($status !== 200 || empty($body['ok'])) {
    $error = isset($body['error']) ? sanitize_text_field($body['error']) : ($code ? 'Agent Winnie did not accept that connect link.' : 'Agent Winnie did not accept that key.');
    return (!$code && !empty($body['rekey'])) ? new WP_Error('agent_winnie_rekey', $error) : $error;
  }
  $got = isset($body['key']) ? sanitize_text_field($body['key']) : '';
  $got_ok = (bool) preg_match('/^[A-Za-z0-9]{10,40}\.[a-f0-9]{40}$/', $got);
  if ($code) {
    if (!$got_ok) return 'Agent Winnie did not send a key back. Paste your connection key instead.';
    // A connect code works once. Remember it went through, so reloading this screen says so.
    set_transient('agent_winnie_code_' . md5($code), 1, 15 * MINUTE_IN_SECONDS);
  }
  update_option('agent_winnie_key', $got_ok ? $got : $key, false);
  delete_option('agent_winnie_reset');
  if (!empty($body['account'])) update_option('agent_winnie_account', sanitize_text_field($body['account']), false);
  elseif (!$code) delete_option('agent_winnie_account');
  if (!empty($body['indexnow'])) update_option('agent_winnie_indexnow', sanitize_key($body['indexnow']), false);
  return true;
}

/**
 * Whose Agent Winnie account a connect link belongs to, asked BEFORE anything is connected (nothing is
 * used up or saved). Returns array('account' => 'v•••@example.com', 'business' => '…') or an error message.
 */
function agent_winnie_peek($code) {
  $r = agent_winnie_hello_call(array('code' => $code, 'peek' => true));
  if (!is_array($r)) return $r;
  list($status, $body) = $r;
  if ($status !== 200 || empty($body['ok'])) return isset($body['error']) ? sanitize_text_field($body['error']) : 'Agent Winnie did not accept that connect link.';
  $account = isset($body['account']) ? sanitize_text_field($body['account']) : '';
  // No account named = no confirming button: this screen never connects to an account it can't name.
  if (empty($body['peek']) || $account === '') return 'Agent Winnie could not say which account this link is from. Go back to Agent Winnie and tap Connect my site again.';
  return array('account' => $account, 'business' => isset($body['business']) ? sanitize_text_field($body['business']) : '');
}

/** A connect code from a link (c1.<id>.<expiry>.<signature>), or '' when it is not one. */
function agent_winnie_connect_code($raw) {
  $c = sanitize_text_field(wp_unslash($raw));
  return preg_match('/^c1\.[A-Za-z0-9]{10,40}\.[a-z0-9]{6,12}\.[a-f0-9]{40}$/i', $c) ? $c : '';
}

function agent_winnie_settings_page() {
  if (!current_user_can('manage_options')) return;
  $msg = ''; $ok = false; $ask = ''; $who = array();
  $done = 'Connected. Go back to Agent Winnie. Your agent can see your site now.';
  $bad_link = 'That connect link isn’t valid. Go back to Agent Winnie and tap Connect my site again.';
  if (isset($_POST['agent_winnie_key']) && check_admin_referer('agent_winnie_connect')) {
    // A pasted key.
    $key = sanitize_text_field(wp_unslash($_POST['agent_winnie_key']));
    $prev = agent_winnie_key();
    // Held while Agent Winnie answers: once it accepts the key, it may call this site straight away.
    update_option('agent_winnie_key', $key, false);
    $r = agent_winnie_hello($key);
    if ($r === true) { $ok = true; $msg = $done; }
    elseif (is_wp_error($r) && $prev !== '' && hash_equals($prev, $key)) {
      // The key this site holds was reset in Agent Winnie: stop trusting it. The notice below says what to do.
      agent_winnie_drop_key();
    } else { update_option('agent_winnie_key', $prev, false); $msg = 'Couldn’t connect: ' . (is_wp_error($r) ? $r->get_error_message() : $r); }
  } elseif (isset($_POST['agent_winnie_prefs']) && check_admin_referer('agent_winnie_prefs')) {
    update_option('agent_winnie_visits', empty($_POST['agent_winnie_visits']) ? '0' : '1', true);
    update_option('agent_winnie_leads', empty($_POST['agent_winnie_leads']) ? '0' : '1', true);
    $ok = true; $msg = 'Saved.';
  } elseif (isset($_POST['agent_winnie_code']) && check_admin_referer('agent_winnie_connect_code')) {
    // The Connect button under a connect link from Agent Winnie.
    $code = agent_winnie_connect_code($_POST['agent_winnie_code']); // phpcs:ignore WordPress.Security.ValidatedSanitizedInput -- sanitized in agent_winnie_connect_code()
    $r = $code ? agent_winnie_hello('', $code) : $bad_link;
    if ($r === true) { $ok = true; $msg = $done; } else { $msg = 'Couldn’t connect: ' . $r; }
  } elseif (isset($_GET['agent_winnie_code'])) {
    // phpcs:disable WordPress.Security.NonceVerification.Recommended, WordPress.Security.ValidatedSanitizedInput -- a link from Agent Winnie: nothing is connected from it without the nonce checked below or the confirming form.
    $code = agent_winnie_connect_code($_GET['agent_winnie_code']);
    $state = isset($_GET['agent_winnie_state']) ? sanitize_text_field(wp_unslash($_GET['agent_winnie_state'])) : '';
    // phpcs:enable
    if ($code && agent_winnie_key() && get_transient('agent_winnie_code_' . md5($code))) {
      // This link already connected the site (the screen was reloaded).
      $ok = true; $msg = $done;
    } elseif ($code && $state && wp_verify_nonce($state, 'agent_winnie_start')) {
      // Back from "Connect to Agent Winnie" below: this screen started it, so finish it.
      $r = agent_winnie_hello('', $code);
      if ($r === true) { $ok = true; $msg = $done; } else { $msg = 'Couldn’t connect: ' . $r; }
    } elseif ($code) {
      // Arrived by a link: ask Winnie whose account it is, show that, and connect only on the click.
      $who = agent_winnie_peek($code);
      if (is_array($who)) { $ask = $code; } else { $msg = 'Couldn’t connect: ' . $who; $who = array(); }
    } else {
      $msg = $bad_link;
    }
  }
  $connected = (bool) agent_winnie_key();
  // The connection key was reset in Agent Winnie (or Agent Winnie refused it): this site has to connect again.
  $reset = !$connected && !$ask && get_option('agent_winnie_reset');
  $account = $connected ? (string) get_option('agent_winnie_account', '') : '';
  $start = AGENT_WINNIE_API . '/api/connect/wp/start?back=' . rawurlencode(admin_url('options-general.php?page=agent-winnie')) . '&state=' . rawurlencode(wp_create_nonce('agent_winnie_start'));
  $self = admin_url('options-general.php?page=agent-winnie');
  ?>
  <div class="wrap agent-winnie-wrap">
    <h1>Agent Winnie</h1>
    <?php if ($msg): ?><div class="notice <?php echo $ok ? 'notice-success' : 'notice-error'; ?>"><p><?php echo esc_html($msg); ?></p></div><?php endif; ?>
    <p class="agent-winnie-lead">Nothing goes live on this site until you approve it in Agent Winnie, and every change can be undone there in one tap.</p>
    <?php if ($ask): ?>
      <div class="card agent-winnie-card">
        <h2>Connect this site to this Agent Winnie account?</h2>
        <p class="agent-winnie-who"><strong><?php echo esc_html($who['account']); ?></strong><?php if ($who['business'] !== ''): ?> (<?php echo esc_html($who['business']); ?>)<?php endif; ?></p>
        <p>Whoever holds that Agent Winnie account will be able to publish pages and posts on this site and change its titles, structured data and tracking.</p>
        <p><strong>Continue only if this is your own Agent Winnie account and you started this from Agent Winnie yourself.</strong> If someone sent you this link, or you don’t recognise the account, close this page. Nothing has been connected.</p>
        <form method="post" action="<?php echo esc_url($self); ?>">
          <?php wp_nonce_field('agent_winnie_connect_code'); ?>
          <input type="hidden" name="agent_winnie_code" value="<?php echo esc_attr($ask); ?>" />
          <p><button class="button button-primary button-hero">Connect to <?php echo esc_html($who['account']); ?></button> <a class="button button-hero" href="<?php echo esc_url($self); ?>">Cancel</a></p>
        </form>
      </div>
    <?php elseif (!$connected): ?>
      <?php if ($reset): ?><div class="notice notice-warning inline"><p><strong>This site is no longer connected.</strong> Its connection key was reset in Agent Winnie, so the old key has been removed from this site. Click Connect again. Everything already published stays as it is.</p></div><?php endif; ?>
      <p><a class="button button-primary button-hero" href="<?php echo esc_url($start); ?>"><?php echo esc_html($reset ? 'Connect again' : 'Connect to Agent Winnie'); ?></a></p>
      <p class="agent-winnie-muted">Opens Agent Winnie, checks you are signed in, and brings you straight back here connected.</p>
    <?php endif; ?>
    <h2 class="agent-winnie-h"><?php echo esc_html($connected ? 'Connection key' : 'Or paste your connection key'); ?></h2>
    <form method="post" action="<?php echo esc_url($self); ?>">
      <?php wp_nonce_field('agent_winnie_connect'); ?>
      <p><input name="agent_winnie_key" type="text" class="regular-text code agent-winnie-key" value="<?php echo esc_attr(agent_winnie_key()); ?>" placeholder="Paste your key" autocomplete="off" /></p>
      <p><button class="button<?php echo esc_attr($connected ? '' : ' button-secondary'); ?>"><?php echo esc_html($connected ? 'Reconnect' : 'Connect with this key'); ?></button></p>
    </form>
    <p class="agent-winnie-muted">Status: <?php if ($connected): ?><strong>connected</strong><?php if ($account !== ''): ?> to the Agent Winnie account <?php echo esc_html($account); ?><?php endif; ?><?php elseif ($reset): ?>not connected (the connection key was reset in Agent Winnie)<?php else: ?>not connected<?php endif; ?></p>
    <h2 class="agent-winnie-h">Visitor data (optional)</h2>
    <p class="agent-winnie-muted">Both are off until you tick them. The rest of the plugin works the same either way. Details: <a href="https://agentwinnie.ai/privacy" target="_blank" rel="noopener noreferrer">Agent Winnie privacy policy</a>.</p>
    <form method="post" action="<?php echo esc_url($self); ?>">
      <?php wp_nonce_field('agent_winnie_prefs'); ?>
      <input type="hidden" name="agent_winnie_prefs" value="1" />
      <p><label><input name="agent_winnie_visits" type="checkbox" value="1" <?php checked(agent_winnie_visits_on()); ?> /> Count visits from AI assistants</label></p>
      <p class="agent-winnie-muted">When ticked: if a visitor arrives from ChatGPT, Perplexity, Claude, Gemini or Copilot, their browser tells Agent Winnie the assistant’s name and the page path, once per browser session. No cookie is set.</p>
      <p><label><input name="agent_winnie_leads" type="checkbox" value="1" <?php checked(agent_winnie_leads_on()); ?> /> Track leads and ad clicks</label></p>
      <p class="agent-winnie-muted">When ticked, and only for what you set up in Agent Winnie: loads Google Analytics 4 and the Meta Pixel with your IDs, tells Agent Winnie when a visitor taps your phone number or email link or sends a form, remembers the ad click a visitor arrived with in a cookie on your own site for 90 days, and lets Agent Winnie read WooCommerce order totals from ad clicks. This sends visitor data to Agent Winnie, Google and Meta.</p>
      <p class="agent-winnie-muted">With the WP Consent API plugin active, all of this also waits for each visitor’s consent: “statistics” for the visitor count, Google Analytics and lead events, “marketing” for the Meta Pixel and the ad-click cookie.</p>
      <p><button class="button">Save</button></p>
    </form>
  </div>
  <?php
}

// Removing the plugin: uninstall.php clears everything it stored.
