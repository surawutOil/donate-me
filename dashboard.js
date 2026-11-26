const $=id=>document.getElementById(id);
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const money=n=>Number(n||0).toLocaleString('th-TH');
let creator=null;

async function api(path,options={}){
  const headers={...(options.body instanceof FormData?{}:{'Content-Type':'application/json'}),...(options.headers||{})};
  const response=await fetch(path,{credentials:'same-origin',...options,headers});
  const data=await response.json().catch(()=>({error:'เกิดข้อผิดพลาดจากระบบ'}));
  if(!response.ok)throw new Error(data.error||`HTTP ${response.status}`);
  return data;
}
function toast(text){const el=$('dashToast');el.textContent=text;el.classList.add('show');clearTimeout(toast.timer);toast.timer=setTimeout(()=>el.classList.remove('show'),2400)}
function dateText(s){try{return new Date(s.replace(' ','T')+'+07:00').toLocaleString('th-TH',{dateStyle:'short',timeStyle:'short'})}catch{return s}}
function showAuthError(text){$('authError').textContent=text}
function statusLabel(status){return({pending:'รอตรวจ',approved:'ยืนยันแล้ว',rejected:'ปฏิเสธ'})[status]||status}

document.querySelectorAll('.auth-tab').forEach(tab=>tab.addEventListener('click',()=>{
  document.querySelectorAll('.auth-tab').forEach(x=>x.classList.toggle('active',x===tab));
  $('loginPanel').classList.toggle('hidden',tab.dataset.auth!=='loginPanel');
  $('registerPanel').classList.toggle('hidden',tab.dataset.auth!=='registerPanel');showAuthError('');
}));
if(new URLSearchParams(location.search).get('register')==='1')document.querySelector('.auth-tab[data-auth="registerPanel"]')?.click();
$('regHandle').addEventListener('input',()=>{
  if($('regSlug').dataset.edited)return;
  const raw=$('regHandle').value.replace(/^@/,'').toLowerCase();
  const slug=raw.replace(/[^a-z0-9]+/g,'-').replace(/^-+|-+$/g,'').slice(0,32).replace(/-+$/g,'');
  $('regSlug').value=slug;
  showAuthError(raw&&!slug?'ชื่อผู้ใช้ใช้ภาษาไทยได้ แต่ลิงก์ต้องพิมพ์เป็นอังกฤษ a-z ตัวเลข หรือขีดกลาง':'');
});
$('regSlug').addEventListener('input',()=>{
  $('regSlug').dataset.edited='1';
  const slug=$('regSlug').value;
  showAuthError(slug&&!/^[a-z0-9]+(?:-[a-z0-9]+)*$/i.test(slug)?'ลิงก์ใช้ได้เฉพาะ a-z ตัวเลข และขีดกลางคั่นคำ เช่น your-name':'');
});

async function afterAuth(){
  const result=await api('/api/auth/me');creator=result.creator;
  $('authCard').classList.add('hidden');$('studio').classList.remove('hidden');$('logoutBtn').hidden=false;
  try{await loadStudio()}catch(error){$('authCard').classList.remove('hidden');$('studio').classList.add('hidden');$('logoutBtn').hidden=true;throw new Error('เข้าสู่ระบบแล้ว แต่โหลด Creator Studio ไม่สำเร็จ กรุณารีเฟรชหน้า')}
}
$('loginPanel').addEventListener('submit',async e=>{
  e.preventDefault();showAuthError('');
  try{await api('/api/auth/login',{method:'POST',body:JSON.stringify({slug:$('loginSlug').value.replace(/^@/,'').toLowerCase(),password:$('loginPassword').value})});await afterAuth()}
  catch(err){showAuthError(err.message)}
});
$('registerPanel').addEventListener('submit',async e=>{
  e.preventDefault();showAuthError('');
  const button=$('registerPanel').querySelector('button[type="submit"],button:not([type])');
  const original=button.innerHTML;button.disabled=true;button.textContent='กำลังสร้างบัญชี…';
  try{
    await api('/api/auth/register',{method:'POST',body:JSON.stringify({name:$('regName').value,handle:$('regHandle').value,slug:$('regSlug').value,password:$('regPassword').value})});
    try{await afterAuth()}catch{showAuthError('สร้างบัญชีแล้ว แต่เปิด Creator Studio ไม่สำเร็จ กรุณารีเฟรชหน้าแล้วเข้าสู่ระบบด้วยชื่อผู้ใช้และรหัสผ่านที่ตั้งไว้')}
  }catch(err){showAuthError(err.message||'สร้างบัญชีไม่สำเร็จ กรุณาตรวจข้อมูลแล้วลองใหม่')}
  finally{button.disabled=false;button.innerHTML=original}
});

