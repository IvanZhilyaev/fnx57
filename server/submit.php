<?php
declare(strict_types=1);
require __DIR__.'/bootstrap.php';
header('Content-Type: application/json; charset=utf-8');
if ($method!=='POST') reject(405);
if (strtolower(trim(explode(';',$_SERVER['CONTENT_TYPE']??'')[0]))!=='application/json') reject(415);
limit('lead:'.$_SERVER['REMOTE_ADDR'],12,600);
$raw=file_get_contents('php://input',false,null,0,4097);
if (strlen($raw)>4096) reject(413);
$input=json_decode($raw,true,8);
if (!is_array($input) || count($input)!==8 || ($input['agree']??null)!==true || ($input['website']??null)!=='') reject(422);
$catalog=json_decode(file_get_contents(__DIR__.'/catalog.json'),true,16,JSON_THROW_ON_ERROR);
if (($input['version']??'')!==$catalog['version']) reject(409);
foreach (['client','phone','car','service'] as $field) if (!is_string($input[$field]??null)) reject(422);
$name=trim($input['client']);
$car=trim($input['car']);
if (!preg_match("~^[a-zа-яё][a-zа-яё ’'-]{0,68}[a-zа-яё]$~iuD",$name)
    || !preg_match('~^[\p{L}0-9][\p{L}\p{N} ()+.,·/–—:_\x{00a0}-]{2,179}$~uD',$car)
    || !preg_match('~\p{L}.* · .+~u',$car)) reject(422);
$phone=preg_replace('~[ ()-]~','',$input['phone']);
if (!preg_match('~^(?:\+?7|8)?([0-9]{10})$~D',$phone,$m)) reject(422);
$phone='+7'.$m[1];
if (!$local && $phone[2]==='0') reject(422);
if (!array_key_exists('category',$input)) reject(422);
$cat=$input['category'];
if ($cat!==null && (!is_int($cat) || $cat<0 || $cat>3)) reject(422);
$service=$catalog['services'][$input['service']]??null;
if (!$service) reject(422);
$price=$cat===null?null:$service['rates'][$cat];
$details=['name'=>$name,'phone'=>$phone,'car'=>$car,'service'=>$service['name'],
    'category'=>$cat===null?'Уточнить':($cat+1).' класс','price'=>$price===null?'Уточнить':$price.' ₽'];
$payload=json_encode($details,JSON_UNESCAPED_UNICODE|JSON_THROW_ON_ERROR);
$key=hash_hmac('sha256',$payload,$config['secret']);
function confirmed(string $id): never {
    echo json_encode(['ok'=>true,'id'=>$id]);
    exit;
}
$db->exec('BEGIN IMMEDIATE');
$existing=query('SELECT id FROM leads WHERE fingerprint=? AND created>?',[$key,time()-300])->fetchColumn();
if ($existing) {
    $db->exec('COMMIT');
    confirmed($existing);
}
$id=strtoupper(bin2hex(random_bytes(6)));
query('INSERT INTO leads(id,created,fingerprint,details,consent,notify_at) VALUES (?,?,?,?,?,?)',
      [$id,time(),$key,sealData($payload,'lead/'.$id.'/'.$catalog['version']),$catalog['version'],time()]);
auditEvent('received',$id);
$db->exec('COMMIT');
confirmed($id);
