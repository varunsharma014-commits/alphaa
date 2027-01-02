<?php
// Smoke harness: stand-in WordPress functions, load the plugin, fire every hook and REST route.
error_reporting(E_ALL); ini_set('display_errors','1');
set_error_handler(function($no,$str,$file,$line){ if (strpos($file,'agent-winnie-connector')!==false) { fwrite(STDERR, "PHP NOTICE/WARN: $str @ line $line\n"); $GLOBALS['bad']++; } return true; });
$GLOBALS['bad']=0; $GLOBALS['hooks']=[]; $GLOBALS['routes']=[]; $GLOBALS['opts']=[]; $GLOBALS['pm']=[]; $GLOBALS['tr']=[];
define('ABSPATH','/tmp/'); define('WP_UNINSTALL_PLUGIN','x');
class WP_Error { function get_error_message(){return 'e';} }
class WP_REST_Response { public $data; public $status; function __construct($d=null,$s=200){$this->data=$d;$this->status=$s;} }
class WP_REST_Request { public $p; public $h; public $b; function __construct($p,$h,$b){$this->p=$p;$this->h=$h;$this->b=$b;} function get_json_params(){return $this->p;} function get_params(){return $this->p;} function get_param($k){return $this->p[$k]??null;} function get_header($k){return $this->h[strtolower($k)]??null;} function get_body(){return $this->b;} function get_route(){return '/agent-winnie/v1/'.($this->h['route'] ?? 'x');} function get_method(){return 'POST';} }
$wpdb = new class { public $prefix='wp_'; public $postmeta='wp_postmeta'; public $options='wp_options'; function query($q){return 0;} function prepare($q,...$a){return $q;} function esc_like($s){return $s;} function get_var($q){return null;} function get_col($q){return [];} function get_results($q){return [];} };
function add_action($h,$cb,$p=10,$n=1){ $GLOBALS['hooks'][$h][]=[$cb,$n]; } function add_filter($h,$cb,$p=10,$n=1){ $GLOBALS['hooks'][$h][]=[$cb,$n]; }
function register_activation_hook($f,$cb){ $GLOBALS['hooks']['__activate'][]=[$cb,0]; }
function register_rest_route($ns,$r,$a){ $GLOBALS['routes'][$r]=$a; }
function get_option($k,$d=false){ return $GLOBALS['opts'][$k] ?? $d; } function update_option($k,$v,$a=null){ $GLOBALS['opts'][$k]=$v; return true; } function delete_option($k){ unset($GLOBALS['opts'][$k]); return true; }
function get_transient($k){ return $GLOBALS['tr'][$k] ?? false; } function set_transient($k,$v,$e=0){ $GLOBALS['tr'][$k]=$v; return true; } function delete_transient($k){ unset($GLOBALS['tr'][$k]); }
function get_post_meta($id,$k='',$s=false){ return $GLOBALS['pm'][$id][$k] ?? ''; } function update_post_meta($id,$k,$v){ $GLOBALS['pm'][$id][$k]=is_string($v)?stripslashes($v):$v; return true; } function delete_post_meta($id,$k){ unset($GLOBALS['pm'][$id][$k]); } function delete_post_meta_by_key($k){ return true; }
function __return_true(){ return true; }
function apply_filters($h,$v=null,...$a){ return $v; } function plugin_basename($f){ return 'agent-winnie-connector/agent-winnie-connector.php'; }
foreach (['esc_attr','esc_html','esc_url','esc_url_raw','sanitize_text_field','sanitize_key','sanitize_title','wp_unslash','wp_kses_post','wp_strip_all_tags'] as $f) eval("function $f(\$s=''){ return \$s; }");
function wp_slash($v){ return is_string($v)?addslashes($v):(is_array($v)?array_map('wp_slash',$v):$v); }
function wp_json_encode($d,$o=0,$depth=512){ return json_encode($d,$o,$depth); }
function home_url($p=''){ return 'https://example.test'.$p; } function admin_url($p=''){ return 'https://example.test/wp-admin/'.$p; } function rest_url($p=''){ return 'https://example.test/wp-json/'.$p; } function get_permalink($id=0){ return 'https://example.test/hello/'; } function get_sitemap_url($n){ return 'https://example.test/wp-sitemap.xml'; } function get_bloginfo($k=''){ return $k==='version'?'6.8':'Example'; }
function wp_parse_url($u,$c=-1){ return parse_url($u,$c); } function url_to_postid($u){ return 7; }
function get_post($id=null){ return (object)['ID'=>7,'post_title'=>'T','post_content'=>'<p>c</p>','post_excerpt'=>'e','post_status'=>'publish','post_type'=>'post','post_name'=>'t']; }
function get_queried_object_id(){ return 7; } function get_the_ID(){ return 7; }
function is_front_page(){ return !empty($GLOBALS['front']); } function is_page($x=''){ return false; } function is_singular($x=''){ return empty($GLOBALS['front']); } function is_ssl(){ return true; } function is_multisite(){ return false; } function is_network_admin(){ return false; } function is_wp_error($x){ return $x instanceof WP_Error; } function wp_doing_ajax(){ return false; }
function get_users($a=[]){ return [1]; } function get_sites($a=[]){ return []; } function switch_to_blog($i){} function restore_current_blog(){}
function current_user_can($c){ return true; } function check_admin_referer($a=-1,$n='_wpnonce'){ return 1; } function wp_verify_nonce($n,$a=-1){ return 1; } function wp_create_nonce($a=-1){ return 'nonce'; } function wp_nonce_field($a=-1,$n='_wpnonce',$r=true,$e=true){ if($e) echo '<input type="hidden">'; return ''; }
function checked($a,$b=true,$e=true){ $r=$a==$b?" checked='checked'":''; if($e) echo $r; return $r; }
function add_options_page(...$a){ $GLOBALS['page']=$a[4]; return 'settings_page_agent-winnie'; }
function wp_register_script(...$a){return true;} function wp_enqueue_script(...$a){} function wp_add_inline_script(...$a){return true;} function wp_script_is(...$a){return false;} function wp_register_style(...$a){return true;} function wp_enqueue_style(...$a){} function wp_add_inline_style(...$a){return true;}
function wp_remote_post($u,$a=[]){ return ['body'=>json_encode(['ok'=>true,'key'=>'k','account'=>['email'=>'v•••@x.com','business'=>'Biz'],'events_received'=>1]),'response'=>['code'=>200]]; } function wp_remote_retrieve_body($r){ return $r['body']; } function wp_remote_retrieve_response_code($r){ return 200; }
function wp_safe_redirect($u,$s=302){ echo "[redirect $u]\n"; return true; } function wp_generate_password($l=12,$s=true,$x=false){ return str_repeat('a',$l); }
function wp_insert_post($a,$e=false){ return 9; } function wp_update_post($a,$e=false){ return 9; } function wp_trash_post($id){ return true; } function media_sideload_image($u,$p=0,$d=null,$r='html'){ return 11; } function set_post_thumbnail($p,$t){ return true; }
function do_robots(){ echo "User-agent: *\nDisallow: /wp-admin/\n"; } function get_woocommerce_currency(){ return 'USD'; } function wc_get_orders($a){ return []; }
$plugin = $argv[1];
$GLOBALS['opts'] = json_decode($argv[2] ?? '{}', true) ?: [];
require $plugin . '/agent-winnie-connector.php';
function fire($h, $args=[]) { foreach ($GLOBALS['hooks'][$h] ?? [] as [$cb,$n]) { try { ob_start(); $r = $cb(...array_slice($args,0,max($n, (new ReflectionFunction(Closure::fromCallable($cb)))->getNumberOfRequiredParameters()))); $out = ob_get_clean(); if (isset($_SERVER['SHOW'])) echo "--- $h ---\n$out\n"; if ($h==='wp_head' && preg_match_all('#<script type="application/ld\+json">(.*?)</script>#s',$out,$m)) foreach($m[1] as $j){ if (json_decode($j)===null) { fwrite(STDERR,"BAD JSON-LD in wp_head\n"); $GLOBALS['bad']++; } if (stripos($j,'</script')!==false){ fwrite(STDERR,"SCRIPT BREAKOUT\n"); $GLOBALS['bad']++; } } } catch (Throwable $e) { ob_end_clean(); echo "FATAL in $h: ".get_class($e).": ".$e->getMessage()." @ line ".$e->getLine()."\n"; $GLOBALS['bad']++; } } }
$defaults = ['wp_head'=>[], 'wp_footer'=>[], 'wp_enqueue_scripts'=>[], 'admin_menu'=>[], 'admin_init'=>[], 'admin_enqueue_scripts'=>['settings_page_agent-winnie'], 'send_headers'=>[], 'parse_request'=>[(object)['request'=>'llms.txt']], 'robots_txt'=>["User-agent: *\nDisallow: /\nDisallow: /private/\n", true], 'pre_get_document_title'=>['T'], 'wp_sitemaps_enabled'=>[true], 'script_loader_tag'=>['<script src="x"></script>','agent-winnie-gtag','x'], 'wp_inline_script_attributes'=>[['id'=>'agent-winnie-tracking-js-after'],'x'], '__activate'=>[], 'rest_api_init'=>[], 'plugin_action_links_agent-winnie-connector/agent-winnie-connector.php'=>[[]], 'wp_consent_api_registered_agent-winnie-connector/agent-winnie-connector.php'=>[true]];
foreach ([false,true] as $front) { $GLOBALS['front']=$front; foreach ($GLOBALS['hooks'] as $h=>$_) { if (strpos($h,'woocommerce')===0) continue; $_SERVER['REQUEST_URI']='/hello/?gclid=abc'; $_SERVER['HTTP_USER_AGENT']='x'; fire($h, $defaults[$h] ?? ['a','b','c']); } }
// settings screen: plain, with a connect code, and the POSTed confirm
foreach ([[],['agent_winnie_code'=>'c1.u.1.h'],['agent_winnie_start'=>'nonce']] as $get) { $_GET=$get+['page'=>'agent-winnie']; try { ob_start(); if (isset($GLOBALS['page'])) ($GLOBALS['page'])(); $o=ob_get_clean(); if (isset($_SERVER['SHOW'])) echo $o; } catch (Throwable $e) { ob_end_clean(); echo "FATAL settings page: ".$e->getMessage()." @ ".$e->getLine()."\n"; $GLOBALS['bad']++; } }
// REST routes with a correctly signed request
$key = $GLOBALS['opts']['agent_winnie_key'] ?? '';
$bodies = ['post'=>['title'=>'Hello "world"','html'=>'<p>It’s \\ fine</p>','status'=>'publish','jsonld'=>[['@type'=>'Article','headline'=>'A "quote" </script><script>alert(1)</script>']],'excerpt'=>'e'], 'default'=>['url'=>'https://example.test/hello/','title'=>'T','description'=>'D','jsonld'=>[['@type'=>'FAQPage','name'=>"it’s \"x\"\nnew"]],'id'=>9,'html'=>'<p>x</p>','text'=>'# llms','rules'=>['GPTBot'],'schema'=>[['@type'=>'Organization','name'=>'</script><script>x']],'tracking'=>['ga4'=>'G-1','pixel'=>'123'],'from'=>'2026-11-01','to'=>'2026-12-01']];
foreach ($GLOBALS['routes'] as $r=>$a) { foreach ((isset($a['callback'])?[$a]:$a) as $def) { $name=trim($r,'/'); $b=json_encode($bodies[$name] ?? $bodies['default']); $ts=(string)time();
  $req=new WP_REST_Request(json_decode($b,true), ['route'=>$name,'x-agent-winnie-timestamp'=>$ts,'x-agent-winnie-nonce'=>($nonce=bin2hex(random_bytes(16))),'x-agent-winnie-signature-v2'=>hash_hmac('sha256',implode("\n",['v2',$ts,$nonce,$name,$b]),$key)], $b);
  try { ob_start(); $ok = isset($def['permission_callback']) ? $def['permission_callback']($req) : true; $res = $ok===true ? $def['callback']($req) : null; if ($ok!==true) $GLOBALS['bad']++; ob_end_clean(); echo str_pad($name,10)." auth=".($ok===true?'ok':'refused')." → ".($res instanceof WP_REST_Response ? $res->status.' '.substr(json_encode($res->data),0,90) : (is_array($res)?substr(json_encode($res),0,90):gettype($res)))."\n"; }
  catch (Throwable $e) { ob_end_clean(); echo "FATAL route $name: ".get_class($e).": ".$e->getMessage()." @ line ".$e->getLine()."\n"; $GLOBALS['bad']++; } } }
// unsigned request must be refused
$first = reset($GLOBALS['routes']); $def = isset($first['callback'])?$first:$first[0]; $r = $def['permission_callback'](new WP_REST_Request([], [], '{}')); echo "unsigned request: ".($r===true?"ACCEPTED (BAD)":"refused")."\n"; if ($r===true) $GLOBALS['bad']++;
// after schema writes, wp_head must still emit valid, unbreakable JSON-LD
$GLOBALS['front']=true; fire('wp_head'); $GLOBALS['front']=false; fire('wp_head');
try { ob_start(); require $plugin.'/uninstall.php'; ob_end_clean(); echo "uninstall ran\n"; } catch (Throwable $e) { ob_end_clean(); echo "FATAL uninstall: ".$e->getMessage()." @ ".$e->getLine()."\n"; $GLOBALS['bad']++; }
echo $GLOBALS['bad'] ? "PROBLEMS: {$GLOBALS['bad']}\n" : "SMOKE OK\n";
