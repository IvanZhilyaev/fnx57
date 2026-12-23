<?php
declare(strict_types=1);
// Server CLI only. Never place this script or the generated settings under the web root.
if (PHP_SAPI!=='cli' || !stream_isatty(STDIN) || DIRECTORY_SEPARATOR!=='/') exit(1);
ini_set('zend.exception_ignore_args','1');
umask(0077);
function ask(string $label,bool $silent=false):string {
    echo $label.' ';
    if ($silent) {
        exec('stty -echo',$output,$status);
        if ($status!==0) exit(1);
    }
    try {return trim((string)fgets(STDIN));}
    finally {if ($silent) {exec('stty echo');echo PHP_EOL;}}
}
$dir=__DIR__;
if (basename($dir)!=='fnx57-private') exit("Запустите из fnx57-private за пределами сайта.\n");
if (!extension_loaded('pdo_sqlite') || !extension_loaded('curl')) exit("Требуются pdo_sqlite и curl.\n");
$file=$dir.'/config.json';
$config=is_file($file)?json_decode(file_get_contents($file),true,16,JSON_THROW_ON_ERROR):
    ['secret'=>bin2hex(random_bytes(32)),'users'=>[],'approved'=>false];
if (!isset($config['origin'])) {
    $host=ask("Основной домен без https:// в ASCII:");
    if (!filter_var($host,FILTER_VALIDATE_DOMAIN,FILTER_FLAG_HOSTNAME) || !str_contains($host,'.')) exit(1);
    $config['origin']='https://'.$host;
}
do {
    $action=ask("Действие (user, remove, vk, enable, disable, save, cancel):");
    if ($action==='cancel') exit;
    if ($action==='user' || $action==='remove') {
        $login=ask("Логин сотрудника:");
        if (!preg_match('/^[a-zA-Z][a-zA-Z0-9_-]{2,39}$/D',$login)) continue;
        if ($action==='remove') unset($config['users'][$login]);
        else {
            $password=ask("Пароль 16–72 байта:",true);
            if(strlen($password)<16 || strlen($password)>72 || $password!==ask("Повтор:",true)) exit("Проверьте пароль.\n");
            $config['users'][$login]=password_hash($password,PASSWORD_DEFAULT);
        }
    }
    if ($action==='vk') {
        $token=ask("Ключ сообщества ВК с правом сообщений:",true);
        $peer=ask("peer_id закрытой беседы для сообщества:");
        if (!preg_match('/^[!-~]{20,1024}$/D',$token) || !preg_match('/^\d{10}$/D',$peer) || (int)$peer<=2000000000 || (int)$peer>2147483647) exit("Проверьте ключ и peer_id.\n");
        unset($config['chat'],$config['token']);
        $config['vk_token']=$token;
        $config['vk_peer_id']=(int)$peer;
        $config['approved']=false;
        $configured=true;
    }
    if ($action==='disable') $config['approved']=false;
    if ($action==='enable') {
        if (!empty($configured)) {echo "Сохраните настройки и проверьте беседу через worker.php --test.\n";continue;}
        $config['approved']=ask("Тест получен в нужной беседе, состав участников и передача данных в ВК согласованы? Введите ДА:")==='ДА';
    }
} while ($action!=='save');
if (!$config['users'] || empty($config['vk_token']) || empty($config['vk_peer_id'])) exit("Нужны сотрудник и настройки ВК.\n");
$tmp=tempnam($dir,'config-');
if (!file_put_contents($tmp,json_encode($config,JSON_THROW_ON_ERROR),LOCK_EX) || !rename($tmp,$file)) exit(1);
echo $config['approved']?"Доступ включён.\n":"Доступ выключен.\n";
