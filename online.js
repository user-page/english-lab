/* ============================================================
   ĐUA RANK ONLINE — đồng bộ điểm qua Firebase (Auth + Firestore)
   Tự tắt và trang vẫn chạy offline nếu chưa cấu hình, hoặc khi
   môi trường chặn mạng (ví dụ bản artifact trên Claude).
   ============================================================ */
const FB={state:"off",api:null,auth:null,db:null,user:null,rows:[],err:"",busy:false,lastPush:0};
/* SDK được đóng gói sẵn trong vendor/firebase.js nên trang không phụ thuộc CDN ngoài */
const APP_VER="v19";
const SDK_LOCAL="./vendor/firebase.js?v=15";
const SDK_CDN="https://www.gstatic.com/firebasejs/11.1.0/";

function fbConfigured(){
  const c=window.FIREBASE_CONFIG;
  return !!(c&&c.apiKey&&c.projectId&&c.appId);
}
async function fbInit(){
  if(FB.state!=="off")return FB.state;
  if(!fbConfigured()){FB.state="unconfigured";return FB.state}
  FB.state="loading";
  try{
    let mod=null;
    try{
      mod=await import(new URL(SDK_LOCAL,document.baseURI).href);
    }catch(e1){
      const [app,auth,fs]=await Promise.all([
        import(SDK_CDN+"firebase-app.js"),
        import(SDK_CDN+"firebase-auth.js"),
        import(SDK_CDN+"firebase-firestore.js")]);
      mod={...app,...auth,...fs};
    }
    FB.api=mod;
    const a=FB.api.initializeApp(window.FIREBASE_CONFIG);
    FB.auth=FB.api.getAuth(a);
    FB.db=FB.api.getFirestore(a);
    FB.state="ready";
    /* quay lại trang sau khi rời đi: kéo bản mới nhất từ máy chủ về */
    document.addEventListener("visibilitychange",()=>{
      if(document.hidden||!FB.user)return;
      if(Date.now()-(FB.syncedAt||0)<90000)return;
      fbSyncProgress(true).then(()=>{if(route()==="rank")render()});
    });
    FB.api.onAuthStateChanged(FB.auth,u=>{
      FB.user=u||null;
      if(u){
        const nm=cleanName(u.displayName||"")||USER;
        const switched=ensureLocalUser(nm);
        S.online={uid:u.uid,email:"",name:nm};
        save();
        if(switched)toast("Đang dùng tài khoản "+nm+" trên máy này");
        else toast("Đã đăng nhập "+nm+" — đang đồng bộ tiến độ...");
        fbSyncProgress(true).then(()=>fbPush(true)).then(()=>fbLoad());
      }
      if(route()==="rank")render();
    });
  }catch(e){
    FB.state="blocked";
    FB.err=(e&&e.message)||String(e);
  }
  return FB.state;
}
function fbErrVi(e){
  const c=(e&&e.code)||"";
  const m={
    "auth/invalid-email":"Username có ký tự không dùng được — chỉ nên dùng chữ, số, dấu chấm và gạch ngang.",
    "auth/missing-password":"Chưa nhập mật khẩu.",
    "auth/weak-password":"Mật khẩu phải từ 6 ký tự trở lên.",
    "auth/email-already-in-use":"Username này đã có người dùng. Nếu là của bạn, nhập mật khẩu rồi bấm Đăng nhập.",
    "auth/invalid-credential":"Username hoặc mật khẩu không đúng.",
    "auth/wrong-password":"Mật khẩu không đúng.",
    "auth/user-not-found":"Chưa có tài khoản với username này — bấm Tạo tài khoản mới.",
    "auth/too-many-requests":"Thử quá nhiều lần, chờ ít phút rồi thử lại.",
    "auth/network-request-failed":"Không kết nối được mạng.",
    "auth/unauthorized-domain":"Tên miền này chưa được cho phép trong Firebase → Authentication → Settings → Authorized domains.",
    "permission-denied":"Firestore Rules đang chặn thao tác này."
  };
  return m[c]||((e&&e.message)||"Có lỗi xảy ra.");
}
function readLogin(){
  const nm=cleanName((el("fbUser")||{}).value||""), pw=((el("fbPass")||{}).value||"");
  return {nm:nm,slug:slugUser(nm),pw:pw};
}
async function fbSignUp(){
  const {nm,slug,pw}=readLogin();
  if(nm.length<2)return toast("Username cần ít nhất 2 ký tự");
  if(!slug)return toast("Username phải có chữ hoặc số");
  if(pw.length<6)return toast("Mật khẩu cần ít nhất 6 ký tự");
  FB.busy=true;FB.err="";render();
  try{
    const r=await FB.api.createUserWithEmailAndPassword(FB.auth,emailFor(nm),pw);
    await FB.api.updateProfile(r.user,{displayName:nm});
    S.online={uid:r.user.uid,email:"",name:nm};save();
    toast("Đã tạo tài khoản online: "+nm);
  }catch(e){FB.err=fbErrVi(e)}
  FB.busy=false;render();
}
async function fbSignIn(){
  const {nm,slug,pw}=readLogin();
  if(!slug)return toast("Nhập username trước");
  if(!pw)return toast("Nhập mật khẩu");
  FB.busy=true;FB.err="";render();
  try{
    await FB.api.signInWithEmailAndPassword(FB.auth,emailFor(nm),pw);
    toast("Đã đăng nhập: "+nm);
  }catch(e){FB.err=fbErrVi(e)}
  FB.busy=false;render();
}
function withTimeout(p,ms){
  return Promise.race([p,new Promise(r=>setTimeout(()=>r("timeout"),ms||6000))]);
}
async function fbSignOut(){
  const nm=(S.online&&S.online.name)||USER;
  FB.busy=true;render();
  let saved=false;
  try{
    const r=await withTimeout(fbPushProgress(true),7000);
    saved=(r===true);
    await withTimeout(fbPush(true),4000);
  }catch(e){}
  try{await FB.api.signOut(FB.auth)}catch(e){}
  FB.user=null;FB.rows=[];FBDIAG=null;S.online=null;save();
  FB.busy=false;
  toast(saved?("Đã lưu tiến độ của "+nm+" lên máy chủ rồi đăng xuất")
             :("Đã đăng xuất — tiến độ của "+nm+" vẫn nằm trong máy này"));
  render();
}
/* mở thẳng tab đăng nhập online */
function goOnline(){BTAB="world";navTo("rank")}
function fbPayload(){
  const st=S.stats||{answered:0,correct:0};
  return {
    name:String((S.online&&S.online.name)||USER).slice(0,24),
    xp:Math.max(0,Math.round(S.xp||0)),
    week:Math.max(0,Math.round(weekXP())),
    streak:Math.max(0,Math.round(S.streak.n||0)),
    acc:st.answered?Math.round(st.correct/st.answered*100):0,
    answered:Math.max(0,Math.round(st.answered||0)),
    mastered:masteredCount(),
    badges:Object.keys(S.badges||{}).length,
    level:String(S.level||"B1").slice(0,4),
    updatedAt:FB.api.serverTimestamp()
  };
}
async function fbPush(force){
  if(FB.state!=="ready"||!FB.user)return false;
  const now=Date.now();
  if(!force&&now-FB.lastPush<20000)return false;
  FB.lastPush=now;
  try{
    await FB.api.setDoc(FB.api.doc(FB.db,"players",FB.user.uid),fbPayload());
    return true;
  }catch(e){FB.err=fbErrVi(e);return false}
}
async function fbLoad(){
  if(FB.state!=="ready")return;
  try{
    const q=FB.api.query(FB.api.collection(FB.db,"players"),FB.api.orderBy("xp","desc"),FB.api.limit(50));
    const snap=await FB.api.getDocs(q);
    FB.rows=snap.docs.map(d=>Object.assign({id:d.id},d.data()));
    FB.err="";
  }catch(e){FB.err=fbErrVi(e)}
  if(route()==="rank")render();
}
async function fbRefresh(){
  FB.busy=true;render();
  await fbSyncProgress(true);await fbPush(true);await fbLoad();
  FB.busy=false;render();
}
/* đẩy điểm sau mỗi phiên học */
function fbAfterSession(){
  if(FB.state!=="ready"||!FB.user)return;
  fbPushProgress(true).then(()=>fbPush(true)).then(()=>fbLoad());
}



