import base64,json
from playwright.sync_api import sync_playwright
ok=lambda n,v,x='':print('PASS' if v else 'FAIL',n,x if not v else '')
with sync_playwright() as p:
    b=p.chromium.launch(executable_path='/usr/bin/google-chrome',args=['--blink-settings=primaryPointerType=2,availablePointerTypes=2,primaryHoverType=1,availableHoverTypes=1']);d=dict(p.devices['Pixel 7']);d.pop('default_browser_type',None);c=b.new_context(**d);c.add_init_script("navigator.canShare=()=>true;navigator.share=async o=>{window._sh=o.files[0].name+' '+o.files[0].size}");g=c.new_page();err=[];g.on('pageerror',lambda e:err.append(str(e)))
    g.goto('http://localhost:8124/');g.wait_for_timeout(1500);g.reload();g.wait_for_timeout(700);J=g.evaluate;g.screenshot(path='p0.png');ok('phone words',g.inner_text('#hopen')=='Choose a picture',g.inner_text('#hopen'))
    g.tap('#hsample');g.wait_for_timeout(300)
    def at(x,y):return J(f"(()=>{{const r=document.querySelector('#cv').getBoundingClientRect(),q=PE.S([{x},{y}]);return [r.left+q[0],r.top+q[1]]}})()")
    for q in((200,820),(500,470),(900,820)):g.touchscreen.tap(*at(*q));g.wait_for_timeout(420)
    ok('hint says tap','click' not in g.inner_text('#hint').lower(),g.inner_text('#hint'));g.tap('#done');g.wait_for_timeout(200);ok('arrow by tapping',J('PE.D.items[0]&&PE.D.items[0].pts.length')==3);g.screenshot(path='p1.png')
    # two finger zoom through real touch events
    s=c.new_cdp_session(g);x,y=at(800,450);z=J('PE.V.s');T=lambda t,k:s.send('Input.dispatchTouchEvent',{'type':t,'touchPoints':[] if t=='touchEnd' else [{'x':x-k,'y':y,'id':1},{'x':x+k,'y':y,'id':2}]})
    T('touchStart',30);[T('touchMove',30+8*i) for i in range(1,9)];T('touchEnd',0);g.wait_for_timeout(200);ok('pinch zooms',J('PE.V.s')>z*2,J('PE.V.s')/z);ok('pinch draws nothing',J('PE.D.items.length')==1);g.tap('#zfit')
    r=J("[...document.querySelectorAll('.top button')].filter(e=>e.offsetParent).map(e=>e.getBoundingClientRect().right)");ok('all top buttons on screen',max(r)<=J('innerWidth'),r)
    g.tap('#copy');g.wait_for_timeout(500);ok('share',(J('window._sh')or'').startswith('Sample_marked.png'),J('window._sh'));g.tap('#adjust');g.wait_for_timeout(400);g.screenshot(path='p2.png')
    g.tap('#adjust');g.wait_for_timeout(300);g.tap('#guide');g.wait_for_timeout(200);g.tap('[data-g=crop]');g.wait_for_timeout(500);b2=J("(()=>{const r=document.querySelector('.tl[data-t=crop]').getBoundingClientRect();return [r.left,r.right,innerWidth]})()");ok('guide scrolls the tool into view',b2[0]>=0 and b2[1]<=b2[2],b2);g.screenshot(path='p3.png');g.tap('#gcard [data-g=stop]')
    # shared in from another app
    J("""()=>{const c=document.createElement('canvas');c.width=321;c.height=200;return new Promise(r=>c.toBlob(b=>{const f=document.createElement('form');f.method='POST';f.action='share';f.enctype='multipart/form-data';const i=document.createElement('input');i.type='file';i.name='picture';const t=new DataTransfer();t.items.add(new File([b],'Été 1.png',{type:'image/png'}));i.files=t.files;f.append(i);document.body.append(f);f.submit();r()}))}""");g.wait_for_timeout(1500);ok('shared picture opens',J("PE.D&&PE.D.base.width+PE.D.name")=='321Été 1',J("PE.D&&PE.D.name+location.href"))
    # iPhone colour sums match Chrome's
    dif=J("""()=>{const f=()=>{PE.start(PE.sample(),'x');Object.assign(PE.D.adj,{b:20,c:-15,s:40});return PE.render().getContext('2d').getImageData(0,0,1600,900).data};window.NOFILTER=0;const a=f();window.NOFILTER=1;const b=f();let m=0;for(let i=0;i<a.length;i++)m=Math.max(m,Math.abs(a[i]-b[i]));return m}""");ok('iPhone colour matches',dif<=3,dif)
    print('errors',err);b.close()
