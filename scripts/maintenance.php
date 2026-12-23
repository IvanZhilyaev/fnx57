<?php
declare(strict_types=1);
if (PHP_SAPI!=='cli' || basename(__DIR__)!=='fnx57-private') exit(1);
umask(0077);
ini_set('zend.exception_ignore_args','1');
set_exception_handler(static function(Throwable $e):void {
    fwrite(STDERR,"FNX57 maintenance failed at ".basename($e->getFile()).":".$e->getLine().PHP_EOL);
    exit(1);
});
define('FNX_INTERNAL',true);
require __DIR__.'/vault.php';
$private=__DIR__;
$vaultKey=loadKey($private);
$config=json_decode(file_get_contents($private.'/config.json'),true,16,JSON_THROW_ON_ERROR);
if (openData($config['key_check'],'settings')!=='fnx57') exit(1);
$path=$private.'/bookings.sqlite';
$backup=$private.'/backup.fnx';
$action=$argv[1]??'';
function checkedDatabase(string $file):PDO {
    if (!is_file($file) || is_link($file)) throw new RuntimeException();
    $db=new PDO('sqlite:'.$file);
    $db->exec('PRAGMA busy_timeout=5000; PRAGMA temp_store=MEMORY; BEGIN IMMEDIATE');
    if ($db->query('PRAGMA journal_mode')->fetchColumn()!=='delete'
        || $db->query('PRAGMA quick_check')->fetchColumn()!=='ok'
        || openData($db->query('SELECT check_value FROM vault')->fetchColumn(),'database')!=='fnx57') throw new RuntimeException();
    foreach ($db->query('SELECT id,consent,details FROM leads') as $row) leadData($row);
    return $db;
}
if ($action==='events') {
    $db=checkedDatabase($path);
    foreach ($db->query("SELECT * FROM events WHERE kind IN ('deleted','expired','vk_removed') ORDER BY at") as $row) {
        $row['actor']=openData($row['actor'],'actor/'.$row['kind'].'/'.$row['ref']);
        $row['at']=gmdate('c',$row['at']);
        $row['system']=$row['kind']==='vk_removed'?'FNX57 VK':'FNX57 SQLite';
        $row['categories']='Имя, телефон, автомобиль, класс, услуга, стоимость, номер и время заявки';
        echo json_encode($row,JSON_THROW_ON_ERROR|JSON_UNESCAPED_UNICODE).PHP_EOL;
    }
    $db->exec('COMMIT');
    exit;
}
if (!in_array($action,['backup','verify','restore'],true)) exit(2);
$tmp=$private.'/.snapshot-'.bin2hex(random_bytes(12));
try {
    if ($action==='backup') {
        $db=checkedDatabase($path);
        if ($db->query('SELECT count(*) FROM leads WHERE created<='.(time()-2592000))->fetchColumn()) throw new RuntimeException();
        // Keep the extra file handle open until the SQLite transaction ends.
        $stream=fopen($path,'rb');
        $raw=stream_get_contents($stream);
        if (strlen($raw)!==fstat($stream)['size']) throw new RuntimeException();
        $sealed=sealData($raw,'backup');
        if (file_put_contents($tmp,$sealed)!==strlen($sealed) ||
            openData(file_get_contents($tmp),'backup')!==$raw || !rename($tmp,$backup)) throw new RuntimeException();
        $db->exec('COMMIT');
        fclose($stream);
    } else {
        $raw=openData(file_get_contents($backup),'backup');
        if (!str_starts_with($raw,"SQLite format 3\0") || file_put_contents($tmp,$raw)!==strlen($raw)) throw new RuntimeException();
        $db=checkedDatabase($tmp);
        $db->exec('COMMIT');
        unset($db);
        if ($action==='restore') {
            foreach (['','-journal','-wal','-shm'] as $suffix) if (file_exists($path.$suffix)) throw new RuntimeException();
            $dest=fopen($path,'xb');
            if (!$dest || fwrite($dest,$raw)!==strlen($raw) || !fsync($dest) || !fclose($dest)) throw new RuntimeException();
        }
    }
} finally {
    if (is_file($tmp)) unlink($tmp);
}
echo "FNX57 $action OK\n";