/* ===== ĐĂNG NHẬP BẰNG USERNAME =====
   Firebase chỉ nhận email, nên username được quy đổi thành một địa chỉ nội bộ
   (không gửi thư tới đó bao giờ). Người dùng chỉ thấy username. */
const USER_DOMAIN="@english-lab.app";
function slugUser(name){
  return String(name||"").normalize("NFD").replace(/[\u0300-\u036f]/g,"")
    .replace(/đ/g,"d").replace(/Đ/g,"D")
    .toLowerCase().trim().replace(/\s+/g,"-").replace(/[^a-z0-9._-]/g,"");
}
function emailFor(name){return slugUser(name)+USER_DOMAIN}
function ensureLocalUser(name){
  const n=cleanName(name);
  if(!n||norm(USER)===norm(n))return false;
  if(!findUser(n)){USERS.push({u:n,created:today(),last:today()});saveUsers()}
  const u=findUser(n);
  USER=u.u;lsSet(AKEY,USER);load();
  return true;
}

/* ===== ĐỒNG BỘ TIẾN ĐỘ HỌC GIỮA CÁC MÁY =====
   Lưu toàn bộ state dưới dạng JSON trong progress/{uid} (riêng tư).
   Khi hai máy cùng có dữ liệu thì hợp nhất chứ không ghi đè:
   lấy giá trị lớn hơn cho các bộ đếm, hợp union cho lịch ôn, lỗi, huy hiệu. */
