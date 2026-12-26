"""Flow Photo Editor build: one editor, several packages.  python build.py <Dark-Prism-Ultra folder>
   out/Photo-Editor.html   single file, nothing to install
   out/web/                the web app (index.html, manifest, service worker, icons, models)
   out/windows.html        the page inside the Windows app"""
import sys,re,json,hashlib,subprocess,shutil
from pathlib import Path
R=Path(__file__).resolve().parent;DPU=Path(sys.argv[1]);O=R/'out';W=O/'web';V=(R/'VERSION').read_text().strip()
W.mkdir(parents=True,exist_ok=True)
# the two models and the runtime are big, so they live with the web app and are fetched once
import urllib.request
for f in('models/background.onnx','models/erase.onnx','models/LICENSES.txt','lib/ort.wasm.min.mjs','lib/ort-wasm-simd-threaded.mjs','lib/ort-wasm-simd-threaded.wasm'):
    q=R/f;q.parent.mkdir(exist_ok=True)
    if not q.exists():print('fetching',f);urllib.request.urlretrieve('https://foaa92.github.io/photo-editor/'+f,q)
js='\n'.join((R/'src'/f).read_text(encoding='utf-8') for f in sorted(p.name for p in (R/'src').glob('*.js') if p.name[0].isdigit()))
for k,f in(('BG','background.onnx'),('ER','erase.onnx')):
    b=(R/'models'/f).read_bytes();js=js.replace(f'__{k}_SIZE__',str(len(b))).replace(f'__{k}_SHA__',hashlib.sha256(b).hexdigest())
app=(R/'src/app.html').read_text(encoding='utf-8').replace('/*APP*/',js).replace('__VERSION__',V)
def out(name,head,conf):
    t=O/'_t.html';t.write_text(app.replace('<!--HEAD-->',head).replace("<script>(()=>{'use strict';",f"<script>{conf}</script><script>(()=>{{'use strict';"),encoding='utf-8');subprocess.run([sys.executable,str(DPU/'build/build.py'),str(t),str(name)],check=True);t.unlink()
    h=Path(name).read_text(encoding='utf-8');h=re.sub(r'(<script>\s*/\* .{0,400}?crystal)',r'\1',h,flags=re.S|re.I);Path(name).write_text(h,encoding='utf-8')
icon='<link rel="icon" href="Crystal/Crystal_Icon.webp">'
out(O/'Photo-Editor.html',icon,"window.KIND='single file'")
out(W/'index.html','<link rel="manifest" href="manifest.webmanifest"><link rel="icon" href="icon-192.png"><link rel="apple-touch-icon" href="icon-192.png">',"window.KIND='web app';window.MODELS_AT='models/';window.LIB='lib/'")
out(O/'windows.html',icon,"window.KIND='Windows app';window.LIB='lib/'")
from PIL import Image
im=Image.open(R/'icon.png').convert('RGBA')
for s in(192,512):im.resize((s,s),Image.LANCZOS).save(W/f'icon-{s}.png')
mask=Image.new('RGBA',(512,512),(2,1,3,255));k=im.resize((380,380),Image.LANCZOS);mask.alpha_composite(k,(66,66));mask.save(W/'icon-maskable.png')
types={'image/png':['.png'],'image/jpeg':['.jpg','.jpeg'],'image/webp':['.webp'],'image/gif':['.gif'],'image/bmp':['.bmp'],'image/avif':['.avif'],'application/x-photoedit':['.photoedit']}
json.dump({'name':'Flow Photo Editor','short_name':'Flow Photo','description':'Mark up pictures and screenshots. Runs on your device.','id':'./','start_url':'./','scope':'./','display':'standalone','background_color':'#020103','theme_color':'#020103','icons':[{'src':'icon-192.png','sizes':'192x192','type':'image/png'},{'src':'icon-512.png','sizes':'512x512','type':'image/png'},{'src':'icon-maskable.png','sizes':'512x512','type':'image/png','purpose':'maskable'}],'file_handlers':[{'action':'./','accept':types}],'share_target':{'action':'./share','method':'POST','enctype':'multipart/form-data','params':{'files':[{'name':'picture','accept':['image/*']}]}},'launch_handler':{'client_mode':'focus-existing'}},open(W/'manifest.webmanifest','w'),indent=1)
(W/'sw.js').write_text((R/'src/sw.js').read_text().replace('__VERSION__',V+'-'+hashlib.sha256(app.encode()).hexdigest()[:8]))
(W/'lib').mkdir(exist_ok=True);(W/'models').mkdir(exist_ok=True)
for f in(R/'lib').iterdir():shutil.copy(f,W/'lib')
for f in('background.onnx','erase.onnx','LICENSES.txt'):shutil.copy(R/'models'/f,W/'models')
(W/'.nojekyll').write_text('');print(V,'built')
