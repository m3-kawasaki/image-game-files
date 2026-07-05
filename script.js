const cv = document.getElementById('cv');
const ctx = cv.getContext('2d', {willReadFrequently:true});
const W = cv.width, H = cv.height;

// ── 状態 ──
let mode = 'mosaic';
let images = [];          // {name, label, source(canvas or img)}
let currentIdx = -1;
let mosaicStep = 0;       // 0=最大モザイク
const MOSAIC_BLOCKS = [8, 14, 26, 48, 90, 9999]; // 縦方向の分割数（大きいほど鮮明）
let currentFilter = 'grayscale';
let filterHidden = false;

// ── オフスクリーン（元画像を W×H にフィット描画したもの）──
const src = document.createElement('canvas');
src.width = W; src.height = H;
const sctx = src.getContext('2d', {willReadFrequently:true});

/* =========================================================
   サンプル画像（手続き的に描画＝著作権フリー）
   ========================================================= */
function drawLighthouse(c){
  const x=c.getContext('2d'); const w=c.width,h=c.height;
  const g=x.createLinearGradient(0,0,0,h); g.addColorStop(0,'#0b2545'); g.addColorStop(.6,'#3a6ea5'); g.addColorStop(1,'#c9d6df');
  x.fillStyle=g; x.fillRect(0,0,w,h);
  x.fillStyle='#f9d976'; x.beginPath(); x.arc(w*.8,h*.28,34,0,7); x.fill(); // 太陽
  x.fillStyle='#274156'; x.beginPath(); x.moveTo(0,h*.8); x.quadraticCurveTo(w*.3,h*.62,w,h*.78); x.lineTo(w,h); x.lineTo(0,h); x.fill(); // 岬
  // 灯台
  const lx=w*.4;
  x.fillStyle='#eef2f5'; x.beginPath(); x.moveTo(lx-26,h*.78); x.lineTo(lx-16,h*.34); x.lineTo(lx+16,h*.34); x.lineTo(lx+26,h*.78); x.fill();
  x.fillStyle='#d1495b'; for(let i=0;i<4;i++){x.fillRect(lx-24+i*0,h*.72-i*90*0,0,0);} 
  x.fillStyle='#d1495b'; x.beginPath(); x.moveTo(lx-23,h*.66); x.lineTo(lx-17,h*.42); x.lineTo(lx+17,h*.42); x.lineTo(lx+23,h*.66); x.closePath();
  x.save(); x.clip();
  for(let i=0;i<6;i++){ x.fillStyle=i%2?'#d1495b':'#eef2f5'; x.fillRect(lx-30,h*.42+i*(h*.24/6),60,h*.24/6);} x.restore();
  x.fillStyle='#3a3a3a'; x.fillRect(lx-14,h*.28,28,h*.06); // ランプ室
  x.fillStyle='#f9d976'; x.fillRect(lx-9,h*.30,18,h*.03);
  x.fillStyle='#233'; x.beginPath(); x.moveTo(lx-18,h*.28); x.lineTo(lx,h*.22); x.lineTo(lx+18,h*.28); x.fill();
}
function drawCat(c){
  const x=c.getContext('2d'); const w=c.width,h=c.height;
  x.fillStyle='#2b2d42'; x.fillRect(0,0,w,h);
  const g=x.createRadialGradient(w/2,h*.55,20,w/2,h*.55,w*.5); g.addColorStop(0,'#3d405b'); g.addColorStop(1,'#22223b');
  x.fillStyle=g; x.fillRect(0,0,w,h);
  const cx=w/2, cy=h*.56;
  x.fillStyle='#4a4e69';
  x.beginPath(); x.moveTo(cx-90,cy-70); x.lineTo(cx-55,cy-15); x.lineTo(cx-115,cy-10); x.fill(); // 左耳
  x.beginPath(); x.moveTo(cx+90,cy-70); x.lineTo(cx+55,cy-15); x.lineTo(cx+115,cy-10); x.fill(); // 右耳
  x.beginPath(); x.ellipse(cx,cy,105,92,0,0,7); x.fill(); // 顔
  // 目
  x.fillStyle='#e9c46a'; x.beginPath(); x.ellipse(cx-42,cy-8,20,26,0,0,7); x.ellipse(cx+42,cy-8,20,26,0,0,7); x.fill();
  x.fillStyle='#111'; x.beginPath(); x.ellipse(cx-42,cy-8,6,22,0,0,7); x.ellipse(cx+42,cy-8,6,22,0,0,7); x.fill();
  // 鼻・口
  x.fillStyle='#e07a5f'; x.beginPath(); x.moveTo(cx-10,cy+26); x.lineTo(cx+10,cy+26); x.lineTo(cx,cy+38); x.fill();
  x.strokeStyle='#cbd5e1'; x.lineWidth=2;
  x.beginPath(); x.moveTo(cx,cy+38); x.lineTo(cx,cy+50); x.moveTo(cx,cy+50); x.quadraticCurveTo(cx-16,cy+58,cx-26,cy+48);
  x.moveTo(cx,cy+50); x.quadraticCurveTo(cx+16,cy+58,cx+26,cy+48); x.stroke();
  // ひげ
  x.beginPath();
  x.moveTo(cx-30,cy+30); x.lineTo(cx-120,cy+18); x.moveTo(cx-30,cy+40); x.lineTo(cx-122,cy+44);
  x.moveTo(cx+30,cy+30); x.lineTo(cx+120,cy+18); x.moveTo(cx+30,cy+40); x.lineTo(cx+122,cy+44); x.stroke();
}
function drawCar(c){
  const x=c.getContext('2d'); const w=c.width,h=c.height;
  const g=x.createLinearGradient(0,0,0,h); g.addColorStop(0,'#ffd6a5'); g.addColorStop(1,'#fec5bb');
  x.fillStyle=g; x.fillRect(0,0,w,h*.72);
  x.fillStyle='#6b705c'; x.fillRect(0,h*.72,w,h*.28); // 地面
  const bx=w*.5, by=h*.55, bw=380, bh=90;
  x.fillStyle='#e63946'; // 車体下部
  x.beginPath(); x.moveTo(bx-bw/2,by); x.lineTo(bx+bw/2,by); x.quadraticCurveTo(bx+bw/2+20,by,bx+bw/2+18,by-bh*.5);
  x.lineTo(bx+bw/2+8,by-bh); x.lineTo(bx-bw/2-8,by-bh); x.lineTo(bx-bw/2-18,by-bh*.5); x.quadraticCurveTo(bx-bw/2-20,by,bx-bw/2,by); x.fill();
  // キャビン
  x.fillStyle='#d62828';
  x.beginPath(); x.moveTo(bx-120,by-bh); x.lineTo(bx-80,by-bh-70); x.lineTo(bx+90,by-bh-70); x.lineTo(bx+130,by-bh); x.fill();
  x.fillStyle='#a8dadc'; // 窓
  x.beginPath(); x.moveTo(bx-100,by-bh-4); x.lineTo(bx-70,by-bh-58); x.lineTo(bx-6,by-bh-58); x.lineTo(bx-6,by-bh-4); x.fill();
  x.beginPath(); x.moveTo(bx+8,by-bh-4); x.lineTo(bx+8,by-bh-58); x.lineTo(bx+80,by-bh-58); x.lineTo(bx+112,by-bh-4); x.fill();
  // タイヤ
  x.fillStyle='#1d1d1d';
  [[bx-110,by],[bx+110,by]].forEach(([wx,wy])=>{x.beginPath(); x.arc(wx,wy,42,0,7); x.fill(); x.fillStyle='#adb5bd'; x.beginPath(); x.arc(wx,wy,16,0,7); x.fill(); x.fillStyle='#1d1d1d';});
  x.fillStyle='#ffe066'; x.beginPath(); x.arc(bx+bw/2+2,by-bh*.55,10,0,7); x.fill(); // ヘッドライト
}
function drawMountain(c){
  const x=c.getContext('2d'); const w=c.width,h=c.height;
  x.fillStyle='#90e0ef'; x.fillRect(0,0,w,h);
  const g2=x.createLinearGradient(0,0,0,h*.7); g2.addColorStop(0,'#caf0f8'); g2.addColorStop(1,'#48cae4');
  x.fillStyle=g2; x.fillRect(0,0,w,h*.7);
  // 遠景の山
  x.fillStyle='#5c677d'; x.beginPath(); x.moveTo(0,h*.6); x.lineTo(w*.28,h*.28); x.lineTo(w*.55,h*.6); x.fill();
  x.fillStyle='#6c757d'; x.beginPath(); x.moveTo(w*.4,h*.6); x.lineTo(w*.7,h*.2); x.lineTo(w,h*.6); x.fill();
  // 富士山型の主峰
  x.fillStyle='#495867'; x.beginPath(); x.moveTo(w*.12,h*.72); x.lineTo(w*.5,h*.16); x.lineTo(w*.88,h*.72); x.fill();
  x.fillStyle='#f8f9fa'; x.beginPath(); x.moveTo(w*.5,h*.16); x.lineTo(w*.4,h*.36); x.quadraticCurveTo(w*.45,h*.30,w*.5,h*.34); x.quadraticCurveTo(w*.56,h*.30,w*.6,h*.36); x.fill(); // 雪
  x.fillStyle='#2d6a4f'; x.fillRect(0,h*.72,w,h*.28); // 裾野
  x.fillStyle='#40916c'; for(let i=0;i<14;i++){const px=Math.random()*w,py=h*.72+Math.random()*h*.26; x.beginPath(); x.arc(px,py,10,0,7); x.fill();}
}
const SAMPLES = [
  {name:'sample_lighthouse', label:'灯台', draw:drawLighthouse},
  {name:'sample_mountain',   label:'山（富士山型）', draw:drawMountain},
  {name:'sample_cat',        label:'ネコ', draw:drawCat},
  {name:'sample_car',        label:'自動車', draw:drawCar},
];

