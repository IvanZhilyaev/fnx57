<?php
declare(strict_types=1);
require __DIR__.'/bootstrap.php';
session_save_path($private);
ini_set('session.gc_maxlifetime','1200');
ini_set('session.use_trans_sid','0');
ini_set('session.use_strict_mode','1');
ini_set('session.use_only_cookies','1');
session_name('fnx_team');
session_set_cookie_params(['lifetime'=>0,'path'=>'/api/','secure'=>!$local,'httponly'=>true,'samesite'=>'Strict']);
session_start();
$_SESSION['csrf']??=bin2hex(random_bytes(24));
function h(string $s):string {return htmlspecialchars($s,ENT_QUOTES|ENT_SUBSTITUTE,'UTF-8');}
function redirectTeam():never {header('Location: ./team.php',true,303);exit;}
function resetSession():never {
    $_SESSION=[];
    session_destroy();
    redirectTeam();
}
$user=$_SESSION['user']??'';
if ($user!=='' && (time()-$_SESSION['active']>1200 || !isset($config['users'][$user])
    || !hash_equals($_SESSION['credential'],hash('sha256',$config['users'][$user])))) resetSession();
if ($user!=='') $_SESSION['active']=time();
$error='';
if ($method==='POST') {
    if (strtolower(explode(';',$_SERVER['CONTENT_TYPE']??'')[0])!=='application/x-www-form-urlencoded') reject(415);
    if (!is_string($_POST['csrf']??null) || !hash_equals($_SESSION['csrf'],$_POST['csrf'])) reject(403);
    $action=$_POST['action']??'';
    if ($action==='logout') resetSession();
    if ($action==='login') {
        limit('login:'.$_SERVER['REMOTE_ADDR'],8,900);
        $login=$_POST['login']??'';
        $password=$_POST['password']??'';
        if (!is_string($login)||!is_string($password)||strlen($password)>72) reject(400);
        $valid=password_verify($password,$config['users'][$login]??current($config['users']));
        if ($valid && isset($config['users'][$login])) {
            auditEvent('login','',$login);
            session_regenerate_id(true);
            $_SESSION=['user'=>$login,'active'=>time(),'credential'=>hash('sha256',$config['users'][$login]),
                       'csrf'=>bin2hex(random_bytes(24))];
            redirectTeam();
        }
        auditEvent('login_failed');
        $error='Проверьте логин и пароль.';
    } else {
        if (!$user) reject(403);
        $id=$_POST['id']??'';
        if (!is_string($id)) reject(400);
        if ($action==='take') {
            if (query("UPDATE leads SET status='work',operator=?,notify_at=NULL WHERE id=? AND status='new'",[$user,$id])->rowCount()) auditEvent('take',$id,$user);
        } elseif ($action==='delete') {
            removeLead($id,$user,'deleted');
        } else reject(400);
        redirectTeam();
    }
}
$csrf='<input type="hidden" name="csrf" value="'.h($_SESSION['csrf']).'">';
?><!doctype html><html lang="ru"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>Феникс · Заявки</title><link rel="stylesheet" href="./team.css"><link rel="icon" href="../favicon.svg"></head>
<body><main><header><img src="../favicon.svg" width="36" alt=""><b>Феникс</b>
<?php if($user): ?><form method="post"><?=$csrf?><button name="action" value="logout">Выйти · <?=h($user)?></button></form><?php endif ?>
</header>
<?php if(!$user): ?>
<h1>Вход для сотрудников</h1>
<form method="post"><?=$csrf?>
<label>Логин<input name="login" autocomplete="username" required maxlength="50"></label>
<label>Пароль<input name="password" type="password" autocomplete="current-password" required maxlength="100"></label>
<p role="alert"><?=h($error)?></p><button name="action" value="login">Войти</button></form>
<?php else:
$work=($_GET['view']??'')==='work';
auditEvent($work?'view_work':'view_new','',$user);
$rows=query('SELECT * FROM leads WHERE status=? ORDER BY created DESC',[$work?'work':'new']);
?>
<h1>Заявки</h1><nav><a href="?view=new">Новые</a><a href="?view=work">В работе</a></nav>
<?php $pending=query('SELECT ref FROM vk_cleanup WHERE attempts>0 OR due<? ORDER BY due',[time()-600])->fetchAll(PDO::FETCH_COLUMN); if($pending): ?>
<p role="alert">Проверьте удаление сообщений в беседе ВК по номерам заявок. Нет подтверждения для № <?=h(implode(', № ',$pending))?>.</p>
<?php endif ?>
<h2><?=$work?'В работе':'Новые обращения'?></h2>
<?php $empty=true; foreach($rows as $row): $empty=false; $d=leadData($row); ?>
<article><small>№ <?=h($row['id'])?> · <?=gmdate('d.m.Y H:i',$row['created']+10800)?> МСК</small>
<?php if(!$work): ?><p><?= $row['notify_at']===null?'ВК принял сообщение':($row['attempts']?'ВК недоступен · повтор запланирован':'В очереди на отправку в ВК') ?></p><?php endif ?>
<h2><?=h($d['service'])?></h2><p><?=h($d['car'])?></p><p><?=h($d['category'])?> · <?=h($d['price'])?></p>
<p><?=h($d['name'])?> · <a href="tel:<?=h($d['phone'])?>"><?=h($d['phone'])?></a></p>
<form method="post"><?=$csrf?><input type="hidden" name="id" value="<?=h($row['id'])?>">
<?php if(!$work): ?><button name="action" value="take">Взять в работу</button>
<?php else: ?><small>Ответственный · <?=h($row['operator'])?></small>
<?php if($row['operator']===$user): ?><details><summary>Завершить обработку</summary>
<p>Бот запросит удаление сообщения из ВК при следующем запуске. Проверьте результат в беседе.</p>
<button name="action" value="delete">Завершить и удалить из кабинета</button></details><?php endif; endif ?>
</form></article><?php endforeach; if($empty): ?><p>Здесь пока нет заявок.</p><?php endif; endif ?>
</main></body></html>
