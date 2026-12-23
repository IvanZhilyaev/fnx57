<?php
declare(strict_types=1);
if (!defined('FNX_INTERNAL')) {http_response_code(404);exit;}

function loadKey(string $private): string {
    if (!extension_loaded('sodium')) throw new RuntimeException('Sodium required');
    $file=dirname($private).'/fnx57-keys/data.key';
    $raw=@file_get_contents($file);
    if ($raw===false || strlen($raw)!==32 || is_link($file)
        || (DIRECTORY_SEPARATOR==='/' && (fileperms($file)&0077))) throw new RuntimeException('Key unavailable');
    return $raw;
}

function sealData(string $data,string $context):string {
    global $vaultKey;
    $nonce=random_bytes(SODIUM_CRYPTO_AEAD_XCHACHA20POLY1305_IETF_NPUBBYTES);
    return 'v1.'.base64_encode($nonce.sodium_crypto_aead_xchacha20poly1305_ietf_encrypt(
        $data,'fnx57/v1/'.$context,$nonce,$vaultKey));
}

function openData(string $sealed,string $context):string {
    global $vaultKey;
    $n=SODIUM_CRYPTO_AEAD_XCHACHA20POLY1305_IETF_NPUBBYTES;
    $raw=str_starts_with($sealed,'v1.')?base64_decode(substr($sealed,3),true):false;
    if ($raw===false || strlen($raw)<$n+16) throw new RuntimeException('Invalid envelope');
    $value=sodium_crypto_aead_xchacha20poly1305_ietf_decrypt(substr($raw,$n),'fnx57/v1/'.$context,substr($raw,0,$n),$vaultKey);
    if ($value===false) throw new RuntimeException('Cannot open record');
    return $value;
}

function leadData(array $row):array {
    return json_decode(openData($row['details'],'lead/'.$row['id'].'/'.$row['consent']),true,16,JSON_THROW_ON_ERROR);
}

function auditEvent(string $event,string $id='',string $actor='system'):void {
    query('INSERT INTO events(at,kind,ref,actor) VALUES (?,?,?,?)',
        [time(),$event,$id,sealData($actor,'actor/'.$event.'/'.$id)]);
}

function removeLead(string $id,string $actor,string $reason):void {
    global $db,$private;
    $db->exec('BEGIN IMMEDIATE');
    $stmt=$reason==='expired'
        ?query('DELETE FROM leads WHERE id=? AND created<=?',[$id,time()-2592000])
        :query('DELETE FROM leads WHERE id=? AND operator=?',[$id,$actor]);
    if ($stmt->rowCount()) {
        auditEvent($reason,$id,$actor);
        query('UPDATE vk_cleanup SET due=? WHERE ref=?',[time(),$id]);
        // Never keep a managed snapshot containing a removed lead.
        $snapshot=$private.'/backup.fnx';
        if (file_exists($snapshot) && !unlink($snapshot)) throw new RuntimeException('Cannot invalidate snapshot');
    }
    $db->exec('COMMIT');
}