/* =========================================================
   元画像を src キャンバスへ「はめ込み」描画
   ========================================================= */
function loadToSource(item){
  sctx.clearRect(0,0,W,H);
  if(item.source){ // 画像 or キャンバス
    const el = item.source;
    const iw = el.width||el.naturalWidth, ih = el.height||el.naturalHeight;
    const scale = Math.max(W/iw, H/ih);
    const dw=iw*scale, dh=ih*scale;
    sctx.drawImage(el,(W-dw)/2,(H-dh)/2,dw,dh);
  } else if(item.draw){
    // サンプルは W×H の作業キャンバスに直接描画
    const tmp=document.createElement('canvas'); tmp.width=W; tmp.height=H;
    item.draw(tmp); sctx.drawImage(tmp,0,0);
  }
}

/* =========================================================
   ① モザイク処理（ピクセル化）
   ========================================================= */
function renderMosaic(){
  ctx.clearRect(0,0,W,H);
  const blocks = MOSAIC_BLOCKS[mosaicStep];
  if(blocks>=9999){ ctx.drawImage(src,0,0); }
  else{
    const small=document.createElement('canvas');
    const sh=blocks, sw=Math.round(blocks*(W/H));
    small.width=sw; small.height=sh;
    const s=small.getContext('2d');
    s.drawImage(src,0,0,sw,sh);
    ctx.imageSmoothingEnabled=false;
    ctx.drawImage(small,0,0,sw,sh,0,0,W,H);
    ctx.imageSmoothingEnabled=true;
  }
  const label = blocks>=9999 ? '原画像' : `${blocks}分割 / ブロック ≈ ${Math.round(H/blocks)}px`;
  setReadout([['MODE','モザイク解読'],['STEP',`${mosaicStep+1} / ${MOSAIC_BLOCKS.length}`],['解像度',label]]);
}

