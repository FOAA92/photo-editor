import sys,io,json,threading,http.server,functools,time
from playwright.sync_api import sync_playwright
from PIL import Image
import numpy as np
SRC=sys.argv[1] if len(sys.argv)>1 else 'file://'+__import__('os').path.abspath('out/Photo-Editor.html')
P=F=0
def ok(n,v,x=''):
    global P,F
    if v:P+=1
    else:F+=1;print('FAIL',n,x)
with sync_playwright() as p:
    b=p.chromium.launch(executable_path='/usr/bin/google-chrome');c=b.new_context(viewport={'width':1440,'height':860},permissions=['clipboard-read','clipboard-write'],accept_downloads=True);g=c.new_page();err=[]
    g.on('pageerror',lambda e:err.append(str(e)));g.on('console',lambda m:err.append(m.text) if m.type=='error' else None)
    g.goto(SRC);g.wait_for_timeout(600);J=g.evaluate;W=g.wait_for_timeout
    g.screenshot(path='a0.png')
    def at(x,y):return J(f"(()=>{{const r=document.querySelector('#cv').getBoundingClientRect(),q=PE.S([{x},{y}]);return [r.left+q[0],r.top+q[1]]}})()")
    def ck(x,y,w=130):W(w);g.mouse.move(*at(x,y));g.mouse.click(*at(x,y))
    def dr(x,y,X,Y,n=6):
        W(60);g.mouse.move(*at(x,y));g.mouse.down();g.mouse.move(*at((x+X)/2,(y+Y)/2),steps=3);g.mouse.move(*at(X,Y),steps=n);g.mouse.up();W(60)
    T=lambda t:g.click(f'.tl[data-t={t}]');N=lambda:J('PE.D.items.length');L=lambda k:J(f'PE.D.items[PE.D.items.length-1].{k}')
    g.click('#hsample');W(200);ok('sample opens',J('PE.D.base.width')==1600)
    ck(200,820);ck(500,470);ck(900,820);g.keyboard.press('Enter');ok('arrow 3 points',L('pts.length')==3)
    g.keyboard.press('Escape');T('ring');dr(560,130,1010,460);ok('ring',L('pts.length')==8)
    T('pen');dr(100,480,500,500);ok('pen',L('t')=='pen')
    T('hl');dr(100,372,260,374);ok('hl',L('t')=='hl')
    T('text');ck(1100,30);W(80);g.keyboard.type('Hello Remy');g.keyboard.press('Control+Enter');ok('text',L('text')=='Hello Remy')
    T('callout');dr(1300,300,1300,480);W(80);g.keyboard.type('Six people');ck(30,700);ok('callout',L('text')=='Six people' and L('tails.length')==1,J('JSON.stringify(PE.D.items.at(-1))'))
    T('step');[ck(x,600) for x in(620,760,900)];ok('steps',N()==9,N())
    T('rect');dr(70,140,510,450);T('ell');dr(1080,520,1300,700);T('stamp');ck(1450,600)
    T('mag');dr(700,250,380,600);ok('mag',L('t')=='mag')
    T('hide');dr(1100,740,1400,790);ok('hide',L('t')=='hide');W(100);g.screenshot(path='a1.png')
    im=J("(()=>{const c=PE.render(),d=c.getContext('2d').getImageData(1250,765,1,1).data;return [d[0],d[1],d[2]]})()");ok('hidden is solid',im==[17,17,17],im)
    g.click('#opts [data-seg=mode] button:nth-child(2)');W(80);ok('scrambled',L('mode')=='pixel')
    T('spot');dr(560,130,1010,820);W(100);ok('spot',L('t')=='spot');n=N();g.keyboard.press('Control+z');ok('undo',N()==n-1);g.keyboard.press('Control+y');ok('redo',N()==n);g.keyboard.press('Control+z')
    # select, move, nudge, delete, renumber, duplicate
    T('select');ck(620,600);ok('select step',J('PE.D.items[PE.sel].t')=='step');n=N();g.keyboard.press('ArrowRight');ok('nudge',N()==n);g.keyboard.press('Control+d');ok('copy it',N()==n+1);g.keyboard.press('Delete');ok('delete',N()==n)
    # background + sliders
    g.click('#fron');W(150);ok('frame',J('PE.render().width')>1600);g.screenshot(path='a2.png');sz=J('[PE.render().width,PE.render().height]')
    with g.expect_download() as d:g.click('#save')
    d.value.save_as('o.png');ok('save size',list(Image.open('o.png').size)==sz)
    g.click('#more')
    with g.expect_download() as d:g.click('[data-m=proj]')
    d.value.save_as('o.photoedit');ok('project name',d.value.suggested_filename.endswith('.photoedit'));n=N()
    g.click('#fron')
    # crop
    T('crop');W(80);dr(500,100,1100,860);g.click('[data-do=crop]');W(150);ok('crop',abs(J('PE.D.base.width')-600)<4,J('PE.D.base.width'));ok('marks kept',N()==n)
    s=J("PE.D.items.find(i=>i.t=='step').x");ok('marks moved with crop',abs(s-121)<4,s)
    g.click('[data-p=turn]');W(80);ok('turn',abs(J('PE.D.base.height')-600)<4);g.click('[data-p=flip]');g.click('[data-p=size]');g.fill('#rw','380');g.click('#rgo');W(80);ok('resize',J('PE.D.base.width')==380)
    for _ in range(4):g.keyboard.press('Control+z')
    ok('undo back to full size',J('PE.D.base.width')==1600)
    T('strip');dr(10,300,30,500);W(80);ok('cut strip',abs(J('PE.D.base.height')-700)<4,J('PE.D.base.height'));g.keyboard.press('Control+z')
    # reopen project
    J("""async t=>{await PE.open(new File([t],'x.photoedit'),'new')}""",open('o.photoedit').read());W(200);ok('project reopens',N()==n and J('PE.D.fr.on'))
    bad=J("""async()=>{await PE.open(new File([JSON.stringify({app:'photo-editor',base:'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==',items:[{t:'zzz'},{t:'arrow',pts:'x'},{t:'text',text:'a',x:1,y:1,c:'red;'},null]})],'x.photoedit'),'new');return JSON.stringify(PE.D.items)}""");ok('bad project cleaned',json.loads(bad)[0]['c']=='#8f00ff' and len(json.loads(bad))==1,bad)
    # copy, paste asks, join
    J("PE.start(PE.sample(),'Two')");T('arrow');ck(200,820);ck(600,500);g.keyboard.press('Enter');g.click('#copy');W(700);g.keyboard.press('Escape');g.click('#hint',force=True) if False else None
    g.keyboard.press('Control+v');W(600);ok('paste asks',g.is_visible('[data-a=add]'));g.screenshot(path='a3.png');g.click('[data-a=right]');W(200);ok('join',J('PE.D.base.width')==3200,J('PE.D.base.width'))
    # drop adds on top zone
    J("""()=>{const c=document.createElement('canvas');c.width=300;c.height=200;c.getContext('2d').fillRect(0,0,300,200);return new Promise(r=>c.toBlob(b=>{const t=new DataTransfer();t.items.add(new File([b],'My photo.png',{type:'image/png'}));const f=(n,e)=>e.dispatchEvent(new DragEvent(n,{dataTransfer:t,bubbles:true,cancelable:true}));f('dragenter',document.body);window._v=!document.querySelector('#drop').hidden;f('drop',document.querySelector('[data-z=add]'));setTimeout(r,400)}))}""");ok('drop on top',L('t')=='image' and J('_v'))
    # home + recents
    g.click('#home1');W(2500);ok('recents',J("document.querySelectorAll('.rec').length")>=2,J("document.querySelectorAll('.rec').length"));g.screenshot(path='a4.png');g.click('.rec .go');W(400);ok('recent opens with marks',N()>0)
    # settings
    g.click('#gear');W(200);g.screenshot(path='a5.png');g.click('[data-key=arrow]');g.keyboard.press('q');ok('key changed',g.inner_text('[data-key=arrow]')=='Q');g.keyboard.press('Escape');g.keyboard.press('v');g.keyboard.press('q');ok('new key works',J('PE.tool')=='arrow')
    # guides, every tour
    J("PE.start(PE.sample(),'G')")
    def hub(i):g.click('#guide');W(150);g.click(f'[data-g={i}]');W(350)
    ttl=lambda:g.inner_text('#gcard h2') if g.is_visible('#gcard') else ''
    T('select');hub('arrow');ok('g1',ttl()=='Press Arrow',ttl());T('arrow');W(300);g.screenshot(path='a6.png');ck(290,680);W(300);ck(600,480);ck(1000,700);W(300);ok('g finish',ttl()=='Finish it',ttl());g.click('#done');W(300);ok('g bend',ttl()=='Bend it more',ttl())
    g.click('#guide');ok('stopped',not g.is_visible('#gcard') and g.inner_text('#guide')=='Continue guide');g.click('#guide');g.click('.tour.go');W(300);ok('continues',ttl()=='Bend it more',ttl());dr(1000,700,1200,500);W(300);ok('g line',ttl()=='Change the line',ttl());g.click('#opts [data-seg] button:nth-child(2)');W(300);ok('tour 1 done',ttl()=='')
    J("PE.start(PE.sample(),'G')");hub('explain');T('step');W(300);[ck(x,300) for x in(200,700,1200)];W(300);ok('g callout',ttl()=='Press Callout',ttl());T('callout');W(300);dr(300,600,700,700);W(100);g.keyboard.type('Here');ck(1500,860);W(300);ok('tour 2 done',ttl()=='',ttl())
    J("PE.start(PE.sample(),'G')");hub('hide');T('hide');W(300);dr(200,200,500,400);W(300);g.click('#opts [data-seg] button:nth-child(2)');W(300);ok('tour 3 done',ttl()=='',ttl())
    J("PE.start(PE.sample(),'G')");hub('show');T('mag');W(300);dr(200,200,700,500);W(300);g.click('#fron');W(300);ok('tour 4 done',ttl()=='',ttl())
    J("PE.start(PE.sample(),'G')");hub('crop');T('crop');W(300);dr(200,200,900,600);W(300);g.click('[data-do=crop]');W(300);ok('tour 5 done',ttl()=='',ttl())
    hub('out');g.click('[data-g=skip]');W(300);g.click('#copy');W(700);g.click('#gcard [data-g=skip]');W(300);ok('tour 6 done',ttl()=='',ttl())
    # phone
    J("PE.start(PE.sample(),'Phone')");g.set_viewport_size({'width':390,'height':800});W(400);g.screenshot(path='a7.png');ok('no sideways scroll',J('document.documentElement.scrollWidth')<=390)
    print('passed',P,'failed',F,'errors',err);b.close()
