<?php
declare(strict_types=1);
if (PHP_SAPI!=='cli') {http_response_code(404);exit;}
require __DIR__.'/bootstrap.php';
if (isset($argv[1]) && !$testOnly) exit(2);
$lock=fopen($private.'/worker.lock','c');
if (!$lock || !flock($lock,LOCK_EX|LOCK_NB)) exit($testOnly?2:0);

function sendVk(string $text, int $randomId):bool {
    global $config,$private,$local;
    $params=['peer_id'=>$config['vk_peer_id'],'random_id'=>$randomId,'message'=>$text,
             'dont_parse_links'=>1,'v'=>'5.199'];
    if ($local) {
        if (($config['mock']??false)!==true) return false;
        file_put_contents($private.'/outbox.jsonl',json_encode($params,JSON_THROW_ON_ERROR)."\n",FILE_APPEND);
        return !file_exists($private.'/offline');
    }
    $params['access_token']=$config['vk_token'];
    $ch=curl_init('https://api.vk.ru/method/messages.send');
    curl_setopt_array($ch,[CURLOPT_POST=>true,CURLOPT_POSTFIELDS=>http_build_query($params),
        CURLOPT_RETURNTRANSFER=>true,CURLOPT_CONNECTTIMEOUT=>3,CURLOPT_TIMEOUT=>7,
        CURLOPT_FOLLOWLOCATION=>false]);
    $result=curl_exec($ch);
    if ($result===false || curl_getinfo($ch,CURLINFO_RESPONSE_CODE)!==200) return false;
    $data=json_decode($result,true);
    if (isset($data['error'])) {
        error_log('FNX57 VK error '.(int)($data['error']['error_code']??0));
        return false;
    }
    return is_int($data['response']??null) && $data['response']>0;
}

if ($testOnly) {
    $ok=sendVk("ФЕНИКС | Проверка связи\nТестовая отправка без данных клиента. Звонить не нужно.",random_int(1,2147483647));
    echo $ok?"ВК принял сообщение. Проверьте беседу сотрудников.\n":"Отправка не подтверждена.\n";
    exit($ok?0:1);
}

$pending=query("SELECT id FROM leads WHERE notify_at<=? AND status='new' ORDER BY created LIMIT 8",[time()])->fetchAll(PDO::FETCH_COLUMN);
foreach ($pending as $id) {
    $job=query("SELECT attempts,created,details FROM leads WHERE id=? AND status='new'",[$id])->fetch();
    if (!$job) continue;
    $d=json_decode($job['details'],true,16,JSON_THROW_ON_ERROR);
    $text="ФЕНИКС | Новая заявка № $id\n".gmdate('d.m.Y H:i',$job['created']+10800)." МСК\n\n".
        "Имя клиента: {$d['name']}\nТелефон: {$d['phone']}\nАвтомобиль: {$d['car']}\n".
        "Услуга: {$d['service']}\nКласс авто: {$d['category']}\nОриентировочная цена: {$d['price']}\n\n".
        "Взять в работу в кабинете:\n$origin/api/team.php?view=new";
    // Reuse the same nonzero VK identifier for every retry of this lead.
    $sent=sendVk($text,1+(int)(hexdec(substr($id,0,8))%2147483646));
    $delay=min(3600,60*(2**min(6,(int)$job['attempts'])));
    query("UPDATE leads SET attempts=attempts+1,notify_at=? WHERE id=? AND status='new'",
        [$sent?null:time()+$delay,$id]);
    if (!$sent) {
        error_log("FNX57: VK delivery pending");
        exit(1);
    }
}
