import os,time,base64
from playwright.sync_api import sync_playwright
with sync_playwright() as p:
    b=p.chromium.launch(executable_path='/usr/bin/google-chrome',proxy={'server':os.environ['HTTPS_PROXY'],'bypass':'localhost,127.0.0.1'});c=b.new_context(viewport={'width':1300,'height':800},ignore_https_errors=True);g=c.new_page()
    g.on('console',lambda m:print('  log',m.type,m.text[:200]) if m.type in('error','warning') else None);g.on('pageerror',lambda e:print('  ERR',e))
    g.goto('http://localhost:8123/');g.wait_for_timeout(1500);g.reload();g.wait_for_timeout(800);print('isolated (several cores):',g.evaluate('crossOriginIsolated'))
    cat=base64.b64encode(open('cat.png','rb').read()).decode()
    op="async d=>{await PE.open(new File([await (await fetch('data:image/png;base64,'+d)).blob()],'cat.png',{type:'image/png'}),'new')}"
    g.evaluate(op,cat);g.wait_for_timeout(300);t=time.time();g.click('[data-p=bg]');g.wait_for_timeout(200);g.screenshot(path='c0.png');g.click('#getit');g.wait_for_function("PE.hist.length>0||document.querySelector('#toast').textContent.includes('did not')",timeout=120000);print('background',round(time.time()-t,1),'s');g.wait_for_timeout(300);g.screenshot(path='c1.png')
    a=g.evaluate("(()=>{const x=PE.render().getContext('2d'),f=(a,b)=>x.getImageData(a,b,1,1).data[3];return [f(440,20),f(200,150)]})()");print('alpha background, cat:',a)
    g.evaluate(op,cat);g.wait_for_timeout(300);g.click('[data-p=erase]');r=lambda x,y:g.evaluate(f"(()=>{{const r=document.querySelector('#cv').getBoundingClientRect(),q=PE.S([{x},{y}]);return [r.left+q[0],r.top+q[1]]}})()")
    g.mouse.move(*r(140,110));g.mouse.down();g.mouse.move(*r(175,130),steps=5);g.mouse.move(*r(205,150),steps=5);g.mouse.up();t=time.time();g.click('[data-do=erase]');g.wait_for_timeout(300);g.click('#getit');g.wait_for_function("PE.hist.length>0||document.querySelector('#toast').textContent.includes('did not')",timeout=120000);print('erase',round(time.time()-t,1),'s');g.wait_for_timeout(300);g.screenshot(path='c2.png')
    g.click('#home1');g.click('#hsample');g.wait_for_timeout(200);t=time.time();g.click('[data-p=ocr]');
    try:
        g.wait_for_selector('#words',timeout=90000);print('words',round(time.time()-t,1),'s',repr(g.input_value('#words'))[:300])
    except Exception as e:print('ocr failed',g.inner_text('#toast'))
    # offline
    g.wait_for_timeout(500);c.set_offline(True);g.reload();g.wait_for_timeout(800);print('opens offline:',g.is_visible('#hopen'));b.close()
