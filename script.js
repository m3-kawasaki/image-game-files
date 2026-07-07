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
let currentTransform = 'sketch';
let labHidden = false;
let labCompare = false;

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
// クロマキー合成のデモ用：グリーンバックのペンギン（背景色を主役から遠い色に）
function drawPenguinGreen(c){
  const x=c.getContext('2d'); const w=c.width,h=c.height;
  x.fillStyle='#00b140'; x.fillRect(0,0,w,h); // クロマグリーン
  const cx=w*.5, cy=h*.54;
  // 体（黒）
  x.fillStyle='#1a1a22'; x.beginPath(); x.ellipse(cx,cy+30,120,150,0,0,7); x.fill();
  // 頭
  x.beginPath(); x.ellipse(cx,cy-120,86,80,0,0,7); x.fill();
  // お腹（白）
  x.fillStyle='#f5f7fa'; x.beginPath(); x.ellipse(cx,cy+50,78,120,0,0,7); x.fill();
  x.beginPath(); x.ellipse(cx,cy-108,58,58,0,0,7); x.fill();
  // 目
  x.fillStyle='#1a1a22'; x.beginPath(); x.arc(cx-28,cy-120,10,0,7); x.arc(cx+28,cy-120,10,0,7); x.fill();
  x.fillStyle='#fff'; x.beginPath(); x.arc(cx-31,cy-123,3.5,0,7); x.arc(cx+25,cy-123,3.5,0,7); x.fill();
  // くちばし（オレンジ）
  x.fillStyle='#f4a021'; x.beginPath(); x.moveTo(cx-14,cy-98); x.lineTo(cx+14,cy-98); x.lineTo(cx,cy-78); x.fill();
  // 足
  x.beginPath(); x.moveTo(cx-46,cy+170); x.lineTo(cx-14,cy+160); x.lineTo(cx-30,cy+192); x.fill();
  x.beginPath(); x.moveTo(cx+46,cy+170); x.lineTo(cx+14,cy+160); x.lineTo(cx+30,cy+192); x.fill();
  // 羽
  x.fillStyle='#12121a'; x.beginPath(); x.ellipse(cx-108,cy+30,26,90,.3,0,7); x.ellipse(cx+108,cy+30,26,90,-.3,0,7); x.fill();
}
// 文字書き換え（インペインティング）のデモ用：白地の看板に大きな文字
function drawSign(c){
  const x=c.getContext('2d'); const w=c.width,h=c.height;
  const g=x.createLinearGradient(0,0,0,h); g.addColorStop(0,'#8ecae6'); g.addColorStop(1,'#e0fbfc');
  x.fillStyle=g; x.fillRect(0,0,w,h); // 空
  x.fillStyle='#80b918'; x.fillRect(0,h*.8,w,h*.2); // 草地
  x.fillStyle='#a7c957'; for(let i=0;i<10;i++){const px=Math.random()*w; x.beginPath(); x.arc(px,h*.8+Math.random()*h*.18,8,0,7); x.fill();}
  x.fillStyle='#6c584c'; x.fillRect(w/2-12,h*.5,24,h*.34); // 支柱
  // 看板板（白地＋赤枠）
  x.fillStyle='#f8f9fa'; x.fillRect(w*.18,h*.22,w*.64,h*.4);
  x.strokeStyle='#d90429'; x.lineWidth=10; x.strokeRect(w*.18,h*.22,w*.64,h*.4);
  // 文字
  x.fillStyle='#212529'; x.font='bold 110px Arial, sans-serif';
  x.textAlign='center'; x.textBaseline='middle';
  x.fillText('OPEN', w/2, h*.42);
}
const SAMPLES = [
  {name:'sample_lighthouse', label:'灯台', draw:drawLighthouse},
  {name:'sample_mountain',   label:'山（富士山型）', draw:drawMountain},
  {name:'sample_cat',        label:'ネコ', draw:drawCat},
  {name:'sample_car',        label:'自動車', draw:drawCar},
  {name:'sample_sign',       label:'看板（OPEN）', draw:drawSign},
  {name:'sample_penguin',    label:'グリーンバック素材', draw:drawPenguinGreen},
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
  grayscale:{jp:'グレースケール', en:'Grayscale', fn:fGray,
    desc:'各画素を輝度 Y = 0.299R + 0.587G + 0.114B に置き換えます。緑の係数が最も大きいのは、人間の目が緑に最も敏感だから。単純平均ではなく「加重平均」なのがポイントです。'},
  sepia:{jp:'セピア', en:'Sepia', fn:fSepia,
    desc:'RGBを混ぜ合わせるセピア変換行列を各画素に適用する線形変換。R・G・Bを茶褐色寄りに再配分し、古写真のような色調をつくります。'},
  invert:{jp:'ネガポジ反転', en:'Invert', fn:fInvert,
    desc:'各チャンネルを 255 − 値 に反転。ネガフィルムと同じ原理で、元の色の補色が現れます。2回かけると元に戻る可逆処理です。'},
  threshold:{jp:'二値化', en:'Threshold', fn:fThreshold,
    desc:'輝度がしきい値(128)を超えるかどうかで白(255)/黒(0)に分ける最も基本的な二値化。しきい値の自動決定には大津の手法などが使われます。'},
  posterize:{jp:'ポスタリゼーション', en:'Posterize', fn:fPosterize,
    desc:'各チャンネルの階調を数段階に量子化(丸め)して色数を削減。連続階調がフラットな面になり、シルクスクリーン印刷のような表現になります。'},
  edge:{jp:'エッジ検出 (Sobel)', en:'Sobel Edge', fn:fEdge,
    desc:'3×3のSobelカーネルで横方向Gxと縦方向Gyの輝度勾配を畳み込み演算で求め、その大きさ √(Gx²+Gy²) を輪郭の強さとして表示します。'},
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
   ③ 変換ラボ（背景入れ替え・スケッチ化・アニメ調）
   ========================================================= */
// 元画像（src キャンバス）のピクセルを取得
function srcData(){ return sctx.getImageData(0,0,W,H); }
const clampi = (v,lo,hi)=> v<lo?lo : v>hi?hi : v;

// 分離型ボックスブラー（≒ガウスぼかし）。Float32配列 gray を破壊せず結果を返す
function blurFloat(srcArr,w,h,r){
  const win=r*2+1, tmp=new Float32Array(srcArr.length), out=new Float32Array(srcArr.length);
  for(let y=0;y<h;y++){ const row=y*w; let sum=0;
    for(let k=-r;k<=r;k++) sum+=srcArr[row+clampi(k,0,w-1)];
    for(let x=0;x<w;x++){ tmp[row+x]=sum/win;
      sum+=srcArr[row+clampi(x+r+1,0,w-1)]-srcArr[row+clampi(x-r,0,w-1)]; }
  }
  for(let x=0;x<w;x++){ let sum=0;
    for(let k=-r;k<=r;k++) sum+=tmp[clampi(k,0,h-1)*w+x];
    for(let y=0;y<h;y++){ out[y*w+x]=sum/win;
      sum+=tmp[clampi(y+r+1,0,h-1)*w+x]-tmp[clampi(y-r,0,h-1)*w+x]; }
  }
  return out;
}
// RGBAデータをその場でボックスブラー（3チャンネル）
function blurRGBA(d,w,h,r){
  const win=r*2+1, tmp=new Float32Array(d.length);
  for(let y=0;y<h;y++){ const row=y*w*4;
    for(let c=0;c<3;c++){ let sum=0;
      for(let k=-r;k<=r;k++) sum+=d[row+clampi(k,0,w-1)*4+c];
      for(let x=0;x<w;x++){ tmp[row+x*4+c]=sum/win;
        sum+=d[row+clampi(x+r+1,0,w-1)*4+c]-d[row+clampi(x-r,0,w-1)*4+c]; } }
  }
  for(let x=0;x<w;x++){
    for(let c=0;c<3;c++){ let sum=0;
      for(let k=-r;k<=r;k++) sum+=tmp[(clampi(k,0,h-1)*w+x)*4+c];
      for(let y=0;y<h;y++){ d[(y*w+x)*4+c]=sum/win;
        sum+=tmp[(clampi(y+r+1,0,h-1)*w+x)*4+c]-tmp[(clampi(y-r,0,h-1)*w+x)*4+c]; } }
  }
}

// ── 鉛筆スケッチ：グレー×255/(255−ぼかした反転グレー)（覆い焼き合成）
function tSketch(){
  const img=srcData(), d=img.data, n=W*H;
  const gray=new Float32Array(n), inv=new Float32Array(n);
  for(let i=0,p=0;i<d.length;i+=4,p++){ const g=0.299*d[i]+0.587*d[i+1]+0.114*d[i+2]; gray[p]=g; inv[p]=255-g; }
  const blur=blurFloat(inv,W,H,8);
  const out=new Uint8ClampedArray(d.length);
  for(let p=0,i=0;p<n;p++,i+=4){
    const b=blur[p];
    const v = b>=255 ? 255 : Math.min(255, gray[p]*255/(255-b));
    out[i]=out[i+1]=out[i+2]=v; out[i+3]=255;
  }
  return new ImageData(out,W,H);
}

// ── アニメ調：色を平滑化→量子化し、Sobel輪郭を黒で重ねる（トゥーンシェーディング）
function tCartoon(){
  const img=srcData(), d=img.data;
  const gray=new Float32Array(W*H);
  for(let i=0,p=0;i<d.length;i+=4,p++) gray[p]=0.299*d[i]+0.587*d[i+1]+0.114*d[i+2];
  const sm=new Uint8ClampedArray(d); blurRGBA(sm,W,H,3);
  const levels=6, step=255/(levels-1), out=new Uint8ClampedArray(d.length);
  for(let i=0;i<d.length;i+=4){
    out[i]=Math.round(sm[i]/step)*step;
    out[i+1]=Math.round(sm[i+1]/step)*step;
    out[i+2]=Math.round(sm[i+2]/step)*step; out[i+3]=255;
  }
  const gx=[-1,0,1,-2,0,2,-1,0,1], gy=[-1,-2,-1,0,0,0,1,2,1], T=42;
  for(let y=1;y<H-1;y++)for(let x=1;x<W-1;x++){
    let sx=0,sy=0,k=0;
    for(let j=-1;j<=1;j++)for(let i=-1;i<=1;i++){const v=gray[(y+j)*W+(x+i)]; sx+=v*gx[k]; sy+=v*gy[k]; k++;}
    if(Math.hypot(sx,sy)>T){ const idx=(y*W+x)*4; out[idx]=out[idx+1]=out[idx+2]=22; }
  }
  return new ImageData(out,W,H);
}

// クロマキー合成先の背景（夕景）を一度だけ生成してキャッシュ
let _chromaBg=null;
function chromaBg(){
  if(_chromaBg) return _chromaBg;
  const c=document.createElement('canvas'); c.width=W; c.height=H; const x=c.getContext('2d');
  const g=x.createLinearGradient(0,0,0,H); g.addColorStop(0,'#ff9e6d'); g.addColorStop(.45,'#ffd6a5'); g.addColorStop(.7,'#a8dadc'); g.addColorStop(1,'#457b9d');
  x.fillStyle=g; x.fillRect(0,0,W,H);
  x.fillStyle='#fff3b0'; x.beginPath(); x.arc(W*.72,H*.32,46,0,7); x.fill(); // 夕日
  x.fillStyle='rgba(255,255,255,.5)';
  for(let i=0;i<3;i++){ x.beginPath(); x.ellipse(W*(.2+i*.28),H*(.2+i*.05),70,16,0,0,7); x.fill(); } // 雲
  x.fillStyle='#1d3557'; x.beginPath(); x.moveTo(0,H); x.lineTo(0,H*.82);
  for(let i=0;i<=W;i+=40){ x.lineTo(i,H*.82+Math.sin(i*.02)*8); } x.lineTo(W,H); x.fill(); // 水平線の陸
  _chromaBg=x.getImageData(0,0,W,H); return _chromaBg;
}
// ── 背景入れ替え：四隅の色をキー色として色距離で前景を切り抜き、別背景に合成
function tChroma(){
  const img=srcData(), d=img.data;
  let kr=0,kg=0,kb=0; const cs=[[0,0],[W-1,0],[0,H-1],[W-1,H-1]];
  cs.forEach(([x,y])=>{ const i=(y*W+x)*4; kr+=d[i]; kg+=d[i+1]; kb+=d[i+2]; });
  kr/=4; kg/=4; kb/=4;
  const bg=chromaBg().data, T=95, soft=45, out=new Uint8ClampedArray(d.length);
  for(let i=0;i<d.length;i+=4){
    const dist=Math.hypot(d[i]-kr,d[i+1]-kg,d[i+2]-kb);
    const a = dist<=T ? 0 : dist>=T+soft ? 1 : (dist-T)/soft; // 1=前景, 0=背景
    out[i]  = d[i]  *a + bg[i]  *(1-a);
    out[i+1]= d[i+1]*a + bg[i+1]*(1-a);
    out[i+2]= d[i+2]*a + bg[i+2]*(1-a); out[i+3]=255;
  }
  return new ImageData(out,W,H);
}

// ── 文字の書き換え：中央領域の「地色」を推定し、地色から遠い画素（＝文字）を
//    地色で塗り潰して消去（簡易インペインティング）→ 新しい文字を上書き
function tTextRewrite(){
  const img=srcData(), d=img.data;
  const x0=Math.round(W*.24), x1=Math.round(W*.76);
  const y0=Math.round(H*.26), y1=Math.round(H*.58);
  // 地色推定：領域の外周1行/1列の画素平均（文字は中央にあり外周はほぼ地色）
  let br=0,bg=0,bb=0,n=0;
  for(let x=x0;x<x1;x++){ for(const y of [y0,y1-1]){ const i=(y*W+x)*4; br+=d[i]; bg+=d[i+1]; bb+=d[i+2]; n++; } }
  for(let y=y0;y<y1;y++){ for(const x of [x0,x1-1]){ const i=(y*W+x)*4; br+=d[i]; bg+=d[i+1]; bb+=d[i+2]; n++; } }
  br/=n; bg/=n; bb/=n;
  // 文字画素を地色で埋める（わずかなノイズで塗り跡を自然に）
  for(let y=y0;y<y1;y++)for(let x=x0;x<x1;x++){
    const i=(y*W+x)*4;
    if(Math.hypot(d[i]-br,d[i+1]-bg,d[i+2]-bb)>60){
      const nz=(Math.random()-.5)*6;
      d[i]=clampi(br+nz,0,255); d[i+1]=clampi(bg+nz,0,255); d[i+2]=clampi(bb+nz,0,255);
    }
  }
  // 新しい文字を描画（キャンバス経由でフォント描画）
  const c=toCanvas(img), x=c.getContext('2d');
  x.fillStyle='#212529'; x.font='bold 92px Arial, sans-serif';
  x.textAlign='center'; x.textBaseline='middle';
  x.fillText('CLOSED', W/2, H*.42);
  return x.getImageData(0,0,W,H);
}

const TRANSFORMS = {
  sketch:{jp:'鉛筆スケッチ', en:'Pencil Sketch', fn:tSketch,
    desc:'グレースケール化した画像を反転してぼかし、元のグレースケールと「覆い焼き(Color Dodge)」合成します。式は gray × 255 ÷ (255 − ぼかした反転)。輪郭付近だけ濃く残り、手描き鉛筆画のようになります。'},
  cartoon:{jp:'アニメ調（トゥーン）', en:'Cartoonize', fn:tCartoon,
    desc:'色をぼかして平滑化し、ポスタリゼーションで階調を6段に量子化。さらにSobelで抽出した輪郭を黒い主線として重ねます。「フラットな塗り＋主線」でセル画のような絵になります。'},
  chroma:{jp:'背景の入れ替え（クロマキー）', en:'Chroma Key Composite', fn:tChroma,
    desc:'四隅の色を背景キー色とみなし、各画素との色距離がしきい値以内なら透明化して別の背景に差し替えます。テレビの合成でおなじみのグリーンバック合成そのもの。単色背景の画像で最もきれいに抜けます。'},
  textedit:{jp:'文字の書き換え', en:'Text Rewrite (Inpainting)', fn:tTextRewrite,
    desc:'まず領域の「地色」を外周画素から推定し、地色との色距離が大きい画素（＝文字）を地色で塗り潰して消します（簡易インペインティング＝画像修復）。その上から新しい文字を描けば書き換え完了。Photoshopの「コンテンツに応じた塗りつぶし」や映像のロゴ消しと同じ発想で、地が均一なほどきれいに消えます。「看板（OPEN）」で試すと OPEN→CLOSED に。複雑な写真では失敗するのも観察ポイントです。'},
};

// 変換結果をオフスクリーンに描いて返す（比較表示の部分描画に使用）
function toCanvas(imgData){
  const c=document.createElement('canvas'); c.width=W; c.height=H;
  c.getContext('2d').putImageData(imgData,0,0); return c;
}
function renderLab(){
  ctx.clearRect(0,0,W,H);
  const t=TRANSFORMS[currentTransform];
  const result=t.fn();
  if(labCompare){
    ctx.drawImage(src,0,0);                                   // 左：元画像
    const rc=toCanvas(result);
    ctx.drawImage(rc, W/2,0,W/2,H, W/2,0,W/2,H);              // 右：処理後
    ctx.strokeStyle='#fbbf24'; ctx.lineWidth=2;
    ctx.beginPath(); ctx.moveTo(W/2,0); ctx.lineTo(W/2,H); ctx.stroke();
    ctx.font='12px ui-monospace,Consolas,monospace'; ctx.textBaseline='top';
    ctx.fillStyle='rgba(0,0,0,.6)'; ctx.fillRect(8,8,86,20); ctx.fillRect(W/2+8,8,72,20);
    ctx.fillStyle='#fff'; ctx.fillText('元画像 BEFORE',12,12); ctx.fillText('AFTER',W/2+12,12);
  } else {
    ctx.putImageData(result,0,0);
  }
  const shown = labHidden ? '？？？（出題中）' : t.jp;
  setReadout([['MODE','変換ラボ'],['変換',shown],['METHOD', labHidden?'hidden':t.en]]);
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
  if(mode==='mosaic') renderMosaic();
  else if(mode==='filter') renderFilter();
  else renderLab();
}
function pickImage(idx){
  currentIdx=idx;
  loadToSource(images[idx]);
  document.getElementById('labelInput').value = images[idx].label||'';
  if(mode==='mosaic'){ mosaicStep=0; }
  if(mode==='filter'){ filterHidden=true; }
  if(mode==='lab'){ labHidden=true; labCompare=false; }
  updateThumbSel(); render();
}
function setExp(text){
  const el=document.getElementById('ansExp');
  if(text){ el.innerHTML = `<span class="tag">仕組み</span>${text}`; el.classList.add('show'); }
  else{ el.innerHTML=''; el.classList.remove('show'); }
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
    setExp('');
  }else if(mode==='filter'){
    filterHidden=false; renderFilter();
    const f=FILTERS[currentFilter];
    document.getElementById('ansLab').textContent='ANSWER / この処理は…';
    document.getElementById('ansVal').textContent = f.jp;
    document.getElementById('ansSub').textContent = f.en;
    setExp(f.desc);
  }else{
    labHidden=false; renderLab();
    const t=TRANSFORMS[currentTransform];
    document.getElementById('ansLab').textContent='ANSWER / この変換は…';
    document.getElementById('ansVal').textContent = t.jp;
    document.getElementById('ansSub').textContent = t.en;
    setExp(t.desc);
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
  document.getElementById('labControls').style.display = mode==='lab'?'flex':'none';
  if(mode==='filter') filterHidden=true;
  if(mode==='lab'){ labHidden=true; labCompare=false; }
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

// 変換ラボ操作
function buildTransformChips(){
  const p=document.getElementById('transformPicker'); p.innerHTML='';
  Object.entries(TRANSFORMS).forEach(([key,t])=>{
    const c=document.createElement('button'); c.className='fchip'+(key===currentTransform?' active':''); c.textContent=t.jp;
    c.onclick=()=>{ currentTransform=key; labHidden=false; document.querySelectorAll('#transformPicker .fchip').forEach(z=>z.classList.remove('active')); c.classList.add('active'); render(); };
    p.appendChild(c);
  });
}
document.getElementById('compareLab').onclick=()=>{ labCompare=!labCompare; document.getElementById('compareLab').classList.toggle('active-toggle',labCompare); hideBanner(); renderLab(); };
document.getElementById('hideLabName').onclick=()=>{ labHidden=true; hideBanner(); renderLab(); };
document.getElementById('showAnswerL').onclick=showAnswer;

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
  if(e.code==='Space'){ e.preventDefault();
    if(mode==='mosaic')document.getElementById('revealStep').click();
    else if(mode==='lab')document.getElementById('compareLab').click(); }
  if(e.code==='Enter'){ e.preventDefault(); showAnswer(); }
});

/* =========================================================
   初期化
   ========================================================= */
function init(){
  SAMPLES.forEach(s=>images.push({name:s.name, label:s.label, draw:s.draw}));
  buildFilterChips();
  buildTransformChips();
  renderThumbs();
  pickImage(0);
}
init();
