<?php
declare(strict_types=1);

ini_set('display_errors', '0');
ini_set('zend.exception_ignore_args','1');
umask(0077);
$cli = PHP_SAPI === 'cli';
if (!$cli) {
    header('Cache-Control: no-store, private');
    header('X-Content-Type-Options: nosniff');
    header('Referrer-Policy: no-referrer');
    header('X-Frame-Options: DENY');
    header('X-Robots-Tag: noindex, nofollow');
    header("Content-Security-Policy: default-src 'none'; style-src 'self'; img-src 'self'; form-action 'self'; base-uri 'none'; frame-ancestors 'none'");
}
function reject(int $code): never {
    if (PHP_SAPI === 'cli') exit(1);
    http_response_code($code);
    exit;
}
set_exception_handler(static function(Throwable $e): void {
    error_log("FNX57: ".get_class($e)." in ".basename($e->getFile()).":".$e->getLine());
    if (PHP_SAPI === 'cli') exit(1);
    reject(503);
});

if (!$cli && realpath($_SERVER['SCRIPT_FILENAME'] ?? '')===__FILE__) reject(404);
$private = realpath(dirname(__DIR__,2).'/fnx57-private');
if (!$private || (!$cli && !empty($_SERVER['DOCUMENT_ROOT']) && str_starts_with($private.DIRECTORY_SEPARATOR,realpath($_SERVER['DOCUMENT_ROOT']).DIRECTORY_SEPARATOR))) reject(503);
$settings = @file_get_contents($private.'/config.json');
if ($settings===false) reject(503);
$config = json_decode($settings, true, 16, JSON_THROW_ON_ERROR);
unset($settings);
$origin = $config['origin'] ?? '';
$local = preg_match('~^http://127\.0\.0\.1:[0-9]{4,5}$~D',$origin) && in_array(PHP_SAPI,['cli-server','cli'],true);
$testOnly=$cli && ($argv[1]??'')==='--test';
if (!$local && (!preg_match('~^https://[a-z0-9.-]+$~D',$origin) || (!$testOnly && ($config['approved'] ?? false)!==true))) reject(503);
if (!$local && (empty($config['vk_token']) || (int)($config['vk_peer_id']??0)<=2000000000)) reject(503);
if (empty($config['users']) || empty($config['secret']) || strlen($config['secret']) < 32) reject(503);
if (!$cli) {
    $method = $_SERVER['REQUEST_METHOD'];
    if (!$local && !in_array($_SERVER['HTTPS'] ?? '', ['on','1'],true)) reject(403);
    if (($local?'http://':'https://').($_SERVER['HTTP_HOST'] ?? '') !== $origin) reject(403);
    if ($method==='POST' && ($_SERVER['HTTP_ORIGIN'] ?? '') !== $origin) reject(403);
    if (!in_array($method,['GET','POST'],true)) reject(405);
    if (!empty($_SERVER['QUERY_STRING']) && basename($_SERVER['SCRIPT_NAME'])!=='team.php') reject(400);
    if ((int)($_SERVER['CONTENT_LENGTH'] ?? 0) > 4096) reject(413);
}
define('FNX_INTERNAL',true);
require __DIR__.'/vault.php';
$vaultKey=loadKey($private);
if (openData($config['key_check']??'','settings')!=='fnx57') reject(503);
if (is_link($private.'/bookings.sqlite') || (is_file($private.'/backup.fnx') && !@filesize($private.'/bookings.sqlite'))) reject(503);
$db = new PDO('sqlite:'.$private.'/bookings.sqlite',null,null,[PDO::ATTR_ERRMODE=>PDO::ERRMODE_EXCEPTION]);
$db->exec('PRAGMA busy_timeout=4000; PRAGMA temp_store=MEMORY');
if ($db->query('PRAGMA journal_mode')->fetchColumn()!=='delete') reject(503);
if ((int)$db->query('PRAGMA user_version')->fetchColumn()!==1) {
    $db->exec('BEGIN IMMEDIATE');
    if ($db->query("SELECT count(*) FROM sqlite_master WHERE type='table'")->fetchColumn()
        && (int)$db->query('PRAGMA user_version')->fetchColumn()!==1) reject(503);
    $db->exec('CREATE TABLE IF NOT EXISTS vault(check_value TEXT NOT NULL)');
    if (!$db->query('SELECT count(*) FROM vault')->fetchColumn()) {
        $db->prepare('INSERT INTO vault VALUES (?)')->execute([sealData('fnx57','database')]);
    }
    $db->exec('PRAGMA user_version=1; COMMIT');
}
if (openData((string)$db->query('SELECT check_value FROM vault')->fetchColumn(),'database')!=='fnx57') reject(503);
$db->exec('PRAGMA busy_timeout=4000; PRAGMA secure_delete=ON;
CREATE TABLE IF NOT EXISTS leads (
 id TEXT PRIMARY KEY, created INTEGER NOT NULL, fingerprint TEXT NOT NULL, details TEXT NOT NULL,
 consent TEXT NOT NULL, status TEXT NOT NULL DEFAULT "new", operator TEXT DEFAULT NULL,
 attempts INTEGER DEFAULT 0, notify_at INTEGER
);
CREATE INDEX IF NOT EXISTS age ON leads(created);
CREATE TABLE IF NOT EXISTS events (at INTEGER NOT NULL,kind TEXT NOT NULL,ref TEXT NOT NULL,actor TEXT NOT NULL);
CREATE INDEX IF NOT EXISTS event_age ON events(at);
CREATE TABLE IF NOT EXISTS vk_cleanup (ref TEXT PRIMARY KEY,peer INTEGER NOT NULL,message INTEGER NOT NULL,due INTEGER NOT NULL,attempts INTEGER DEFAULT 0);
CREATE TABLE IF NOT EXISTS limits (id TEXT PRIMARY KEY, hits INTEGER NOT NULL, expires INTEGER NOT NULL);
');
function query(string $sql, array $params=[]): PDOStatement {
    global $db;
    $q=$db->prepare($sql);
    $q->execute($params);
    return $q;
}
foreach (query('SELECT id FROM leads WHERE created <= ?', [time()-30*86400])->fetchAll(PDO::FETCH_COLUMN) as $expired) {
    removeLead($expired,'system','expired');
}
query("DELETE FROM events WHERE at < CASE WHEN kind IN ('expired','deleted','vk_removed') THEN ? ELSE ? END",
      [strtotime('-3 years'),time()-30*86400]);
query('DELETE FROM limits WHERE expires <= ?', [time()]);
function limit(string $bucket, int $max, int $seconds): void {
    global $config;
    $id=hash_hmac('sha256',$bucket,$config['secret']);
    query('INSERT INTO limits VALUES (?,1,?) ON CONFLICT(id) DO UPDATE SET hits=hits+1',[$id,time()+$seconds]);
    if ((int)query('SELECT hits FROM limits WHERE id=?',[$id])->fetchColumn()>$max) {
        header("Retry-After: ".$seconds);
        reject(429);
    }
}