/* =========================================================
   ② フィルタ処理
   ========================================================= */
const FILTERS = {
  grayscale:{jp:'グレースケール', en:'Grayscale', fn:fGray},
  sepia:{jp:'セピア', en:'Sepia', fn:fSepia},
  invert:{jp:'ネガポジ反転', en:'Invert', fn:fInvert},
  threshold:{jp:'二値化', en:'Threshold', fn:fThreshold},
  posterize:{jp:'ポスタリゼーション', en:'Posterize', fn:fPosterize},
  edge:{jp:'エッジ検出 (Sobel)', en:'Sobel Edge', fn:fEdge},
};
function fGray(d){for(let i=0;i<d.length;i+=4){const v=0.299*d[i]+0.587*d[i+1]+0.114*d[i+2]; d[i]=d[i+1]=d[i+2]=v;}}
function fSepia(d){for(let i=0;i<d.length;i+=4){const r=d[i],g=d[i+1],b=d[i+2];
  d[i]=Math.min(255,.393*r+.769*g+.189*b); d[i+1]=Math.min(255,.349*r+.686*g+.168*b); d[i+2]=Math.min(255,.272*r+.534*g+.131*b);}}
function fInvert(d){for(let i=0;i<d.length;i+=4){d[i]=255-d[i]; d[i+1]=255-d[i+1]; d[i+2]=255-d[i+2];}}
function fThreshold(d){for(let i=0;i<d.length;i+=4){const v=(0.299*d[i]+0.587*d[i+1]+0.114*d[i+2])>128?255:0; d[i]=d[i+1]=d[i+2]=v;}}
function fPosterize(d){const step=255/3; for(let i=0;i<d.length;i+=4){for(let k=0;k<3;k++){d[i+k]=Math.round(d[i+k]/step)*step;}}}
function fEdge(imgData){
  // Sobel: グレースケール→勾配
  const {data,width,height}=imgData;
  const gray=new Float32Array(width*height);
  for(let i=0,p=0;i<data.length;i+=4,p++){gray[p]=0.299*data[i]+0.587*data[i+1]+0.114*data[i+2];}
  const out=new Uint8ClampedArray(data.length);
  const gx=[-1,0,1,-2,0,2,-1,0,1], gy=[-1,-2,-1,0,0,0,1,2,1];
  for(let y=1;y<height-1;y++){for(let x=1;x<width-1;x++){
    let sx=0,sy=0,k=0;
    for(let j=-1;j<=1;j++)for(let i=-1;i<=1;i++){const v=gray[(y+j)*width+(x+i)]; sx+=v*gx[k]; sy+=v*gy[k]; k++;}
    const m=Math.min(255,Math.hypot(sx,sy)); const idx=(y*width+x)*4;
    out[idx]=out[idx+1]=out[idx+2]=m; out[idx+3]=255;
  }}
  return new ImageData(out,width,height);
}
function renderFilter(){
  ctx.clearRect(0,0,W,H);
  ctx.drawImage(src,0,0);
  let img=ctx.getImageData(0,0,W,H);
  const f=FILTERS[currentFilter];
  if(currentFilter==='edge'){ img=f.fn(img); }
  else{ f.fn(img.data); }
  ctx.putImageData(img,0,0);
  const shown = filterHidden ? '？？？（出題中）' : f.jp;
  setReadout([['MODE','フィルタ当て'],['適用フィルタ',shown],['ALGORITHM', filterHidden?'hidden':f.en]]);
}