const mx=(a,b)=>Math.max(a||0,b||0);
function mergeCounters(a,b){
  const out=Object.assign({},a||{});
  Object.keys(b||{}).forEach(k=>{
    const x=out[k]||{a:0,c:0},y=b[k]||{a:0,c:0};
    out[k]={a:mx(x.a,y.a),c:mx(x.c,y.c)};
  });
  return out;
}
function mergeDates(a,b){
  const out=Object.assign({},a||{});
  Object.keys(b||{}).forEach(k=>{
    const x=out[k],y=b[k];
    if(typeof y==="number")out[k]=mx(typeof x==="number"?x:0,y);
    else if(y&&typeof y==="object")out[k]={a:mx((x||{}).a,y.a),c:mx((x||{}).c,y.c)};
    else if(x===undefined)out[k]=y;
  });
  return out;
}
function mergeState(local,remote){
  if(!remote||typeof remote!=="object")return local;
  const L=local,R=remote;
  const out=JSON.parse(JSON.stringify(L));
  const newer=(R.savedAt||0)>(L.savedAt||0);

  out.xp=mx(L.xp,R.xp);
  out.stats={
    answered:mx((L.stats||{}).answered,(R.stats||{}).answered),
    correct:mx((L.stats||{}).correct,(R.stats||{}).correct),
    byType:mergeCounters((L.stats||{}).byType,(R.stats||{}).byType),
    byTopic:mergeCounters((L.stats||{}).byTopic,(R.stats||{}).byTopic)
  };
  out.hist=mergeDates(L.hist,R.hist);
  out.xpHist=mergeDates(L.xpHist,R.xpHist);

  /* lịch ôn: giữ bản ghi được ôn gần đây hơn */
  out.srs=Object.assign({},L.srs||{});
  Object.keys(R.srs||{}).forEach(k=>{
    const l=(L.srs||{})[k],r=R.srs[k];
    if(!l){out.srs[k]=r;return}
    const ls=String(l.seen||""),rs=String(r.seen||"");
    out.srs[k]=(rs>ls)?r:(ls>rs)?l:((r.step||0)>(l.step||0)?r:l);
  });

  /* error bank: hợp union theo key, số lần sai lấy bản lớn hơn */
  const em={};
  (L.errors||[]).concat(R.errors||[]).forEach(e=>{
    if(!e||!e.key)return;
    const k=e.key+"|"+(e.prompt||"");
    if(!em[k]||(e.ts||0)>(em[k].ts||0))em[k]=Object.assign({},em[k],e,{n:mx((em[k]||{}).n,e.n)});
  });
  out.errors=Object.values(em).sort((p,q)=>(q.ts||0)-(p.ts||0)).slice(0,400);

  /* huy hiệu: giữ ngày đạt sớm nhất */
  out.badges=Object.assign({},L.badges||{});
  Object.keys(R.badges||{}).forEach(k=>{
    const l=out.badges[k],r=R.badges[k];
    out.badges[k]=(!l||String(r)<String(l))?r:l;
  });

  out.counts={
    sessions:mx((L.counts||{}).sessions,(R.counts||{}).sessions),
    perfect:mx((L.counts||{}).perfect,(R.counts||{}).perfect),
    fixed:mx((L.counts||{}).fixed,(R.counts||{}).fixed)
  };

  /* từ tự thêm: hợp union theo id */
  const cm={};
  (L.custom||[]).concat(R.custom||[]).forEach(c=>{if(c&&c.id)cm[c.id]=c});
  out.custom=Object.values(cm);

  /* chuỗi ngày: bản có ngày học gần đây hơn thắng */
  const ll=String((L.streak||{}).last||""),rl=String((R.streak||{}).last||"");
  out.streak=(rl>ll)?R.streak:(ll>rl)?L.streak:{n:mx((L.streak||{}).n,(R.streak||{}).n),last:ll};

  /* mục tiêu trong ngày: cùng ngày thì lấy số lớn hơn */
  const ld=(L.daily||{}).date||"",rd=(R.daily||{}).date||"";
  if(rd>ld)out.daily=R.daily;
  else if(rd===ld&&rd){
    out.daily={date:ld,bonus:mx((L.daily||{}).bonus,(R.daily||{}).bonus),
      c:{spell:mx((L.daily.c||{}).spell,(R.daily.c||{}).spell),
         vocab:mx((L.daily.c||{}).vocab,(R.daily.c||{}).vocab),
         gram:mx((L.daily.c||{}).gram,(R.daily.c||{}).gram),
         pv:mx((L.daily.c||{}).pv,(R.daily.c||{}).pv)}};
  }

  /* thiết lập cá nhân: lấy từ bản lưu gần đây hơn */
  if(newer){["level","goal","voice","theme","focusMin"].forEach(k=>{if(R[k]!==undefined)out[k]=R[k]});}
  out.savedAt=mx(L.savedAt,R.savedAt);
  out.setup=L.setup||R.setup||false;
  return out;
}
function progRef(){return FB.api.doc(FB.db,"progress",FB.user.uid)}
async function fbPushProgress(force){
  if(FB.state!=="ready"||!FB.user)return false;
  const now=Date.now();
  if(!force&&now-(FB.lastProg||0)<15000)return false;
  FB.lastProg=now;
  try{
    const body=JSON.parse(JSON.stringify(S));
    delete body.online;
    const json=JSON.stringify(body);
    if(json.length>900000){FB.err="Tiến độ quá lớn để đồng bộ.";return false}
    await FB.api.setDoc(progRef(),{
      json:json,rev:Math.round(now/1000),
      name:String((S.online&&S.online.name)||USER).slice(0,24),
      updatedAt:FB.api.serverTimestamp()});
    FB.syncedAt=now;FB.err="";
    return true;
  }catch(e){FB.err=fbErrVi(e);return false}
}
async function fbPullProgress(){
  if(FB.state!=="ready"||!FB.user)return null;
  try{
    const snap=await FB.api.getDoc(progRef());
    if(!snap.exists())return null;
    const d=snap.data()||{};
    if(!d.json)return null;
    return JSON.parse(d.json);
  }catch(e){FB.err=fbErrVi(e);return null}
}
async function fbSyncProgress(force){
  if(FB.state!=="ready"||!FB.user)return;
  const remote=await withTimeout(fbPullProgress(),10000);
  if(remote==="timeout"){FB.err="Máy chủ phản hồi chậm, chưa tải được tiến độ. Bấm Đồng bộ lại để thử tiếp.";return}
  if(remote){
    const before=JSON.stringify({xp:S.xp,srs:Object.keys(S.srs||{}).length});
    S=fixState(mergeState(S,remote));
    save();
    const after=JSON.stringify({xp:S.xp,srs:Object.keys(S.srs||{}).length});
    if(before!==after)toast("Đã tải tiến độ từ máy chủ về");
  }
  await fbPushProgress(true);
  FB.syncedAt=Date.now();
}


