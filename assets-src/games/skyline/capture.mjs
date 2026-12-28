/**
 * Skyline Swinger çizimlerini oyunun kendisinden saydam PNG olarak alır.
 * Oyun klasöründe, `npm run build` sonrası çalıştır (oyuna hiçbir şey yazmaz):
 *   cd ../skyline_swinger && node <site>/assets-src/games/skyline/capture.mjs <site>/assets-src/games/skyline
 * Oyun dokuların kaynağını GPU'ya yükleyince sildiği için canvas okunamıyor;
 * siyah ve beyaz zeminde çizilen iki karenin farkından alfa çıkarılıyor.
 */
import fs from 'node:fs';
import { pathToFileURL } from 'node:url';
const { open } = await import(pathToFileURL(process.cwd()+'/scripts/lib/drive.mjs').href);
const out = process.argv[2]; fs.mkdirSync(out,{recursive:true});
const g = await open({ w: 480, h: 1040, dpr: 1, res: 3, store: { coach:'1', best:'2140' } });
await g.scene('play',{level:'l1'}); await g.run(600); await g.render(true);
await g.page.evaluate(() => {
  const G=window.__game, p=G.scene.getScene('play'); window.P=p;
  window.B0=p.spawner.buildings.find(b=>b&&b.parts).constructor; window.Z0=p.spawner.buildings.find(b=>b&&b.parts);
  for(const s of G.scene.getScenes(true)) G.scene.sleep(s.sys.settings.key);
  G.scene.add('cap',{create(){}},true);
});
await g.run(60);
const r = await g.page.evaluate(async () => {
  const G=window.__game, cap=G.scene.getScene('cap'), W=G.canvas.width,H=G.canvas.height; let clock=1e6;
  const cam=cap.cameras.main; cam.setZoom(1); cam.setScroll(0,0);
  const grab=(col,x,y,w,h)=>{ cam.setBackgroundColor(col); let c=document.createElement('canvas'); c.width=w;c.height=h; const k=c.getContext('2d',{willReadFrequently:true});
    G.renderer.once('postrender',()=>k.drawImage(G.canvas,x,y,w,h,0,0,w,h)); G.step(clock+=16,16); return k.getImageData(0,0,w,h); };
  const matte=(x,y,w,h)=>{ const b=grab('#000000',x,y,w,h), q=grab('#ffffff',x,y,w,h), o=new ImageData(w,h);
    for(let i=0;i<b.data.length;i+=4){ const a=255-Math.max(0,Math.min(255,((q.data[i]-b.data[i])+(q.data[i+1]-b.data[i+1])+(q.data[i+2]-b.data[i+2]))/3)); o.data[i+3]=a; if(a>0) for(let j=0;j<3;j++) o.data[i+j]=Math.min(255,b.data[i+j]*255/a); }
    return o; };
  const save=(im)=>{ const c=document.createElement('canvas'); c.width=im.width;c.height=im.height;c.getContext('2d').putImageData(im,0,0); return c; };
  const url=c=>c.toDataURL('image/png').split(',')[1];
  const files={}, info={W,H};
  // --- arka plan katmanlari
  const tex=(name,key,s,frame,light)=>{ const i=cap.add.image(0,0,key,frame).setOrigin(0,0).setScale(s); const l=light&&cap.add.image(0,0,key+':l').setOrigin(0,0).setScale(s).setBlendMode(1);
    const w=Math.min(W,Math.round(i.width*s)),h=Math.round(i.height*s); files[name]=url(save(matte(0,0,w,h))); info[name]=[w,h]; i.destroy(); l&&l.destroy(); };
  tex('sky','bd-sky-0',1); tex('orb','bd-orb-0',2); tex('dots','bd-dots',1.25); tex('stars','bd-stars',1.5);
  for(const n of ['far','mid','near']) tex(n,'bd-'+n+'-0',1.25,undefined,true);
  tex('bridge','bd-m-bridge',1.25,undefined,true); for(const n of ['maiden','galata','ferry']) tex(n,'bd-m-'+n,2,undefined,true);
  tex('cloud0','bd-cloud0',1.5); tex('cloud1','bd-cloud1',1.5); tex('haze','bd-haze',1); tex('road','st-road',1.25); tex('kerb','st-kerb',2); tex('glow','st-glow',2);
  const fr=G.textures.get('coin-kit').getFrameNames().filter(f=>/^s\d+$/.test(f)); info.coinFrames=fr;
  { const c=document.createElement('canvas'); c.width=48*fr.length; c.height=48; fr.forEach((f,i)=>{ const s=cap.add.image(24,24,'coin-kit',f); s.setScale(2); c.getContext('2d').drawImage(save(matte(0,0,48,48)),i*48,0); s.destroy(); }); files.coins=url(c); }
  // --- binalar: oyunun Building sinifi
  { const c=[]; const list=[[14,84,250,3],[140,112,190,17],[300,76,300,8],[424,112,232,29],[14,112,268,41],[150,84,176,5],[290,112,310,12],[424,76,214,33]];
    for(let row=0;row<2;row++){ const bs=list.slice(row*4,row*4+4).map(([x,w,h,sd])=>{ const b=new window.B0(cap,x+sd*0,w,736-h); return b; });
      cam.setZoom(2.6); cam.setOrigin(0,0); cam.setScroll(0,736-360); 
      files['bld'+row]=url(save(matte(0,0,W,Math.round(362*2.6)))); bs.forEach(b=>b.destroy()); }
    cam.setZoom(1); cam.setScroll(0,0); info.bld=list; }
  // --- kahraman dongusu
  const D=3, C=240, CW=264, CX=148, N=48, COLS=8, GR=500, L=170, A=Math.PI/4, V=240, vx0=V*Math.SQRT1_2, Tf=2*vx0/GR, Df=vx0*Tf;
  const th=[-A], tm=[0], sp=a=>Math.sqrt(V*V+2*GR*L*(Math.cos(a)-Math.cos(A))), K=400;
  for(let i=1;i<=K;i++){ const a0=-A+(i-1)*2*A/K,a1=-A+i*2*A/K; tm.push(tm[i-1]+L*(a1-a0)/sp((a0+a1)/2)); th.push(a1); }
  const Ts=tm[K],T=Ts+Tf,span=2*L*Math.sin(A)+Df;
  const at=t=>{ const n=Math.floor(t/T+1e-9),u=t-n*T,bx=n*span; if(u<Ts){ let i=1; while(i<K&&tm[i]<u)i++; const f=(u-tm[i-1])/(tm[i]-tm[i-1]),a=th[i-1]+f*(th[i]-th[i-1]),s=sp(a),ax=bx+L*Math.sin(A);
      return {n,sw:true,u,x:ax+L*Math.sin(a),y:L*Math.cos(a)-L*Math.cos(A),vx:s*Math.cos(a),vy:-s*Math.sin(a),ax,ay:-L*Math.cos(A)}; }
    const q=u-Ts; return {n,sw:false,q,x:bx+2*L*Math.sin(A)+vx0*q,y:-vx0*q+GR*q*q/2,vx:vx0,vy:-vx0+GR*q}; };
  const Fig=P.heroView.fig.constructor, f=new Fig(cap,0,0,{skin:'teal',scale:D,accents:false,pose:'swing'}); f.setCat(P.roofCat.cat);
  const sheet=document.createElement('canvas'); sheet.width=CW*COLS; sheet.height=C*N/COLS; const cx=sheet.getContext('2d'), hand=[], dt=2*T/N, sub=6; let sw=null;
  for(let k=0;k<N*3;k++){ let m; for(let s=1;s<=sub;s++){ m=at((k-1+s/sub)*dt+4*T);
      if(m.sw!==sw){ sw=m.sw; if(sw){ f.setPose('swing'); f.spin=0; } else f.setPose(m.n%2?'flip':'rise'); }
      if(!m.sw){ if(m.n%2){ const e=Math.min(1,m.q/(Tf*.85)); f.spin=Math.PI*2*(e*e*(3-2*e)); if(e>=1){ f.spin=0; f.setPose('fall'); } } else if(m.vy>60) f.setPose('fall'); }
      f.setPosition(m.x*D,m.y*D); f.setMotion(m.vx,m.vy); if(m.sw) f.aim(m.ax*D,m.ay*D); else f.aim(null); f.update(dt/sub); }
    if(k>=N*2){ const h=f.hand; hand.push([+(h.x/D-m.x).toFixed(1),+(h.y/D-m.y).toFixed(1)]); const ox=f.x,oy=f.y; f.setPosition(CX,C/2); cx.drawImage(save(matte(0,0,CW,C)),((k-2*N)%COLS)*CW,Math.floor((k-2*N)/COLS)*C); f.setPosition(ox,oy); } }
  files.hero=url(sheet); Object.assign(info,{hand,T,Ts,Tf,span,L,A,V,G:GR,N,COLS,CELL:[CW/D,C/D],ORIGIN:[CX/D,C/2/D]});
  return {files,info};
});
for(const [k,v] of Object.entries(r.files)) fs.writeFileSync(out+'/'+k+'.png',Buffer.from(v,'base64'));
fs.writeFileSync(out+'/info.json',JSON.stringify(r.info)); console.log(JSON.stringify(r.info),g.errors.slice(0,5)); await g.close();
