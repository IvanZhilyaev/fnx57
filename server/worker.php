<?php
declare(strict_types=1);
if (PHP_SAPI!=='cli') {http_response_code(404);exit;}
require __DIR__.'/bootstrap.php';
if (isset($argv[1]) && !$testOnly) exit(2);
$lock=fopen($private.'/worker.lock','c');
if (!$lock || !flock($lock,LOCK_EX|LOCK_NB)) exit($testOnly?2:0);

function vkRequest(string $method,array $params):mixed {
    global $config,$private,$local;
    $params['v']='5.199';
    if ($local) {
        if (($config['mock']??false)!==true) return false;
        file_put_contents($private.'/outbox.jsonl',json_encode($params,JSON_THROW_ON_ERROR)."\n",FILE_APPEND);
        if (file_exists($private.'/offline')) return false;
        return $method==='messages.send'?12345:[$params['message_ids']=>1];
    }
    $params['access_token']=$config['vk_token'];
    $ch=curl_init('https://api.vk.ru/method/'.$method);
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
    return $data['response']??false;
}

function sendVk(string $text,int $randomId):int {
    global $config;
    $result=vkRequest('messages.send',['peer_id'=>$config['vk_peer_id'],'random_id'=>$randomId,
        'message'=>$text,'dont_parse_links'=>1]);
    return is_int($result) && $result>0?$result:0;
}

function eraseVk(int $peer,int $message):bool {
    global $config;
    if ($peer!==(int)$config['vk_peer_id']) return false;
    $result=vkRequest('messages.delete',['message_ids'=>$message,'peer_id'=>$peer,'delete_for_all'=>1]);
    if (!is_array($result)) return false;
    if (($result[$message]??null)===1) return true;
    foreach ($result as $item) {
        if (is_array($item) && ($item['message_id']??null)===$message &&
            ($item['peer_id']??$peer)===$peer && ($item['response']??null)===1) return true;
    }
    return false;
}

if ($testOnly) {
    $ok=sendVk("ФЕНИКС | Проверка связи\nТестовая отправка без данных клиента. Звонить не нужно.",random_int(1,2147483647));
    echo $ok?"ВК принял сообщение. Проверьте беседу сотрудников.\n":"Отправка не подтверждена.\n";
    exit($ok?0:1);
}

$cleanup=query('SELECT * FROM vk_cleanup WHERE due<=? ORDER BY due LIMIT 8',[time()])->fetchAll();
foreach ($cleanup as $task) {
    if (eraseVk((int)$task['peer'],(int)$task['message'])) {
        $db->exec('BEGIN IMMEDIATE');
        query('DELETE FROM vk_cleanup WHERE ref=?',[$task['ref']]);
        auditEvent('vk_removed',$task['ref']);
        $db->exec('COMMIT');
    } else {
        query('UPDATE vk_cleanup SET attempts=attempts+1,due=? WHERE ref=?',
            [time()+min(3600,60*(2**min(6,(int)$task['attempts']))),$task['ref']]);
        error_log('FNX57: VK deletion unconfirmed');
    }
}
$pending=query("SELECT id FROM leads WHERE notify_at<=? AND status='new' ORDER BY created LIMIT 8",[time()])->fetchAll(PDO::FETCH_COLUMN);
foreach ($pending as $id) {
    $job=query("SELECT id,consent,attempts,created,details FROM leads WHERE id=? AND status='new'",[$id])->fetch();
    if (!$job) continue;
    $d=leadData($job);
    $text="ФЕНИКС | Новая заявка № $id\n".gmdate('d.m.Y H:i',$job['created']+10800)." МСК\n\n".
        "Имя клиента: {$d['name']}\nТелефон: {$d['phone']}\nАвтомобиль: {$d['car']}\n".
        "Услуга: {$d['service']}\nКласс авто: {$d['category']}\nОриентировочная цена: {$d['price']}\n\n".
        "Взять в работу в кабинете:\n$origin/api/team.php?view=new";
    // Reuse the same nonzero VK identifier for every retry of this lead.
    $sent=sendVk($text,1+(int)(hexdec(substr($id,0,8))%2147483646));
    $delay=min(3600,60*(2**min(6,(int)$job['attempts'])));
    $db->exec('BEGIN IMMEDIATE');
    if ($sent) {
        $due=query('SELECT 1 FROM leads WHERE id=?',[$id])->fetchColumn()?time()+3600:time();
        query('INSERT INTO vk_cleanup(ref,peer,message,due) VALUES(?,?,?,?)',[$id,$config['vk_peer_id'],$sent,$due]);
        auditEvent('vk_sent',$id);
    }
    query("UPDATE leads SET attempts=attempts+1,notify_at=? WHERE id=? AND status='new'",
        [$sent?null:time()+$delay,$id]);
    $db->exec('COMMIT');
    if (!$sent) {
        error_log("FNX57: VK delivery pending");
        exit(1);
    }
}