/* ===== TỰ KIỂM TRA ĐỒNG BỘ ===== */
let FBDIAG=null;
async function fbDiag(){
  FBDIAG=["⏳ Đang kiểm tra..."];render();
  const out=[],cfg=window.FIREBASE_CONFIG||{};
  out.push("Bản trang: "+APP_VER);
  out.push((cfg.projectId?"✓":"✗")+" Cấu hình Firebase: "+(cfg.projectId||"CHƯA CÓ"));
  out.push((FB.state==="ready"?"✓":"✗")+" Kết nối SDK: "+FB.state);
  if(FB.state!=="ready"){FBDIAG=out;render();return}
  if(!FB.user){
    out.push("✗ CHƯA ĐĂNG NHẬP trên thiết bị này — tiến độ không thể đồng bộ.");
    FBDIAG=out;render();return;
  }
  out.push("✓ Đã đăng nhập username: "+(FB.user.displayName||slugUser(String(FB.user.email||"").split("@")[0]))+"  ·  uid "+String(FB.user.uid).slice(0,10)+"…");
  let json="";
  try{
    const body=JSON.parse(JSON.stringify(S));delete body.online;
    json=JSON.stringify(body);
    await FB.api.setDoc(progRef(),{json:json,rev:Math.round(Date.now()/1000),
      name:String((S.online&&S.online.name)||USER).slice(0,24),updatedAt:FB.api.serverTimestamp()});
    out.push("✓ Ghi tiến độ lên máy chủ: "+Math.round(json.length/1024)+" KB");
    FB.syncedAt=Date.now();
  }catch(e){
    out.push("✗ GHI TIẾN ĐỘ THẤT BẠI — mã lỗi: "+((e&&e.code)||"?")+"  ·  "+fbErrVi(e));
    if(String((e&&e.code)||"").indexOf("permission")>=0)
      out.push("   → Rules chưa có phần progress. Vào Firestore → Rules, dán bản mới rồi Publish.");
  }
  try{
    const s=await FB.api.getDoc(progRef());
    if(s.exists()){
      const d=s.data()||{};
      out.push("✓ Đọc lại được tiến độ trên máy chủ: "+Math.round(String(d.json||"").length/1024)+" KB"+
        (d.name?" · tên "+d.name:""));
      try{
        const r=JSON.parse(d.json||"{}");
        out.push("   nội dung: "+fmtN(r.xp||0)+" XP · "+Object.keys(r.srs||{}).length+" mục lịch ôn · "+
          ((r.stats||{}).answered||0)+" câu đã làm");
      }catch(e2){out.push("   ✗ Dữ liệu trên máy chủ bị lỗi định dạng")}
    } else out.push("✗ Trên máy chủ CHƯA CÓ tiến độ của tài khoản này");
  }catch(e){out.push("✗ Đọc tiến độ thất bại — mã lỗi: "+((e&&e.code)||"?"))}
  try{
    await FB.api.setDoc(FB.api.doc(FB.db,"players",FB.user.uid),fbPayload());
    out.push("✓ Ghi bảng xếp hạng");
  }catch(e){out.push("✗ Ghi bảng xếp hạng thất bại — mã lỗi: "+((e&&e.code)||"?"))}
  out.push("Tài khoản đang học trên máy này: "+USER+" · "+fmtN(S.xp)+" XP · "+Object.keys(S.srs||{}).length+" mục lịch ôn");
  FBDIAG=out;render();
}

