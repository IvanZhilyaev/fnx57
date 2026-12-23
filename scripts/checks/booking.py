"""Local-only PHP integration checks. No outbound delivery."""
import http.client
import json
from pathlib import Path
import re
import secrets
import shutil
import socket
import sqlite3
import subprocess
import sys
import tempfile
import time

php = sys.argv[1] if len(sys.argv)>1 else 'php'
root=Path(__file__).resolve().parents[2]
out=root/'release'
out.mkdir(exist_ok=True)
with tempfile.TemporaryDirectory(dir=out) as tmp:
    work=Path(tmp).resolve()
    subprocess.run(['node','scripts/build.cjs','--reg',str(work),'center.example','','booking'],cwd=root,check=True)
    public=work/'public'
    public.mkdir()
    assert work.parent==out.resolve() and public.resolve().parent==work
    for f in list(work.iterdir()):
        if f!=public:
            assert f.resolve().parent==work and (public/f.name).resolve().parent==public
            f.rename(public/f.name)
    private=work/'fnx57-private'
    private.mkdir()
    keys=work/'fnx57-keys'
    keys.mkdir(mode=0o700)
    keyfile=keys/'data.key'
    rawkey=secrets.token_bytes(32)
    keyfile.write_bytes(rawkey)
    keyfile.chmod(0o600)
    shutil.copy(public/'api/vault.php',private)
    shutil.copy(root/'scripts/maintenance.php',private)
    def maintenance(action,folder=private,success=True):
        test=subprocess.run([php,'maintenance.php',action],cwd=folder,capture_output=True,timeout=10)
        assert (test.returncode==0)==success,(action,test.stderr)
        return test.stdout
    with socket.socket() as sock:
        sock.bind(('127.0.0.1',0))
        port=sock.getsockname()[1]
    addr='127.0.0.1:'+str(port)
    origin='http://'+addr
    pw=secrets.token_urlsafe(20)
    password_hash=subprocess.check_output([php,'-r','echo password_hash(stream_get_contents(STDIN),PASSWORD_DEFAULT);'],input=pw.encode()).decode()
    config={'origin':origin,'users':{'tester':password_hash},'secret':secrets.token_hex(32),'mock':True,'vk_peer_id':2000000001}
    config_file=private/'config.json'
    config['key_check']=subprocess.check_output([php,'-r',"""define('FNX_INTERNAL',true);require 'vault.php';$vaultKey=loadKey(getcwd());echo sealData('fnx57','settings');"""],cwd=private).decode()
    version=json.loads((public/'api/catalog.json').read_text(encoding="utf-8"))['version']
    data={'client':'Тест','phone':'+7 000 000-00-00','car':'RAM 1500 · 2022 г.','category':3,
          'service':'filmcare','agree':True,'website':'','version':version}
    server=subprocess.Popen([php,'-S',addr,'-t',str(public)],stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL)
    def request(expected,path='/api/submit.php',payload=None,cookie='',source=origin):
        c=http.client.HTTPConnection(addr,timeout=5)
        body=None
        headers={'Origin':source,'Cookie':cookie}
        if isinstance(payload,dict):
            headers['Content-Type']='application/json'
            body=json.dumps(payload).encode()
        elif payload is not None:
            headers['Content-Type']='application/x-www-form-urlencoded'
            body=payload
        c.request('GET' if body is None else 'POST',path,body,headers)
        r=c.getresponse()
        text=r.read().decode()
        c.close()
        assert r.status==expected,(path,r.status,expected,text[:100])
        return text,r.getheader('Set-Cookie','').split(';')[0]
    def worker():
        return subprocess.run([php,str(public/'api/worker.php')],capture_output=True,timeout=10).returncode
    def csrf(page):
        return re.search('name="csrf" value="([a-f0-9]+)"',page)[1]
    try:
        for i in range(60):
            try:
                request(503,payload=data)
                break
            except OSError: time.sleep(.1)
        else: raise RuntimeError("PHP did not start")
        config_file.write_text(json.dumps(config),encoding='utf-8')
        request(405)
        request(403,payload=data,source='https://invalid.example')
        request(415,payload="form")
        request(413,payload={'car':'a'*4100})
        request(409,payload=dict(data,version='old'))
        for changes in [{'agree':False},{'category':4},{'service':'unknown'},{'phone':'123'},{'car':''},{'website':'filled'}]:
            request(422,payload=dict(data,**changes))
        ticket=json.loads(request(200,payload=data)[0])
        assert ticket['ok'] and json.loads(request(200,payload=data)[0])==ticket
        db=sqlite3.connect(private/'bookings.sqlite',isolation_level=None)
        try:
            rows=db.execute("select details,consent from leads").fetchall()
            assert len(rows)==1 and rows[0][1]==version and rows[0][0].startswith('v1.')
            raw=(private/'bookings.sqlite').read_bytes()
            assert all(v.encode() not in raw for v in ['Тест','+70000000000','RAM 1500','28000'])
            maintenance('backup')
            assert (private/'backup.fnx').read_bytes().startswith(b'v1.')
            keyfile.write_bytes(secrets.token_bytes(32))
            request(503)
            maintenance('verify',success=False)
            keyfile.write_bytes(rawkey)
            maintenance('verify')
            maintenance('restore',success=False)
            restored=work/'isolated'/'fnx57-private'
            restored.mkdir(parents=True)
            shutil.copytree(keys,restored.parent/keys.name)
            for name in ['config.json','maintenance.php','vault.php','backup.fnx']:
                shutil.copy(private/name,restored)
            maintenance('restore',restored)
            assert (restored/'bookings.sqlite').read_bytes()==raw
            print('Encrypted storage, key validation, backup, restore OK')
            (private/'offline').touch()
            assert worker()==1
            assert db.execute('select attempts,notify_at from leads').fetchone()[1]>time.time()
            (private/'offline').unlink()
            db.execute("update leads set notify_at=0")
            assert worker()==0 and worker()==0
            records=[json.loads(line) for line in (private/'outbox.jsonl').read_text().splitlines()]
            assert len(records)==2
            assert records[0]==records[1]
            for msg in records:
                assert msg['peer_id']==2000000001 and 0<msg['random_id']<2147483647
                assert 'access_token' not in msg
                assert all(v in msg['message'] for v in ['Тест','+70000000000','RAM','плёнк',ticket['id'],'28000',origin+'/api/team.php?view=new'])
            assert subprocess.run([php,str(public/'api/worker.php'),'--test'],capture_output=True).returncode==0
            test=json.loads((private/'outbox.jsonl').read_text().splitlines()[-1])
            assert 'Проверка связи' in test['message'] and 'RAM' not in test['message']
            print("Validation, consent, deduplication, quote, VK queue, retry and test message OK")
            team='/api/team.php'
            page,session=request(200,team)
            assert 'RAM' not in page
            token=csrf(page)
            request(403,team,"action=login",session)
            login='action=login&csrf='+token+'&login=tester&password='
            request(200,team,login+'wrong',session)
            _,signed=request(303,team,login+pw,session)
            assert signed and signed!=session
            page,_=request(200,team,cookie=signed)
            assert 'RAM' in page
            action='csrf='+csrf(page)+'&id='+ticket['id']+'&action='
            request(303,team,action+'take',signed)
            assert 'RAM' in request(200,team+'?view=work',cookie=signed)[0]
            request(303,team,action+'delete',signed)
            assert not (private/'backup.fnx').exists()
            (private/'offline').touch()
            assert worker()==0 and db.execute('select attempts from vk_cleanup').fetchone()==(1,)
            assert ticket['id'] in request(200,team,cookie=signed)[0]
            (private/'offline').unlink()
            db.execute('update vk_cleanup set due=0')
            assert worker()==0 and not db.execute('select * from vk_cleanup').fetchall()
            assert json.loads((private/'outbox.jsonl').read_text().splitlines()[-1])['delete_for_all']==1
            assert [json.loads(line)['kind'] for line in maintenance('events').splitlines()]==['deleted','vk_removed']
            assert db.execute('select count(*) from leads').fetchone()[0]==0
            request(303,team,action+'logout',signed)
            assert 'Вход для сотрудников' in request(200,team,cookie=signed)[0]
            request(200,payload=data)
            assert worker()==0
            assert 3500 < db.execute('select due from vk_cleanup').fetchone()[0]-time.time() <= 3600
            db.execute('update vk_cleanup set due=0')
            assert worker()==0 and not db.execute('select * from vk_cleanup').fetchall()
            assert db.execute('select count(*) from leads').fetchone()==(1,)
            db.execute("update leads set created=1")
            assert worker()==0 and db.execute("select count(*) from leads").fetchone()[0]==0
            request(200,payload=data)
            request(200,payload=data)
            request(429,payload=data)
            print("Staff authentication, status, deletion, retention, throttling OK")
        finally: db.close()
    finally:
        server.terminate()
        server.wait(timeout=10)
