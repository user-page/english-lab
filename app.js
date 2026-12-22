/* ===== ENGLISH LAB — core ===== */
let VOCAB=[],SPELL={traps:[],sentences:[],confusing:[]},GRAM=[],PV=[];
const LADDER=[1,3,7,14,30,60];
const LV_ORDER=["A1","A2","B1","B2","C1","C2"];
const UKEY="englishlab.users",AKEY="englishlab.active",LEGACY="englishlab.v1";
const DEF={name:"",level:"B1",voice:"GB",theme:"auto",goal:15,focusMin:10,
  xp:0,xpHist:{},badges:{},counts:{sessions:0,perfect:0,fixed:0},online:null,
  srs:{},errors:[],stats:{answered:0,correct:0,byType:{},byTopic:{}},hist:{},
  streak:{n:0,last:""},daily:{date:"",c:{spell:0,vocab:0,gram:0,pv:0}},custom:[],setup:false};
let S=JSON.parse(JSON.stringify(DEF));
let SAMPLE=null;

/* --- bộ nhớ: mỗi tài khoản một khóa riêng, có bản dự phòng trong RAM --- */
const MEM={};
function lsGet(k){try{const v=localStorage.getItem(k);if(v!==null)return v}catch(e){}return MEM[k]===undefined?null:MEM[k]}
function lsSet(k,v){MEM[k]=v;try{localStorage.setItem(k,v)}catch(e){}}
function lsDel(k){delete MEM[k];try{localStorage.removeItem(k)}catch(e){}}
let USERS=[],USER=null,ULIST=[];
const dataKey=u=>"englishlab.data:"+u;
function loadUsers(){try{USERS=JSON.parse(lsGet(UKEY)||"[]");if(!Array.isArray(USERS))USERS=[]}catch(e){USERS=[]}}
function saveUsers(){lsSet(UKEY,JSON.stringify(USERS))}
const cleanName=n=>String(n||"").replace(/\s+/g," ").trim().slice(0,24);
function findUser(n){const k=norm(n);return USERS.find(x=>norm(x.u)===k)||null}
function fixState(o){
  const d=JSON.parse(JSON.stringify(DEF));
  const out=Object.assign(d,o||{});
  out.srs=out.srs&&typeof out.srs==="object"?out.srs:{};
  out.errors=Array.isArray(out.errors)?out.errors:[];
  out.custom=Array.isArray(out.custom)?out.custom:[];
  out.hist=out.hist&&typeof out.hist==="object"?out.hist:{};
  out.stats=Object.assign({answered:0,correct:0,byType:{},byTopic:{}},out.stats||{});
  out.stats.byType=out.stats.byType&&typeof out.stats.byType==="object"?out.stats.byType:{};
  out.stats.byTopic=out.stats.byTopic&&typeof out.stats.byTopic==="object"?out.stats.byTopic:{};
  out.streak=Object.assign({n:0,last:""},out.streak||{});
  out.daily=Object.assign({date:"",c:{spell:0,vocab:0,gram:0,pv:0}},out.daily||{});
  out.daily.c=Object.assign({spell:0,vocab:0,gram:0,pv:0},out.daily.c||{});
  out.xpHist=out.xpHist&&typeof out.xpHist==="object"?out.xpHist:{};
  out.badges=out.badges&&typeof out.badges==="object"?out.badges:{};
  out.counts=Object.assign({sessions:0,perfect:0,fixed:0},out.counts||{});
  if(typeof out.xp!=="number"||!isFinite(out.xp)){
    /* tài khoản có từ trước khi có hệ thống điểm: quy đổi thành tích cũ thành XP */
    const mastered=Object.keys(out.srs).filter(k=>out.srs[k]&&out.srs[k].step>=3).length;
    out.xp=Math.round((out.stats.correct||0)*10+mastered*25);
  }
  if(LV_ORDER.indexOf(out.level)<0)out.level="B1";
  out.goal=Math.max(5,parseInt(out.goal,10)||15);
  return out;
}
function load(){
  S=fixState(null);
  if(!USER)return;
  try{const r=lsGet(dataKey(USER));if(r)S=fixState(JSON.parse(r))}catch(e){}
  S.name=USER;
}
function save(){
  if(!USER)return;
  S.name=USER;S.savedAt=Date.now();lsSet(dataKey(USER),JSON.stringify(S));
  const u=findUser(USER);if(u&&u.last!==today()){u.last=today();saveUsers()}
}
function migrateLegacy(){
  const raw=lsGet(LEGACY);if(!raw)return;
  try{
    const o=JSON.parse(raw);
    const n=cleanName(o&&o.name)||"Tài khoản cũ";
    if(!findUser(n)){USERS.push({u:n,created:today(),last:today()});saveUsers();lsSet(dataKey(n),raw)}
  }catch(e){}
  lsDel(LEGACY);
}
function userStats(u){
  try{
    const o=JSON.parse(lsGet(dataKey(u))||"{}");
    const srs=o.srs||{};
    const mastered=Object.keys(srs).filter(k=>srs[k]&&srs[k].step>=3).length;
    return {a:(o.stats&&o.stats.answered)||0,streak:(o.streak&&o.streak.n)||0,mastered:mastered,
      srs:Object.keys(srs).length,xp:Math.round(o.xp||0),err:(o.errors||[]).length,
      lv:o.level||"—",setup:!!o.setup};
  }catch(e){return {a:0,streak:0,mastered:0,lv:"—",setup:false}}
}
function loginUser(name){
  const n=cleanName(name);
  if(!n)return toast("Hãy nhập tên tài khoản");
  let u=findUser(n);
  const isNew=!u;
  if(isNew){u={u:n,created:today(),last:today()};USERS.push(u);saveUsers()}
  USER=u.u;lsSet(AKEY,USER);load();
  if(isNew)toast("Đã tạo tài khoản "+USER);
  SESS=null;location.hash="#home";applyTheme();render();
}
function loginFromInput(){const i=el("loginName");loginUser(i?i.value:"")}
function loginAt(i){const u=ULIST[i];if(u)loginUser(u.u)}
function logout(){
  USER=null;lsDel(AKEY);S=fixState(null);SESS=null;
  document.body.classList.remove("focus");location.hash="#home";render();
}
let delArm="";
function delUserAt(i){
  const u=ULIST[i];if(!u)return;
  if(delArm!==u.u){delArm=u.u;render();setTimeout(()=>{if(delArm===u.u){delArm="";render()}},4000);return}
  lsDel(dataKey(u.u));USERS=USERS.filter(x=>x.u!==u.u);saveUsers();
  if(USER===u.u)return logout();
  delArm="";render();
}
function renameUser(){
  const v=cleanName(el("renName").value);
  if(!v)return toast("Hãy nhập tên mới");
  if(findUser(v)&&norm(v)!==norm(USER))return toast("Tên này đã có tài khoản khác dùng");
  const old=USER,u=findUser(old);
  lsSet(dataKey(v),lsGet(dataKey(old))||"{}");
  if(norm(v)!==norm(old))lsDel(dataKey(old));
  if(u)u.u=v;saveUsers();USER=v;lsSet(AKEY,v);S.name=v;save();
  toast("Đã đổi tên tài khoản");render();
}
const esc=s=>String(s==null?"":s).replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;").replace(/'/g,"&#39;");
const today=()=>new Date().toISOString().slice(0,10);
const addD=n=>new Date(Date.now()+n*864e5).toISOString().slice(0,10);
const shuf=a=>a.map(x=>[Math.random(),x]).sort((p,q)=>p[0]-q[0]).map(x=>x[1]);
const pick=(a,n)=>shuf(a).slice(0,n);
const el=id=>document.getElementById(id);
const norm=s=>String(s||"").toLowerCase().normalize("NFC").replace(/[‘’]/g,"'")
  .replace(/[“”]/g,'"').replace(/[.,!?;:"]/g,"").replace(/\s+/g," ").trim();

/* ---- cấp độ & thích ứng ---- */
function levelSet(){
  const i=LV_ORDER.indexOf(S.level);
  return LV_ORDER.slice(Math.max(0,i-1),Math.min(LV_ORDER.length,i+2));
}
function inLevel(lv){ if(!lv)return true; const set=levelSet();
  return lv.split(/[–\-]/).some(x=>set.includes(x.trim()))||set.includes(lv); }

/* ---- SRS ---- */
function srsKey(t,id){return t+":"+id}
function srsGet(k){return S.srs[k]||null}
function srsStatus(k){const r=S.srs[k];if(!r)return "new";if(r.step<=0)return "learning";if(r.step<3)return "review";return "mastered"}
function srsGrade(k,g,meta){
  const before=srsStatus(k);
  const r=S.srs[k]||{step:-1,reps:0,lapses:0};
  if(g===0){r.step=0;r.lapses++;r.due=today()}
  else if(g===1){r.step=Math.max(0,r.step);r.due=addD(Math.max(1,Math.round(LADDER[r.step]*.6)))}
  else if(g===2){r.step=Math.min(LADDER.length-1,r.step+1);r.due=addD(LADDER[r.step])}
  else{r.step=Math.min(LADDER.length-1,r.step+2);r.due=addD(LADDER[r.step])}
  r.reps++;r.seen=today();if(meta)r.m=meta;S.srs[k]=r;save();
  if(before!=="mastered"&&srsStatus(k)==="mastered"&&typeof addXP==="function")addXP(25,"đã nhớ tốt");
}
function dueKeys(prefix){
  const t=today();
  return Object.keys(S.srs).filter(k=>(!prefix||k.startsWith(prefix))&&S.srs[k].due&&S.srs[k].due<=t);
}
function countBy(st){return Object.keys(S.srs).filter(k=>srsStatus(k)===st).length}

/* ---- Error Bank ---- */
function logError(e){
  const i=S.errors.findIndex(x=>x.key===e.key&&x.prompt===e.prompt);
  if(i>=0){S.errors[i].n=(S.errors[i].n||1)+1;S.errors[i].ts=Date.now();}
  else S.errors.unshift(Object.assign({n:1,ts:Date.now()},e));
  if(S.errors.length>400)S.errors.length=400;
  save();
}
function clearError(key){S.errors=S.errors.filter(e=>e.key!==key);save()}

/* ---- thống kê ---- */
function recStat(ok,type,topic){
  S.stats.answered++;if(ok)S.stats.correct++;
  const t=S.stats.byType[type]||{a:0,c:0};t.a++;if(ok)t.c++;S.stats.byType[type]=t;
  if(topic){const p=S.stats.byTopic[topic]||{a:0,c:0};p.a++;if(ok)p.c++;S.stats.byTopic[topic]=p;}
  const d=today();const h=S.hist[d]||{a:0,c:0,min:0};h.a++;if(ok)h.c++;S.hist[d]=h;
  touchStreak();save();
}
function touchStreak(){
  const t=today();if(S.streak.last===t)return;
  S.streak.n=(S.streak.last===addD(-1))?(S.streak.n||0)+1:1;S.streak.last=t;
}
function dailyReset(){const t=today();if(S.daily.date!==t){S.daily={date:t,c:{spell:0,vocab:0,gram:0,pv:0}};save()}}
function bumpDaily(kind,n){dailyReset();S.daily.c[kind]=(S.daily.c[kind]||0)+(n||1);save()}
function weakTopics(){
  return Object.entries(S.stats.byTopic).filter(([,v])=>v.a>=4&&v.c/v.a<.75)
    .sort((a,b)=>a[1].c/a[1].a-b[1].c/b[1].a).map(([k,v])=>({t:k,p:Math.round(v.c/v.a*100)}));
}
function last7(){
  const out=[];for(let i=6;i>=0;i--){const d=addD(-i);const h=S.hist[d]||{a:0,c:0};out.push({d,a:h.a,c:h.c})}
  return out;
}

/* ---- phát âm (Web Speech API của trình duyệt) ---- */
let VOICES=[];
function loadVoices(){try{VOICES=speechSynthesis.getVoices()||[]}catch(e){VOICES=[]}}
if(window.speechSynthesis){loadVoices();speechSynthesis.onvoiceschanged=loadVoices}
function voiceFor(acc){
  const want=acc==="US"?"en-US":"en-GB";
  return VOICES.find(v=>v.lang&&v.lang.replace("_","-")===want)
    ||VOICES.find(v=>v.lang&&v.lang.toLowerCase().startsWith("en"))||null;
}
function say(text,o){
  o=o||{};const acc=o.acc||S.voice;
  try{
    if(!window.speechSynthesis)return false;
    speechSynthesis.cancel();
    const u=new SpeechSynthesisUtterance(String(text));
    const v=voiceFor(acc);if(v)u.voice=v;
    u.lang=acc==="US"?"en-US":"en-GB";
    u.rate=o.slow?0.55:0.92;u.pitch=1;
    speechSynthesis.speak(u);return true;
  }catch(e){return false}
}
function ttsOK(){return !!(window.speechSynthesis&&(VOICES.length||true))}

/* ---- kho mục học ---- */
function allVocab(){return VOCAB.concat((S.custom||[]).map(c=>Object.assign({custom:true},c)))}
function vocabPool(){const p=allVocab().filter(w=>inLevel(w.lv));return p.length?p:allVocab()}
function trapPool(){const p=SPELL.traps.filter(w=>inLevel(w.lv));return p.length?p:SPELL.traps}
function sentPool(){const p=SPELL.sentences.filter(s=>inLevel(s.lv));return p.length?p:SPELL.sentences}
function pvPool(){const p=PV.filter(x=>inLevel(x.lv));return p.length?p:PV}
function gramQs(){const out=[];GRAM.forEach(c=>c.qs.forEach((q,i)=>out.push({ch:c,q:q,id:c.id+"#"+i})));return out}

/* ---- điều hướng ---- */
const ROUTES=["home","dictation","vocab","grammar","phrasal","review","errors","builder","settings","account","rank"];
function route(){const h=(location.hash||"#home").replace("#","");return ROUTES.includes(h)?h:"home"}
function navTo(r){if(location.hash==="#"+r)render();else location.hash="#"+r}
window.addEventListener("hashchange",()=>{SESS=null;render()});

/* ---- chủ đề sáng/tối ---- */
function applyTheme(){
  const t=S.theme==="auto"?(window.matchMedia&&matchMedia("(prefers-color-scheme: dark)").matches?"dark":"light"):S.theme;
  document.documentElement.setAttribute("data-theme",t);
  document.documentElement.setAttribute("data-xmas","1");
  const b=el("themeBtn");if(b)b.textContent=t==="dark"?"☀":"☾";
  snowUpdate();
}
const daysToXmas=()=>{
  const n=new Date(),y=n.getFullYear();
  let d=new Date(y,11,25);
  const t=new Date(n.getFullYear(),n.getMonth(),n.getDate());
  if(t>d)d=new Date(y+1,11,25);
  return Math.round((d-t)/864e5);
};

/* ===== lớp hiệu ứng: tuyết hai tầng, sao lấp lánh, pháo giấy ===== */
let SNOW={fc:null,fx:null,bc:null,bx:null,near:[],far:[],stars:[],conf:[],raf:0,w:0,h:0,dp:1,last:0};
const XCOLORS=["#b3242c","#0f6b3d","#c99a3a","#ffffff","#e8c56f","#3fbd86"];
function reducedMotion(){try{return !!(window.matchMedia&&matchMedia("(prefers-reduced-motion: reduce)").matches)}catch(e){return false}}
function snowShouldRun(){
  if(reducedMotion())return false;                                 /* tôn trọng chế độ giảm chuyển động của hệ điều hành */
  if(typeof document!=="undefined"&&document.hidden)return false;  /* tab ẩn: dừng cho đỡ tốn pin */
  return true;                                                     /* chạy ở mọi màn hình, kể cả khi đang làm bài */
}
function snowInit(){
  SNOW.fc=el("snow");SNOW.bc=el("stars");
  if(!SNOW.fc||!SNOW.fc.getContext)return;
  SNOW.fx=SNOW.fc.getContext("2d");
  if(SNOW.bc&&SNOW.bc.getContext)SNOW.bx=SNOW.bc.getContext("2d");
  snowResize();
  window.addEventListener("resize",snowResize);
  document.addEventListener("visibilitychange",snowUpdate);
  snowUpdate();
}
function fitCanvas(c,x){
  if(!c||!x)return;
  c.width=Math.round(SNOW.w*SNOW.dp);c.height=Math.round(SNOW.h*SNOW.dp);
  c.style.width=SNOW.w+"px";c.style.height=SNOW.h+"px";
  x.setTransform(SNOW.dp,0,0,SNOW.dp,0,0);
}
function snowResize(){
  if(!SNOW.fc)return;
  SNOW.dp=Math.min(2,window.devicePixelRatio||1);
  SNOW.w=window.innerWidth;SNOW.h=window.innerHeight;
  fitCanvas(SNOW.fc,SNOW.fx);fitCanvas(SNOW.bc,SNOW.bx);
  snowSeed();
}
const rnd=(a,b)=>a+Math.random()*(b-a);
function snowSeed(){
  const area=SNOW.w*SNOW.h;
  const nNear=Math.max(8,Math.min(22,Math.round(area/62000)));
  const nFar =Math.max(18,Math.min(48,Math.round(area/25000)));
  const nStar=Math.max(14,Math.min(40,Math.round(area/34000)));
  SNOW.near=[];SNOW.far=[];SNOW.stars=[];
  for(let i=0;i<nNear;i++)SNOW.near.push({x:rnd(0,SNOW.w),y:rnd(0,SNOW.h),r:rnd(2.2,3.6),s:rnd(26,46),d:rnd(0,6.28),a:rnd(.34,.6)});
  for(let i=0;i<nFar;i++) SNOW.far.push({x:rnd(0,SNOW.w),y:rnd(0,SNOW.h),r:rnd(.8,1.8),s:rnd(11,24),d:rnd(0,6.28),a:rnd(.3,.55)});
  for(let i=0;i<nStar;i++)SNOW.stars.push({x:rnd(0,SNOW.w),y:rnd(0,SNOW.h*.75),r:rnd(.7,1.7),p:rnd(0,6.28),sp:rnd(.7,1.9)});
}
function confettiBurst(n,cx,cy){
  if(!SNOW.fx||reducedMotion())return;
  cx=cx==null?SNOW.w/2:cx; cy=cy==null?SNOW.h*0.32:cy;
  for(let i=0;i<n;i++){
    const ang=rnd(-Math.PI*0.95,-Math.PI*0.05),sp=rnd(170,430);
    SNOW.conf.push({x:cx+rnd(-40,40),y:cy+rnd(-16,16),vx:Math.cos(ang)*sp,vy:Math.sin(ang)*sp,
      rot:rnd(0,6.28),vr:rnd(-7,7),w:rnd(4,8),h:rnd(6,12),
      c:XCOLORS[(Math.random()*XCOLORS.length)|0],t:0,max:rnd(1.5,2.6)});
  }
  if(!SNOW.raf&&snowShouldRun())SNOW.raf=requestAnimationFrame(snowFrame);
}
function snowFrame(t){
  if(!snowShouldRun()){SNOW.raf=0;snowStop();return}
  const fx=SNOW.fx,bx=SNOW.bx;
  if(!fx){SNOW.raf=0;return}
  const dt=Math.min(60,SNOW.last?t-SNOW.last:16),sec=dt/1000;SNOW.last=t;
  const dark=document.documentElement.getAttribute("data-theme")==="dark";
  /* ---- lớp sau: sao lấp lánh + tuyết xa ---- */
  if(bx){
    bx.clearRect(0,0,SNOW.w,SNOW.h);
    if(dark)for(const s of SNOW.stars){
      s.p+=s.sp*sec;
      const a=0.22+0.3*(0.5+0.5*Math.sin(s.p));
      bx.beginPath();bx.arc(s.x,s.y,s.r,0,6.2832);
      bx.fillStyle="rgba(255,240,200,"+a.toFixed(2)+")";bx.fill();
    }
    for(const f of SNOW.far){
      f.y+=f.s*sec;f.d+=0.0012*dt;f.x+=Math.sin(f.d)*0.32;
      if(f.y-f.r>SNOW.h){f.y=-4;f.x=rnd(0,SNOW.w)}
      if(f.x<-8)f.x=SNOW.w+8;else if(f.x>SNOW.w+8)f.x=-8;
      bx.beginPath();bx.arc(f.x,f.y,f.r,0,6.2832);
      bx.fillStyle=dark?"rgba(255,255,255,"+f.a.toFixed(2)+")":"rgba(122,158,186,"+(f.a*0.9).toFixed(2)+")";
      bx.fill();
    }
  }
  /* ---- lớp trước: tuyết gần + pháo giấy ---- */
  fx.clearRect(0,0,SNOW.w,SNOW.h);
  for(const f of SNOW.near){
    f.y+=f.s*sec;f.d+=0.0016*dt;f.x+=Math.sin(f.d)*0.7;
    if(f.y-f.r>SNOW.h){f.y=-6;f.x=rnd(0,SNOW.w)}
    if(f.x<-10)f.x=SNOW.w+10;else if(f.x>SNOW.w+10)f.x=-10;
    fx.beginPath();fx.arc(f.x,f.y,f.r,0,6.2832);
    fx.fillStyle=dark?"rgba(255,255,255,"+(f.a*0.75).toFixed(2)+")":"rgba(132,166,192,"+(f.a*0.6).toFixed(2)+")";
    fx.fill();
    fx.beginPath();fx.arc(f.x-f.r*0.28,f.y-f.r*0.28,f.r*0.4,0,6.2832);
    fx.fillStyle="rgba(255,255,255,"+(f.a*0.7).toFixed(2)+")";fx.fill();
  }
  if(SNOW.conf.length){
    for(let i=SNOW.conf.length-1;i>=0;i--){
      const c=SNOW.conf[i];
      c.t+=sec;c.vy+=620*sec;c.x+=c.vx*sec;c.y+=c.vy*sec;c.rot+=c.vr*sec;c.vx*=0.995;
      if(c.t>c.max||c.y>SNOW.h+30){SNOW.conf.splice(i,1);continue}
      const a=c.t>c.max-0.55?Math.max(0,(c.max-c.t)/0.55):1;
      fx.save();fx.translate(c.x,c.y);fx.rotate(c.rot);fx.globalAlpha=a;
      fx.fillStyle=c.c;fx.fillRect(-c.w/2,-c.h/2,c.w,c.h*(0.6+0.4*Math.abs(Math.cos(c.rot))));
      fx.restore();
    }
    fx.globalAlpha=1;
  }
  SNOW.raf=requestAnimationFrame(snowFrame);
}
function snowStop(){
  if(SNOW.raf){cancelAnimationFrame(SNOW.raf);SNOW.raf=0}
  SNOW.last=0;
  if(SNOW.fx)SNOW.fx.clearRect(0,0,SNOW.w,SNOW.h);
  if(SNOW.bx)SNOW.bx.clearRect(0,0,SNOW.w,SNOW.h);
  if(SNOW.fc)SNOW.fc.classList.remove("on");
  if(SNOW.bc)SNOW.bc.classList.remove("on");
}
function snowUpdate(){
  if(!SNOW.fc)return;
  if(snowShouldRun()){
    SNOW.fc.classList.add("on");
    if(SNOW.bc)SNOW.bc.classList.add("on");
    if(!SNOW.raf)SNOW.raf=requestAnimationFrame(snowFrame);
  } else snowStop();
}
function toggleTheme(){
  const cur=document.documentElement.getAttribute("data-theme");
  S.theme=cur==="dark"?"light":"dark";save();applyTheme();
}


/* ===== nút loa an toàn: lưu văn bản vào registry, không nhúng vào HTML ===== */
let SPK=[];
function spkb(text,acc,cls,label){
  SPK.push({t:String(text==null?"":text),a:acc||null});
  return '<button class="'+(cls||"spk")+'" onclick="saySpk('+(SPK.length-1)+')">'+(label||"🔊")+'</button>';
}
function saySpk(i){const o=SPK[i];if(o)say(o.t,o.a?{acc:o.a}:{})}

/* ===== so khớp văn bản ===== */
function lcs(a,b){
  const m=a.length,n=b.length,d=Array.from({length:m+1},()=>new Array(n+1).fill(0));
  for(let i=1;i<=m;i++)for(let j=1;j<=n;j++)
    d[i][j]=norm(a[i-1])===norm(b[j-1])?d[i-1][j-1]+1:Math.max(d[i-1][j],d[i][j-1]);
  const keep=new Set();let i=m,j=n;
  while(i>0&&j>0){
    if(norm(a[i-1])===norm(b[j-1])){keep.add(i-1);i--;j--}
    else if(d[i-1][j]>=d[i][j-1])i--;else j--;
  }
  return {len:d[m][n],keep:keep};
}
function diffHTML(given,correct){
  const g=given.trim().split(/\s+/).filter(Boolean),c=correct.trim().split(/\s+/).filter(Boolean);
  const r=lcs(g,c);
  const gh=g.map((w,i)=>r.keep.has(i)?esc(w):"<s>"+esc(w)+"</s>").join(" ");
  const r2=lcs(c,g);
  const ch=c.map((w,i)=>r2.keep.has(i)?esc(w):"<b>"+esc(w)+"</b>").join(" ");
  return {given:gh,correct:ch,score:c.length?r.len/c.length:0};
}

/* ===== bộ sinh câu hỏi ===== */
function wordAfter(w){
  return {title:w.w,lines:[
    ["IPA Anh-Anh",w.gb],["IPA Anh-Mỹ",w.us],["Từ loại",w.pos],["Nghĩa tiếng Việt",w.vi],
    ["Định nghĩa",w.def],["Collocations",(w.coll||[]).join(" · ")],
    ["Đồng nghĩa",(w.syn||[]).join(", ")],["Trái nghĩa",(w.ant||[]).join(", ")],
    ["Word family",(w.fam||[]).join(" · ")],["Lưu ý",w.mis]],
    ex:(w.ex||[]).map(x=>({en:x,vi:""})),speak:w.w};
}
function blankOut(sentence,word){
  const stem=word.split(/\s+/)[0].slice(0,Math.max(4,word.length-3));
  const re=new RegExp("\\b"+stem.replace(/[.*+?^${}()|[\]\\]/g,"\\$&")+"\\w*","i");
  if(!re.test(sentence))return null;
  return sentence.replace(re,"______");
}
const VT={
  meaning:"Nghĩa của từ",syn:"Từ đồng nghĩa",ant:"Từ trái nghĩa",coll:"Collocation",
  blank:"Điền từ vào câu",trans:"Dịch Việt – Anh",odd:"Tìm từ khác nhóm",form:"Word formation",
  ctx:"Đoán nghĩa qua ngữ cảnh",def:"Định nghĩa tiếng Anh"};

function genVocab(w,type){
  const pool=vocabPool().filter(x=>x.id!==w.id);
  const base={key:srsKey("v",w.id),meta:{type:"vocab:"+type,topic:w.tp,lv:w.lv},after:wordAfter(w),srs:true};
  if(type==="syn"&&(!w.syn||!w.syn.length))type="meaning";
  if(type==="ant"&&(!w.ant||!w.ant.length))type="meaning";
  if(type==="form"&&(!w.fam||w.fam.length<2))type="meaning";
  if(type==="coll"&&(!w.coll||!w.coll.length))type="meaning";
  if(type==="meaning"||type==="ctx"){
    const opts=shuf([w.vi].concat(pick(pool,3).map(x=>x.vi)));
    return Object.assign(base,{kind:"mcq",ask:type==="ctx"?"Đoán nghĩa qua ngữ cảnh":"Chọn nghĩa đúng",
      prompt:type==="ctx"?(w.ex[1]||w.ex[0]):w.w,promptClass:type==="ctx"?"sentence":"",
      sub:type==="ctx"?"Từ cần đoán: "+w.w:w.gb,audio:{text:w.w},opts:opts,a:opts.indexOf(w.vi)});
  }
  if(type==="def"){
    const opts=shuf([w.w].concat(pick(pool,3).map(x=>x.w)));
    return Object.assign(base,{kind:"mcq",ask:"Từ nào khớp định nghĩa này?",prompt:w.def,promptClass:"sentence",
      opts:opts,a:opts.indexOf(w.w)});
  }
  if(type==="syn"){
    const c=w.syn[0];
    const opts=shuf([c].concat(pick(pool.filter(x=>!(w.syn||[]).includes(x.w)),3).map(x=>x.w)));
    return Object.assign(base,{kind:"mcq",ask:"Chọn từ gần nghĩa nhất",prompt:w.w,sub:w.vi,audio:{text:w.w},
      opts:opts,a:opts.indexOf(c)});
  }
  if(type==="ant"){
    const c=w.ant[0];
    const opts=shuf([c].concat(pick(pool.filter(x=>!(w.ant||[]).includes(x.w)),3).map(x=>x.w)));
    return Object.assign(base,{kind:"mcq",ask:"Chọn từ trái nghĩa",prompt:w.w,sub:w.vi,audio:{text:w.w},
      opts:opts,a:opts.indexOf(c)});
  }
  if(type==="coll"){
    const c=w.coll[0];
    const wrong=pick(pool.filter(x=>x.coll&&x.coll.length),3).map(x=>x.coll[0]);
    const opts=shuf([c].concat(wrong));
    return Object.assign(base,{kind:"mcq",ask:"Cụm nào tự nhiên trong tiếng Anh?",prompt:w.w,sub:w.vi,
      opts:opts,a:opts.indexOf(c)});
  }
  if(type==="blank"){
    const s=blankOut(w.ex[0],w.w)||blankOut(w.ex[1]||"",w.w);
    if(!s)return genVocab(w,"meaning");
    const opts=shuf([w.w].concat(pick(pool,3).map(x=>x.w)));
    return Object.assign(base,{kind:"mcq",ask:"Điền từ thích hợp",prompt:s,promptClass:"sentence",
      opts:opts,a:opts.indexOf(w.w)});
  }
  if(type==="odd"){
    const same=pick(vocabPool().filter(x=>x.tp===w.tp&&x.id!==w.id),2).map(x=>x.w);
    const other=pick(vocabPool().filter(x=>x.tp!==w.tp),1)[0];
    if(same.length<2||!other)return genVocab(w,"meaning");
    const opts=shuf([w.w].concat(same,[other.w]));
    return Object.assign(base,{kind:"mcq",ask:"Từ nào khác nhóm chủ đề?",prompt:"Chủ đề: "+w.tp,promptClass:"sentence",
      opts:opts,a:opts.indexOf(other.w),
      after:Object.assign({},wordAfter(w),{note:other.w+" thuộc chủ đề "+other.tp+", còn lại thuộc "+w.tp+"."})});
  }
  if(type==="form"){
    const tagOf=s=>{const m=s.match(/\(([^)]+)\)/);return m?m[1]:""};
    const cand=w.fam.filter(f=>tagOf(f)&&f.split(" ")[0].toLowerCase()!==w.w.toLowerCase());
    if(!cand.length)return genVocab(w,"meaning");
    const t=cand[0],ans=t.split(" ")[0];
    return Object.assign(base,{kind:"text",ask:"Word formation",prompt:w.w+" → dạng "+tagOf(t)+" là gì?",
      promptClass:"sentence",answers:[ans],hint:"Bắt đầu bằng "+ans[0].toUpperCase()+", "+ans.length+" chữ cái"});
  }
  /* trans */
  return Object.assign(base,{kind:"text",ask:"Dịch sang tiếng Anh",prompt:w.vi,promptClass:"sentence",
    answers:[w.w].concat(w.syn||[]),hint:"Bắt đầu bằng "+w.w[0].toUpperCase()+", "+w.w.replace(/\s/g,"").length+" chữ cái"});
}

function genDictWord(w,slow){
  const after={title:w.w,lines:[["IPA Anh-Anh",w.gb],["IPA Anh-Mỹ",w.us],["Từ loại",w.pos],["Nghĩa tiếng Việt",w.vi],
    ["Định nghĩa",w.def||""],["Collocations",(w.coll||[]).join(" · ")],["Đồng nghĩa",(w.syn||[]).join(", ")],
    ["Ghi nhớ chính tả",w.hint||w.mis||""]],ex:(w.ex||[]).map(x=>({en:x,vi:""})),speak:w.w};
  return {key:srsKey("sp",w.w),kind:"text",ask:"Nghe và viết lại từ",prompt:"🔊",hidePrompt:true,
    audio:{text:w.w,slow:slow},answers:[w.w],after:after,srs:true,
    meta:{type:"spell:word",topic:w.tp||"Spelling",lv:w.lv},spellWord:w};
}
function genDictSentence(s){
  return {key:srsKey("ss",s.t.slice(0,28)),kind:"long",ask:"Nghe và viết lại cả câu",prompt:"🔊",hidePrompt:true,
    audio:{text:s.t},answers:[s.t],after:{title:s.t,lines:[["Nghĩa tiếng Việt",s.vi],["Cấp độ",s.lv]],speak:s.t},
    srs:true,meta:{type:"spell:sentence",topic:"Listening",lv:s.lv}};
}
function genIPA(w){
  return {key:srsKey("ipa",w.w),kind:"text",ask:"Phiên âm này là từ nào?",prompt:(S.voice==="US"?w.us:w.gb),
    promptClass:"",answers:[w.w],after:{title:w.w,lines:[["IPA Anh-Anh",w.gb],["IPA Anh-Mỹ",w.us],
    ["Nghĩa tiếng Việt",w.vi],["Từ loại",w.pos],["Ghi nhớ",w.hint||w.mis||""]],speak:w.w},
    srs:true,meta:{type:"spell:ipa",topic:"Pronunciation",lv:w.lv},
    hint:"Nghe thử bằng nút loa rồi viết lại",audio:{text:w.w}};
}
function genMissing(w){
  const word=w.w;const idx=[];
  const letters=word.split("");
  letters.forEach((c,i)=>{if(/[a-z]/i.test(c)&&i>0&&i<word.length-1)idx.push(i)});
  const hide=pick(idx,Math.max(2,Math.round(idx.length*0.4)));
  const shown=letters.map((c,i)=>hide.includes(i)?"_":c).join("");
  return {key:srsKey("ml",w.w),kind:"text",ask:"Điền chữ còn thiếu (viết cả từ)",prompt:shown,
    answers:[word],after:{title:word,lines:[["IPA",w.gb],["Nghĩa tiếng Việt",w.vi],["Ghi nhớ",w.hint||w.mis||""]],speak:word},
    srs:true,meta:{type:"spell:missing",topic:"Spelling",lv:w.lv},audio:{text:word},
    hint:w.vi};
}
function genConfusing(c){
  const right=c.items[c.a];
  return {key:srsKey("cf",c.items.map(i=>i.w).join("/")),kind:"mcq",ask:"Từ dễ nhầm — chọn từ đúng",
    prompt:c.q,promptClass:"sentence",opts:c.opts.slice(),a:c.a,
    after:{title:c.items.map(i=>i.w).join(" / "),lines:[["Vì sao",c.why],["Mẹo nhớ",c.tip]].concat(
      c.items.map(i=>[i.w+" "+i.ipa+" ("+i.pos+")",i.vi+" — "+i.def])),
      ex:c.items.map(i=>({en:i.ex,vi:""})),speak:right.w},
    srs:true,meta:{type:"spell:confusing",topic:"Confusing words",lv:"B2"}};
}
function genGram(g){
  const q=g.q,ch=g.ch;
  const after={title:ch.title,lines:[["Vì sao đúng",q.why],["Quy tắc",q.rule||ch.sum],
    ["Ví dụ tương tự",q.similar||""]],note:""};
  if(q.type==="mcq"){
    const wn=(q.whyNot||[]).map((t,i)=>t?("• "+q.opts[i]+": "+t):"").filter(Boolean).join("\n");
    after.lines.splice(1,0,["Vì sao đáp án khác sai",wn]);
    return {key:srsKey("g",g.id),kind:"mcq",ask:ch.title,prompt:q.q,promptClass:"sentence",
      opts:q.opts.slice(),a:q.a,after:after,srs:true,meta:{type:"grammar:"+ch.id,topic:ch.title,lv:ch.lv}};
  }
  const askMap={fill:"Điền vào chỗ trống",error:"Tìm và sửa lỗi — viết lại câu đúng",
    transform:"Viết lại câu",order:"Sắp xếp thành câu đúng"};
  if(q.type==="order"){
    return {key:srsKey("g",g.id),kind:"order",ask:askMap.order,prompt:ch.title,chips:shuf(q.chips.slice()),
      answers:q.a,after:after,srs:true,meta:{type:"grammar:"+ch.id,topic:ch.title,lv:ch.lv}};
  }
  return {key:srsKey("g",g.id),kind:q.type==="fill"?"text":"long",ask:askMap[q.type]||"Hoàn thành câu",
    prompt:q.q+(q.lead?"  →  "+q.lead+" ...":""),promptClass:"sentence",answers:q.a,after:after,srs:true,
    meta:{type:"grammar:"+ch.id,topic:ch.title,lv:ch.lv},hint:q.lead?"Bắt đầu bằng: "+q.lead:""};
}
function pvAfter(p){
  return {title:p.pv+" "+p.ipa,lines:[["Cấu trúc",p.sep+" · "+p.trans],["Cấp độ / chủ đề",p.lv+" · "+p.tp],
    ["Đồng nghĩa",(p.syn||[]).join(", ")],["Lưu ý",p.mis]].concat(
    p.senses.map((s,i)=>["Nghĩa "+(i+1),s.vi+" — "+s.def])),
    ex:p.senses.map(s=>({en:s.ex,vi:""})),speak:p.pv};
}
function genPV(p,type){
  const pool=pvPool().filter(x=>x.pv!==p.pv);
  const base={key:srsKey("p",p.pv),after:pvAfter(p),srs:true,meta:{type:"pv:"+type,topic:"Phrasal verbs · "+p.base,lv:p.lv}};
  if(type==="blank"){
    const s=p.senses[0];
    const re=new RegExp(p.pv.split(" ")[0]+"\\w*\\s+\\w+","i");
    const sent=s.ex.replace(re,"______");
    if(sent===s.ex)return genPV(p,"meaning");
    const opts=shuf([p.pv].concat(pick(pool,3).map(x=>x.pv)));
    return Object.assign(base,{kind:"mcq",ask:"Điền phrasal verb phù hợp",prompt:sent,promptClass:"sentence",
      opts:opts,a:opts.indexOf(p.pv)});
  }
  if(type==="match"){
    const opts=shuf([p.pv].concat(pick(pool,3).map(x=>x.pv)));
    return Object.assign(base,{kind:"mcq",ask:"Phrasal verb nào mang nghĩa này?",prompt:p.senses[0].vi,
      promptClass:"sentence",opts:opts,a:opts.indexOf(p.pv)});
  }
  if(type==="use"){
    const sepFlag=/^separable/i.test(p.sep);
    const L=["Tách được — separable","Không tách được — inseparable"];
    const opts=Math.random()<0.5?L:[L[1],L[0]];
    return Object.assign(base,{kind:"mcq",ask:"Phrasal verb này tách được hay không?",prompt:p.pv,
      sub:p.senses[0].vi,audio:{text:p.pv},opts:opts,
      a:opts.indexOf(sepFlag?L[0]:L[1])});
  }
  const opts=shuf([p.senses[0].vi].concat(pick(pool,3).map(x=>x.senses[0].vi)));
  return Object.assign(base,{kind:"mcq",ask:"Chọn nghĩa đúng",prompt:p.pv,sub:p.ipa,audio:{text:p.pv},
    opts:opts,a:opts.indexOf(p.senses[0].vi)});
}

/* ===== sắp xếp câu (Sentence Ordering) ===== */
function genOrder(s){
  return {key:srsKey("ord",s.t.slice(0,28)),kind:"order",ask:"Sắp xếp thành câu đúng",prompt:s.vi,
    chips:shuf(s.t.replace(/[.?]$/,"").split(/\s+/)),answers:[s.t.replace(/[.?]$/,""),s.t],
    after:{title:s.t,lines:[["Nghĩa tiếng Việt",s.vi]],speak:s.t},srs:true,
    meta:{type:"grammar:order",topic:"Sentence order",lv:s.lv}};
}

/* ===== phiên học ===== */
let SESS=null,TICK=null;
function startSession(o){
  SESS={title:o.title,sub:o.sub||"",items:o.items.filter(Boolean),i:0,right:0,wrong:0,wrongItems:[],
    srsMode:!!o.srsMode,limit:o.limitMin?o.limitMin*60:0,left:o.limitMin?o.limitMin*60:0,
    paused:false,answered:false,given:null,picked:null,slot:[],tag:o.tag||"",streak:0};
  if(!SESS.items.length){SESS=null;render();toast("Chưa có nội dung phù hợp cho phần này.");return}
  if(o.focus)document.body.classList.add("focus");
  startTick();render();
}
function startTick(){
  clearInterval(TICK);
  if(!SESS||!SESS.limit)return;
  TICK=setInterval(()=>{
    if(!SESS){clearInterval(TICK);return}
    if(SESS.paused)return;
    SESS.left--;
    const t=el("tmr");if(t)t.textContent=fmtTime(SESS.left);
    if(SESS.left<=0){clearInterval(TICK);SESS.i=SESS.items.length;render()}
  },1000);
}
const fmtTime=s=>Math.floor(Math.max(0,s)/60)+":"+String(Math.max(0,s)%60).padStart(2,"0");
function exitSession(){
  clearInterval(TICK);SESS=null;document.body.classList.remove("focus");render();
}
function cur(){return SESS.items[SESS.i]}

function renderSession(){
  snowUpdate();
  const root=el("app");
  if(SESS.i>=SESS.items.length)return renderSummary();
  const it=cur(),n=SESS.items.length;
  const pct=Math.round(SESS.i/n*100);
  let h='<div class="ses"><div class="shead">'+
    '<button class="icb" onclick="exitSession()" title="Thoát">✕</button>'+
    '<div><div class="t">'+esc(SESS.title)+'</div><div class="xs mut">Câu '+(SESS.i+1)+" / "+n+'</div></div>'+
    '<div class="sp">'+
      (SESS.xp?'<span class="chip am">⚡ '+SESS.xp+'</span>':"")+
      (SESS.limit?'<span class="timer" id="tmr">'+fmtTime(SESS.left)+'</span><button class="icb" onclick="togglePause()" title="Tạm dừng">'+(SESS.paused?"▶":"❚❚")+'</button>':"")+
      '<button class="icb" onclick="document.body.classList.toggle(\'focus\')" title="Chế độ tập trung">◎</button>'+
    '</div></div>'+
    '<div class="bar"><i style="width:'+pct+'%"></i></div>';

  if(SESS.paused){
    h+='<div class="qbox" style="text-align:center"><h2>Đang tạm dừng</h2><p class="mut sm" style="margin:8px 0 16px">Nghỉ một chút rồi quay lại — tiến độ đã được giữ.</p>'+
      '<button class="btn" onclick="togglePause()">Tiếp tục học</button></div></div>';
    root.innerHTML=h;return;
  }

  h+='<div class="qbox"><div class="ask">'+esc(it.ask)+'</div>';
  if(!it.hidePrompt)h+='<div class="prompt '+(it.promptClass||"")+'">'+esc(it.prompt)+'</div>';
  if(it.sub)h+='<div class="ipa">'+esc(it.sub)+'</div>';
  if(it.audio){
    h+='<div class="row" style="margin-top:14px">'+
      '<button class="btn g sm" onclick="sayCur(0)">🔊 Nghe</button>'+
      '<button class="btn g sm" onclick="sayCur(1)">🐢 Nghe chậm</button>'+
      '<button class="btn g sm" onclick="toggleAcc()">'+(S.voice==="GB"?"🇬🇧 Anh-Anh":"🇺🇸 Anh-Mỹ")+'</button></div>';
  }
  if(it.hidePrompt&&!SESS.answered)h+='<div class="sm mut" style="margin-top:10px">Bấm nghe rồi gõ lại chính xác những gì bạn nghe được.</div>';

  if(!SESS.answered){
    if(it.kind==="mcq"){
      it.opts.forEach((o,k)=>{h+='<button class="opt" onclick="ansMcq('+k+')">'+esc(o)+'</button>'});
    } else if(it.kind==="order"){
      h+='<div class="slot" id="slot">'+SESS.slot.map((w,k)=>'<button class="chipb" onclick="slotDel('+k+')">'+esc(w)+'</button>').join("")+'</div>'+
        '<div class="chips">'+it.chips.map((w,k)=>'<button class="chipb'+(SESS.slot.indexOf(k)>=0?" used":"")+'" onclick="slotAdd('+k+')">'+esc(w)+'</button>').join("")+'</div>'+
        '<div class="row" style="margin-top:14px"><button class="btn" onclick="ansOrder()">Kiểm tra</button>'+
        '<button class="btn g" onclick="SESS.slot=[];render()">Xóa hết</button></div>';
    } else if(it.kind==="write"){
      h+='<textarea class="inp" id="ta" rows="3" placeholder="Viết câu của bạn bằng tiếng Anh..."></textarea>'+
        '<div class="row" style="margin-top:12px"><button class="btn" onclick="ansWrite()">'+(SAMPLE?"Nhờ Claude chấm":"Xem câu mẫu")+'</button></div>';
    } else {
      const long=it.kind==="long";
      h+=long?'<textarea class="inp" id="ta" rows="3" placeholder="Gõ câu trả lời..."></textarea>'
             :'<input class="inp" id="ta" autocomplete="off" autocapitalize="off" spellcheck="false" placeholder="Gõ câu trả lời...">';
      if(it.hint)h+='<div class="sm mut" style="margin-top:8px">Gợi ý: '+esc(it.hint)+'</div>';
      h+='<div class="row" style="margin-top:12px"><button class="btn" onclick="ansText()">Kiểm tra</button>'+
        '<button class="btn g" onclick="giveUp()">Chưa biết</button></div>';
    }
  }
  h+=SESS.answered?feedbackHTML(it):"";
  h+='</div></div>';
  root.innerHTML=h;
  if(!SESS.answered){
    const ta=el("ta");
    if(ta){ta.focus();ta.onkeydown=e=>{if(e.key==="Enter"&&(it.kind!=="long"||!e.shiftKey)){e.preventDefault();it.kind==="write"?ansWrite():ansText()}}}
    if(it.audio&&it.hidePrompt)setTimeout(()=>sayCur(0),180);
  }
}
function togglePause(){SESS.paused=!SESS.paused;render()}
function sayCur(slow){const it=cur();if(!it||!it.audio)return;say(it.audio.text,{slow:!!slow||it.audio.slow})}
function toggleAcc(){S.voice=S.voice==="GB"?"US":"GB";save();render();sayCur(0)}
function slotAdd(k){if(SESS.slot.indexOf(k)<0){SESS.slot.push(k);render()}}
function slotDel(i){SESS.slot.splice(i,1);render()}

function finish(ok,given,extra){
  const it=cur();
  SESS.answered=true;SESS.given=given;SESS.ok=ok;SESS.extra=extra||null;
  if(ok){SESS.right++;SESS.streak++}else{SESS.wrong++;SESS.streak=0;SESS.wrongItems.push(it)}
  recStat(ok,it.meta.type,it.meta.topic);
  const kind=it.meta.type.split(":")[0];
  bumpDaily(kind==="spell"?"spell":kind==="vocab"?"vocab":kind==="grammar"?"gram":"pv",1);
  if(!ok)logError({key:it.key,type:it.meta.type,topic:it.meta.topic,prompt:it.ask+" — "+(it.hidePrompt?(it.answers?it.answers[0]:""):it.prompt),
    correct:it.kind==="mcq"?it.opts[it.a]:(it.answers||[""])[0],given:given||""});
  else clearError(it.key);
  if(it.srs&&!SESS.srsMode)srsGrade(it.key,ok?2:0);
  if(ok){
    confettiBurst(SESS.streak>=3?26:16);
    const wasError=S.errors.some(e=>e.key===it.key);
    if(wasError)S.counts.fixed=(S.counts.fixed||0)+1;
    let gain=xpFor(it,SESS.streak);
    const bonus=dailyBonus();
    if(bonus)gain+=bonus;
    SESS.xp=(SESS.xp||0)+gain;
    addXP(gain,bonus?"chuỗi ngày":(SESS.streak>=3?"combo x"+SESS.streak:""));
    checkBadges();
  }
  adapt(ok);
  render();
}
function adapt(ok){
  if(!S.auto)S.auto={run:0,miss:0};
  if(ok){S.auto.run++;S.auto.miss=0}else{S.auto.miss++;S.auto.run=0}
  const i=LV_ORDER.indexOf(S.level);
  if(S.auto.run>=12&&i<LV_ORDER.length-1){S.level=LV_ORDER[i+1];S.auto.run=0;toast("Bạn đang trả lời rất tốt — độ khó tăng lên "+S.level)}
  if(S.auto.miss>=6&&i>0){S.level=LV_ORDER[i-1];S.auto.miss=0;toast("Giảm độ khó về "+S.level+" để củng cố lại")}
  save();
}
function ansMcq(k){const it=cur();finish(k===it.a,it.opts[k])}
function ansText(){
  const it=cur(),v=(el("ta").value||"").trim();
  if(!v)return;
  const ok=(it.answers||[]).some(a=>norm(a)===norm(v));
  if(!ok&&it.kind==="long"){
    const d=diffHTML(v,it.answers[0]);
    return finish(d.score>=0.9,v,d);
  }
  finish(ok,v,it.kind==="long"?diffHTML(v,it.answers[0]):null);
}
function giveUp(){finish(false,"(chưa trả lời)")}
function ansOrder(){
  const it=cur();
  const v=SESS.slot.map(k=>it.chips[k]).join(" ");
  if(!v)return;
  const ok=(it.answers||[]).some(a=>norm(a)===norm(v));
  finish(ok,v,diffHTML(v,it.answers[0]));
}
function feedbackHTML(it){
  const a=it.after||{};
  const correct=it.kind==="mcq"?it.opts[it.a]:(it.answers||[""])[0];
  let h='<div class="fb '+(SESS.ok?"ok":"no")+'">';
  h+='<h4>'+(SESS.ok?"✓ Chính xác":"Chưa đúng — không sao, đây là chỗ để học")+'</h4>';
  if(!SESS.ok||it.kind!=="mcq")h+='<div class="sm"><b>Đáp án:</b> '+esc(correct)+'</div>';
  if(SESS.extra&&SESS.extra.given!==undefined){
    h+='<div class="sm diff" style="margin-top:8px"><b>Bạn viết:</b> '+SESS.extra.given+'</div>'+
       '<div class="sm diff"><b>Chuẩn:</b> '+SESS.extra.correct+'</div>'+
       '<div class="xs mut" style="margin-top:4px">Đúng '+Math.round(SESS.extra.score*100)+'% số từ</div>';
  }
  if(SESS.aiFb){h+='<div class="sm" style="margin-top:10px;white-space:pre-wrap">'+esc(SESS.aiFb)+'</div>'}
  h+='<dl>';
  (a.lines||[]).forEach(([k,v])=>{if(v&&String(v).trim())h+='<dt>'+esc(k)+'</dt><dd style="white-space:pre-line">'+esc(v)+'</dd>'});
  h+='</dl>';
  if(a.ex&&a.ex.length){h+='<dt style="font-size:11.5px;text-transform:uppercase;letter-spacing:.05em;color:var(--mut);font-weight:700;margin-top:10px">Ví dụ</dt>';
    a.ex.forEach(x=>{if(x.en)h+='<div class="ex">'+esc(x.en)+(x.vi?'<i>'+esc(x.vi)+'</i>':"")+'</div>'})}
  if(a.note)h+='<div class="sm" style="margin-top:9px">'+esc(a.note)+'</div>';
  if(a.speak)h+='<div class="row" style="margin-top:12px">'+spkb(a.speak,null,"btn g sm","🔊 Nghe lại")+'</div>';
  h+='</div>';
  if(it.srs&&SESS.srsMode){
    h+='<div class="srs">'+
      '<button onclick="nextItem(0)">Again<span>làm lại hôm nay</span></button>'+
      '<button onclick="nextItem(1)">Hard<span>ôn sớm</span></button>'+
      '<button onclick="nextItem(2)">Good<span>đúng lịch</span></button>'+
      '<button onclick="nextItem(3)">Easy<span>giãn cách lâu</span></button></div>';
  } else {
    h+='<div class="row" style="margin-top:14px"><button class="btn wide" onclick="nextItem()">'+
      (SESS.i+1>=SESS.items.length?"Xem kết quả":"Câu tiếp theo")+' →</button></div>';
  }
  return h;
}
function nextItem(grade){
  const it=cur();
  if(grade!==undefined&&it.srs)srsGrade(it.key,grade);
  SESS.i++;SESS.answered=false;SESS.given=null;SESS.slot=[];SESS.extra=null;SESS.aiFb=null;
  render();
}
function renderSummary(){
  clearInterval(TICK);
  const n=SESS.right+SESS.wrong,pct=n?Math.round(SESS.right/n*100):0;
  if(pct>=80&&n>=3)setTimeout(()=>confettiBurst(60),120);
  if(!SESS.counted&&n>0){
    SESS.counted=true;
    S.counts.sessions=(S.counts.sessions||0)+1;
    if(pct===100&&n>=8)S.counts.perfect=(S.counts.perfect||0)+1;
    let bonus=0;
    if(pct>=80&&n>=5)bonus+=30;
    if(pct===100&&n>=8)bonus+=20;
    if(SESS.tag==="daily")bonus+=100;
    if(bonus){SESS.xp=(SESS.xp||0)+bonus;addXP(bonus)}
    save();checkBadges();
    if(typeof fbAfterSession==="function")fbAfterSession();
  }
  const wrong=SESS.wrongItems;
  let h='<div class="wrap"><div class="card" style="text-align:center;padding:28px 20px">'+
    '<div style="font-size:40px;font-weight:800;letter-spacing:-.03em;color:var(--acc)">'+SESS.right+" / "+n+'</div>'+
    '<div class="mut sm">Chính xác '+pct+'% · '+esc(SESS.title)+'</div>'+
    '<div class="row" style="justify-content:center;margin-top:10px"><span class="chip am">⚡ +'+(SESS.xp||0)+' XP phiên này</span>'+
    '<span class="chip">'+rankOf(S.xp).r.i+' '+esc(rankOf(S.xp).r.n)+' · '+(S.xp||0).toLocaleString("vi-VN")+' XP</span></div>'+
    '<p style="margin:14px 0 4px">'+(pct>=80?"Phiên học rất tốt. Những mục này sẽ được xếp lịch ôn lại tự động."
      :pct>=50?"Tiến bộ ổn. Các câu sai đã được lưu vào Error Bank để ôn lại."
      :"Phần này còn mới với bạn. Các câu sai đã vào Error Bank và sẽ quay lại sớm hơn.")+'</p>'+
    '<div class="row" style="justify-content:center;margin-top:16px">'+
      (wrong.length?'<button class="btn" onclick="redoWrong()">Ôn lại '+wrong.length+' câu sai</button>':"")+
      '<button class="btn g" onclick="exitSession()">Xong</button></div></div>';
  if(wrong.length){
    h+='<div class="sec"><h2>Câu cần xem lại</h2></div><div class="lst">';
    wrong.forEach(it=>{const c=it.kind==="mcq"?it.opts[it.a]:(it.answers||[""])[0];
      h+='<div class="it"><div class="m"><b>'+esc(c)+'</b><span>'+esc(it.ask)+'</span></div>'+spkb(c)+'</div>'});
    h+='</div>';
  }
  h+='</div>';
  el("app").innerHTML=h;
}
function redoWrong(){
  const items=shuf(SESS.wrongItems.slice());
  startSession({title:"Ôn lại câu sai",items:items,srsMode:false});
}
function toast(msg){
  const d=document.createElement("div");
  d.textContent=msg;
  d.style.cssText="position:fixed;left:50%;transform:translateX(-50%);bottom:84px;z-index:90;background:var(--ink);color:var(--bg);padding:11px 16px;border-radius:12px;font-size:14px;max-width:90%;text-align:center;box-shadow:var(--sh)";
  document.body.appendChild(d);setTimeout(()=>d.remove(),3200);
}

/* ===== dựng lại mục học từ khóa SRS (cho Review Center) ===== */
function rebuild(key){
  const p=key.indexOf(":"),t=key.slice(0,p),id=key.slice(p+1);
  const V=allVocab(),T=SPELL.traps,SE=SPELL.sentences;
  if(t==="v"){const w=V.find(x=>x.id===id);return w?genVocab(w,pick(["meaning","blank","coll","trans","def","ctx"],1)[0]):null}
  if(t==="sp"){const w=T.concat(V).find(x=>x.w===id);return w?genDictWord(w):null}
  if(t==="ipa"){const w=T.concat(V).find(x=>x.w===id);return w?genIPA(w):null}
  if(t==="ml"){const w=T.concat(V).find(x=>x.w===id);return w?genMissing(w):null}
  if(t==="ss"){const s=SE.find(x=>x.t.slice(0,28)===id);return s?genDictSentence(s):null}
  if(t==="ord"){const s=SE.find(x=>x.t.slice(0,28)===id);return s?genOrder(s):null}
  if(t==="cf"){const c=SPELL.confusing.find(x=>x.items.map(i=>i.w).join("/")===id);return c?genConfusing(c):null}
  if(t==="g"){const g=gramQs().find(x=>x.id===id);return g?genGram(g):null}
  if(t==="p"){const p2=PV.find(x=>x.pv===id);return p2?genPV(p2,pick(["meaning","blank","match"],1)[0]):null}
  return null;
}
function dueItems(limit){
  const keys=shuf(dueKeys()).slice(0,limit||20);
  return keys.map(rebuild).filter(Boolean);
}
function newItems(n,kinds){
  const out=[];kinds=kinds||["vocab","spell","gram","pv"];
  const fresh=(k)=>!S.srs[k];
  if(kinds.includes("vocab"))vocabPool().filter(w=>fresh(srsKey("v",w.id))).slice(0,99).forEach(w=>out.push(()=>genVocab(w,pick(["meaning","def","blank","coll","ctx"],1)[0])));
  if(kinds.includes("spell"))trapPool().filter(w=>fresh(srsKey("sp",w.w))).forEach(w=>out.push(()=>genDictWord(w)));
  if(kinds.includes("gram"))gramQs().filter(g=>fresh(srsKey("g",g.id))&&inLevel(g.ch.lv)).forEach(g=>out.push(()=>genGram(g)));
  if(kinds.includes("pv"))pvPool().filter(p=>fresh(srsKey("p",p.pv))).forEach(p=>out.push(()=>genPV(p,pick(["meaning","blank","match"],1)[0])));
  return shuf(out).slice(0,n).map(f=>f());
}
function mixSession(n,limitMin,title){
  let items=dueItems(Math.ceil(n*0.6));
  if(items.length<n)items=items.concat(newItems(n-items.length));
  if(items.length<n){const extra=[];
    for(let i=0;i<n-items.length;i++){const w=pick(vocabPool(),1)[0];if(w)extra.push(genVocab(w,pick(["meaning","blank","trans"],1)[0]))}
    items=items.concat(extra)}
  startSession({title:title||"Luyện tập nhanh",items:shuf(items).slice(0,n),limitMin:limitMin,srsMode:false});
}
function startLearning(){
  const d=dueKeys().length;
  if(d>=5)return reviewSession(Math.min(20,d));
  mixSession(12,0,"Buổi học hôm nay");
}
function dailyChallenge(){
  const items=[].concat(
    pick(trapPool(),5).map(w=>genDictWord(w)),
    pick(vocabPool(),5).map(w=>genVocab(w,pick(["meaning","blank","coll","def"],1)[0])),
    pick(gramQs().filter(g=>inLevel(g.ch.lv)),5).map(g=>genGram(g)),
    pick(pvPool(),5).map(p=>genPV(p,pick(["meaning","blank","match"],1)[0])));
  startSession({title:"Daily Challenge",items:shuf(items),srsMode:false,tag:"daily"});
}
function reviewSession(n){
  const items=dueItems(n||20);
  if(!items.length){toast("Hôm nay chưa có mục nào tới hạn ôn. Hãy học thêm phần mới.");return}
  startSession({title:"Review — Spaced Repetition",items:items,srsMode:true});
}

/* ===== VIEWS ===== */
function viewHome(){
  dailyReset();
  const done=Object.values(S.daily.c).reduce((a,b)=>a+b,0);
  const goalQ=Math.max(5,S.goal);
  const d=dueKeys().length,acc=S.stats.answered?Math.round(S.stats.correct/S.stats.answered*100):0;
  const hi=S.name?("Chào "+esc(S.name)):"Chào bạn";
  const h7=last7(),mx=Math.max(1,...h7.map(x=>x.a));
  const weak=weakTopics().slice(0,3);
  let h='<div class="wrap">';
  h+='<div class="sec" style="margin-top:18px"><h1>'+hi+'</h1></div>';
  h+='<div class="card"><div class="row" style="justify-content:space-between;align-items:center">'+
      '<div><b style="font-size:15px">Mục tiêu hôm nay</b><div class="sm mut">'+done+" / "+goalQ+' câu'+(done>=goalQ?" — đã đạt ✓":"")+'</div></div>'+
      '<span class="chip '+(S.streak.n>0?"am":"")+'">🔥 '+(S.streak.n||0)+' ngày liên tiếp</span></div>'+
    '<div style="margin-top:10px"><span class="xchip">🎄 Còn '+daysToXmas()+' ngày đến Giáng sinh</span></div>'+
    '<div class="bar" style="margin-top:12px"><i style="width:'+Math.min(100,Math.round(done/goalQ*100))+'%"></i></div>'+
    '<div class="row" style="margin-top:15px"><button class="btn" onclick="startLearning()">▶ Bắt đầu học</button>'+
    '<button class="btn g" onclick="mixSession(8,5,\'Quick Practice 5 phút\')">⚡ Quick Practice 5 phút</button></div></div>';

  const rk=rankOf(S.xp),rows=board().sort((x,y)=>y.xp-x.xp),pos=rows.findIndex(r=>r.me)+1;
  h+='<button class="card rankmini" onclick="navTo(\'rank\')" style="width:100%;text-align:left;margin-top:12px">'+
    '<div class="row" style="justify-content:space-between;align-items:center;gap:12px">'+
    '<div class="rankbadge" style="--rc:'+rk.r.c+'"><span>'+rk.r.i+'</span><b>'+esc(rk.r.n)+'</b></div>'+
    '<div style="flex:1;min-width:120px"><div class="sm"><b>'+fmtN(S.xp)+' XP</b>'+
      (rk.next?' <span class="mut">· còn '+fmtN(rk.need)+' XP lên '+esc(rk.next.n)+'</span>':' <span class="mut">· bậc cao nhất</span>')+'</div>'+
    '<div class="bar" style="margin-top:7px"><i style="width:'+rk.pct+'%"></i></div></div>'+
    '<div style="text-align:right"><b style="font-size:17px">#'+(pos||1)+'</b><div class="xs mut">/'+rows.length+' người</div></div>'+
    '</div></button>';
  h+='<div class="card" style="margin-top:12px"><div class="row" style="justify-content:space-between;align-items:center">'+
      '<div><b style="font-size:15px">Daily Challenge</b><div class="sm mut">5 chính tả · 5 từ vựng · 5 ngữ pháp · 5 phrasal verbs</div></div>'+
      '<button class="btn a sm" onclick="dailyChallenge()">Vào thử thách</button></div></div>';

  h+='<div class="dash2"><div>';
  h+='<div class="sec"><h2>Tiến độ</h2></div><div class="grid3">'+
    '<div class="tile"><b>'+countBy("new")+'</b><span>Chưa học</span></div>'+
    '<div class="tile"><b>'+(countBy("learning")+countBy("review"))+'</b><span>Đang học</span></div>'+
    '<div class="tile"><b>'+countBy("mastered")+'</b><span>Đã nhớ tốt</span></div>'+
    '<div class="tile"><b>'+S.stats.answered+'</b><span>Câu đã làm</span></div>'+
    '<div class="tile"><b>'+acc+'%</b><span>Độ chính xác</span></div>'+
    '<div class="tile"><b>'+d+'</b><span>Tới hạn ôn</span></div></div>';

  h+='<div class="card" style="margin-top:12px"><b style="font-size:15px">7 ngày gần nhất</b>'+
    '<div class="sprk">'+h7.map(x=>'<i style="height:'+Math.max(3,Math.round(x.a/mx*52))+'px"><b>'+x.d.slice(8)+'</b></i>').join("")+'</div>'+
    '<div class="xs mut" style="margin-top:22px">Số câu đã làm mỗi ngày</div></div>';

  h+='</div><div>';
  h+='<div class="sec"><h2>Gợi ý tiếp theo</h2></div>';
  h+='<div class="lst">';
  if(d>0)h+=hRow("🔁","Ôn "+d+" mục tới hạn","Spaced repetition quyết định phần lớn hiệu quả ghi nhớ","reviewSession()");
  if(S.errors.length)h+=hRow("🧯","Error Bank — "+S.errors.length+" lỗi","Luyện lại đúng những chỗ bạn hay sai","navTo('errors')");
  if(weak.length)h+=hRow("📉","Chủ đề yếu: "+esc(weak[0].t),"Độ chính xác "+weak[0].p+"% — nên luyện thêm","navTo('vocab')");
  h+=hRow("🏆","Bảng xếp hạng","Xem XP, bậc rank và huy hiệu của mọi tài khoản","navTo(\'rank\')");
  h+=hRow("✍️","Dictation Lab","Nghe và viết lại — phần luyện chính tả và nghe","navTo('dictation')");
  h+=hRow("📘","Grammar Quest","Lý thuyết ngắn, bài tập có giải thích từng đáp án","navTo('grammar')");
  h+='</div>';
  if(weak.length>1)h+='<div class="note" style="margin-top:12px">Các chủ đề cần củng cố: '+weak.map(w=>esc(w.t)+" ("+w.p+"%)").join(", ")+'</div>';
  h+='</div></div>';
  h+='</div>';
  return h;
}
const hRow=(ic,t,s,fn)=>'<button class="it" onclick="'+fn+'"><span class="ic" style="width:34px;height:34px;border-radius:9px;background:var(--acc-soft);color:var(--acc);display:grid;place-items:center">'+ic+'</span><span class="m"><b>'+t+'</b><span>'+s+'</span></span><span class="ar">›</span></button>';

function viewDictation(){
  let h='<div class="wrap"><div class="sec" style="margin-top:18px"><h1>Dictation Lab</h1></div>'+
    '<p class="mut sm" style="margin-bottom:14px">Nghe trước, viết sau — cách luyện chính tả và nghe hiệu quả nhất. Mỗi câu sai được lưu vào Error Bank.</p>';
  h+=mItem("🎧","Word Dictation","Nghe một từ rồi viết lại · 10 từ","dictWord()");
  h+=mItem("📝","Sentence Dictation","Nghe cả câu và viết lại, chấm từng từ · 6 câu","dictSentence()");
  h+=mItem("🔤","IPA Challenge","Xem phiên âm, đoán và viết từ · 10 từ","dictIPA()");
  h+=mItem("␣","Missing Letters","Điền chữ còn thiếu trong từ · 10 từ","dictMissing()");
  h+=mItem("⚖️","Confusing Words","Phân biệt affect/effect, advice/advise... · 8 câu","dictConfusing()");
  h+=mItem("🐝","Spelling Bee","Các vòng tăng dần độ khó, 5 từ mỗi vòng","dictBee()");
  h+='<div class="note" style="margin-top:14px"><b>Về âm thanh:</b> trang dùng bộ đọc tiếng Anh có sẵn trong trình duyệt và hệ điều hành của bạn (chọn được Anh-Anh hoặc Anh-Mỹ trong Cài đặt), không phải bản ghi âm của từ điển. Phiên âm IPA được ghi theo chuẩn Anh-Anh và Anh-Mỹ; khi cần tra bản ghi âm gốc, hãy đối chiếu Cambridge Dictionary.</div>';
  h+='</div>';
  return h;
}
const mItem=(ic,t,s,fn)=>'<button class="mi" onclick="'+fn+'"><span class="ic">'+ic+'</span><span class="tx"><b>'+t+'</b><span>'+s+'</span></span><span class="ar">›</span></button>';
function dictWord(){const pool=trapPool().concat(vocabPool().map(w=>Object.assign({},w,{hint:w.mis})));
  startSession({title:"Word Dictation",items:pick(pool,10).map(w=>genDictWord(w)),srsMode:false})}
function dictSentence(){startSession({title:"Sentence Dictation",items:pick(sentPool(),6).map(genDictSentence),srsMode:false})}
function dictIPA(){startSession({title:"IPA Challenge",items:pick(trapPool().concat(vocabPool()),10).map(genIPA),srsMode:false})}
function dictMissing(){startSession({title:"Missing Letters",items:pick(trapPool().concat(vocabPool()),10).map(genMissing),srsMode:false})}
function dictConfusing(){startSession({title:"Confusing Words",items:pick(SPELL.confusing,8).map(genConfusing),srsMode:false})}
function dictBee(){
  const by=lv=>SPELL.traps.filter(w=>w.lv===lv);
  const rounds=[].concat(pick(by("A2"),5),pick(by("B1"),5),pick(by("B2"),5),pick(by("C1"),3));
  startSession({title:"Spelling Bee — độ khó tăng dần",items:rounds.filter(Boolean).map(w=>genDictWord(w)),srsMode:false});
}

let VFILTER={tp:"all",lv:"all"};
function viewVocab(){
  const topics=[...new Set(allVocab().map(w=>w.tp))];
  const list=allVocab().filter(w=>(VFILTER.tp==="all"||w.tp===VFILTER.tp)&&(VFILTER.lv==="all"||w.lv===VFILTER.lv));
  let h='<div class="wrap"><div class="sec" style="margin-top:18px"><h1>Vocabulary Arena</h1></div>';
  h+='<div class="row" style="margin-bottom:6px">'+
    '<button class="btn sm" onclick="vocabDrill(\'mixed\')">Luyện trộn 10 câu</button>'+
    '<button class="btn g sm" onclick="vocabDrill(\'flash\')">Flashcards</button></div>';
  h+='<div class="seg" style="margin-top:10px">'+["meaning","def","syn","ant","coll","blank","ctx","odd","form","trans"]
    .map(t=>'<button onclick="vocabDrill(\''+t+'\')">'+VT[t]+'</button>').join("")+'</div>';
  h+='<div class="sec"><h2>Từ điển của bạn</h2><span class="lnk">'+list.length+' từ</span></div>';
  h+='<div class="seg">'+['all'].concat(topics).map(t=>'<button class="'+(VFILTER.tp===t?"on":"")+'" onclick="VFILTER.tp=\''+esc(t)+'\';render()">'+(t==="all"?"Tất cả chủ đề":esc(t))+'</button>').join("")+'</div>';
  h+='<div class="seg" style="margin-bottom:10px">'+['all','A2','B1','B2','C1'].map(t=>'<button class="'+(VFILTER.lv===t?"on":"")+'" onclick="VFILTER.lv=\''+t+'\';render()">'+(t==="all"?"Mọi cấp độ":t)+'</button>').join("")+'</div>';
  h+='<div class="lst sp2">';
  list.forEach(w=>{const st=srsStatus(srsKey("v",w.id));
    h+='<button class="it" onclick="openWord(\''+esc(w.id)+'\')"><span class="m"><b>'+esc(w.w)+' <span class="mut" style="font-weight:400;font-size:13px">'+esc(w.gb)+'</span></b><span>'+esc(w.vi)+' · '+esc(w.pos)+'</span></span>'+
      '<span class="chip '+(st==="mastered"?"ok":st==="new"?"":"ac")+'">'+({new:"mới",learning:"đang học",review:"ôn tập",mastered:"đã nhớ"}[st])+'</span></button>'});
  h+='</div></div>';
  return h;
}
function openWord(id){
  const w=allVocab().find(x=>x.id===id);if(!w)return;
  const a=wordAfter(w);
  let h='<div class="wrap"><button class="btn g sm" style="margin:16px 0 10px" onclick="render()">← Quay lại</button>'+
    '<div class="card wp"><h3>'+esc(w.w)+'</h3><div class="pr">'+
    '<span>'+esc(w.gb)+' '+spkb(w.w,"GB")+' Anh-Anh</span>'+
    '<span>'+esc(w.us)+' '+spkb(w.w,"US")+' Anh-Mỹ</span></div>'+
    '<div class="row" style="margin-top:6px"><span class="chip ac">'+esc(w.lv)+'</span><span class="chip">'+esc(w.pos)+'</span><span class="chip">'+esc(w.tp)+'</span></div><dl>';
  a.lines.slice(2).forEach(([k,v])=>{if(v&&String(v).trim())h+='<dt>'+esc(k)+'</dt><dd>'+esc(v)+'</dd>'});
  h+='<dt>Ví dụ</dt>';
  (w.ex||[]).forEach(x=>h+='<dd class="ex" style="border-left:3px solid var(--line);padding-left:11px;margin-top:6px">'+esc(x)+' '+spkb(x)+'</dd>');
  h+='</dl><div class="row" style="margin-top:16px"><button class="btn sm" onclick="practiceWord(\''+esc(w.id)+'\')">Luyện từ này</button>'+
   '<button class="btn g sm" onclick="builderWith(\'word\',\''+esc(w.id)+'\')">Đặt câu với từ này</button></div></div></div>';
  el("app").innerHTML=h;
}
function vocabDrill(type){
  const pool=pick(vocabPool(),10);
  if(type==="flash"){
    startSession({title:"Flashcards từ vựng",items:pool.map(w=>genVocab(w,"meaning")),srsMode:true});return;
  }
  const items=type==="mixed"?pool.map(w=>genVocab(w,pick(["meaning","def","syn","coll","blank","ctx","trans"],1)[0]))
    :pool.map(w=>genVocab(w,type));
  startSession({title:"Vocabulary — "+(VT[type]||"luyện trộn"),items:items,srsMode:false});
}

function viewGrammar(){
  let h='<div class="wrap"><div class="sec" style="margin-top:18px"><h1>Grammar Quest</h1></div>'+
    '<p class="mut sm" style="margin-bottom:12px">Mỗi chương có lý thuyết ngắn, công thức, lỗi phổ biến và bài tập giải thích vì sao đúng và vì sao sai.</p>'+
    '<div class="row" style="margin-bottom:12px"><button class="btn sm" onclick="gramMixed()">Kiểm tra tổng hợp 12 câu</button>'+
    '<button class="btn g sm" onclick="orderDrill()">Sắp xếp câu</button></div>';
  GRAM.forEach(c=>{
    const done=c.qs.filter((q,i)=>srsStatus(srsKey("g",c.id+"#"+i))!=="new").length;
    h+='<button class="mi" onclick="openChapter(\''+c.id+'\')"><span class="ic">'+(done===c.qs.length?"✓":"§")+'</span>'+
      '<span class="tx"><b>'+esc(c.title)+'</b><span>'+esc(c.lv)+' · '+done+"/"+c.qs.length+' câu đã làm</span></span><span class="ar">›</span></button>';
  });
  h+='</div>';return h;
}
function openChapter(id){
  const c=GRAM.find(x=>x.id===id);if(!c)return;
  let h='<div class="wrap"><button class="btn g sm" style="margin:16px 0 10px" onclick="render()">← Grammar Quest</button>'+
    '<div class="sec" style="margin-top:4px"><h1>'+esc(c.title)+'</h1></div><p class="mut sm">'+esc(c.sum)+'</p>';
  c.sections.forEach(s=>{
    h+='<div class="card" style="margin-top:12px"><h3>'+esc(s.h)+'</h3><p class="sm" style="margin-top:6px">'+esc(s.body)+'</p>';
    if(s.formula&&s.formula.length)h+='<div class="note" style="margin-top:10px;background:var(--surf2);border-color:var(--line)"><div class="mono sm">'+s.formula.map(f=>esc(f)).join("<br>")+'</div></div>';
    (s.ex||[]).forEach(x=>h+='<div class="ex" style="border-left:3px solid var(--line);padding-left:11px;margin-top:9px;font-size:14.5px">'+esc(x.en)+' '+spkb(x.en)+'<i style="display:block;color:var(--mut);font-size:13.5px">'+esc(x.vi)+'</i></div>');
    h+='</div>';
  });
  h+='<div class="card" style="margin-top:12px"><h3>Lỗi phổ biến</h3>';
  c.mistakes.forEach(m=>h+='<div style="margin-top:11px;font-size:14.5px"><div><s style="text-decoration:none;color:var(--no)">✗ '+esc(m.w)+'</s></div><div style="color:var(--ok)">✓ '+esc(m.r)+'</div><div class="sm mut">'+esc(m.n)+'</div></div>');
  h+='</div>';
  h+='<div class="row" style="margin:14px 0"><button class="btn" onclick="chapterDrill(\''+c.id+'\')">Làm bài tập ('+c.qs.length+' câu)</button></div></div>';
  el("app").innerHTML=h;
}
function chapterDrill(id){
  const c=GRAM.find(x=>x.id===id);
  startSession({title:c.title,items:c.qs.map((q,i)=>genGram({ch:c,q:q,id:c.id+"#"+i})),srsMode:false});
}
function gramMixed(){
  startSession({title:"Grammar — kiểm tra tổng hợp",items:pick(gramQs().filter(g=>inLevel(g.ch.lv)),12).map(genGram),srsMode:false});
}
function orderDrill(){startSession({title:"Sắp xếp câu",items:pick(sentPool(),6).map(genOrder),srsMode:false})}

let PFILTER="all";
function viewPhrasal(){
  const bases=[...new Set(PV.map(p=>p.base))];
  const list=PV.filter(p=>PFILTER==="all"||p.base===PFILTER);
  let h='<div class="wrap"><div class="sec" style="margin-top:18px"><h1>Phrasal Verb Lab</h1></div>'+
    '<div class="row" style="margin-bottom:10px"><button class="btn sm" onclick="pvDrill(\'mixed\')">Luyện 10 câu</button>'+
    '<button class="btn g sm" onclick="pvDrill(\'blank\')">Điền vào câu</button>'+
    '<button class="btn g sm" onclick="pvDrill(\'use\')">Tách được hay không</button></div>'+
    '<div class="seg" style="margin-bottom:10px">'+['all'].concat(bases).map(b=>'<button class="'+(PFILTER===b?"on":"")+'" onclick="PFILTER=\''+b+'\';render()">'+(b==="all"?"Tất cả":b)+'</button>').join("")+'</div>';
  h+='<div class="lst sp2">';
  list.forEach(p=>{const st=srsStatus(srsKey("p",p.pv));
    h+='<button class="it" onclick="openPV(\''+esc(p.pv)+'\')"><span class="m"><b>'+esc(p.pv)+'</b><span>'+esc(p.senses[0].vi)+' · '+esc(p.lv)+'</span></span>'+
    '<span class="chip '+(st==="mastered"?"ok":st==="new"?"":"ac")+'">'+({new:"mới",learning:"đang học",review:"ôn tập",mastered:"đã nhớ"}[st])+'</span></button>'});
  h+='</div></div>';return h;
}
function openPV(pv){
  const p=PV.find(x=>x.pv===pv);if(!p)return;
  let h='<div class="wrap"><button class="btn g sm" style="margin:16px 0 10px" onclick="render()">← Phrasal Verb Lab</button>'+
    '<div class="card wp"><h3>'+esc(p.pv)+'</h3><div class="pr"><span>'+esc(p.ipa)+' '+spkb(p.pv)+'</span></div>'+
    '<div class="row" style="margin-top:6px"><span class="chip ac">'+esc(p.lv)+'</span><span class="chip">'+esc(p.base)+'</span><span class="chip">'+esc(p.tp)+'</span>'+
    '<span class="chip am">'+esc(p.sep)+'</span><span class="chip">'+esc(p.trans)+'</span></div><dl>';
  p.senses.forEach((s,i)=>{h+='<dt>Nghĩa '+(i+1)+'</dt><dd>'+esc(s.vi)+' — '+esc(s.def)+'</dd>'+
    '<dd class="ex" style="border-left:3px solid var(--line);padding-left:11px;margin-top:5px">'+esc(s.ex)+' '+spkb(s.ex)+'</dd>'});
  if(p.syn&&p.syn.length)h+='<dt>Đồng nghĩa</dt><dd>'+esc(p.syn.join(", "))+'</dd>';
  h+='<dt>Lưu ý</dt><dd>'+esc(p.mis)+'</dd></dl>'+
    '<div class="row" style="margin-top:16px"><button class="btn sm" onclick="pvOne(\''+esc(p.pv)+'\')">Luyện cụm này</button>'+
    '<button class="btn g sm" onclick="builderWith(\'pv\',\''+esc(p.pv)+'\')">Đặt câu với cụm này</button></div></div></div>';
  el("app").innerHTML=h;
}
function pvOne(pv){const p=PV.find(x=>x.pv===pv);
  startSession({title:p.pv,items:[genPV(p,"meaning"),genPV(p,"blank"),genPV(p,"use")],srsMode:false})}
function pvDrill(type){
  const pool=pick(pvPool(),10);
  startSession({title:"Phrasal verbs",items:pool.map(p=>genPV(p,type==="mixed"?pick(["meaning","blank","match","use"],1)[0]:type)),srsMode:false});
}


/* ===== ĐIỂM XP, BẬC RANK VÀ HUY HIỆU ===== */
const RANKS=[
  {n:"Tân binh",   i:"🌱", min:0,     c:"#6f8178"},
  {n:"Đồng",       i:"🥉", min:500,   c:"#b07a43"},
  {n:"Bạc",        i:"🥈", min:1500,  c:"#8795a1"},
  {n:"Vàng",       i:"🥇", min:3500,  c:"#c99a3a"},
  {n:"Bạch kim",   i:"💎", min:7000,  c:"#2f9d96"},
  {n:"Kim cương",  i:"💠", min:12000, c:"#3f7fd0"},
  {n:"Cao thủ",    i:"🔥", min:20000, c:"#b3242c"},
  {n:"Huyền thoại",i:"👑", min:35000, c:"#8257c7"}
];
function rankOf(xp){
  xp=Math.max(0,xp||0);
  let r=RANKS[0],next=null;
  for(let i=0;i<RANKS.length;i++){
    if(xp>=RANKS[i].min){r=RANKS[i];next=RANKS[i+1]||null}
  }
  const span=next?next.min-r.min:1,done=next?xp-r.min:span;
  return {r:r,next:next,pct:next?Math.max(0,Math.min(100,Math.round(done/span*100))):100,
    need:next?next.min-xp:0};
}
const BADGES=[
  {id:"first",   i:"🎯", n:"Khởi động",        d:"Hoàn thành phiên học đầu tiên"},
  {id:"week",    i:"🔥", n:"Bền bỉ",           d:"Học 7 ngày liên tiếp"},
  {id:"spell50", i:"✍️", n:"Tay chính tả",     d:"50 câu chính tả đúng"},
  {id:"gram50",  i:"📘", n:"Nhà ngữ pháp",     d:"50 câu ngữ pháp đúng"},
  {id:"vocab100",i:"📖", n:"Kho từ vựng",      d:"100 câu từ vựng đúng"},
  {id:"pv30",    i:"⇄",  n:"Thợ phrasal verb", d:"30 câu phrasal verb đúng"},
  {id:"master50",i:"🧠", n:"Bậc thầy ghi nhớ", d:"50 mục đạt mức đã nhớ tốt"},
  {id:"perfect", i:"⭐", n:"Hoàn hảo",         d:"Một phiên đúng 100% với ít nhất 8 câu"},
  {id:"fixer",   i:"🧯", n:"Thợ sửa lỗi",      d:"Sửa đúng 20 lỗi trong Error Bank"},
  {id:"xp5k",    i:"🚀", n:"Năm nghìn",        d:"Đạt tổng 5.000 XP"}
];
function correctOf(prefix,st){
  const bt=(st||S.stats).byType||{};
  return Object.keys(bt).filter(k=>k.indexOf(prefix+":")===0).reduce((n,k)=>n+(bt[k].c||0),0);
}
function masteredCount(st){
  const srs=(st||S).srs||{};
  return Object.keys(srs).filter(k=>srs[k]&&srs[k].step>=3).length;
}
function checkBadges(){
  const got=[];
  const test={
    first:()=>(S.counts.sessions||0)>=1,
    week:()=>(S.streak.n||0)>=7,
    spell50:()=>correctOf("spell")>=50,
    gram50:()=>correctOf("grammar")>=50,
    vocab100:()=>correctOf("vocab")>=100,
    pv30:()=>correctOf("pv")>=30,
    master50:()=>masteredCount()>=50,
    perfect:()=>(S.counts.perfect||0)>=1,
    fixer:()=>(S.counts.fixed||0)>=20,
    xp5k:()=>(S.xp||0)>=5000
  };
  BADGES.forEach(b=>{
    if(!S.badges[b.id]&&test[b.id]&&test[b.id]()){S.badges[b.id]=today();got.push(b)}
  });
  if(got.length){save();got.forEach(b=>toast("Mở khóa huy hiệu "+b.i+" "+b.n))}
  return got;
}
const LVMUL={A1:1,A2:1,B1:1.2,B2:1.5,C1:1.8,C2:2};
function xpFor(it,comboRun){
  const lv=String((it.meta&&it.meta.lv)||"B1").split(/[–\-]/)[0].trim();
  const base=10*(LVMUL[lv]||1.2);
  const kind=it.kind==="long"?1.5:it.kind==="text"?1.25:it.kind==="order"?1.3:1;
  const combo=Math.min(20,Math.max(0,comboRun-1)*2);
  return Math.round(base*kind)+combo;
}
function addXP(n,label){
  if(!n)return 0;
  n=Math.round(n);
  S.xp=(S.xp||0)+n;
  const d=today();S.xpHist[d]=(S.xpHist[d]||0)+n;
  const old=rankOf((S.xp||0)-n).r.n,now=rankOf(S.xp).r;
  save();
  if(old!==now.n)setTimeout(()=>{toast("Lên bậc "+now.i+" "+now.n+"!");confettiBurst(70)},400);
  if(label)flyXP(n,label);
  return n;
}
function dailyBonus(){
  const d=today();
  if(S.daily.date===d&&S.daily.bonus)return 0;
  dailyReset();S.daily.bonus=1;
  const n=Math.min(10,S.streak.n||1)*5;
  save();return n;
}
function flyXP(n,label){
  try{
    const e=document.createElement("div");
    e.className="xpfly";e.textContent="+"+n+" XP"+(label?" · "+label:"");
    document.body.appendChild(e);
    setTimeout(()=>e.remove(),1500);
  }catch(e){}
}
function weekXP(hist){
  hist=hist||S.xpHist;let n=0;
  for(let i=0;i<7;i++)n+=hist[addD(-i)]||0;
  return n;
}
function board(){
  const rows=USERS.map(u=>{
    let o={};try{o=JSON.parse(lsGet(dataKey(u.u))||"{}")}catch(e){}
    const st=o.stats||{answered:0,correct:0};
    const srs=o.srs||{};
    const xp=typeof o.xp==="number"?o.xp:Math.round((st.correct||0)*10);
    return {u:u.u,xp:xp,week:weekXP(o.xpHist||{}),
      streak:(o.streak&&o.streak.n)||0,
      acc:st.answered?Math.round(st.correct/st.answered*100):0,
      answered:st.answered||0,
      mastered:Object.keys(srs).filter(k=>srs[k]&&srs[k].step>=3).length,
      badges:Object.keys(o.badges||{}).length,
      lv:o.level||"—",me:u.u===USER};
  });
  return rows;
}

/* ===== Review Center ===== */
function viewReview(){
  const d=dueKeys(),byT=k=>k.split(":")[0];
  const g={v:0,sp:0,ss:0,ipa:0,ml:0,cf:0,g:0,p:0,ord:0};
  d.forEach(k=>{const t=byT(k);if(g[t]!==undefined)g[t]++});
  const names={v:"Từ vựng",sp:"Chính tả từ",ss:"Dictation câu",ipa:"IPA",ml:"Missing letters",cf:"Từ dễ nhầm",g:"Ngữ pháp",p:"Phrasal verbs",ord:"Sắp xếp câu"};
  let h='<div class="wrap"><div class="sec" style="margin-top:18px"><h1>Review Center</h1></div>'+
    '<p class="mut sm">Hệ thống dùng Spaced Repetition: mỗi mục đúng sẽ được giãn cách 1 → 3 → 7 → 14 → 30 → 60 ngày. Trả lời Again sẽ đưa mục đó về hôm nay.</p>'+
    '<div class="grid3" style="margin-top:14px">'+
    '<div class="tile"><b>'+d.length+'</b><span>Tới hạn hôm nay</span></div>'+
    '<div class="tile"><b>'+countBy("learning")+'</b><span>Learning</span></div>'+
    '<div class="tile"><b>'+countBy("review")+'</b><span>Review</span></div>'+
    '<div class="tile"><b>'+countBy("mastered")+'</b><span>Mastered</span></div></div>';
  h+='<div class="row" style="margin-top:14px"><button class="btn" onclick="reviewSession(20)">Ôn ngay (tối đa 20)</button>'+
    '<button class="btn g" onclick="reviewSession(8)">Phiên ngắn 8 mục</button></div>';
  if(d.length){
    h+='<div class="sec"><h2>Tới hạn theo nhóm</h2></div><div class="lst">';
    Object.keys(g).forEach(t=>{if(g[t])h+='<button class="it" onclick="reviewGroup(\''+t+'\')"><span class="m"><b>'+names[t]+'</b><span>'+g[t]+' mục</span></span><span class="ar">›</span></button>'});
    h+='</div>';
  } else {
    h+='<div class="note" style="margin-top:14px">Hôm nay không còn mục nào tới hạn. Học thêm phần mới ở Vocabulary Arena, Dictation Lab hoặc Grammar Quest — những mục mới sẽ tự vào lịch ôn.</div>';
  }
  const next={};Object.keys(S.srs).forEach(k=>{const dd=S.srs[k].due;if(dd&&dd>today())next[dd]=(next[dd]||0)+1});
  const days=Object.keys(next).sort().slice(0,6);
  if(days.length){h+='<div class="sec"><h2>Lịch ôn sắp tới</h2></div><div class="lst">';
    days.forEach(dd=>h+='<div class="it"><span class="m"><b>'+dd+'</b><span>'+next[dd]+' mục</span></span></div>');h+='</div>'}
  h+='</div>';return h;
}
function reviewGroup(t){
  const items=shuf(dueKeys(t+":")).slice(0,20).map(rebuild).filter(Boolean);
  if(!items.length)return toast("Không dựng được mục nào trong nhóm này.");
  startSession({title:"Review — nhóm đã chọn",items:items,srsMode:true});
}


/* ===== Bảng xếp hạng ===== */
let BTAB="xp";
const BTABS=[["xp","Tổng XP"],["week","Tuần này"],["streak","Chuỗi ngày"],["acc","Độ chính xác"],["world","🌐 Toàn cầu"]];
function fmtN(n){return (n||0).toLocaleString("vi-VN")}
function viewRank(){
  const rows=board();
  rows.sort((x,y)=>(y[BTAB]-x[BTAB])||(y.xp-x.xp)||x.u.localeCompare(y.u));
  const pos=rows.findIndex(r=>r.me)+1;
  const rk=rankOf(S.xp);
  const unit={xp:"XP",week:"XP tuần",streak:"ngày",acc:"%"}[BTAB];
  let h='<div class="wrap"><div class="sec" style="margin-top:18px"><h1>Bảng xếp hạng</h1></div>';

  h+='<div class="card rankcard"><div class="row" style="justify-content:space-between;align-items:flex-start;gap:14px">'+
    '<div><div class="rankbadge" style="--rc:'+rk.r.c+'"><span>'+rk.r.i+'</span><b>'+esc(rk.r.n)+'</b></div>'+
    '<div class="xpbig">'+fmtN(S.xp)+' <span>XP</span></div>'+
    '<div class="sm mut">'+esc(USER)+' · hạng '+(pos||1)+' / '+rows.length+' tài khoản · '+fmtN(weekXP())+' XP tuần này</div></div>'+
    '<div style="text-align:right"><span class="chip am">🔥 '+(S.streak.n||0)+' ngày</span></div></div>';
  if(rk.next){
    h+='<div class="bar" style="margin-top:14px"><i style="width:'+rk.pct+'%"></i></div>'+
       '<div class="xs mut" style="margin-top:6px">Còn '+fmtN(rk.need)+' XP nữa để lên bậc '+rk.next.i+' '+esc(rk.next.n)+'</div>';
  } else {
    h+='<div class="xs mut" style="margin-top:12px">Bạn đã ở bậc cao nhất. Giữ chuỗi ngày để không tụt hạng trong bảng.</div>';
  }
  h+='</div>';

  h+='<div class="seg" style="margin-top:14px">'+BTABS.map(([k,l])=>
    '<button class="'+(BTAB===k?"on":"")+'" onclick="BTAB=\''+k+'\';render()">'+l+'</button>').join("")+'</div>';

  if(BTAB==="world"){
    h+=(typeof viewOnline==="function")?viewOnline()
      :'<div class="note" style="margin-top:12px">Không tải được phần đua rank online.</div>';
    h+=badgesHTML()+xpRulesHTML()+'</div>';
    return h;
  }

  h+='<div class="lst" style="margin-top:10px">';
  rows.forEach((r,i)=>{
    const medal=i===0?"🥇":i===1?"🥈":i===2?"🥉":"";
    const rr=rankOf(r.xp).r;
    const val=BTAB==="acc"?r.acc+"%":fmtN(r[BTAB]);
    h+='<div class="it rankrow'+(r.me?" me":"")+'">'+
      '<span class="pos">'+(medal||("#"+(i+1)))+'</span>'+
      '<span class="m"><b>'+esc(r.u)+(r.me?' <span class="chip ac" style="font-size:10px">bạn</span>':"")+'</b>'+
      '<span>'+rr.i+' '+esc(rr.n)+' · '+fmtN(r.xp)+' XP · '+r.answered+' câu · '+r.mastered+' mục đã nhớ'+
      (r.badges?' · '+r.badges+' huy hiệu':"")+'</span></span>'+
      '<span class="val">'+val+'<i>'+unit+'</i></span></div>';
  });
  h+='</div>';
  if(rows.length<2){
    h+='<div class="note" style="margin-top:12px">Đang chỉ có một tài khoản nên bảng xếp hạng chưa có ai để đua. '+
      'Tạo thêm tài khoản cho người cùng học trên máy này ở mục Tài khoản, mỗi người sẽ có XP và bậc riêng.'+
      '<div class="row" style="margin-top:11px"><button class="btn sm" onclick="navTo(\'account\')">Thêm tài khoản</button></div></div>';
  }

  h+=badgesHTML();
  h+=xpRulesHTML();
  h+='</div>';return h;
}
function badgesHTML(){
  const got=Object.keys(S.badges||{}).length;
  let h='<div class="sec"><h2>Huy hiệu</h2><span class="lnk">'+got+' / '+BADGES.length+'</span></div><div class="badges">';
  BADGES.forEach(b=>{
    const on=!!S.badges[b.id];
    h+='<div class="bg'+(on?" on":"")+'"><span class="i">'+b.i+'</span><b>'+esc(b.n)+'</b><span>'+esc(b.d)+'</span>'+
      (on?'<span class="xs mut">Đạt '+esc(S.badges[b.id])+'</span>':'<span class="xs mut">Chưa mở khóa</span>')+'</div>';
  });
  return h+'</div>';
}
function xpRulesHTML(){
  return '<div class="sec"><h2>Cách tính điểm</h2></div><div class="card"><dl class="xprule">'+
    '<dt>Mỗi câu đúng</dt><dd>10 XP, nhân theo cấp độ câu hỏi (A2 ×1 · B1 ×1,2 · B2 ×1,5 · C1 ×1,8) và theo dạng bài (gõ câu ×1,5 · gõ từ ×1,25 · sắp xếp ×1,3 · trắc nghiệm ×1)</dd>'+
    '<dt>Combo trong phiên</dt><dd>+2 XP cho mỗi câu đúng liên tiếp, tối đa +20 XP một câu</dd>'+
    '<dt>Câu đầu tiên trong ngày</dt><dd>thưởng chuỗi ngày: số ngày liên tiếp × 5 XP, tối đa 50 XP</dd>'+
    '<dt>Một mục lên mức đã nhớ tốt</dt><dd>+25 XP</dd>'+
    '<dt>Kết thúc phiên</dt><dd>+30 XP nếu đạt từ 80% (tối thiểu 5 câu), thêm +20 XP nếu đúng 100% với ít nhất 8 câu</dd>'+
    '<dt>Daily Challenge</dt><dd>+100 XP khi hoàn thành</dd>'+
    '<dt>Trả lời sai</dt><dd>không bị trừ điểm — chỉ không được cộng</dd>'+
    '</dl><p class="xs mut" style="margin-top:12px">Bốn bảng đầu so các tài khoản trong trình duyệt này. '+
    'Tab 🌐 Toàn cầu so với mọi người dùng chung máy chủ, cần đăng nhập.</p></div>';
}

/* ===== Error Bank ===== */
let errConfirm=false;
function viewErrors(){
  let h='<div class="wrap"><div class="sec" style="margin-top:18px"><h1>Error Bank</h1></div>'+
    '<p class="mut sm">Mỗi câu trả lời sai được lưu lại ở đây kèm số lần sai, và được ưu tiên đưa vào bài tập tiếp theo. Khi bạn làm đúng mục đó, nó tự rời khỏi danh sách.</p>';
  if(!S.errors.length){h+='<div class="note" style="margin-top:14px">Chưa có lỗi nào được lưu. Hãy làm một phiên ở Dictation Lab hoặc Grammar Quest.</div></div>';return h}
  h+='<div class="row" style="margin-top:14px"><button class="btn" onclick="errDrill()">Luyện lại '+Math.min(10,S.errors.length)+' lỗi</button>'+
    '<button class="btn g" onclick="errClear()">'+(errConfirm?"Chắc chắn xóa hết?":"Xóa danh sách")+'</button></div>';
  const byTopic={};S.errors.forEach(e=>{byTopic[e.topic]=(byTopic[e.topic]||0)+e.n});
  const top=Object.entries(byTopic).sort((a,b)=>b[1]-a[1]).slice(0,4);
  if(top.length)h+='<div class="card" style="margin-top:12px"><b style="font-size:15px">Lỗi tập trung ở đâu</b><div class="row" style="margin-top:9px">'+
    top.map(([k,v])=>'<span class="chip no">'+esc(k)+' · '+v+'</span>').join("")+'</div></div>';
  h+='<div class="sec"><h2>Danh sách ('+S.errors.length+')</h2></div><div class="lst sp2">';
  S.errors.slice(0,80).forEach((e,i)=>{
    h+='<div class="it"><span class="m"><b>'+esc(e.correct)+'</b><span>'+esc(e.topic)+' · sai '+e.n+' lần'+(e.given?' · bạn viết: '+esc(e.given):"")+'</span></span>'+
      spkb(e.correct)+
      '<button class="icb" onclick="errDel('+i+')" title="Bỏ khỏi danh sách">✕</button></div>';
  });
  h+='</div></div>';return h;
}
function errDrill(){
  const items=S.errors.slice(0,10).map(e=>rebuild(e.key)).filter(Boolean);
  if(!items.length)return toast("Không dựng lại được các lỗi này. Hãy thử luyện phần tương ứng.");
  startSession({title:"Luyện lại lỗi của bạn",items:items,srsMode:false});
}
function errDel(i){S.errors.splice(i,1);save();render()}
function errClear(){if(!errConfirm){errConfirm=true;render();setTimeout(()=>{errConfirm=false},4000);return}S.errors=[];errConfirm=false;save();render()}

/* ===== Sentence Builder ===== */
let BTARGET=null,BUSY=false,BRES=null;
function builderWith(kind,id){BTARGET={kind:kind,id:id};BRES=null;navTo("builder")}
function pickTarget(){
  const r=Math.random();
  if(r<0.45){const w=pick(vocabPool(),1)[0];BTARGET={kind:"word",id:w.id}}
  else if(r<0.8){const p=pick(pvPool(),1)[0];BTARGET={kind:"pv",id:p.pv}}
  else{const c=pick(GRAM.filter(c=>inLevel(c.lv)),1)[0];BTARGET={kind:"gram",id:c.id}}
  BRES=null;render();
}
function targetInfo(){
  if(!BTARGET)return null;
  if(BTARGET.kind==="word"){const w=allVocab().find(x=>x.id===BTARGET.id);return w&&{label:w.w,sub:w.vi+" · "+w.pos+" · "+w.lv,
    model:w.ex[0],extra:"Collocations: "+(w.coll||[]).join(" · ")}}
  if(BTARGET.kind==="pv"){const p=PV.find(x=>x.pv===BTARGET.id);return p&&{label:p.pv,sub:p.senses[0].vi+" · "+p.sep+" · "+p.lv,
    model:p.senses[0].ex,extra:p.mis}}
  const c=GRAM.find(x=>x.id===BTARGET.id);return c&&{label:c.title,sub:c.sum,model:(c.sections[1]||c.sections[0]).ex[0].en,
    extra:(c.sections[0].formula||[]).join(" | ")};
}
function viewBuilder(){
  if(!BTARGET)pickTarget();
  const t=targetInfo();
  let h='<div class="wrap"><div class="sec" style="margin-top:18px"><h1>Sentence Builder</h1></div>'+
    '<p class="mut sm">Tự đặt câu là bước biến từ vựng thụ động thành chủ động. '+(SAMPLE?"Câu của bạn sẽ được chấm về ngữ pháp, từ vựng, cách chọn từ, độ tự nhiên và cấu trúc.":"Phần chấm tự động chưa khả dụng trong phiên này, nên bạn sẽ đối chiếu với câu mẫu và bảng tự kiểm.")+'</p>'+
    '<div class="card" style="margin-top:14px"><div class="ask">Hãy đặt câu dùng</div>'+
    '<div class="prompt" style="font-size:24px">'+esc(t.label)+'</div><div class="sm mut">'+esc(t.sub)+'</div>'+
    (t.extra?'<div class="sm mut" style="margin-top:6px">'+esc(t.extra)+'</div>':"")+
    '<textarea class="inp" id="bta" rows="3" placeholder="Viết câu tiếng Anh của bạn...">'+esc(BRES?BRES.sent:"")+'</textarea>'+
    '<div class="row" style="margin-top:12px"><button class="btn" onclick="gradeSentence()"'+(BUSY?" disabled":"")+'>'+(BUSY?"Đang chấm...":(SAMPLE?"Chấm câu này":"Xem câu mẫu"))+'</button>'+
    '<button class="btn g" onclick="pickTarget()">Đổi đề khác</button></div>';
  if(BRES){
    if(BRES.ai){
      const sc=BRES.ai;const row=(k,v)=>'<div style="margin-top:8px"><div class="row" style="justify-content:space-between"><span class="sm">'+k+'</span><span class="sm mut">'+v+'/5</span></div><div class="bar"><i style="width:'+(v/5*100)+'%"></i></div></div>';
      h+='<div class="fb" style="margin-top:14px"><h4>Nhận xét</h4>';
      if(sc.comment)h+='<div class="sm">'+esc(sc.comment)+'</div>';
      h+=row("Ngữ pháp",sc.grammar||0)+row("Từ vựng",sc.vocabulary||0)+row("Cách chọn từ",sc.wordChoice||0)+row("Độ tự nhiên",sc.naturalness||0)+row("Cấu trúc câu",sc.structure||0);
      h+='<dl>';
      if(sc.errors&&sc.errors.length)h+='<dt>Lỗi cần sửa</dt><dd style="white-space:pre-line">'+esc(sc.errors.join("\n")) +'</dd>';
      if(sc.corrected)h+='<dt>Câu đã sửa</dt><dd>'+esc(sc.corrected)+'</dd>';
      if(sc.natural)h+='<dt>Cách nói tự nhiên hơn</dt><dd>'+esc(sc.natural)+'</dd>';
      if(sc.advanced)h+='<dt>Phiên bản B2 / C1</dt><dd>'+esc(sc.advanced)+'</dd>';
      h+='</dl></div>';
    } else {
      h+='<div class="fb" style="margin-top:14px"><h4>Đối chiếu với câu mẫu</h4>'+
        '<div class="ex">'+esc(t.model)+' '+spkb(t.model)+'</div>'+
        '<dl><dt>Tự kiểm</dt><dd style="white-space:pre-line">• Động từ có chia đúng thì và đúng số không?\n• Có đủ mạo từ a / an / the ở nơi cần không?\n• Giới từ đã đi đúng với từ đó chưa?\n• Từ mục tiêu có đứng đúng vị trí trong câu không?\n• Câu có nghe tự nhiên khi đọc to không?</dd></dl>'+
        (BRES.err?'<div class="sm mut">'+esc(BRES.err)+'</div>':"")+'</div>';
    }
  }
  h+='</div></div>';return h;
}
async function gradeSentence(){
  const ta=el("bta");const sent=(ta&&ta.value||"").trim();
  if(!sent)return toast("Hãy viết câu của bạn trước.");
  const t=targetInfo();
  if(!SAMPLE){BRES={sent:sent,ai:null};render();return}
  BUSY=true;BRES={sent:sent,ai:null};render();
  const prompt="Bạn là giáo viên tiếng Anh dạy người Việt. Học viên được yêu cầu đặt một câu tiếng Anh dùng: \""+t.label+"\" ("+t.sub+").\n"+
    "Câu của học viên: \""+sent+"\"\n"+
    "Hãy đánh giá và CHỈ trả về một JSON object với các khóa: grammar, vocabulary, wordChoice, naturalness, structure (mỗi khóa là số nguyên 1-5), "+
    "errors (mảng chuỗi tiếng Việt, mỗi phần tử nêu một lỗi và cách sửa; mảng rỗng nếu không có lỗi), "+
    "corrected (câu đã sửa ở mức tối thiểu, giữ ý của học viên), natural (cách diễn đạt tự nhiên hơn của người bản ngữ), "+
    "advanced (phiên bản nâng cao trình độ B2-C1), comment (một câu nhận xét ngắn bằng tiếng Việt, động viên và cụ thể). "+
    "Nếu câu không dùng đúng mục tiêu đã cho, hãy nói rõ trong comment.";
  try{
    const out=await SAMPLE.json(prompt,{modelTier:"default"});
    const v=out&&(out.value!==undefined?out.value:out);
    if(v&&typeof v==="object")BRES={sent:sent,ai:v};
    else BRES={sent:sent,ai:null,err:"Không đọc được phản hồi, hãy thử lại."};
  }catch(e){
    BRES={sent:sent,ai:null,err:"Chưa chấm được tự động lúc này"+(e&&e.code?" ("+e.code+")":"")+". Bạn có thể đối chiếu câu mẫu bên dưới."};
  }
  BUSY=false;render();
}

/* ===== Settings ===== */
let resetArm=false;
function viewSettings(){
  const exp=JSON.stringify(S);
  let h='<div class="wrap"><div class="sec" style="margin-top:18px"><h1>Cài đặt</h1></div>';
  h+='<div class="card"><div class="row" style="justify-content:space-between;align-items:center">'+
    '<div><b style="font-size:15px">Tài khoản: '+esc(USER)+'</b><div class="xs mut">Tiến độ, lịch ôn và Error Bank của riêng tài khoản này</div></div>'+
    '<button class="btn g sm" onclick="navTo(\'account\')">Đổi tài khoản</button></div>'+
    '<div class="field"><label>Trình độ hiện tại</label><select id="stLv">'+LV_ORDER.map(l=>'<option value="'+l+'"'+(S.level===l?" selected":"")+'>'+l+'</option>').join("")+'</select>'+
    '<div class="xs mut" style="margin-top:5px">Bài tập sẽ lấy nội dung quanh cấp độ này và tự điều chỉnh theo kết quả của bạn.</div></div>'+
    '<div class="field"><label>Giọng đọc</label><select id="stVoice"><option value="GB"'+(S.voice==="GB"?" selected":"")+'>Anh-Anh (en-GB)</option><option value="US"'+(S.voice==="US"?" selected":"")+'>Anh-Mỹ (en-US)</option></select></div>'+
    '<div class="field"><label>Mục tiêu mỗi ngày (số câu)</label><input id="stGoal" type="number" min="5" max="200" value="'+(S.goal||15)+'"></div>'+
    '<div class="field"><label>Thời lượng Focus Mode (phút)</label><select id="stFocus">'+[5,10,15,25].map(m=>'<option value="'+m+'"'+(S.focusMin===m?" selected":"")+'>'+m+' phút</option>').join("")+'</select></div>'+
    '<div class="row" style="margin-top:16px"><button class="btn" onclick="saveSettings()">Lưu cài đặt</button>'+
    '<button class="btn g" onclick="testVoice()">🔊 Thử giọng đọc</button></div></div>';

  h+='<div class="card"><b style="font-size:15px">Focus Mode</b><p class="sm mut" style="margin-top:5px">Một câu hỏi mỗi lần, ẩn menu, có đồng hồ và nút tạm dừng. Trả lời sai không bị trừ điểm.</p>'+
    '<div class="row" style="margin-top:12px">'+[5,10,15,25].map(m=>'<button class="btn g sm" onclick="focusSession('+m+')">'+m+' phút</button>').join("")+'</div></div>';

  h+='<div class="card"><b style="font-size:15px">Thêm từ của riêng bạn</b>'+
    '<div class="field"><label>Từ tiếng Anh</label><input id="cw" placeholder="ví dụ: cantilever"></div>'+
    '<div class="field"><label>Phiên âm (tùy chọn)</label><input id="ci" placeholder="/ˈkæntɪliːvə/"></div>'+
    '<div class="field"><label>Từ loại</label><input id="cp" placeholder="noun"></div>'+
    '<div class="field"><label>Nghĩa tiếng Việt</label><input id="cv" placeholder="dầm hẫng"></div>'+
    '<div class="field"><label>Câu ví dụ</label><input id="ce" placeholder="The cantilever supports the deck."></div>'+
    '<div class="row" style="margin-top:14px"><button class="btn sm" onclick="addCustom()">Thêm vào từ điển</button>'+
    '<span class="chip">'+(S.custom||[]).length+' từ tự thêm</span></div></div>';

  h+='<div class="card"><b style="font-size:15px">Nhập danh sách từ bằng CSV</b>'+
    '<p class="sm mut" style="margin-top:5px">Mỗi dòng một từ theo thứ tự: word, ipa, pos, nghĩa tiếng Việt, câu ví dụ. Dán nội dung rồi bấm Nhập.</p>'+
    '<div class="field"><textarea id="csv" rows="4" placeholder="cantilever,/ˈkæntɪliːvə/,noun,dầm hẫng,The cantilever supports the deck."></textarea></div>'+
    '<div class="row"><button class="btn sm" onclick="importCSV()">Nhập CSV</button>'+
    '<button class="btn g sm" onclick="document.getElementById(\'csvFile\').click()">Chọn tệp .csv</button>'+
    '<input type="file" id="csvFile" accept=".csv,.txt" class="hide" onchange="readCSVFile(this)"></div></div>';

  h+='<div class="card"><b style="font-size:15px">Sao lưu và phục hồi</b>'+
    '<p class="sm mut" style="margin-top:5px">Dữ liệu dưới đây là của riêng tài khoản <b>'+esc(USER)+'</b>. Để chuyển sang máy khác, hãy tạo tài khoản cùng tên ở máy đó rồi dán đoạn này vào và bấm Phục hồi.</p>'+
    '<div class="field"><textarea id="bk" rows="3">'+esc(exp)+'</textarea></div>'+
    '<div class="row"><button class="btn g sm" onclick="copyBk()">Sao chép dữ liệu</button>'+
    '<button class="btn g sm" onclick="restoreBk()">Phục hồi từ nội dung trong khung</button>'+
    '<button class="btn g sm" onclick="doReset()">'+(resetArm?"Chắc chắn xóa tiến độ?":"Xóa toàn bộ tiến độ")+'</button></div></div>';

  h+='<div class="card"><b style="font-size:15px">Về dữ liệu của trang</b>'+
    '<p class="sm mut" style="margin-top:6px">Phiên âm IPA, định nghĩa và ví dụ trong trang được soạn theo chuẩn mô tả của từ điển học thuật (Cambridge, Oxford Learner\'s) nhưng được viết lại, không sao chép nội dung có bản quyền. '+
    'Âm thanh do bộ đọc tiếng Anh của trình duyệt tạo ra, không phải bản ghi âm của từ điển; vì vậy khi cần kiểm chứng phát âm chuẩn hoặc tra thêm nghĩa, hãy mở từ điển gốc.</p>'+
    '<div class="row" style="margin-top:10px"><a class="btn g sm" href="https://dictionary.cambridge.org" target="_blank" rel="noopener">Cambridge Dictionary</a>'+
    '<a class="btn g sm" href="https://www.oxfordlearnersdictionaries.com" target="_blank" rel="noopener">Oxford Learner\'s</a>'+
    '<a class="btn g sm" href="https://youglish.com" target="_blank" rel="noopener">YouGlish</a></div>'+
    '<p class="xs mut" style="margin-top:10px">Chấm câu tự động: '+(SAMPLE?"đang bật":"không khả dụng trong phiên này")+'. Bộ đọc giọng Anh: '+(ttsOK()?"khả dụng":"không tìm thấy trong trình duyệt này")+'.</p></div>';
  h+='</div>';return h;
}
function saveSettings(){
  S.name=USER;S.level=el("stLv").value;S.voice=el("stVoice").value;
  S.goal=Math.max(5,parseInt(el("stGoal").value||15,10));S.focusMin=parseInt(el("stFocus").value||10,10);
  save();toast("Đã lưu cài đặt");render();
}
function focusSession(min){mixSession(Math.max(6,min*2),min,"Focus Mode "+min+" phút");document.body.classList.add("focus")}
function addCustom(){
  const w=(el("cw").value||"").trim();if(!w)return toast("Hãy nhập từ tiếng Anh.");
  const o={id:"c-"+w.toLowerCase().replace(/\s+/g,"-"),w:w,gb:(el("ci").value||"").trim()||"(chưa có IPA)",us:(el("ci").value||"").trim()||"(chưa có IPA)",
    pos:(el("cp").value||"").trim()||"—",def:"",vi:(el("cv").value||"").trim()||"(chưa có nghĩa)",
    ex:[(el("ce").value||"").trim()||w+".",""].filter(Boolean),syn:[],ant:[],coll:[],fam:[],mis:"",lv:S.level,tp:"Của tôi"};
  S.custom=(S.custom||[]).filter(c=>c.id!==o.id);S.custom.push(o);save();toast("Đã thêm "+w);render();
}
function importCSV(){
  const raw=(el("csv").value||"").trim();if(!raw)return toast("Chưa có nội dung CSV.");
  let n=0;
  raw.split(/\r?\n/).forEach(line=>{
    if(!line.trim())return;
    const c=line.split(",").map(x=>x.trim());
    if(!c[0]||/^word$/i.test(c[0]))return;
    const o={id:"c-"+c[0].toLowerCase().replace(/\s+/g,"-"),w:c[0],gb:c[1]||"(chưa có IPA)",us:c[1]||"(chưa có IPA)",
      pos:c[2]||"—",def:"",vi:c[3]||"(chưa có nghĩa)",ex:[c[4]||c[0]+"."],syn:[],ant:[],coll:[],fam:[],mis:"",lv:S.level,tp:"Của tôi"};
    S.custom=(S.custom||[]).filter(x=>x.id!==o.id);S.custom.push(o);n++;
  });
  save();toast("Đã nhập "+n+" từ");render();
}
function readCSVFile(inp){
  const f=inp.files&&inp.files[0];if(!f)return;
  const r=new FileReader();r.onload=()=>{el("csv").value=r.result;importCSV()};r.readAsText(f);
}
function copyBk(){
  const t=el("bk");t.select();
  try{navigator.clipboard.writeText(t.value).then(()=>toast("Đã sao chép dữ liệu"),()=>toast("Hãy chọn và sao chép thủ công"))}
  catch(e){toast("Hãy chọn và sao chép thủ công")}
}
function restoreBk(){
  try{const o=JSON.parse(el("bk").value);S=fixState(o);S.name=USER;save();applyTheme();toast("Đã phục hồi dữ liệu cho "+USER);render()}
  catch(e){toast("Dữ liệu không đúng định dạng")}
}
function doReset(){
  if(!resetArm){resetArm=true;render();setTimeout(()=>{resetArm=false},4000);return}
  S=fixState(null);S.setup=true;S.name=USER;resetArm=false;save();applyTheme();
  toast("Đã xóa tiến độ của tài khoản "+USER);render();
}

/* ===== màn hình init: chọn / tạo tài khoản ===== */
function viewLogin(){
  ULIST=USERS.slice().sort((a,b)=>String(b.last||"").localeCompare(String(a.last||"")));
  let h='<div class="wrap"><div class="sec" style="margin-top:28px"><h1>English Lab</h1></div>'+
  '<p class="mut sm">Nhập tên tài khoản để vào. Mỗi tài khoản có tiến độ, lịch ôn tập, Error Bank và từ điển riêng — nhiều người dùng chung một máy vẫn không lẫn dữ liệu.</p>'+
  '<div class="card" style="margin-top:16px">'+
  '<div class="field"><label>Tên tài khoản (username)</label>'+
  '<input id="loginName" placeholder="ví dụ: hagiang" autocomplete="off" autocapitalize="off" spellcheck="false"></div>'+
  '<div class="row" style="margin-top:14px"><button class="btn wide" onclick="loginFromInput()">Vào học →</button></div>'+
  '<p class="xs mut" style="margin-top:10px">Tên đã có sẵn thì bạn vào đúng tài khoản đó và tiếp tục tiến độ cũ. Tên mới sẽ tạo tài khoản mới.</p></div>';
  if(ULIST.length){
    h+='<div class="sec"><h2>Tài khoản trên máy này</h2><span class="lnk">'+ULIST.length+'</span></div><div class="lst">';
    ULIST.forEach((u,i)=>{
      const st=userStats(u.u);
      h+='<div class="it"><button class="m" style="background:none;border:none;text-align:left;padding:0" onclick="loginAt('+i+')">'+
        '<b>'+esc(u.u)+'</b><span>'+st.a+' câu đã làm · '+st.mastered+' mục đã nhớ · trình độ '+esc(st.lv)+
        (u.last?' · lần cuối '+esc(u.last):"")+'</span></button>'+
        '<button class="btn g sm" onclick="loginAt('+i+')">Vào</button>'+
        '<button class="icb" onclick="delUserAt('+i+')" title="Xóa tài khoản">'+(delArm===u.u?"⚠":"✕")+'</button></div>';
    });
    h+='</div>';
    if(delArm)h+='<div class="note" style="margin-top:12px">Bấm lần nữa vào dấu ⚠ để xóa hẳn tài khoản <b>'+esc(delArm)+'</b> cùng toàn bộ tiến độ của tài khoản đó. Thao tác này không hoàn lại được.</div>';
  }
  h+='<p class="xs mut" style="margin-top:16px">Dữ liệu được lưu trong trình duyệt của máy này, không gửi đi đâu cả.</p></div>';
  return h;
}

/* ===== quản lý tài khoản ===== */
function viewAccount(){
  ULIST=USERS.slice().sort((a,b)=>String(b.last||"").localeCompare(String(a.last||"")));
  const me=userStats(USER);
  let h='<div class="wrap"><div class="sec" style="margin-top:18px"><h1>Tài khoản</h1></div>'+
  '<div class="card"><div class="row" style="justify-content:space-between;align-items:center">'+
    '<div><b style="font-size:17px">'+esc(USER)+'</b><div class="sm mut">'+me.a+' câu đã làm · '+me.mastered+' mục đã nhớ · chuỗi '+me.streak+' ngày · trình độ '+esc(S.level)+'</div></div>'+
    '<span class="chip ac">đang dùng</span></div>'+
  '<div class="field"><label>Đổi tên tài khoản</label><input id="renName" value="'+esc(USER)+'" autocomplete="off"></div>'+
  '<div class="row" style="margin-top:12px"><button class="btn sm" onclick="renameUser()">Lưu tên mới</button>'+
  '<button class="btn g sm" onclick="logout()">Đổi tài khoản / Đăng xuất</button></div>'+
  '<p class="xs mut" style="margin-top:10px">Đăng xuất chỉ quay về màn hình chọn tài khoản, tiến độ vẫn được giữ nguyên.</p></div>';
  /* trạng thái tài khoản online */
  if(typeof FB!=="undefined"){
    if(FB.state==="ready"&&FB.user){
      const on=(S.online&&S.online.name)||USER;
      h+='<div class="card" style="margin-top:12px"><div class="row" style="justify-content:space-between;align-items:center;gap:12px">'+
        '<div><b style="font-size:15px">🌐 Đang đăng nhập online: '+esc(on)+'</b>'+
        '<div class="xs mut">Tiến độ tự đồng bộ sang các máy khác dùng cùng username</div></div>'+
        '<button class="btn g sm" onclick="fbSignOut()">Lưu &amp; đăng xuất</button></div>'+
        '<p class="xs mut" style="margin-top:10px">Đăng xuất sẽ lưu tiến độ lên máy chủ trước, '+
        'và <b>không xóa gì</b> trong máy này: lịch sử học, lịch ôn tập, Error Bank và XP của '+esc(on)+' vẫn còn nguyên. '+
        'Đăng nhập lại bất cứ lúc nào là dùng tiếp.</p></div>';
    } else if(FB.state==="ready"||FB.state==="off"||FB.state==="loading"){
      h+='<div class="card" style="margin-top:12px"><div class="row" style="justify-content:space-between;align-items:center;gap:12px">'+
        '<div><b style="font-size:15px">Chưa đăng nhập online</b>'+
        '<div class="xs mut">Đăng nhập bằng username để mang tiến độ sang máy khác và đua rank</div></div>'+
        '<button class="btn sm" onclick="goOnline()">Đăng nhập</button></div></div>';
    }
  }
  const others=ULIST.filter(u=>u.u!==USER);
  if(others.length){
    h+='<div class="sec"><h2>Chuyển sang tài khoản khác</h2></div><div class="lst">';
    others.forEach(u=>{
      const i=ULIST.indexOf(u),st=userStats(u.u);
      h+='<div class="it"><span class="m"><b>'+esc(u.u)+'</b><span>'+fmtN(st.xp)+' XP · '+st.a+' câu · '+st.srs+' mục lịch ôn'+
      (st.err?' · '+st.err+' lỗi':"")+'</span></span>'+
      '<button class="btn g sm" onclick="mergeFrom('+i+')" title="Gộp tiến độ của tài khoản này vào tài khoản đang dùng">'+
      (mergeArm===u.u?"⚠ Bấm lại để gộp":"Gộp vào đây")+'</button>'+
      '<button class="btn g sm" onclick="loginAt('+i+')">Chuyển</button>'+
      '<button class="icb" onclick="delUserAt('+i+')" title="Xóa tài khoản">'+(delArm===u.u?"⚠":"✕")+'</button></div>';
    });
    h+='</div>';
    h+='<div class="note" style="margin-top:12px"><b>Gộp vào đây</b> mang toàn bộ tiến độ của tài khoản đó sang tài khoản '+
      'đang dùng (<b>'+esc(USER)+'</b>) — XP, lịch ôn tập, Error Bank, huy hiệu, từ tự thêm. '+
      'Dữ liệu được cộng gộp chứ không ghi đè, và tài khoản nguồn vẫn giữ nguyên. '+
      'Dùng cái này khi tiến độ cũ của bạn nằm ở một tài khoản tên khác với username online.</div>';
    if(delArm)h+='<div class="note" style="margin-top:12px">Bấm lần nữa vào ⚠ để xóa hẳn tài khoản <b>'+esc(delArm)+'</b> cùng tiến độ của nó.</div>';
  }
  const found=scanStored();
  h+='<div class="sec"><h2>Dữ liệu tìm thấy trong máy này</h2><span class="lnk">'+found.length+'</span></div>';
  h+='<div class="lst">';
  found.forEach(f=>{
    h+='<div class="it"><span class="m"><b>'+esc(f.name)+(f.name===USER?' <span class="chip ac" style="font-size:10px">đang dùng</span>':"")+'</b>'+
      '<span>'+fmtN(f.xp)+' XP · '+f.ans+' câu đã làm · '+f.srs+' mục lịch ôn'+(f.err?' · '+f.err+' lỗi':"")+
      (f.last?' · học gần nhất '+esc(f.last):"")+'</span></span>'+
      (f.listed?'<span class="chip ok">có trong danh sách</span>'
              :'<button class="btn g sm" onclick="restoreOrphan('+JSON.stringify(f.name).replace(/"/g,"&quot;")+')">Khôi phục</button>')+
      '</div>';
  });
  h+='</div>';
  h+='<div class="note" style="margin-top:12px">Đây là toàn bộ dữ liệu English Lab đang nằm trong trình duyệt này. '+
    'Nếu bạn không thấy lịch sử cũ ở đây, nó đang nằm ở <b>trình duyệt khác, máy khác, hoặc địa chỉ web khác</b> '+
    '(bản Netlify, bản GitHub Pages và bản trong Claude lưu riêng, không dùng chung). Không có thao tác nào trong app tự xóa dữ liệu.</div>';
  h+='<div class="card" style="margin-top:12px"><b style="font-size:15px">Thêm tài khoản mới</b>'+
  '<p class="sm mut" style="margin-top:5px">Dùng khi có người khác học trên cùng máy này, hoặc khi bạn muốn tách một lộ trình riêng.</p>'+
  '<div class="field"><input id="loginName" placeholder="tên tài khoản mới" autocomplete="off"></div>'+
  '<div class="row"><button class="btn sm" onclick="loginFromInput()">Tạo và chuyển vào</button></div></div>';
  h+='</div>';return h;
}



/* ===== DÒ TÌM DỮ LIỆU CÒN SÓT TRONG MÁY =====
   Quét mọi khóa englishlab.data:* kể cả tài khoản không còn trong danh sách,
   để không bao giờ có chuyện dữ liệu còn đó mà không vào được. */
function scanStored(){
  const out=[];
  try{
    for(let i=0;i<localStorage.length;i++){
      const k=localStorage.key(i)||"";
      if(k.indexOf("englishlab.data:")!==0)continue;
      const name=k.slice("englishlab.data:".length);
      let o=null;try{o=JSON.parse(localStorage.getItem(k)||"null")}catch(e){}
      if(!o)continue;
      const srs=o.srs||{},st=o.stats||{};
      out.push({name:name,listed:!!findUser(name),xp:Math.round(o.xp||0),
        ans:st.answered||0,srs:Object.keys(srs).length,err:(o.errors||[]).length,
        last:(o.streak&&o.streak.last)||""});
    }
    const legacy=localStorage.getItem("englishlab.v1");
    if(legacy){try{const o=JSON.parse(legacy);out.push({name:(o.name||"Tài khoản cũ")+" (bản trước khi có tài khoản)",
      listed:false,legacy:true,xp:Math.round(o.xp||0),ans:(o.stats||{}).answered||0,
      srs:Object.keys(o.srs||{}).length,err:(o.errors||[]).length,last:(o.streak&&o.streak.last)||""})}catch(e){}}
  }catch(e){}
  return out.sort((x,y)=>y.ans-x.ans);
}
function restoreOrphan(name){
  if(findUser(name))return;
  USERS.push({u:name,created:today(),last:today()});saveUsers();
  toast("Đã đưa "+name+" vào danh sách tài khoản");render();
}

/* ===== GỘP TIẾN ĐỘ TỪ TÀI KHOẢN KHÁC TRONG MÁY ===== */
let mergeArm="";
function mergeFrom(i){
  const u=ULIST[i];if(!u||u.u===USER)return;
  if(mergeArm!==u.u){mergeArm=u.u;render();setTimeout(()=>{if(mergeArm===u.u){mergeArm="";render()}},5000);return}
  mergeArm="";
  if(typeof mergeState!=="function")return toast("Không dùng được chức năng gộp ở bản này");
  let src=null;
  try{src=JSON.parse(lsGet(dataKey(u.u))||"null")}catch(e){}
  if(!src)return toast("Không đọc được dữ liệu của "+u.u);
  const b={xp:S.xp||0,srs:Object.keys(S.srs||{}).length,ans:(S.stats||{}).answered||0};
  const fresh=b.ans===0&&b.xp===0;   /* tài khoản đang dùng chưa học gì */
  S=fixState(mergeState(S,src));
  if(fresh){["level","goal","voice","focusMin"].forEach(k=>{if(src[k]!==undefined)S[k]=src[k]})}
  S.setup=true;save();
  const a2={xp:S.xp||0,srs:Object.keys(S.srs||{}).length,ans:(S.stats||{}).answered||0};
  toast("Đã gộp từ "+u.u+": +"+(a2.xp-b.xp)+" XP, +"+(a2.srs-b.srs)+" mục lịch ôn, +"+(a2.ans-b.ans)+" câu");
  if(typeof fbPushProgress==="function")fbPushProgress(true);
  render();
}

/* ===== onboarding ===== */
function viewSetup(){
  return '<div class="wrap"><div class="sec" style="margin-top:28px"><h1>Chào '+esc(USER)+'</h1></div>'+
  '<p class="mut sm">Một phòng luyện tiếng Anh cá nhân: nghe và viết chính tả, từ vựng có hồ sơ đầy đủ, ngữ pháp có giải thích, phrasal verbs, và lịch ôn tập tự động. Mỗi lần mở trang, bạn chỉ cần bấm Bắt đầu học.</p>'+
  '<div class="card" style="margin-top:16px">'+
  '<div class="chip ac">Tài khoản: '+esc(USER)+'</div>'+
  '<div class="field"><label>Trình độ hiện tại</label><select id="suLv">'+LV_ORDER.map(l=>'<option value="'+l+'"'+(l==="B1"?" selected":"")+'>'+l+(l==="A2"?" — mới bắt đầu":l==="B1"?" — giao tiếp cơ bản":l==="B2"?" — khá vững":l==="C1"?" — nâng cao":"")+'</option>').join("")+'</select></div>'+
  '<div class="field"><label>Mỗi ngày bạn muốn làm bao nhiêu câu</label><select id="suGoal"><option value="10">10 câu (khoảng 5 phút)</option><option value="15" selected>15 câu (khoảng 10 phút)</option><option value="30">30 câu (khoảng 20 phút)</option></select></div>'+
  '<div class="row" style="margin-top:16px"><button class="btn wide" onclick="finishSetup()">Bắt đầu</button></div></div>'+
  '<p class="xs mut" style="margin-top:14px">Tiến độ được lưu ngay trong trình duyệt này. Bạn có thể đổi mọi thiết lập sau trong Cài đặt.</p></div>';
}
function finishSetup(){
  S.name=USER;S.level=el("suLv").value;S.goal=parseInt(el("suGoal").value,10);S.setup=true;save();
  location.hash="#home";render();
}

function practiceWord(id){
  const w=allVocab().find(x=>x.id===id);if(!w)return;
  startSession({title:"Luyện từ "+w.w,items:[genVocab(w,"meaning"),genVocab(w,"blank"),genDictWord(w),genVocab(w,"trans")],srsMode:false});
}
function testVoice(){say("This is the voice used for your dictation practice.")}

/* ===== render ===== */
function render(){
  const acts=el("topActions"),ub=el("userBtn");
  if(!USER){
    el("app").innerHTML=viewLogin();el("nav").classList.add("hide");
    document.body.classList.add("nonav");snowUpdate();
    if(acts)acts.classList.add("hide");
    const i=el("loginName");if(i){i.focus();i.onkeydown=e=>{if(e.key==="Enter"){e.preventDefault();loginFromInput()}}}
    return;
  }
  if(acts)acts.classList.remove("hide");
  if(ub)ub.textContent=USER.slice(0,10);
  if(!S.setup){el("app").innerHTML=viewSetup();el("nav").classList.add("hide");document.body.classList.add("nonav");snowUpdate();return}
  el("nav").classList.remove("hide");document.body.classList.remove("nonav");
  if(SESS){renderSession();syncNav();return}
  const r=route();
  const V={home:viewHome,dictation:viewDictation,vocab:viewVocab,grammar:viewGrammar,phrasal:viewPhrasal,
    review:viewReview,errors:viewErrors,builder:viewBuilder,settings:viewSettings,account:viewAccount,rank:viewRank};
  el("app").innerHTML=(V[r]||viewHome)();
  snowUpdate();
  if(r==="account"){const i=el("loginName");if(i)i.onkeydown=e=>{if(e.key==="Enter"){e.preventDefault();loginFromInput()}}}
  syncNav();
}
function syncNav(){
  const r=route();
  [].forEach.call(document.querySelectorAll("#nav a"),a=>{
    a.classList.toggle("on",a.getAttribute("href")==="#"+r);
  });
  const d=dueKeys().length,b=el("dueBadge");
  if(b)b.textContent=d?String(d):"";
}

/* ===== init ===== */
async function boot(){
  loadUsers();migrateLegacy();
  const a=lsGet(AKEY);
  if(a&&findUser(a))USER=findUser(a).u;
  load();applyTheme();
  try{
    const [v,sp,g,p]=await Promise.all(["data/vocab.json","data/spelling.json","data/grammar.json","data/phrasal.json"]
      .map(u=>fetch(u).then(r=>r.json())));
    VOCAB=v;SPELL=sp;GRAM=g;PV=p;
  }catch(e){
    el("app").innerHTML='<div class="wrap"><div class="note" style="margin-top:20px">Không tải được dữ liệu học. Hãy tải lại trang.</div></div>';
    return;
  }
  dailyReset();snowInit();render();
  /* khởi động lớp đồng bộ ngay khi mở trang, không đợi mở tab Toàn cầu:
     phiên đăng nhập cũ được khôi phục và tiến độ tự tải về */
  if(typeof fbInit==="function")fbInit();
  try{if(window.claude&&claude.use){claude.use("sample").then(s=>{SAMPLE=s;if(route()==="builder")render()}).catch(()=>{})}}catch(e){}
  if(window.matchMedia)try{matchMedia("(prefers-color-scheme: dark)").addEventListener("change",()=>{if(S.theme==="auto")applyTheme()})}catch(e){}
}
document.addEventListener("DOMContentLoaded",boot);