/* ---------- giao diện tab Toàn cầu ---------- */
function viewOnline(){
  if(FB.state==="off"){fbInit().then(()=>{if(route()==="rank")render()})}
  if(FB.state==="unconfigured"){
    return '<div class="note" style="margin-top:12px"><b>Chưa bật đua rank online.</b> '+
      'Trang đang chạy hoàn toàn trong máy bạn. Để so điểm với người ở máy khác, cần dán cấu hình Firebase vào tệp '+
      '<span class="mono">firebase-config.js</span>. Hướng dẫn nằm ngay trong tệp đó.</div>';
  }
  if(FB.state==="loading")return '<div class="note" style="margin-top:12px">Đang kết nối máy chủ...</div>';
  if(FB.state==="blocked"){
    return '<div class="note" style="margin-top:12px"><b>Không kết nối được máy chủ ở bản này.</b> '+
      'Bản artifact trên Claude chặn kết nối mạng ra ngoài, nên đua rank online chỉ chạy trên trang web bạn tự host '+
      '(GitHub Pages hoặc Netlify). Mọi thứ khác vẫn hoạt động bình thường.'+
      (FB.err?'<div class="xs mut" style="margin-top:7px">Chi tiết: '+esc(FB.err)+'</div>':"")+'</div>';
  }
  let h='';
  if(!FB.user){
    h+='<div class="card" style="margin-top:12px"><b style="font-size:15px">Đăng nhập bằng username</b>'+
      '<p class="sm mut" style="margin-top:5px">Gõ cùng một username và mật khẩu ở máy nào cũng được — tiến độ học, lịch ôn tập, '+
      'Error Bank và điểm XP sẽ theo bạn sang máy đó. Không cần email.</p>'+
      (FB.err?'<div class="fb no" style="margin-top:10px"><div class="sm">'+esc(FB.err)+'</div></div>':"")+
      '<div class="field"><label>Username</label><input id="fbUser" value="'+esc(USER)+'" maxlength="24" autocomplete="username" autocapitalize="off" spellcheck="false" placeholder="ví dụ: giang"></div>'+
      '<div class="field"><label>Mật khẩu (từ 6 ký tự)</label><input id="fbPass" type="password" autocomplete="current-password" placeholder="••••••"></div>'+
      '<div class="row" style="margin-top:14px">'+
      '<button class="btn sm" onclick="fbSignIn()"'+(FB.busy?" disabled":"")+'>Đăng nhập</button>'+
      '<button class="btn g sm" onclick="fbSignUp()"'+(FB.busy?" disabled":"")+'>Tạo tài khoản mới</button>'+
      '<button class="btn g sm" onclick="fbDiag()">🔍 Kiểm tra</button></div>'+
      (FBDIAG?'<pre style="white-space:pre-wrap;font-size:12.5px;line-height:1.6;margin-top:10px;font-family:ui-monospace,Menlo,monospace">'+esc(FBDIAG.join("\n"))+'</pre>':"")+
      '<p class="xs mut" style="margin-top:10px">Username hiện công khai trên bảng xếp hạng nên hãy dùng biệt danh. '+
      'Không dùng email nên <b>không có chức năng quên mật khẩu</b> — hãy nhớ kỹ mật khẩu, hoặc sao lưu dữ liệu ở Cài đặt.</p></div>';
    return h;
  }
  const rows=FB.rows.slice();
  const mine=rows.findIndex(r=>r.id===FB.user.uid);
  const synced=FB.syncedAt?new Date(FB.syncedAt).toLocaleTimeString("vi-VN",{hour:"2-digit",minute:"2-digit"}):null;
  h+='<div class="row" style="margin:12px 0;align-items:center">'+
    '<span class="chip ok">🌐 '+esc((S.online&&S.online.name)||FB.user.displayName||USER)+'</span>'+
    '<span class="chip">hạng '+(mine>=0?mine+1:"—")+' / '+rows.length+'</span>'+
    '<button class="btn g sm" onclick="fbRefresh()"'+(FB.busy?" disabled":"")+'>'+(FB.busy?"Đang đồng bộ...":"Đồng bộ lại")+'</button>'+
    '<button class="btn g sm" onclick="fbSignOut()"'+(FB.busy?" disabled":"")+'>Lưu &amp; đăng xuất</button>'+
    '<button class="btn g sm" onclick="fbDiag()">🔍 Kiểm tra đồng bộ</button></div>';
  if(FBDIAG)h+='<div class="card" style="margin-bottom:12px"><b style="font-size:14.5px">Kết quả kiểm tra</b>'+
    '<pre style="white-space:pre-wrap;font-size:12.5px;line-height:1.6;margin-top:8px;font-family:ui-monospace,Menlo,monospace">'+
    esc(FBDIAG.join("\n"))+'</pre></div>';
  h+='<div class="card" style="margin-bottom:12px"><div class="row" style="justify-content:space-between;align-items:center;gap:12px">'+
    '<div><b style="font-size:14.5px">Tiến độ học đã đồng bộ</b>'+
    '<div class="xs mut">'+Object.keys(S.srs||{}).length+' mục trong lịch ôn · '+(S.errors||[]).length+' lỗi đang lưu · '+
    fmtN(S.xp)+' XP'+(synced?' · đồng bộ lúc '+synced:'')+'</div></div>'+
    '<span class="chip ac">tự động</span></div>'+
    '<p class="xs mut" style="margin-top:9px">Đăng nhập cùng tài khoản này ở máy khác là tiến độ tự về. Hai máy cùng học thì dữ liệu được hợp nhất, không bên nào bị mất.</p></div>';
  if(FB.err)h+='<div class="fb no" style="margin-bottom:10px"><div class="sm">'+esc(FB.err)+'</div></div>';
  if(!rows.length)return h+'<div class="note">Chưa có ai trên bảng. Học một phiên rồi bấm Đồng bộ lại để xuất hiện.</div>';
  h+='<div class="lst">';
  rows.forEach((r,i)=>{
    const medal=i===0?"🥇":i===1?"🥈":i===2?"🥉":"";
    const rr=rankOf(r.xp||0).r, me=r.id===FB.user.uid;
    h+='<div class="it rankrow'+(me?" me":"")+'">'+
      '<span class="pos">'+(medal||("#"+(i+1)))+'</span>'+
      '<span class="m"><b>'+esc(r.name||"(không tên)")+(me?' <span class="chip ac" style="font-size:10px">bạn</span>':"")+'</b>'+
      '<span>'+rr.i+' '+esc(rr.n)+' · '+fmtN(r.xp||0)+' XP · '+(r.answered||0)+' câu · 🔥 '+(r.streak||0)+' ngày</span></span>'+
      '<span class="val">'+fmtN(r.xp||0)+'<i>XP</i></span></div>';
  });
  h+='</div><p class="xs mut" style="margin-top:10px">Bảng hiện 50 người điểm cao nhất, cập nhật khi bạn kết thúc một phiên học hoặc bấm Đồng bộ lại.</p>';
  return h;
}
