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
 const fill=(tr,values)=>values.forEach(v=>tr.append(el('td',v??'—')));
 if(page==='form.html'){
 const id=new URLSearchParams(location.search).get('id'); const form=$('form'); form.querySelector('button[type=submit]').disabled=false;
 if(id){const u=check(await db.from('users').select('*,user_contact(contact_number)').eq('id',id).single());$('#barcode').value=u.barcode;$('#user_name').value=u.name;$('#user_course').value=u.course;$('#contact_number').value=u.user_contact?.contact_number??'';$('#user_status').value=u.status;$('.card-title-banner').textContent='Edit User';}
 form.onsubmit=run(async()=>{const b=form.querySelector('button[type=submit]');b.disabled=true;try{check(await db.rpc('save_user',{p_id:id,p_barcode:$('#barcode').value,p_name:$('#user_name').value,p_course:$('#user_course').value,p_contact:$('#contact_number').value,p_status:$('#user_status').value}));say('User saved successfully to Supabase.');form.reset();if(id)location.href='list.html'}finally{b.disabled=false}});
 }else if(page==='list.html'){
 const load=async()=>{const rows=check(await db.from('users').select('*,user_contact(contact_number)').order('id').limit(1000));$('tbody').replaceChildren();for(const u of rows){const tr=el('tr');fill(tr,[u.id,u.barcode,u.name,u.course,u.user_contact?.contact_number,u.status]);const td=el('td'),edit=el('a','Edit');edit.href='form.html?id='+u.id;td.append(edit);tr.append(td);$('tbody').append(tr)}say(`${rows.length} users shown (up to 1000).`)};await load();
 }else if(page==='dashboard.html'){
 const rows=check(await db.from('entry_log').select('*,gate_checkpoint(name)').order('scan_time',{ascending:false}).limit(200));for(const r of rows){const tr=el('tr');fill(tr,[new Date(r.scan_time).toLocaleString('en-PH',{timeZone:'Asia/Manila'}),r.name,r.barcode,r.gate_checkpoint?.name,r.status]);$('tbody').append(tr)}say(`${rows.length} latest records shown. Reload to refresh.`);
 }else if(page==='scan.html'){
 const gate=$('.gate-selector'), button=$('#camera'), result=$('#result'), banner=$('#scan-status');
 let busy=false, scanner=null, changing=false;
 const normalize=code=>{const value=String(code).trim();if(!/^\d{9}$/.test(value))throw Error('Invalid student barcode. Expected a 9-digit student number.');return value};
 const stop=async()=>{if(scanner){await scanner.stop();scanner.clear();scanner=null;}button.textContent='Start camera';};
 const scan=async raw=>{if(busy)return;busy=true;try{const code=normalize(raw);$('#scan-input').value=code;if(scanner)await stop();banner.textContent='CHECKING...';result.textContent='Student number: '+code;const r=check(await db.rpc('scan_barcode',{p_barcode:code,p_gate_id:Number(gate.value)}));banner.textContent=r.status.toUpperCase();result.textContent=`${r.status} — ${r.name??r.barcode} | Student No. ${r.barcode} | ${r.course??''} | ${r.gate} | ${r.remarks}`;}catch(e){banner.textContent='SCAN ERROR';result.textContent=e.message;}finally{busy=false}};
 $('#manual').onsubmit=run(async()=>scan($('#scan-input').value));
 button.onclick=run(async()=>{if(changing||busy)return;changing=true;button.disabled=true;try{if(scanner){await stop();banner.textContent='SCAN';return;}if(!window.isSecureContext||!navigator.mediaDevices?.getUserMedia)throw Error('Camera requires HTTPS or localhost. Open with Live Server on this device or use HTTPS hosting.');if(!window.Html5Qrcode)await new Promise((resolve,reject)=>{const script=el('script');script.src='https://cdn.jsdelivr.net/npm/html5-qrcode@2.3.8/html5-qrcode.min.js';script.onload=resolve;script.onerror=()=>reject(Error('Scanner library could not load. Check internet connection.'));document.head.append(script)});
 const F=window.Html5QrcodeSupportedFormats;scanner=new window.Html5Qrcode('reader',{formatsToSupport:[F.CODE_128,F.CODE_39,F.CODE_93,F.CODABAR,F.ITF,F.EAN_13,F.EAN_8,F.UPC_A,F.UPC_E],verbose:false});
 const options={fps:15,qrbox:(w,h)=>({width:Math.floor(w*.92),height:Math.floor(Math.min(h*.65,w*.42))}),aspectRatio:1.5};
 const decoded=code=>{if(changing||busy)return;try{normalize(code)}catch(e){result.textContent=e.message;return}void scan(code)};
 try{await scanner.start({facingMode:'environment'},options,decoded,()=>{});}catch(e){if(/NotAllowed|Permission|denied/i.test(String(e)))throw e;await scanner.start({facingMode:'user'},options,decoded,()=>{});}
 button.textContent='Stop camera';banner.textContent='SCANNING...';result.textContent='Align the full barcode horizontally inside the scanning area.';
 }catch(e){if(scanner){try{if(scanner.isScanning)await scanner.stop();scanner.clear()}catch{}scanner=null;}button.textContent='Start camera';banner.textContent='CAMERA ERROR';result.textContent='Camera could not start: '+(e.message??String(e))+' — allow camera access in browser settings.';}finally{changing=false;button.disabled=false}});
 window.addEventListener('pagehide',()=>{if(scanner?.isScanning)scanner.stop().catch(()=>{})});
 gate.replaceChildren();for(const g of check(await db.from('gate_checkpoint').select('*').order('id'))){const o=el('option',`${g.campus} — ${g.name} (${g.status})`);o.value=g.id;o.disabled=g.status==='Closed';gate.append(o)}
 const open=[...gate.options].find(o=>!o.disabled);if(open){gate.value=open.value;button.disabled=false;$('#manual button').disabled=false;}else{result.textContent='No open checkpoint available.';}

 }
}
main().catch(e=>say(e.message));
