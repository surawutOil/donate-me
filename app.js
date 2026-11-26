const DEFAULTS={name:'ครีเอเตอร์',handle:'@creator',promptpay:'',goal_title:'',goal_target:0,theme:'sakura',donations:[]};
const read=(key,fallback)=>{try{return JSON.parse(localStorage.getItem(key))??fallback}catch{return fallback}};
let settings={...DEFAULTS,...read('goodvibes_settings',{})};
let donations=read('goodvibes_donations',[]);
let backendReady=false,creatorSlug='',remoteStats={count:0,total:0},remoteRecent=[],remoteLeaderboard=[],clipPrices={5:10,10:30,15:80,30:120};
let currentDonation=null,slipData='';
const $=id=>document.getElementById(id);
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const money=n=>Number(n||0).toLocaleString('th-TH');
function apiUrl(path){if(window.GOODVIBES_API_BASE)return new URL(path,window.GOODVIBES_API_BASE).href;return new URL(path.replace(/^\//,''),location.href).href}
async function api(path,options={}){const res=await fetch(apiUrl(path),{cache:'no-store',...options});const data=await res.json().catch(()=>({error:'ระบบตอบกลับไม่ถูกต้อง'}));if(!res.ok)throw new Error(data.error||`HTTP ${res.status}`);return data}
function toast(msg){const el=$('toast');el.textContent=msg;el.classList.add('show');clearTimeout(toast.timer);toast.timer=setTimeout(()=>el.classList.remove('show'),2600)}
function persist(){localStorage.setItem('goodvibes_settings',JSON.stringify(settings));localStorage.setItem('goodvibes_donations',JSON.stringify(donations))}
function displayStats(){if(backendReady){$('supportCount').textContent=money(remoteStats.count);$('raisedTotal').textContent='฿'+money(remoteStats.total);return}const approved=donations.filter(d=>d.status==='approved');$('supportCount').textContent=money(approved.length);$('raisedTotal').textContent='฿'+money(approved.reduce((n,d)=>n+Number(d.amount||0),0))}
function applySettings(){ $('creatorName').textContent=settings.name;$('creatorHandle').textContent=settings.handle+' · ครีเอเตอร์';$('quoteCreator').innerHTML=`— ${esc(settings.name)} <span>♡</span>`;$('avatar').textContent=(settings.name||'G').trim().charAt(0).toUpperCase();document.body.className=`theme-${settings.theme||'sakura'}`;displayStats();renderRecent();renderLeaderboard(); }
function renderRecent(){const items=backendReady?remoteRecent.map(d=>({name:d.donor_name,amount:d.amount,message:d.message})):donations.filter(d=>d.status==='approved').slice().sort((a,b)=>b.time-a.time).slice(0,3);$('recentList').innerHTML=items.length?items.slice(0,3).map(d=>`<div class="recent-item"><div class="recent-avatar">${esc(String(d.name||'').charAt(0).toUpperCase())}</div><div class="recent-info"><b>${esc(d.name)}</b><span>${esc(d.message||'ส่งกำลังใจให้ครีเอเตอร์')}</span></div><div class="recent-amount">+฿${money(d.amount)}</div></div>`).join(''):'<div class="queue-empty">ยังไม่มีรายการโดเนท</div>'}
function renderLeaderboard(){const rows=remoteLeaderboard;$('publicLeaderboard').innerHTML=rows.length?rows.slice(0,5).map((r,i)=>`<div class="public-leader-row"><span class="public-leader-rank">#${i+1}</span><span>${esc(r.donor_name)}</span><b>฿${money(r.total)}</b></div>`).join(''):'<span class="leader-empty">รายการจะปรากฏหลังยืนยันโดเนท</span>'}
function promptpayPayload(account,amount){const digits=account.replace(/\D/g,'');let target;if(digits.length===10)target='0066'+digits.slice(1);else if(digits.length===13)target=digits;else throw Error('ครีเอเตอร์ยังไม่ได้ตั้งค่าพร้อมเพย์');const aid=digits.length===10?'011300'+target:'0213'+target;const tlv=(id,value)=>id+String(value.length).padStart(2,'0')+value;let p=tlv('00','01')+tlv('01','12')+tlv('29',tlv('00','A000000677010111')+tlv('01',aid))+tlv('53','764')+tlv('54',Number(amount).toFixed(2))+tlv('58','TH')+'6304';let crc=0xffff;for(let i=0;i<p.length;i++){crc^=p.charCodeAt(i)<<8;for(let j=0;j<8;j++)crc=crc&0x8000?(crc<<1)^0x1021:crc<<1;crc&=0xffff}return p+crc.toString(16).toUpperCase().padStart(4,'0')}
function makeQr(){const box=$('qrBox');box.innerHTML='';if(!settings.promptpay||!window.QRCode){box.innerHTML='<div class="qr-loading">ยังสร้าง QR ไม่ได้ กรุณาตรวจการตั้งค่าพร้อมเพย์</div>';return}try{new QRCode(box,{text:promptpayPayload(settings.promptpay,currentDonation.amount),width:196,height:196,colorDark:'#17171a',colorLight:'#fff',correctLevel:QRCode.CorrectLevel.M});$('payeeDisplay').textContent=settings.promptpay.replace(/(\d{3})\d+(\d{3})/,'$1••••$2')}catch(err){box.innerHTML=`<div class="qr-loading">${esc(err.message)}</div>`}}
function openModal(id){$(id).classList.add('open');$(id).setAttribute('aria-hidden','false')}
function closeModal(id){$(id).classList.remove('open');$(id).setAttribute('aria-hidden','true')}
function clipMin(){return Number(clipPrices[Number($('clipSeconds').value)]||10)}
function updateClipAmount(){if($('clipUrl').value.trim()){const min=clipMin();$('amount').value=Math.max(Number($('amount').value)||10,min);document.querySelectorAll('.preset').forEach(x=>x.classList.remove('active'))}}
function initClipPrices(prices){if(!prices)return;for(const sec of [5,10,15,30])clipPrices[sec]=Number(prices[sec]||clipPrices[sec]);const select=$('clipSeconds');select.innerHTML=[5,10,15,30].map(s=>`<option value="${s}">${s} วินาที · ฿${money(clipPrices[s])}</option>`).join('')}
async function loadRemoteCreator(){const payload=await api(`api/creator/${encodeURIComponent(creatorSlug)}`);settings={...settings,...payload.creator};remoteStats={count:Number(payload.stats?.count||0),total:Number(payload.stats?.total||0)};remoteRecent=payload.recent||[];remoteLeaderboard=payload.leaderboard||[];initClipPrices(payload.creator.clipPrices);backendReady=true;applySettings();const canDonate=Boolean(settings.promptpay);$('systemNote').textContent=canDonate?`หน้าโดเนทของ ${settings.name} · ระบบออนไลน์และตรวจรายการโดยครีเอเตอร์`:'ครีเอเตอร์กำลังตั้งค่าพร้อมเพย์ หน้านี้ยังไม่เปิดรับโดเนท';$('systemNote').classList.toggle('online',canDonate);$('donateSubmit').disabled=!canDonate;$('donateSubmit').innerHTML=canDonate?'ส่งกำลังใจ <span>→</span>':'กำลังตั้งค่าหน้ารับโดเนท';const target=Number(settings.goal_target||0);$('publicGoal').hidden=!target;if(target){$('publicGoalTitle').textContent=settings.goal_title||'เป้าหมายของเรา';$('publicGoalCurrent').textContent='฿'+money(remoteStats.total);$('publicGoalTarget').textContent='เป้าหมาย ฿'+money(target);const percent=Math.min(100,Math.round(remoteStats.total*100/target));$('publicGoalPercent').textContent=percent+'%';$('publicGoalFill').style.width=percent+'%'}}
function showSetupState(message,title,description,cta){
  $('systemNote').textContent=message;
  $('heroTitle').innerHTML=title;
  $('heroDescription').textContent=description;
  $('donateLink').hidden=true;
  $('setupLink').hidden=false;
  $('setupLink').href='dashboard.html?register=1';
  $('setupLink').textContent=cta;
  $('creatorProfile').hidden=true;
  $('publicGoal').hidden=true;
  $('donate').hidden=true;
  $('navDonateLink').hidden=true;
  $('navRecentLink').hidden=true;
}
async function start(){
  creatorSlug=new URLSearchParams(location.search).get('creator')||'';
  try{
    await api('api/health');
    if(!creatorSlug){
      showSetupState('ระบบพร้อมใช้งาน · สร้างบัญชีครีเอเตอร์เพื่อเปิดหน้ารับโดเนท','สร้างหน้ารับโดเนท<br>ของคุณ <span>♡</span>','ตั้งค่าพร้อมเพย์ เป้าหมาย และ Overlay สำหรับสตรีมได้จาก Creator Studio','สร้างหน้ารับโดเนทของฉัน →');
      return;
    }
    try{await loadRemoteCreator()}
    catch(error){
      if(error.message.includes('ไม่พบหน้าครีเอเตอร์')){
        showSetupState('ไม่พบหน้าครีเอเตอร์ที่ลิงก์นี้','ไม่พบหน้าครีเอเตอร์<br>นี้ <span>♡</span>','ตรวจสอบลิงก์หน้าโดเนทอีกครั้ง หรือเข้า Creator Studio เพื่อจัดการบัญชีของคุณ','เปิด Creator Studio →');
        return;
      }
      throw error;
    }
    setInterval(()=>loadRemoteCreator().catch(()=>{}),15000);
  }catch{
    $('systemNote').textContent='ระบบหลังบ้านยังไม่พร้อมใช้งาน กรุณาลองใหม่ภายหลัง';
    applySettings();$('donateSubmit').disabled=true;$('donateSubmit').innerHTML='ระบบโดเนทยังไม่พร้อม <span>↗</span>';
  }
}

document.querySelectorAll('.preset').forEach(b=>b.addEventListener('click',()=>{document.querySelectorAll('.preset').forEach(x=>x.classList.remove('active'));b.classList.add('active');$('amount').value=b.dataset.amount;updateClipAmount()}));
$('clipUrl').addEventListener('input',updateClipAmount);$('clipSeconds').addEventListener('change',updateClipAmount);$('message').addEventListener('input',()=> $('charCount').textContent=$('message').value.length);
$('donateForm').addEventListener('submit',e=>{e.preventDefault();if(!backendReady){toast('ระบบโดเนทยังไม่พร้อมใช้งานออนไลน์');return}const amount=Number($('amount').value);const url=$('clipUrl').value.trim();const min=url?clipMin():10;if(!Number.isSafeInteger(amount)||amount<min||amount>50000){toast(`กรุณาใส่ยอดอย่างน้อย ฿${money(min)} และไม่เกิน ฿50,000`);return}const name=$('donorName').value.trim();if(!name){toast('กรุณาใส่ชื่อที่แสดง');return}if(!settings.promptpay){toast('ครีเอเตอร์ยังไม่ได้ตั้งค่าพร้อมเพย์');return}if(url){try{const host=new URL(url).hostname;if(!['youtube.com','www.youtube.com','youtu.be','m.youtube.com','tiktok.com','www.tiktok.com','vm.tiktok.com'].includes(host))throw 0}catch{toast('กรุณาใส่ลิงก์ YouTube หรือ TikTok ที่ถูกต้อง');return}}currentDonation={name,amount,message:$('message').value.trim(),clipUrl:url,clipSeconds:Number($('clipSeconds').value),clipStart:Number($('clipStart').value||0),clipAudioOnly:$('clipAudioOnly').checked,slug:creatorSlug};$('payTotal').textContent='฿'+money(amount)+'.00';$('slipFile').value='';$('slipPreview').textContent='';$('confirmDonation').disabled=true;slipData='';$('paymentWarning').textContent='โอนตาม QR นี้ แล้วแนบสลิป ระบบจะส่งรายการให้ครีเอเตอร์ตรวจสอบ';makeQr();openModal('paymentModal')});
$('slipFile').addEventListener('change',e=>{const file=e.target.files?.[0];if(!file)return;if(file.size>1300000){e.target.value='';toast('ไฟล์ต้องมีขนาดไม่เกิน 1.3 MB');return}const reader=new FileReader();reader.onload=()=>{slipData=reader.result;$('slipPreview').textContent=`แนบแล้ว: ${esc(file.name)} (${(file.size/1024).toFixed(0)} KB)`;$('confirmDonation').disabled=false};reader.readAsDataURL(file)});
$('confirmDonation').addEventListener('click',async()=>{if(!currentDonation||!slipData)return;const file=$('slipFile').files?.[0];if(!file)return;const form=new FormData();form.append('slug',currentDonation.slug);form.append('name',currentDonation.name);form.append('amount',String(currentDonation.amount));form.append('message',currentDonation.message);form.append('anonymous',$('anonymous').checked?'1':'0');form.append('slip',file);if(currentDonation.clipUrl){form.append('clip_url',currentDonation.clipUrl);form.append('clip_seconds',String(currentDonation.clipSeconds));form.append('clip_start_sec',String(currentDonation.clipStart));form.append('clip_audio_only',currentDonation.clipAudioOnly?'1':'0')}const button=$('confirmDonation');button.disabled=true;button.textContent='กำลังส่งรายการ…';try{const result=await api('api/donations',{method:'POST',body:form});closeModal('paymentModal');$('donateForm').reset();$('amount').value=50;$('message').dispatchEvent(new Event('input'));toast(result.message||'ส่งรายการแล้ว รอตรวจสอบ')}catch(err){toast(err.message);button.disabled=false}finally{button.innerHTML='ส่งรายการให้ครีเอเตอร์ <span>→</span>'}});
document.querySelectorAll('[data-close]').forEach(b=>b.addEventListener('click',()=>closeModal(b.dataset.close)));document.querySelectorAll('.modal-backdrop').forEach(back=>back.addEventListener('click',e=>{if(e.target===back)closeModal(back.id)}));document.addEventListener('keydown',e=>{if(e.key==='Escape')document.querySelectorAll('.modal-backdrop.open').forEach(m=>closeModal(m.id))});
$('allDonations').addEventListener('click',()=>location.href='dashboard.html');
start();
