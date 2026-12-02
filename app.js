import {createClient} from 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/+esm';
import {SUPABASE_URL,SUPABASE_KEY} from './config.js';
const $=s=>document.querySelector(s), el=(tag,text)=>{const e=document.createElement(tag); if(text!==undefined)e.textContent=text; return e};
const card=$('.container-card'), msg=el('p'); msg.setAttribute('role','status'); card.prepend(msg);
const say=t=>msg.textContent=t;
const check=({data,error})=>{if(error)throw Error(error.message);return data};
const run=fn=>async e=>{e?.preventDefault();try{await fn(e)}catch(err){say(err.message)}};
const page=location.pathname.split('/').pop()||'index.html';
async function main(){
 if(SUPABASE_URL.includes('YOUR_PROJECT')||SUPABASE_KEY.includes('YOUR_')){card.replaceChildren(msg);say('Configure your Supabase URL and publishable key in config.js first.');return;}
 const db=createClient(SUPABASE_URL,SUPABASE_KEY);
 const session=check(await db.auth.getSession()).session;
 if(page==='form.html' && !new URLSearchParams(location.search).get('id')){
 const form=$('form'), button=form.querySelector('button[type=submit]');
 const authBox=el('div'); authBox.hidden=true; authBox.style.cssText='margin:12px 0;text-align:left';
 const email=el('input'), pw=el('input'); email.type='email'; email.placeholder='Staff email'; email.autocomplete='username'; pw.type='password'; pw.placeholder='Staff password'; pw.autocomplete='current-password';
 for(const field of [email,pw]) field.style.cssText='display:block;width:100%;box-sizing:border-box;padding:10px;margin:8px 0;border:1px solid #ccc;border-radius:8px';
 authBox.append(el('p','Staff authorization is required to save student records.'),email,pw); form.insertBefore(authBox,button);
 button.disabled=false;
 form.onsubmit=run(async()=>{
 if(!form.reportValidity())return;
 button.disabled=true;
 try{
 let current=check(await db.auth.getSession()).session;
 if(!current){authBox.hidden=false;if(!email.value||!pw.value){say('Enter your staff credentials below, then click Save User again. Your student details are retained.');email.focus();return;}check(await db.auth.signInWithPassword({email:email.value,password:pw.value}));pw.value='';}
 if(!check(await db.rpc('is_staff')))throw Error('This account is not authorized as staff. Sign out and use an authorized account.');
 check(await db.rpc('save_user',{p_id:null,p_barcode:$('#barcode').value,p_name:$('#user_name').value,p_course:$('#user_course').value,p_contact:$('#contact_number').value,p_status:$('#user_status').value}));
 form.reset(); authBox.hidden=true; say('User saved successfully to Supabase. You can register another user.');
 }finally{button.disabled=false;}
 });
 const logout=el('button','Sign out staff');logout.type='button';logout.onclick=run(async()=>{check(await db.auth.signOut());authBox.hidden=true;pw.value='';say('Signed out. Student details have not been changed.');});card.append(logout);return;
 }
 if(!session){const form=el('form'), email=el('input'),pw=el('input'),btn=el('button','Sign in');email.type='email';email.placeholder='Staff email';email.required=true;email.style.cssText='display:block;width:100%;padding:10px;margin:10px 0;box-sizing:border-box;border-radius:8px;border:1px solid #ccc';pw.style.cssText=email.style.cssText;pw.type='password';pw.placeholder='Password';pw.required=true;btn.className='btn-main';form.append(el('h2','Staff sign in'),email,pw,btn);const home=el('a','Back to Home');home.href='index.html';home.style.display='block';home.style.marginTop='12px';form.append(home);card.replaceChildren(msg,form);form.onsubmit=run(async()=>{check(await db.auth.signInWithPassword({email:email.value,password:pw.value}));location.reload()});return;}
 const logout=el('button','Sign out'); logout.type='button';logout.onclick=run(async()=>{check(await db.auth.signOut());location.reload()});
 if(!check(await db.rpc('is_staff'))){card.replaceChildren(msg,logout);say('This account is not authorized as staff.');return;}
 card.append(logout);
 const fill=(tr,values)=>values.forEach(v=>tr.append(el('td',v??'—')));
 if(page==='form.html'){
 const id=new URLSearchParams(location.search).get('id'); const form=$('form'); form.querySelector('button[type=submit]').disabled=false;
 if(id){const u=check(await db.from('users').select('*,user_contact(contact_number)').eq('id',id).single());$('#barcode').value=u.barcode;$('#user_name').value=u.name;$('#user_course').value=u.course;$('#contact_number').value=u.user_contact?.contact_number??'';$('#user_status').value=u.status;$('.card-title-banner').textContent='Edit User';}
 form.onsubmit=run(async()=>{const b=form.querySelector('button');b.disabled=true;try{check(await db.rpc('save_user',{p_id:id,p_barcode:$('#barcode').value,p_name:$('#user_name').value,p_course:$('#user_course').value,p_contact:$('#contact_number').value,p_status:$('#user_status').value}));say('User saved successfully to Supabase.');form.reset();if(id)location.href='list.html'}finally{b.disabled=false}});
 }else if(page==='list.html'){
 const load=async()=>{const rows=check(await db.from('users').select('*,user_contact(contact_number)').order('id').limit(1000));$('tbody').replaceChildren();for(const u of rows){const tr=el('tr');fill(tr,[u.id,u.barcode,u.name,u.course,u.user_contact?.contact_number,u.status]);const td=el('td'),edit=el('a','Edit');edit.href='form.html?id='+u.id;td.append(edit);tr.append(td);$('tbody').append(tr)}say(`${rows.length} users shown (up to 1000).`)};await load();
 }else if(page==='dashboard.html'){
 const rows=check(await db.from('entry_log').select('*,gate_checkpoint(name)').order('scan_time',{ascending:false}).limit(200));for(const r of rows){const tr=el('tr');fill(tr,[new Date(r.scan_time).toLocaleString('en-PH',{timeZone:'Asia/Manila'}),r.name,r.barcode,r.gate_checkpoint?.name,r.status]);$('tbody').append(tr)}say(`${rows.length} latest records shown. Reload to refresh.`);
 }else if(page==='scan.html'){
 const gate=$('.gate-selector');gate.replaceChildren();for(const g of check(await db.from('gate_checkpoint').select('*').order('id'))){const o=el('option',`${g.campus} — ${g.name} (${g.status})`);o.value=g.id;o.disabled=g.status==='Closed';gate.append(o)}
 let busy=false,scanner=null;const scan=async code=>{if(busy)return;busy=true;$('#scan-status').textContent='SCANNING...';try{const r=check(await db.rpc('scan_barcode',{p_barcode:code,p_gate_id:Number(gate.value)}));$('#result').textContent=`${r.status} — ${r.name??r.barcode} | ${r.course??''} | ${r.gate} | ${r.remarks}`;$('#scan-status').textContent=r.status.toUpperCase();$('#scan-input').value=''}finally{busy=false}};
 $('#manual').onsubmit=run(async()=>scan($('#scan-input').value.trim()));
 $('#camera').onclick=run(async()=>{if(scanner){await scanner.stop();scanner=null;$('#camera').textContent='Start camera';return;}if(!window.Html5Qrcode){await new Promise((resolve,reject)=>{const s=el('script');s.src='https://cdn.jsdelivr.net/npm/html5-qrcode@2.3.8/html5-qrcode.min.js';s.onload=resolve;s.onerror=()=>reject(Error('Camera library failed to load'));document.head.append(s)})}scanner=new window.Html5Qrcode('reader');try{await scanner.start({facingMode:'environment'},{fps:10,qrbox:{width:220,height:100}},async code=>{if(busy)return;busy=true;try{await scanner.stop();scanner=null;$('#camera').textContent='Start camera';busy=false;await scan(code)}catch(e){busy=false;say(e.message)}},()=>{});$('#camera').textContent='Stop camera'}catch(e){scanner=null;throw e}});
 }
}
main().catch(e=>say(e.message));
