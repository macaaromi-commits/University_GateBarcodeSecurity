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
 const reader=$('#reader'), focus=$('#focus'), lens=$('#lens'), zoom=$('#zoom'), zoomWrap=$('#zoom-wrap');
 const normalize=code=>{const value=String(code).trim();if(!/^\d{9}$/.test(value))throw Error('Invalid student barcode. Expected a 9-digit student number.');return value};
 const track=()=>reader.querySelector('video')?.srcObject?.getVideoTracks()[0];
 const capabilities=()=>track()?.getCapabilities?.()??{};
 const release=()=>{for(const t of reader.querySelector('video')?.srcObject?.getTracks()??[])t.stop()};
 const stop=async()=>{if(scanner){try{if(scanner.isScanning)await scanner.stop()}finally{release();try{scanner.clear()}catch{}scanner=null;reader.replaceChildren()}}focus.disabled=true;zoomWrap.hidden=true;button.textContent='Start camera';lens.disabled=false;};
 const applyFocus=async()=>{const t=track(), caps=capabilities();if(!t)return;const modes=caps.focusMode??[];const mode=modes.includes('continuous')?'continuous':modes.includes('single-shot')?'single-shot':null;if(!mode){result.textContent='Native autofocus only on this browser. Move the ID farther away, then slowly closer.';return;}try{await t.applyConstraints({advanced:[{focusMode:mode}]});result.textContent='Focus requested. Hold the ID steady.'}catch(e){result.textContent='Focus control unavailable. Move the ID farther away.'}};
 focus.onclick=applyFocus;reader.addEventListener('click',()=>{if(scanner?.isScanning)void applyFocus()});
 zoom.oninput=async()=>{try{await track()?.applyConstraints({advanced:[{zoom:Number(zoom.value)}]})}catch{result.textContent='Zoom not supported by this camera.'}};
 const scan=async raw=>{if(busy)return;busy=true;button.disabled=true;try{const code=normalize(raw);$('#scan-input').value=code;if(scanner)await stop();banner.textContent='CHECKING...';result.textContent='Student number: '+code;const r=check(await db.rpc('scan_barcode',{p_barcode:code,p_gate_id:Number(gate.value)}));banner.textContent=r.status.toUpperCase();result.textContent=`${r.status} — ${r.name??r.barcode} | Student No. ${r.barcode} | ${r.course??''} | ${r.gate} | ${r.remarks}`;}catch(e){banner.textContent='SCAN ERROR';result.textContent=e.message;}finally{busy=false;button.disabled=false}};
 $('#manual').onsubmit=run(async()=>{if(!changing)await scan($('#scan-input').value)});
 button.onclick=async()=>{if(changing||busy)return;changing=true;button.disabled=true;try{if(scanner){await stop();banner.textContent='SCAN';return;}if(!window.isSecureContext||!navigator.mediaDevices?.getUserMedia)throw Error('Camera requires HTTPS on iPhone/iPad. Open the deployed HTTPS URL directly in Safari (not a LAN HTTP address).');if(!window.Html5Qrcode)throw Error('Scanner library did not load. Reload the page with internet access.');
 const F=window.Html5QrcodeSupportedFormats;scanner=new window.Html5Qrcode('reader',{formatsToSupport:[F.CODE_128,F.CODE_39,F.CODE_93,F.CODABAR,F.ITF,F.EAN_13,F.EAN_8,F.UPC_A,F.UPC_E],useBarCodeDetectorIfSupported:false,verbose:false});
 // Native camera aspect ratio; only the decoding region is rectangular.
 const options={fps:10,qrbox:(w,h)=>({width:Math.floor(w*.88),height:Math.floor(Math.min(h*.5,w*.28))}),disableFlip:false};
 const decoded=code=>{if(changing||busy)return;try{normalize(code)}catch{return}void scan(code)};
 lens.disabled=true;
 await scanner.start({facingMode:{ideal:lens.value}},options,decoded,()=>{});
 button.textContent='Stop camera';banner.textContent='SCANNING...';result.textContent='Align the entire barcode horizontally. Hold the ID steady.';focus.disabled=false;
 const caps=capabilities();if(caps.zoom&&caps.zoom.max>caps.zoom.min){zoom.min=caps.zoom.min;zoom.max=caps.zoom.max;zoom.step=caps.zoom.step||.1;zoom.value=track()?.getSettings?.().zoom??caps.zoom.min;zoomWrap.hidden=false;}
 if((caps.focusMode??[]).includes('continuous'))void track().applyConstraints({advanced:[{focusMode:'continuous'}]}).catch(()=>{});
 }catch(e){try{await stop()}catch{}banner.textContent='CAMERA ERROR';const detail=e.message??String(e);result.textContent='Camera could not start: '+detail+' — check Safari camera permissions, close other camera apps, or select the other camera and try again.';}finally{changing=false;button.disabled=false}};
 window.addEventListener('pagehide',()=>{release();if(scanner?.isScanning)scanner.stop().catch(()=>{})});
 gate.replaceChildren();for(const g of check(await db.from('gate_checkpoint').select('*').order('id'))){const o=el('option',`${g.campus} — ${g.name} (${g.status})`);o.value=g.id;o.disabled=g.status==='Closed';gate.append(o)}
 const open=[...gate.options].find(o=>!o.disabled);if(open){gate.value=open.value;button.disabled=false;$('#manual button').disabled=false;}else{result.textContent='No open checkpoint available.';}

 }
}
main().catch(e=>say(e.message));
