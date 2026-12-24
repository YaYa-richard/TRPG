import json, os, signal, socket, subprocess, tempfile, time, urllib.request
from pathlib import Path

def wait(fn, description, seconds=30):
    end=time.time()+seconds
    while time.time()<end:
        try:
            v=fn()
            if v:return v
        except Exception: pass
        time.sleep(.2)
    raise RuntimeError('timeout: '+description)
def call(method, path, payload=None):
    data=None if payload is None else json.dumps(payload).encode()
    req=urllib.request.Request('http://127.0.0.1:4448'+path,method=method,data=data,headers={'Content-Type':'application/json'})
    with urllib.request.urlopen(req,timeout=30) as r:return json.load(r)['value']
# This optional smoke test uses the fixed development ports. Never attach to an existing service.
for port in (3000, 1420, 4448):
    with socket.socket() as probe:
        try: probe.bind(('127.0.0.1', port))
        except OSError: raise SystemExit(f'Port {port} is in use; stop that service before running this test.')
with tempfile.TemporaryDirectory(prefix='trpg-ui-test-') as tmp:
    env=os.environ.copy(); env.update(TRPG_DATABASE_PATH=tmp+'/db.sqlite', TRPG_HOST='127.0.0.1', TRPG_PORT='3000')
    dev=subprocess.Popen(['npm','run','dev'],env=env,stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL,start_new_session=True)
    driver=subprocess.Popen(['geckodriver','--port','4448'],stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL,start_new_session=True)
    session=None
    try:
        wait(lambda: urllib.request.urlopen('http://127.0.0.1:3000/health',timeout=1).status==200,'host')
        wait(lambda: urllib.request.urlopen('http://127.0.0.1:1420/',timeout=1).status==200,'frontend')
        wait(lambda: urllib.request.urlopen('http://127.0.0.1:4448/status',timeout=1).status==200,'webdriver')
        session=call('POST','/session',{'capabilities':{'alwaysMatch':{'browserName':'firefox','moz:firefoxOptions':{'args':['-headless']}}}})['sessionId']
        def js(script): return call('POST',f'/session/{session}/execute/sync',{'script':script,'args':[]})
        call('POST',f'/session/{session}/url',{'url':'http://127.0.0.1:1420/'})
        wait(lambda: js("return !!document.querySelector('.demo-create button:not([disabled])')"),'create enabled')
        js("const x=document.querySelector('input[type=number]');x.value='99';x.dispatchEvent(new Event('input',{bubbles:true}));document.querySelector('.demo-create button').click();")
        wait(lambda: js("return !!document.querySelector('.demo-scene')"),'scene created')
        js("[...document.querySelectorAll('.demo-actions button')].find(x=>x.textContent.includes('交谈')).click()")
        wait(lambda: js("return document.querySelector('.demo-message')?.textContent.includes('守夜人')"),'npc response')
        js("[...document.querySelectorAll('.demo-actions button')].find(x=>x.textContent.includes('书房')).click()")
        wait(lambda: js("return document.querySelector('.demo-scene')?.textContent.includes('书房')"),'move')
        for _ in range(10):
            wait(lambda: js("return !![...document.querySelectorAll('.demo-actions button')].find(x=>x.textContent.includes('调查')&&!x.disabled)"),'investigate ready')
            previous=js("return document.querySelector('.demo-scene small').textContent")
            js("[...document.querySelectorAll('.demo-actions button')].find(x=>x.textContent.includes('调查')).click()")
            wait(lambda: js("return document.querySelector('.demo-scene small').textContent") != previous,'roll committed')
            if js("return !!document.querySelector('.demo-clues')"):break
            time.sleep(.3)
        assert js("return !!document.querySelector('.demo-clues')"), 'no clue after repeated attempts'
        call('POST',f'/session/{session}/refresh',{})
        wait(lambda: js("return !!document.querySelector('.demo-clues') && document.querySelector('.demo-scene')?.textContent.includes('书房')"),'save restored')
        print('Firefox 端到端通过：创建角色、NPC、移动、调查、线索和刷新后恢复。')
    finally:
        if session:
            try:call('DELETE',f'/session/{session}')
            except Exception:pass
        for p in (dev,driver):
            try:os.killpg(p.pid,signal.SIGTERM);p.wait(timeout=10)
            except Exception:
                try:os.killpg(p.pid,signal.SIGKILL)
                except ProcessLookupError:pass
