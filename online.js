/* ============================================================
   ĐUA RANK ONLINE — đồng bộ điểm qua Firebase (Auth + Firestore)
   Tự tắt và trang vẫn chạy offline nếu chưa cấu hình, hoặc khi
   môi trường chặn mạng (ví dụ bản artifact trên Claude).
   ============================================================ */
const FB={state:"off",api:null,auth:null,db:null,user:null,rows:[],err:"",busy:false,lastPush:0};
/* SDK được đóng gói sẵn trong vendor/firebase.js nên trang không phụ thuộc CDN ngoài */
const SDK_LOCAL="./vendor/firebase.js";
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
    FB.api.onAuthStateChanged(FB.auth,u=>{
      FB.user=u||null;
      if(u){
        S.online={uid:u.uid,email:u.email||"",name:u.displayName||USER};
        save();fbPush(true).then(()=>fbLoad());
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
    "auth/invalid-email":"Email không hợp lệ.",
    "auth/missing-password":"Chưa nhập mật khẩu.",
    "auth/weak-password":"Mật khẩu phải từ 6 ký tự trở lên.",
    "auth/email-already-in-use":"Email này đã có tài khoản — hãy chọn Đăng nhập.",
    "auth/invalid-credential":"Email hoặc mật khẩu không đúng.",
    "auth/wrong-password":"Mật khẩu không đúng.",
    "auth/user-not-found":"Chưa có tài khoản với email này.",
    "auth/too-many-requests":"Thử quá nhiều lần, chờ ít phút rồi thử lại.",
    "auth/network-request-failed":"Không kết nối được mạng.",
    "auth/unauthorized-domain":"Tên miền này chưa được cho phép trong Firebase → Authentication → Settings → Authorized domains.",
    "permission-denied":"Firestore Rules đang chặn thao tác này."
  };
  return m[c]||((e&&e.message)||"Có lỗi xảy ra.");
}
async function fbSignUp(){
  const em=(el("fbEmail").value||"").trim(), pw=el("fbPass").value||"", nm=cleanName(el("fbName").value||USER);
  if(nm.length<2)return toast("Tên hiển thị cần ít nhất 2 ký tự");
  FB.busy=true;FB.err="";render();
  try{
    const r=await FB.api.createUserWithEmailAndPassword(FB.auth,em,pw);
    await FB.api.updateProfile(r.user,{displayName:nm});
    S.online={uid:r.user.uid,email:em,name:nm};save();
    toast("Đã tạo tài khoản online cho "+nm);
  }catch(e){FB.err=fbErrVi(e)}
  FB.busy=false;render();
}
async function fbSignIn(){
  const em=(el("fbEmail").value||"").trim(), pw=el("fbPass").value||"";
  FB.busy=true;FB.err="";render();
  try{
    await FB.api.signInWithEmailAndPassword(FB.auth,em,pw);
    toast("Đã đăng nhập đua rank online");
  }catch(e){FB.err=fbErrVi(e)}
  FB.busy=false;render();
}
async function fbReset(){
  const em=(el("fbEmail").value||"").trim();
  if(!em)return toast("Nhập email trước rồi bấm lại");
  try{await FB.api.sendPasswordResetEmail(FB.auth,em);toast("Đã gửi email đặt lại mật khẩu")}
  catch(e){FB.err=fbErrVi(e);render()}
}
async function fbSignOut(){
  try{await FB.api.signOut(FB.auth)}catch(e){}
  FB.user=null;FB.rows=[];S.online=null;save();toast("Đã đăng xuất khỏi bảng xếp hạng online");render();
}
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
  await fbPush(true);await fbLoad();
  FB.busy=false;render();
}
/* đẩy điểm sau mỗi phiên học */
function fbAfterSession(){if(FB.state==="ready"&&FB.user)fbPush(true).then(()=>fbLoad())}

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
    h+='<div class="card" style="margin-top:12px"><b style="font-size:15px">Đăng nhập để đua rank online</b>'+
      '<p class="sm mut" style="margin-top:5px">Tài khoản online tách riêng với tài khoản trong máy. Điểm của tài khoản '+
      '<b>'+esc(USER)+'</b> sẽ được đồng bộ lên bảng chung sau khi đăng nhập.</p>'+
      (FB.err?'<div class="fb no" style="margin-top:10px"><div class="sm">'+esc(FB.err)+'</div></div>':"")+
      '<div class="field"><label>Tên hiển thị trên bảng xếp hạng</label><input id="fbName" value="'+esc(USER)+'" maxlength="24" autocomplete="nickname"></div>'+
      '<div class="field"><label>Email</label><input id="fbEmail" type="email" autocomplete="email" placeholder="ban@example.com"></div>'+
      '<div class="field"><label>Mật khẩu (từ 6 ký tự)</label><input id="fbPass" type="password" autocomplete="current-password" placeholder="••••••"></div>'+
      '<div class="row" style="margin-top:14px">'+
      '<button class="btn sm" onclick="fbSignIn()"'+(FB.busy?" disabled":"")+'>Đăng nhập</button>'+
      '<button class="btn g sm" onclick="fbSignUp()"'+(FB.busy?" disabled":"")+'>Tạo tài khoản mới</button>'+
      '<button class="btn g sm" onclick="fbReset()">Quên mật khẩu</button></div>'+
      '<p class="xs mut" style="margin-top:10px">Tên hiển thị sẽ công khai với mọi người xem bảng xếp hạng — nên dùng biệt danh. Email không hiển thị cho ai.</p></div>';
    return h;
  }
  const rows=FB.rows.slice();
  const mine=rows.findIndex(r=>r.id===FB.user.uid);
  h+='<div class="row" style="margin:12px 0;align-items:center">'+
    '<span class="chip ok">🌐 '+esc((S.online&&S.online.name)||FB.user.displayName||USER)+'</span>'+
    '<span class="chip">hạng '+(mine>=0?mine+1:"—")+' / '+rows.length+'</span>'+
    '<button class="btn g sm" onclick="fbRefresh()"'+(FB.busy?" disabled":"")+'>'+(FB.busy?"Đang đồng bộ...":"Đồng bộ lại")+'</button>'+
    '<button class="btn g sm" onclick="fbSignOut()">Đăng xuất</button></div>';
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