/* =========================================================
   リードアウト表示
   ========================================================= */
function setReadout(pairs){
  document.getElementById('readout').innerHTML =
    pairs.map(([k,v])=>`<span><span class="k">${k}:</span> <b>${v}</b></span>`).join('');
}

/* =========================================================
   出題フロー
   ========================================================= */
function render(){
  if(currentIdx<0) return;
  hideBanner();
  if(mode==='mosaic') renderMosaic(); else renderFilter();
}
function pickImage(idx){
  currentIdx=idx;
  loadToSource(images[idx]);
  document.getElementById('labelInput').value = images[idx].label||'';
  if(mode==='mosaic'){ mosaicStep=0; }
  if(mode==='filter'){ filterHidden=true; }
  updateThumbSel(); render();
}
function showAnswer(){
  const it=images[currentIdx]; if(!it) return;
  const b=document.getElementById('banner');
  if(mode==='mosaic'){
    // 答え表示時は原画像も鮮明化
    mosaicStep=MOSAIC_BLOCKS.length-1; renderMosaic();
    document.getElementById('ansLab').textContent='ANSWER / 正解';
    document.getElementById('ansVal').textContent = it.label || '（ラベル未設定）';
    document.getElementById('ansSub').textContent = 'モザイク解読';
  }else{
    filterHidden=false; renderFilter();
    const f=FILTERS[currentFilter];
    document.getElementById('ansLab').textContent='ANSWER / この処理は…';
    document.getElementById('ansVal').textContent = f.jp;
    document.getElementById('ansSub').textContent = f.en;
  }
  b.classList.add('show');
}
function hideBanner(){ document.getElementById('banner').classList.remove('show'); }

/* =========================================================
   サムネイル管理
   ========================================================= */