async function loadStudio(){
  const [summary,settings]=await Promise.all([api('/api/admin/summary'),api('/api/admin/settings')]);creator=settings.creator;
  $('welcomeName').textContent=creator.name;
  $('publicLink').href=`index.html?creator=${encodeURIComponent(creator.slug)}`;
  $('publicLink').textContent=`ดูหน้าโดเนท /${creator.slug} ↗`;
  $('totalRaised').textContent='฿'+money(summary.totals.amount);$('donationCount').textContent=money(summary.totals.donation_count);
  $('pendingCount').textContent=money(summary.pending);$('pendingPill').textContent=summary.pending;
  $('goalProgress').textContent=creator.goal_target?`${Math.min(100,Math.floor(100*summary.totals.amount/creator.goal_target))}%`:'ยังไม่ตั้งค่า';
  $('goalSubtitle').textContent=creator.goal_title||'ตั้งเป้าหมายเพื่อแสดง progress บนหน้าโดเนทและ Overlay';
  $('goalTotal').textContent='฿'+money(summary.totals.amount);$('goalTarget').textContent='เป้าหมาย ฿'+money(creator.goal_target);
  $('goalBar').style.width=(creator.goal_target?Math.min(100,100*summary.totals.amount/creator.goal_target):0)+'%';
  $('taxTotal').textContent='฿'+money(summary.totals.amount);$('taxCount').textContent=money(summary.totals.donation_count);
  $('setName').value=creator.name;$('setHandle').value=creator.handle;$('setPromptpay').value=creator.promptpay||'';
  $('setGoalTitle').value=creator.goal_title||'';$('setGoalTarget').value=creator.goal_target||0;$('setTheme').value=creator.theme||'sakura';
  $('setBlockedWords').value=creator.blocked_words||'';$('setTts').checked=Boolean(creator.tts_enabled);
  let prices={5:10,10:30,15:80,30:120};try{prices={...prices,...JSON.parse(creator.clip_prices||'{}')}}catch{for(const s of [5,10,15,30])prices[s]=creator.clip_prices?.[s]||prices[s]}
  for(const s of [5,10,15,30])$(`price${s}`).value=prices[s];
  const overlay=new URL('overlay.html',location.href);overlay.searchParams.set('creator',creator.slug);$('overlayUrl').value=overlay.href;$('overlayFrame').src=overlay.href;
  renderLeaderboard(summary.leaderboard);renderTable($('overviewRecent'),summary.donations.slice(0,7));
  await loadPending();
}
function renderLeaderboard(rows){
  $('overviewLeaderboard').innerHTML=rows.length?rows.map((r,i)=>`<div class="leader-row"><span class="leader-rank">#${i+1}</span><span class="leader-name">${esc(r.donor_name)}</span><b class="leader-amount">฿${money(r.amount)}</b></div>`).join(''):'<div class="empty-state">ยังไม่มีผู้สนับสนุนที่ยืนยันแล้ว</div>';
}
function renderTable(host,rows){
  host.innerHTML=rows.length?`<table class="data-table"><thead><tr><th>วันที่</th><th>ผู้สนับสนุน</th><th>ข้อความ / คลิป</th><th>ยอด</th><th>สถานะ</th></tr></thead><tbody>${rows.map(d=>`<tr><td>${esc(dateText(d.created_at))}</td><td>${esc(d.donor_name)}</td><td>${esc(d.message||'—')}${d.clip_url?`<br><a href="${esc(d.clip_url)}" target="_blank" rel="noopener">คลิป ${Number(d.clip_seconds)} วิ @${Number(d.clip_start_sec)}s</a>`:''}</td><td>฿${money(d.amount)}</td><td><span class="status-tag status-${esc(d.status)}">${statusLabel(d.status)}</span></td></tr>`).join('')}</tbody></table>`:'<div class="empty-state">ยังไม่มีรายการ</div>';
}
async function loadPending(){
  const result=await api('/api/donations?status=pending&limit=100');const rows=result.donations;
  $('pendingList').innerHTML=rows.length?rows.map(d=>`<article class="pending-card"><div><b>${esc(d.donor_name)} · ฿${money(d.amount)}</b><div class="pending-meta">${esc(dateText(d.created_at))}</div>${d.message?`<div class="pending-msg">${esc(d.message)}</div>`:''}${d.clip_url?`<div class="pending-msg"><a href="${esc(d.clip_url)}" target="_blank" rel="noopener">คลิป ${Number(d.clip_seconds)} วิ เริ่ม ${Number(d.clip_start_sec)} วิ</a>${d.clip_audio_only?' · เสียงอย่างเดียว':''}</div>`:''}<div class="pending-actions"><button data-slip="${esc(d.id)}">ดูสลิป</button><button class="approve" data-review="${esc(d.id)}" data-status="approved">ยืนยันหลังตรวจยอด</button><button class="reject" data-review="${esc(d.id)}" data-status="rejected">ปฏิเสธ</button></div></div><div class="pending-right"><strong>฿${money(d.amount)}</strong></div></article>`).join(''):'<div class="empty-state">ไม่มีรายการรอตรวจสอบ</div>';
  const clips=rows.filter(d=>d.clip_url);
  $('clipQueue').innerHTML=clips.length?clips.map(d=>`<article class="pending-card"><div><b>${esc(d.donor_name)} · ฿${money(d.amount)}</b><div class="pending-meta">คลิป ${Number(d.clip_seconds)} วินาที เริ่มที่ ${Number(d.clip_start_sec)} วิ</div><a href="${esc(d.clip_url)}" target="_blank" rel="noopener">เปิดลิงก์คลิป ↗</a></div><div class="pending-right"><span class="status-tag status-pending">รอตรวจ</span></div></article>`).join(''):'<div class="empty-state">ยังไม่มีคำขอโดเนทคลิป</div>';
}

