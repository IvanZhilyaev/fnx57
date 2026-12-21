<?php
declare(strict_types=1);
if (PHP_SAPI!=='cli') {http_response_code(404);exit;}
require __DIR__.'/bootstrap.php';
$lock=fopen($private.'/worker.lock','c');
if (!flock($lock,LOCK_EX|LOCK_NB)) exit;
$chat=$config['chat']??'';
$token=$config['token']??'';
function telegram(string $method,array $params):array {
    global $token,$private,$local,$config;
    if ($local && ($config['mock']??false)===true) {
        file_put_contents($private.'/outbox.jsonl',json_encode([$method,$params])."\n",FILE_APPEND);
        return ['ok'=>!file_exists($private.'/offline'),'result'=>[]];
    }
    $ch=curl_init("https://api.telegram.org/bot".$token."/".$method);
    curl_setopt_array($ch,[CURLOPT_POST=>true,CURLOPT_HTTPHEADER=>['Content-Type: application/json'],
        CURLOPT_POSTFIELDS=>json_encode($params,JSON_THROW_ON_ERROR),CURLOPT_RETURNTRANSFER=>true,
        CURLOPT_CONNECTTIMEOUT=>3,CURLOPT_TIMEOUT=>7,CURLOPT_FOLLOWLOCATION=>false]);
    $result=curl_exec($ch);
    if ($result===false || curl_getinfo($ch,CURLINFO_RESPONSE_CODE)!==200) return ['ok'=>false];
    $data=json_decode($result,true);
    return is_array($data)?$data:['ok'=>false];
}
function notify(bool $test=false):bool {
    global $chat,$origin,$local,$config;
    $text=$test?"🧪 <b>ФЕНИКС  /  Проверка связи</b>\n\nЭто тест. Звонить клиенту не нужно.":
        "🔵 <b>ФЕНИКС  /  Новая заявка</b>\n\nОткройте кабинет и возьмите обращение в работу.";
    $payload=['chat_id'=>$chat,'text'=>$text,'parse_mode'=>'HTML','protect_content'=>true,
              'link_preview_options'=>['is_disabled'=>true]];
    if (!$local || !empty($config["mock"])) {
        $base=$origin.'/api/team.php?view=';
        $payload['reply_markup']=['inline_keyboard'=>[
           [['text'=>'Открыть новые заявки  ↗','url'=>$base.'new']],
           [['text'=>'В работе','url'=>$base.'work'],['text'=>'Сайт центра','url'=>$origin.'/']]
        ]];
    }
    return (telegram('sendMessage',$payload)['ok']??false)===true;
}
if (!$local || empty($config['mock'])) {
    if (!preg_match('/^\d+:[A-Za-z0-9_-]{20,}$/D',$token) || !preg_match('/^-?[0-9]+$/D',(string)$chat)) exit(2);
}
if (($argv[1]??'')==='--test') exit(notify(true)?0:1);
$pending=query("SELECT id,attempts FROM leads WHERE notify_at<=? AND status='new' ORDER BY created LIMIT 8",[time()])->fetchAll();
foreach ($pending as $job) {
    $sent=notify();
    $delay=min(3600,60*(2**min(6,(int)$job['attempts'])));
    query("UPDATE leads SET attempts=attempts+1,notify_at=? WHERE id=? AND status='new'",
        [$sent?null:time()+$delay,$job['id']]);
    if (!$sent) {
        error_log("FNX57: Telegram delivery pending");
        exit(1);
    }
}
