const { chromium } = require('playwright');
const F='file:///tmp/claude-0/-home-user-video-editing/ff55d6a0-9c63-55d4-b4cc-e8d298418a95/scratchpad/npmf';
const css=`
@font-face{font-family:Cairo;src:url(${F}/fontsource-cairo-5.3.0/package/files/cairo-arabic-800-normal.woff2);font-weight:800}
@font-face{font-family:CairoL;src:url(${F}/fontsource-cairo-5.3.0/package/files/cairo-arabic-400-normal.woff2);font-weight:400}
@font-face{font-family:Bebas;src:url(${F}/fontsource-bebas-neue-5.3.0/package/files/bebas-neue-latin-400-normal.woff2)}
html,body{margin:0;width:1080px;height:1920px;background:transparent;overflow:hidden}
.c{position:absolute;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center;color:#fff;text-shadow:0 4px 30px rgba(0,0,0,.55)}
.en{font-family:Bebas,sans-serif;letter-spacing:.32em;}
.ar{font-family:Cairo;font-weight:800;direction:rtl}
.arl{font-family:CairoL;direction:rtl}
.line{width:120px;height:3px;background:#E8B04B;margin:28px 0}
.gold{color:#E8B04B}
.lab{position:absolute;left:80px;bottom:300px;color:#fff;text-shadow:0 4px 24px rgba(0,0,0,.6)}
.num{font-family:Bebas;font-size:44px;letter-spacing:.3em;color:#E8B04B}
.bar{width:90px;height:3px;background:#E8B04B;margin:14px 0 18px}
`;
const pages={
 title:`<div class=c><img src="logo_white.png" style="width:170px;margin-bottom:10px;filter:drop-shadow(0 4px 20px rgba(0,0,0,.5))"><div class="arl gold" style="font-size:46px;margin-top:10px">قريباً</div><div class=line></div>
  <div class=en style="font-size:120px;line-height:1">SMASH</div>
  <div class=en style="font-size:120px;line-height:1">TWISTER</div>
  <div class=en style="font-size:120px;line-height:1">WAFFLE</div><div class=line></div>
  <div class=ar style="font-size:58px">سماش · تويستر · وافل</div></div>`,
 smash:`<div class=lab><div class=num>01</div><div class=bar></div><div class=en style="font-size:120px;line-height:.95">SMASH<br>BURGER</div><div class=ar style="font-size:56px;text-align:left">سماش برجر</div></div>`,
 waffle:`<div class=lab><div class=num>02</div><div class=bar></div><div class=en style="font-size:130px;line-height:.95">WAFFLE</div><div class=ar style="font-size:56px;text-align:left">وافل</div></div>`,
 twister:`<div class=lab><div class=num>03</div><div class=bar></div><div class=en style="font-size:130px;line-height:.95">TWISTER</div><div class=ar style="font-size:56px;text-align:left">تويستر</div></div>`,
 end:`<div class=c style="background:radial-gradient(ellipse at 50% 40%,#22769f 0%,#186389 55%,#0f4663 100%);text-shadow:none"><img src="logo_white.png" style="width:330px"><div class=line style="margin:60px 0 34px"></div><div class=ar style="font-size:120px;line-height:1.2">قريباً</div><div class=en style="font-size:60px;color:#E8B04B;margin-top:6px">COMING SOON</div>
  <div class=ar style="font-size:46px;margin-top:40px;opacity:.92">سماش برجر · تويستر · وافل</div></div>`,
 wm:`<img src="logo_white.png" style="position:absolute;right:64px;top:90px;width:84px;opacity:.85;filter:drop-shadow(0 3px 12px rgba(0,0,0,.5))">`,
};
(async()=>{const b=await chromium.launch();const p=await b.newPage({viewport:{width:1080,height:1920}});
for(const [k,h] of Object.entries(pages)){require('fs').writeFileSync('ov/'+k+'.html','<meta charset=utf-8><style>'+css+'</style>'+h);await p.goto(F.replace('/npmf','')+'/ov/'+k+'.html');console.log(k, await p.evaluate(async()=>{const r=await Promise.allSettled(['120px Bebas','800 50px Cairo','50px CairoL'].map(f=>document.fonts.load(f,'SMASH سماش')));await document.fonts.ready;return r.map(x=>x.status+':'+(x.value?x.value.length:x.reason))}));await p.waitForTimeout(300);
await p.screenshot({path:'ov/'+k+'.png',omitBackground:true});}
await b.close();})();