function buildThumb(item,idx){
  const d=document.createElement('div'); d.className='thumb'; d.dataset.idx=idx;
  const c=document.createElement('canvas'); c.width=104; c.height=70;
  const x=c.getContext('2d');
  // 元画像を縮小描画
  const tmp=document.createElement('canvas'); tmp.width=W; tmp.height=H;
  const t=tmp.getContext('2d');
  if(item.source){const el=item.source; const iw=el.width||el.naturalWidth, ih=el.height||el.naturalHeight; const sc=Math.max(W/iw,H/ih); t.drawImage(el,(W-iw*sc)/2,(H-ih*sc)/2,iw*sc,ih*sc);}
  else if(item.draw){item.draw(tmp);}
  x.drawImage(tmp,0,0,c.width,c.height);
  const cap=document.createElement('div'); cap.className='cap'; cap.textContent=item.label||item.name;
  d.appendChild(c); d.appendChild(cap);
  d.onclick=()=>pickImage(idx);
  return d;
}
function renderThumbs(){
  const wrap=document.getElementById('thumbs');
  wrap.querySelectorAll('.thumb').forEach(e=>e.remove());
  images.forEach((it,i)=>wrap.insertBefore(buildThumb(it,i), document.getElementById('addBtn')));
  updateThumbSel();
}
function updateThumbSel(){
  document.querySelectorAll('.thumb').forEach(t=>t.classList.toggle('sel', +t.dataset.idx===currentIdx));
}

/* =========================================================
   イベント
   ========================================================= */
// モード切替
document.querySelectorAll('.mode-btn').forEach(b=>b.onclick=()=>{
  mode=b.dataset.mode;
  document.querySelectorAll('.mode-btn').forEach(x=>x.classList.toggle('active',x===b));
  document.getElementById('mosaicControls').style.display = mode==='mosaic'?'flex':'none';
  document.getElementById('filterControls').style.display = mode==='filter'?'flex':'none';
  if(mode==='filter') filterHidden=true;
  render();
});

// モザイク操作
document.getElementById('revealStep').onclick=()=>{ if(mosaicStep<MOSAIC_BLOCKS.length-1){mosaicStep++; hideBanner(); renderMosaic();} };
document.getElementById('resetMosaic').onclick=()=>{ mosaicStep=0; hideBanner(); renderMosaic(); };
document.getElementById('showAnswerM').onclick=showAnswer;

// フィルタ操作
function buildFilterChips(){
  const p=document.getElementById('filterPicker'); p.innerHTML='';
  Object.entries(FILTERS).forEach(([key,f])=>{
    const c=document.createElement('button'); c.className='fchip'+(key===currentFilter?' active':''); c.textContent=f.jp;
    c.onclick=()=>{ currentFilter=key; filterHidden=false; document.querySelectorAll('.fchip').forEach(z=>z.classList.remove('active')); c.classList.add('active'); render(); };
    p.appendChild(c);
  });
}
document.getElementById('hideFilterName').onclick=()=>{ filterHidden=true; hideBanner(); renderFilter(); };
document.getElementById('showAnswerF').onclick=showAnswer;

// ラベル編集
document.getElementById('labelInput').oninput=e=>{ if(images[currentIdx]){images[currentIdx].label=e.target.value; const th=document.querySelector(`.thumb[data-idx="${currentIdx}"] .cap`); if(th)th.textContent=e.target.value||images[currentIdx].name;} };

// 画像追加
document.getElementById('addBtn').onclick=()=>document.getElementById('fileInput').click();
document.getElementById('fileInput').onchange=e=>{
  [...e.target.files].forEach(file=>{
    const img=new Image();
    img.onload=()=>{ images.push({name:file.name.replace(/\.[^.]+$/,''), label:file.name.replace(/\.[^.]+$/,''), source:img}); renderThumbs(); };
    img.src=URL.createObjectURL(file);
  });
  e.target.value='';
};

// キーボード（進行役の手元操作用）
document.addEventListener('keydown',e=>{
  if(e.target.tagName==='INPUT') return;
  if(e.code==='Space'){ e.preventDefault(); if(mode==='mosaic')document.getElementById('revealStep').click(); }
  if(e.code==='Enter'){ e.preventDefault(); showAnswer(); }
});

/* =========================================================
   初期化
   ========================================================= */
function init(){
  SAMPLES.forEach(s=>images.push({name:s.name, label:s.label, draw:s.draw}));
  buildFilterChips();
  renderThumbs();
  pickImage(0);
}
init();