document.addEventListener('click',async e=>{
  const go=e.target.closest('[data-go]');if(go){navigate(go.dataset.go);return}
  const slip=e.target.closest('[data-slip]');if(slip){window.open(`/api/admin/slip/${encodeURIComponent(slip.dataset.slip)}`,'_blank','noopener');return}
  const review=e.target.closest('[data-review]');if(review){review.disabled=true;try{await api(`/api/admin/donations/${encodeURIComponent(review.dataset.review)}`,{method:'PATCH',body:JSON.stringify({status:review.dataset.status})});toast(review.dataset.status==='approved'?'ยืนยันรายการแล้ว':'ปฏิเสธรายการแล้ว');await loadStudio()}catch(err){toast(err.message);review.disabled=false}}
});
function navigate(name){document.querySelectorAll('.dash-navitem').forEach(b=>b.classList.toggle('active',b.dataset.page===name));document.querySelectorAll('.dash-page').forEach(p=>p.classList.toggle('hidden',p.id!==`page-${name}`))}
document.querySelectorAll('.dash-navitem').forEach(b=>b.addEventListener('click',()=>navigate(b.dataset.page)));
document.querySelectorAll('[data-go]').forEach(b=>b.addEventListener('click',()=>navigate(b.dataset.go)));
$('refreshBtn').addEventListener('click',()=>loadStudio().catch(e=>toast(e.message)));
$('settingsForm').addEventListener('submit',async e=>{
  e.preventDefault();$('settingsFeedback').textContent='กำลังบันทึก…';
  const clipPrices={};for(const s of [5,10,15,30])clipPrices[s]=Number($(`price${s}`).value);
  try{await api('/api/admin/settings',{method:'PUT',body:JSON.stringify({name:$('setName').value,handle:$('setHandle').value,promptpay:$('setPromptpay').value,goalTitle:$('setGoalTitle').value,goalTarget:Number($('setGoalTarget').value),theme:$('setTheme').value,blockedWords:$('setBlockedWords').value,ttsEnabled:$('setTts').checked,clipPrices})});$('settingsFeedback').textContent='บันทึกแล้ว';toast('บันทึกการตั้งค่าแล้ว');await loadStudio()}
  catch(err){$('settingsFeedback').textContent=err.message}
});
$('clipPricesForm').addEventListener('submit',e=>{e.preventDefault();$('settingsForm').requestSubmit()});
$('copyOverlay').addEventListener('click',async()=>{try{await navigator.clipboard.writeText($('overlayUrl').value);toast('คัดลอก Overlay URL แล้ว')}catch{toast('คัดลอกไม่สำเร็จ')}});
$('logoutBtn').addEventListener('click',async()=>{await api('/api/auth/logout',{method:'POST',body:'{}'}).catch(()=>{});location.reload()});
document.querySelectorAll('.dash-navitem').forEach(b=>b.addEventListener('click',()=>{if(b.dataset.page==='history')api('/api/donations?limit=100').then(d=>renderTable($('historyTable'),d.donations)).catch(e=>toast(e.message))}));
afterAuth().catch(async error=>{if(error.message&&error.message!=='กรุณาเข้าสู่ระบบ')showAuthError(error.message);try{const h=await api('/api/health');if(!h.ready)showAuthError('ระบบหลังบ้านหรือฐานข้อมูลยังตั้งค่าไม่ครบ กรุณาลองใหม่ภายหลัง')}catch{showAuthError('ระบบหลังบ้านยังไม่ได้เชื่อมต่อ หากต้องการใช้บัญชีและข้อมูลข้ามอุปกรณ์ ต้อง deploy บน Cloudflare Pages ก่อน')}});
