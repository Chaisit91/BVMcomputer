'use strict';
const $ = id => document.getElementById(id);
const labels = {cpu:'CPU',gpu:'การ์ดจอ',motherboard:'เมนบอร์ด',ram:'RAM',psu:'PSU',cpu_cooler:'ชุดระบายความร้อน',case:'เคส',ssd:'SSD',hdd:'HDD'};
const categoryTitles={cpu:'ซีพียู',gpu:'การ์ดจอ',motherboard:'เมนบอร์ด',ram:'แรม',psu:'พาวเวอร์ซัพพลาย',cpu_cooler:'ชุดระบายความร้อน',case:'เคส',ssd:'SSD / M.2',hdd:'ฮาร์ดดิสก์'};
const buildOrder=['cpu','motherboard','ram','gpu','ssd','psu','cpu_cooler','case','hdd'];
const multiple=['ram','ssd','hdd'];
// Compatibility uses neutral wording/colours; green/yellow/red are reserved for performance tiers.
const statuses = {pass:'เข้ากันได้',fail:'ใช้ร่วมกันไม่ได้',unknown:'ข้อมูลยังไม่ครบ',advisory:'ตรวจตอนประกอบ'};
const draftKey='bvm-builder-draft-v1';
const size = 12;
let selected = [], offset = 0, total = 0, busy = false, pendingTask = null, categories = [];
let brand = null, specKey = null, specValue = null, sorting = 'default', lastChange = null;
let offersAvailable = true, persistenceAvailable = true;
const brandCache = new Map(), filterCache = new Map(), browseMemory = new Map();

function node(tag, text, cls) { const el = document.createElement(tag); if(text !== undefined) el.textContent = text; if(cls) el.className = cls; return el; }
function badge(status) { return node('span', statuses[status] || status, 'badge '+status); }
function valueText(value){return value==null||value===''||Array.isArray(value)&&!value.length?'ไม่มีข้อมูล':Array.isArray(value)?value.join(', '):String(value);}

// ---- Compatibility check wording -------------------------------------------------
const topicNames={cpu_socket:'socket ของ CPU กับเมนบอร์ด',cpu_support_bios:'รายการ CPU ที่เมนบอร์ดรองรับ / BIOS',ram_generation:'ชนิด DDR ของ RAM กับเมนบอร์ด',cpu_ram_generation:'ชนิด DDR ที่ CPU รองรับ',ram_module_format:'รูปแบบแผง RAM',ram_slot_count:'จำนวนแผง RAM กับช่องบนเมนบอร์ด',board_memory_capacity:'ความจุ RAM ที่เมนบอร์ดรองรับ',cpu_memory_capacity:'ความจุ RAM ที่ CPU รองรับ',board_case_form:'ขนาดเมนบอร์ดกับเคส',cooler_socket:'ชุดยึด cooler กับ CPU',cooler_board_socket:'ชุดยึด cooler กับเมนบอร์ด',cooler_height:'ความสูง cooler กับเคส',cooling_capacity:'ความสามารถระบายความร้อน',gpu_length:'ความยาวการ์ดจอกับเคส',gpu_slots:'ความหนาการ์ดจอกับเคส',gpu_clearance:'พื้นที่รอบการ์ดจอและสายไฟ',psu_case_form:'ขนาด PSU กับเคส',psu_length:'ความยาว PSU กับเคส',psu_power_budget:'กำลังไฟทั้งชุดกับ PSU',psu_recommended_wattage:'วัตต์ PSU ที่แนะนำ',psu_power_lower_bound:'กำลังไฟเบื้องต้นกับ PSU',psu_verified_load_exceeds_rating:'กำลังไฟกับพิกัด PSU',cpu_power_connectors:'สายไฟเลี้ยง CPU',board_main_power:'สายไฟ 24-pin ของเมนบอร์ด',display_path:'การต่อจอภาพ',m2_slot_count:'จำนวน SSD M.2 กับช่องบนเมนบอร์ด',m2_interface_size:'ชนิดและขนาด SSD M.2',sata_ports:'จำนวนช่อง SATA',sata_power:'สายไฟ SATA',gpu_pcie_slot:'ช่อง PCIe สำหรับการ์ดจอ',gpu_slot_resources:'การแชร์เลน PCIe',ram_ecc_registered:'RAM ECC/Registered',mixed_memory_kits:'การใช้ RAM ต่างชุดร่วมกัน',radiator_fit:'พื้นที่ติดตั้งหม้อน้ำ',radiator_mount:'ตำแหน่งยึดหม้อน้ำ',sata_shared_resources:'ช่อง SATA ที่แชร์กับ M.2',m2_key_shared_resources:'ช่อง M.2 และการแชร์เลน',gpu_power_connectors:'สายไฟการ์ดจอ',gpu_6_8_pin:'สายไฟ 6/8-pin ของการ์ดจอ',gpu_12vhpwr:'สาย 12VHPWR ของการ์ดจอ',gpu_12v_2x6:'สาย 12V-2x6 ของการ์ดจอ',cooler_ram_clearance:'ระยะ cooler กับ RAM',rear_connectors:'ขั้วต่อด้านหลังเมนบอร์ด'};
const limitNames={psu_length:['PSU ยาว','เคสรับได้','mm','psu'],gpu_length:['การ์ดจอยาว','เคสรับได้','mm','gpu'],cooler_height:['cooler สูง','เคสรับได้','mm','cpu_cooler'],ram_slot_count:['RAM','เมนบอร์ดมี','แผง/ช่อง','ram'],board_memory_capacity:['RAM รวม','เมนบอร์ดรับได้','GB','ram'],cpu_memory_capacity:['RAM รวม','CPU รับได้','GB','ram'],cooler_ram_clearance:['RAM สูง','cooler เว้นระยะได้','mm','cpu_cooler'],gpu_slots:['การ์ดจอหนา','เคสมี','slot','gpu'],psu_power_budget:['ต้องการ','PSU จ่ายได้','W','psu'],cpu_power_connectors:['ต้องใช้สาย CPU','PSU มี','เส้น','psu'],board_main_power:['ต้องใช้สาย 24-pin','PSU มี','เส้น','psu'],gpu_6_8_pin:['การ์ดจอต้องใช้สาย 6/8-pin','PSU มี','เส้น','psu'],gpu_12vhpwr:['ต้องใช้สาย 12VHPWR','PSU มี','เส้น','psu'],gpu_12v_2x6:['ต้องใช้สาย 12V-2x6','PSU มี','เส้น','psu'],m2_slot_count:['SSD M.2','เมนบอร์ดมีช่อง','ตัว','ssd'],sata_ports:['อุปกรณ์ SATA','เมนบอร์ดมีช่อง','ช่อง','ssd'],sata_power:['อุปกรณ์ SATA','PSU มีสาย','เส้น','psu']};
function topicOf(c){return topicNames[c.code]||(c.code.startsWith('drive_bays_')?'ช่องใส่ไดรฟ์ในเคส':c.code.startsWith('gpu_')?'การติดตั้งการ์ดจอ':'การติดตั้งอุปกรณ์');}
function checkTitle(c) {
  if(['cpu_ram_registration','motherboard_ram_registration'].includes(c.code))return c.status==='fail'?'ชนิด RAM (Registered/Unbuffered) ไม่ตรงกับแพลตฟอร์ม':'ชนิด RAM (Registered/Unbuffered)';
  if(c.status==='fail'){
    if(['cooler_socket','cooler_board_socket'].includes(c.code))return 'cooler ใช้กับ socket ที่เลือกไม่ได้';
    if(c.code==='psu_length')return 'PSU ยาวเกินพื้นที่ในเคส';
    if(c.code==='gpu_length')return 'การ์ดจอยาวเกินพื้นที่ในเคส';
    if(c.code==='cooler_height')return 'cooler สูงเกินพื้นที่ในเคส';
    if(c.code==='cpu_socket')return 'CPU กับเมนบอร์ดใช้ socket คนละแบบ';
    if(['ram_generation','cpu_ram_generation'].includes(c.code))return 'RAM เป็น DDR คนละรุ่นกับที่รองรับ';
    if(c.code==='psu_recommended_wattage')return 'PSU วัตต์ไม่พอสำหรับชุดนี้';
    return 'ใช้ร่วมกันไม่ได้: '+topicOf(c);
  }
  if(c.status==='unknown')return 'ข้อมูลยังไม่ครบ: '+topicOf(c);
  if(c.status==='advisory')return 'ตรวจตอนประกอบ: '+topicOf(c);
  return topicOf(c)+(c.basis==='estimate'?' (ประมาณการ)':'');
}
function checkReason(c){
  const values=c.observed_values||[], config=limitNames[c.code], comparison=c.comparison;
  if(c.code==='psu_recommended_wattage'&&c.estimate){const e=c.estimate;return `แนะนำ PSU อย่างน้อย ${e.required_w}W (CPU ${e.cpu_w}W + การ์ดจอ ${e.gpu_w}W + อุปกรณ์อื่น ${e.allowance_w}W เผื่อ 25%)`+(c.status==='fail'?` · PSU ที่เลือก ${comparison?.available}W`:'');}
  if(c.code==='psu_power_budget'&&c.estimate){const e=c.estimate;return `ประมาณการ ${e.total_w}W เผื่อ 25% = ${e.required_w}W`;}
  if(config&&comparison){const [actual,maximum,unit]=config;return `${actual} ${valueText(comparison.required)}${comparison.required==null?'':' '+unit} · ${maximum} ${valueText(comparison.available)}${comparison.available==null?'':' '+unit}`;}
  if(['cooler_socket','cooler_board_socket'].includes(c.code)&&values.length)return `cooler รองรับ ${valueText(values[0])} · ชุดของคุณใช้ ${valueText(values[1])}`;
  if(c.code==='cpu_socket'&&values.length)return `CPU ใช้ ${valueText(values[0])} · เมนบอร์ดใช้ ${valueText(values[1])}`;
  if(c.code==='ram_generation'&&values.length)return `RAM เป็น ${valueText(values[0])} · เมนบอร์ดรองรับ ${valueText(values[1])}`;
  if(c.code==='cpu_ram_generation'&&values.length)return `CPU รองรับ ${valueText(values[0])} · RAM เป็น ${valueText(values[1])}`;
  if(['psu_case_form','board_case_form'].includes(c.code)&&values.length)return `เคสรองรับ ${valueText(values[0])} · อุปกรณ์ที่เลือกเป็น ${valueText(values[1])}`;
  if(c.code==='cpu_support_bios')return c.status==='fail'?'ผู้ผลิตระบุว่าเมนบอร์ดนี้ไม่รองรับ CPU รุ่นนี้':'ตรวจว่า CPU อยู่ในรายการรองรับของเมนบอร์ด และอัปเดต BIOS ก่อนประกอบ';
  if(c.code==='cooler_ram_clearance'&&c.status==='advisory')return 'ตรวจความสูงของ RAM ไม่ให้ชนกับฮีตซิงก์ของ cooler';
  if(c.status==='advisory')return 'ข้อนี้ขึ้นกับรุ่นและการติดตั้งจริง ควรตรวจกับคู่มือตอนประกอบ';
  if(c.status==='unknown')return 'ฐานข้อมูลยังไม่มีสเปกข้อนี้ครบ ไม่ได้แปลว่าใช้ไม่ได้';
  return c.detail||'';
}
function checkAdvice(c) {
  if(c.code==='cpu_socket') return 'เปลี่ยน CPU หรือเมนบอร์ดให้ใช้ socket เดียวกัน';
  if(['ram_generation','cpu_ram_generation'].includes(c.code)) return 'เลือก RAM ชนิด DDR ที่ CPU และเมนบอร์ดรองรับ';
  if(c.code==='cpu_support_bios') return 'เลือก CPU ที่อยู่ในรายการรองรับของเมนบอร์ด';
  if(c.code.startsWith('psu_')) return c.code==='psu_length'?`เลือก PSU ยาวไม่เกิน ${valueText(c.comparison?.available)} mm หรือเปลี่ยนเคส`:'เลือก PSU วัตต์สูงขึ้น';
  if(['cooler_socket','cooler_board_socket'].includes(c.code))return `เลือก cooler ที่รองรับ ${valueText(c.observed_values?.[1])}`;
  if(c.code.includes('cooler')) return 'เลือก cooler ที่ขนาดพอดีกับเคสและ RAM';
  return 'เปลี่ยนอุปกรณ์ที่เกี่ยวข้อง';
}
function groupChecks(checks){
  const result=[];
  for(const check of checks){
    if(['cooler_socket','cooler_board_socket'].includes(check.code)){
      const partner=result.find(c=>['cooler_socket','cooler_board_socket'].includes(c.code)&&c.code!==check.code&&c.status===check.status&&c.observed_values?.[1]===check.observed_values?.[1]&&JSON.stringify(c.observed_values?.[0])===JSON.stringify(check.observed_values?.[0])&&c.part_ids.some(id=>check.part_ids.includes(id)));
      if(partner){partner.part_ids=[...new Set([...partner.part_ids,...check.part_ids])];partner.related_checks=[partner.code,check.code];continue;}
    }
    result.push({...check,part_ids:[...check.part_ids]});
  }
  return result;
}
function fixCategory(c){return ['cooler_socket','cooler_board_socket','cooler_height','cooler_ram_clearance'].includes(c.code)?'cpu_cooler':limitNames[c.code]?.[3]||({cpu_socket:'motherboard',ram_generation:'ram',cpu_ram_generation:'ram',board_case_form:'case',psu_case_form:'psu',psu_recommended_wattage:'psu',cpu_support_bios:'cpu'})[c.code];}
function checkCard(c,names){
  const row=node('article',undefined,'check check-'+c.status);
  row.append(node('h3',checkTitle(c),'check-title'));
  const reason=checkReason(c);if(reason)row.append(node('p',reason,'check-reason'));
  const parts=c.part_ids.map(id=>names.get(id)).filter(Boolean);
  if(parts.length)row.append(node('p',parts.join(' · '),'check-parts'));
  if(c.status==='fail'){
    row.append(node('p',checkAdvice(c),'check-action'));
    const category=fixCategory(c);
    if(category){const button=node('button','เลือก'+categoryTitles[category]+'ใหม่','secondary');button.onclick=()=>openCategory(category);row.append(button);}
  }
  return row;
}

// ---- Performance colours -------------------------------------------------------
const perfNames={high:'ประสิทธิภาพสูง',mid:'ประสิทธิภาพพอใช้',low:'ประสิทธิภาพต่ำ'};
const purposeNames={gaming:'เล่นเกม',editing:'ตัดต่อวิดีโอ',render:'เรนเดอร์ 3D',general:'ใช้งานทั่วไป'};
const purposeHints={gaming:'การ์ดจอสำคัญที่สุด',editing:'CPU หลายคอร์ + การ์ดจอ',render:'การ์ดจอ/CPU แรง ๆ',general:'เว็บ เอกสาร ดูหนัง'};
const purposeBasis={gaming:'คะแนนเกม 0–100: ≥ 80 สูง · 60–79 พอใช้ · < 60 ต่ำ',editing:'ประเมินจาก CPU หลายคอร์และสเปกการ์ดจอ',render:'คะแนนเรนเดอร์ Blender',general:'งานทั่วไปไม่ต้องใช้การ์ดจอแรง ดูจากจำนวนเธรดของ CPU'};
function perfChip(tier,bottleneck,partId){
  if(bottleneck){
    const other=bottleneck.category==='cpu'?'การ์ดจอ':'CPU';
    // partId given = product card: say whether this part is the weak side or would be held back.
    const warn=node('span',partId&&bottleneck.part_id!==partId?'ไม่แนะนำ: '+labels[bottleneck.category]+' ที่เลือกจะเป็นคอขวด':'คอขวด: อ่อนกว่า'+other+'มาก','perf perf-low');
    warn.title=(tier?perfNames[tier.level]+(tier.score!=null?` (คะแนน ${Math.round(tier.score)}/100)`:'')+' · ':'')+'CPU กับการ์ดจออยู่คนละระดับ';
    return warn;
  }
  if(!tier)return null;
  const chip=node('span',perfNames[tier.level]+(tier.score!=null?` · ${Math.round(tier.score)}`:''),'perf perf-'+tier.level);
  const src={spec:'ประมาณจากสเปก',measured:'วัดจริง',bottleneckpc:'จาก BottleneckPC',predicted:'ML ประมาณจากสเปก'}[tier.source]||'ML ประมาณ';
  chip.title=`${purposeNames[tier.purpose]||''}: ${tier.score!=null?`คะแนน ${Math.round(tier.score)}/100 · `:''}${src}${tier.typical_error?` (±${tier.typical_error})`:''}`;
  return chip;
}
function renderPerformance(perf){
  if(!perf||!Object.keys(perf.tiers||{}).length)return null;
  const box=node('div',undefined,'perf-summary');box.append(node('h4','ประสิทธิภาพสำหรับ'+(purposeNames[perf.purpose]||'')));
  for(const [cat,t] of Object.entries(perf.tiers)){
    const line=node('p');line.append(node('span',labels[cat],'perf-label'));
    line.append(perfChip(t,perf.bottleneck?.category===cat?perf.bottleneck:null)||node('span','ยังไม่มีคะแนน','muted'));
    box.append(line);
  }
  if(perf.bottleneck)box.append(node('p',`${labels[perf.bottleneck.category]} อ่อนกว่าอีกฝั่งมาก แนะนำให้เลือกระดับใกล้เคียงกัน`,'muted'));
  const note=node('small',purposeBasis[perf.purpose]||'','muted');
  if(perf.attribution){const a=node('a','Data from '+perf.attribution.name);a.href=perf.attribution.url;a.target='_blank';a.rel='noopener';note.append(' · ',a);}
  box.append(note);
  return box;
}

// ---- Infrastructure ------------------------------------------------------------
async function api(path, body) {
  const r = await fetch(path, body === undefined ? {} : {method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)});
  const data = await r.json(); if(!r.ok){const error=new Error(data.detail || data.error);error.status=r.status;throw error;} return data;
}
async function task(fn) {
  if(busy) {pendingTask=fn;return;} busy = true; $('error').hidden = true; $('activity').textContent = 'กำลังโหลด…';
  document.querySelectorAll('button,input,select').forEach(e=>e.disabled=true);
  try { await fn(); } catch(e) { $('error').textContent = 'เกิดข้อผิดพลาด กรุณาลองใหม่ ('+e.message+')'; $('error').hidden = false; }
  finally {busy=false; $('activity').textContent=''; document.querySelectorAll('button,input,select').forEach(e=>e.disabled=false); $('previous').disabled=offset===0; $('next').disabled=offset+size>=total;document.querySelectorAll('[data-selected="true"]').forEach(e=>e.disabled=true);if(!offersAvailable){$('budget').disabled=true;$('stock').disabled=true;}if(pendingTask){const next=pendingTask;pendingTask=null;void task(next);}}
}
function currentCategory(){return $('category').value;}
function modelRoute(page=1) {
  const params=new URLSearchParams({page});
  if($('search').value)params.set('q',$('search').value);
  if(brand)params.set('brand',brand);
  if($('stock').checked)params.set('stock','1');
  if(specKey&&specValue){params.set('filter_key',specKey);params.set('filter_value',specValue);}
  if(sorting!=='default')params.set('sort',sorting);
  return '/models/'+currentCategory()+'?'+params;
}
function go(route) {const hash='#'+route;if(location.hash===hash) task(showRoute);else location.hash=hash;}
function openCategory(category) {
  browseMemory.set(currentCategory(),modelRoute(Math.floor(offset/size)+1));
  go(browseMemory.get(category)||'/models/'+category);
  $('shop').scrollIntoView({behavior:'smooth',block:'start'});
}
function announce(text) {$('notice-text').textContent=text;$('notice').hidden=false;$('undo').hidden=!lastChange;}
function saveDraft() {
  try{localStorage.setItem(draftKey,JSON.stringify({selected,budget:$('budget').value,purpose:$('purpose').value}));}catch{persistenceAvailable=false;}
}
async function restoreDraft(){
  let draft;
  try{draft=JSON.parse(localStorage.getItem(draftKey)||'null');}catch{persistenceAvailable=false;return;}
  if(!draft)return;
  if(!Array.isArray(draft.selected)||draft.selected.length>20||draft.selected.some(p=>!p||typeof p.part_id!=='string'))return;
  if(['gaming','editing','render','general'].includes(draft.purpose))setPurpose(draft.purpose);
  $('budget').value=offersAvailable&&typeof draft.budget==='string'&&Number(draft.budget)>0?draft.budget:'';
  if(!draft.selected.length)return;
  const resolved=await api('/v1/resolve',{selected_ids:[...new Set(draft.selected.map(p=>p.part_id))]});
  selected=resolved.parts;
  saveDraft();
  announce(resolved.removed_ids.length?`เรียกชุดเดิมกลับมาแล้ว · มี ${resolved.removed_ids.length} ชิ้นที่ไม่มีจำหน่ายแล้ว กรุณาเลือกใหม่`:'เรียกชุดที่เลือกไว้ครั้งก่อนกลับมาแล้ว');
}
function snapshot() {lastChange={selected:selected.map(p=>({...p}))};}
function payload() {
  const p = {selected_ids:selected.map(x=>x.part_id),purpose:$('purpose').value||'gaming'};
  if($('budget').value) { const budget=Number($('budget').value); if(!Number.isFinite(budget)||budget<=0) throw new Error('กรุณาระบุงบมากกว่า 0'); p.budget_thb=budget; }
  return p;
}

// ---- Purpose picker -------------------------------------------------------------
function setPurpose(value){$('purpose').value=value;renderPurpose();}
function renderPurpose(){
  $('purpose-buttons').replaceChildren();
  for(const [value,name] of Object.entries(purposeNames)){
    const button=node('button',undefined,'purpose-option');button.setAttribute('role','radio');
    const active=($('purpose').value||'gaming')===value;button.setAttribute('aria-checked',String(active));if(active)button.className+=' active';
    button.append(node('strong',name),node('small',purposeHints[value]));
    button.onclick=()=>task(async()=>{setPurpose(value);await evaluate();saveDraft();await load();});
    $('purpose-buttons').append(button);
  }
}

// ---- Build sidebar ----------------------------------------------------------------
function renderCategoryNav() {
  $('category-nav').replaceChildren();
  for(const c of buildOrder.filter(c=>categories.includes(c))){
    const count=selected.filter(p=>p.category===c).length;
    const button=node('button',undefined,'category-tab'),icon=node('img');icon.src='/assets/'+c+'.svg';icon.alt='';
    button.append(icon,node('span',categoryTitles[c]));if(count)button.append(node('span','✓','tab-check'));
    const active=currentCategory()===c;if(active)button.className+=' active';button.setAttribute('aria-pressed',String(active));
    button.onclick=()=>openCategory(c);$('category-nav').append(button);
  }
}
function renderSelected() {
  $('selected').replaceChildren();
  for(const c of buildOrder.filter(c=>categories.includes(c))){
    const items=selected.filter(p=>p.category===c);
    const slot=node('div',undefined,'slot'+(items.length?' filled':''));
    const head=node('button',undefined,'slot-head');const icon=node('img');icon.src='/assets/'+c+'.svg';icon.alt='';
    head.append(icon,node('span',categoryTitles[c],'slot-title'),node('span',items.length?(multiple.includes(c)?'+ เพิ่ม':'เปลี่ยน'):'+ เลือก','slot-action'));
    head.onclick=()=>openCategory(c);slot.append(head);
    for(const p of items){
      const item=node('div',undefined,'slot-item');item.append(node('span',p.name));
      const remove=node('button','×','remove');remove.setAttribute('aria-label','นำ '+p.name+' ออก');
      remove.onclick=()=>task(async()=>{snapshot();selected=selected.filter(x=>x.part_id!==p.part_id);renderSelected();await evaluate();await load();saveDraft();announce('นำ '+p.name+' ออกแล้ว');});
      item.append(remove);slot.append(item);
    }
    $('selected').append(slot);
  }
  renderCategoryNav();
}

// ---- Evaluation -------------------------------------------------------------------
function renderEvaluation(data) {
  const s=data.selection, b=data.budget;
  $('result').hidden=selected.length===0;
  $('build-total').textContent=!offersAvailable?'–':b.missing_price_part_ids.length?'รอราคาบางรายการ':'฿'+b.known_total_thb.toLocaleString('th-TH');
  const checks=groupChecks(s.assessment?.applicable_checks||s.checks),counts={pass:0,fail:0,unknown:0,advisory:0};for(const c of checks)counts[c.status]++;
  const notes=counts.unknown+counts.advisory;
  const missing=s.assessment?.missing_categories||s.missing_categories;
  // Sidebar status: one line plus the performance chips.
  $('build-status').replaceChildren();
  if(selected.length){
    const line=node('div',undefined,'status-line '+(counts.fail?'bad':'ok'));
    line.append(node('strong',counts.fail?`พบปัญหา ${counts.fail} จุด`:'เข้ากันได้'),node('span',missing.length?`ยังขาด ${missing.length} หมวด`:'ครบทุกหมวดหลัก','muted'));
    $('build-status').append(line);
    for(const [cat,t] of Object.entries(data.performance?.tiers||{})){const chip=perfChip(t,data.performance.bottleneck?.category===cat?data.performance.bottleneck:null);if(chip){const p=node('p',undefined,'status-perf');p.append(node('span',labels[cat],'perf-label'),chip);$('build-status').append(p);}}
  }
  $('result-count').textContent=selected.length+' ชิ้น';
  const box=node('div',undefined,'summary');
  const headline=counts.fail?'มีอุปกรณ์ที่ใช้ร่วมกันไม่ได้ ต้องแก้ก่อน':missing.length?'ชิ้นที่เลือกเข้ากันได้ เลือกต่อได้เลย':notes?'ชุดนี้เข้ากันได้ มีข้อควรตรวจก่อนประกอบ':'ชุดนี้เข้ากันได้ทั้งหมด';
  box.append(node('h3',headline,'result-headline '+(counts.fail?'bad':'ok')));
  if(missing.length)box.append(node('p','ยังไม่ได้เลือก: '+missing.map(c=>c==='storage'?'SSD หรือ HDD':categoryTitles[c]).join(', '),'muted'));
  if(offersAvailable&&b.budget_thb)box.append(node('p',b.status==='over_budget'?`เกินงบ ฿${b.budget_thb.toLocaleString('th-TH')}`:b.status==='within_selected_budget'?`อยู่ในงบ ฿${b.budget_thb.toLocaleString('th-TH')}`:'ยังคำนวณงบไม่ได้ เพราะบางชิ้นไม่มีราคา','muted'));
  const perfBox=renderPerformance(data.performance);if(perfBox)box.append(perfBox);
  $('summary').replaceChildren(box);
  $('checks').replaceChildren();
  const names=new Map(selected.map(p=>[p.part_id,p.name]));
  if(counts.fail){$('checks').append(node('h3','ต้องแก้','group-title'));for(const c of checks.filter(c=>c.status==='fail'))$('checks').append(checkCard(c,names));}
  if(notes){
    const details=node('details',undefined,'notes');details.append(node('summary',`ข้อควรตรวจก่อนประกอบ (${notes})`));
    for(const c of checks.filter(c=>c.status==='unknown'||c.status==='advisory'))details.append(checkCard(c,names));
    $('checks').append(details);
  }
  if(counts.pass){
    const details=node('details',undefined,'notes');details.append(node('summary',`ตรวจผ่านแล้ว (${counts.pass})`));
    for(const c of checks.filter(c=>c.status==='pass'))details.append(checkCard(c,names));
    $('checks').append(details);
  }
}
async function evaluate() { renderEvaluation(await api('/v1/evaluate',payload())); }

// ---- Catalog ----------------------------------------------------------------------
function renderSpecFilters(category){
  $('spec-filters').replaceChildren();
  for(const filter of filterCache.get(category)||[]){
    const label=node('label',undefined,'select-pill'),select=node('select');
    label.append(node('span',filter.label));
    select.setAttribute('aria-label',filter.label);select.add(new Option('ทั้งหมด',''));
    for(const value of filter.values)select.add(new Option(value,value));
    select.value=specKey===filter.key?specValue:'';
    select.onchange=()=>{specKey=select.value?filter.key:null;specValue=select.value||null;go(modelRoute());};
    label.append(select);$('spec-filters').append(label);
  }
}
async function showRoute() {
  const route=new URL((location.hash.slice(1)||'/models/cpu'),location.origin), bits=route.pathname.split('/').filter(Boolean);
  const category=bits[1];
  if(bits[0]!=='models'||!categories.includes(category)){go('/models/'+(categories.includes(category)?category:'cpu'));return;}
  $('category').value=category;
  renderCategoryNav();
  let brands=brandCache.get(category);if(!brands){brands=(await api('/v1/brands?'+new URLSearchParams({category}))).brands;brandCache.set(category,brands);}
  if(!filterCache.has(category))filterCache.set(category,(await api('/v1/filters?'+new URLSearchParams({category}))).filters);
  brand=route.searchParams.get('brand');if(brand&&!brands.some(b=>b.key===brand))brand=null;
  $('brand-select').replaceChildren(new Option('ทั้งหมด',''));for(const b of brands)$('brand-select').add(new Option(b.name,b.key));$('brand-select').value=brand||'';
  $('stock').checked=route.searchParams.get('stock')==='1';
  $('search').value=(route.searchParams.get('q')||'').slice(0,200);
  sorting=['name_asc','name_desc','price_asc','price_desc'].includes(route.searchParams.get('sort'))?route.searchParams.get('sort'):'default';
  if(!offersAvailable&&sorting.startsWith('price_'))sorting='default';$('sort').value=sorting;
  specKey=route.searchParams.get('filter_key');specValue=route.searchParams.get('filter_value');
  if(!(filterCache.get(category)||[]).some(f=>f.key===specKey&&f.values.includes(specValue))){specKey=null;specValue=null;}
  renderSpecFilters(category);
  const page=Number(route.searchParams.get('page')||1);offset=(Number.isSafeInteger(page)&&page>0?page-1:0)*size;
  browseMemory.set(category,modelRoute(Math.floor(offset/size)+1));
  await load();
}
async function choose(p) {
  if(selected.some(x=>x.part_id===p.part_id)) return;
  const replacing=!multiple.includes(p.category)&&selected.some(x=>x.category===p.category);
  if(selected.length>=20&&!replacing) throw new Error('เลือกได้สูงสุด 20 ชิ้น');
  snapshot();
  if(!multiple.includes(p.category)) selected=selected.filter(x=>x.category!==p.category);
  selected.push({part_id:p.part_id,name:p.name,category:p.category});renderSelected();await evaluate();await load();saveDraft();
  const next=buildOrder.find(c=>categories.includes(c)&&!selected.some(x=>x.category===c));
  announce((replacing?'เปลี่ยนเป็น ':'เพิ่ม ')+p.name+' แล้ว'+(next?` · ต่อไปเลือก${categoryTitles[next]}`:''));
}
function productCard(p){
  const row=node('article',undefined,'part'),visual=node('div',undefined,'product-visual'),picture=node('img');
  picture.src='/assets/'+p.category+'.svg';picture.alt='';visual.append(picture);
  row.append(visual,node('p',p.brand||'','part-brand'),node('h3',p.name,'part-title'));
  const chip=perfChip(p.performance_tier,p.bottleneck,p.part_id);if(chip)row.append(chip);
  const facts=node('dl',undefined,'product-specs');
  for(const spec of (p.specs||[]).slice(0,3)){const pair=node('div',undefined,'spec-row');pair.append(node('dt',spec.label),node('dd',valueText(spec.value)));facts.append(pair);}
  row.append(facts);
  const bottom=node('div',undefined,'card-bottom'),isSelected=selected.some(x=>x.part_id===p.part_id);
  const add=node('button',isSelected?'อยู่ในชุดแล้ว':'เพิ่มลงชุด','add-part');
  add.setAttribute('aria-label',(isSelected?'อยู่ในชุดแล้ว: ':'เพิ่มลงชุด: ')+p.name);if(isSelected)add.dataset.selected='true';
  add.onclick=()=>task(()=>choose(p));
  bottom.append(node('span',p.offer?'฿'+p.offer.price_thb.toLocaleString('th-TH'):'สอบถามราคา','price'+(p.offer?'':' missing')),add);
  row.append(bottom);
  return row;
}
async function load() {
  const category=currentCategory();if(!category)return;
  let rows,hasBuildConflict=false;
  if(selected.length||$('stock').checked) {
    const p={...payload(),category,q:$('search').value,offset,limit:size,include_unknown:true,in_stock_only:$('stock').checked,sort:sorting};if(brand)p.brand=brand;
    if(specKey&&specValue){p.filter_key=specKey;p.filter_value=specValue;}
    const data=await api('/v1/recommend',p); rows=data.candidates; total=data.candidate_count;hasBuildConflict=data.selection.status==='fail';renderEvaluation(data);
  } else {
    const params=new URLSearchParams({category,offset,limit:size,q:$('search').value});if(brand)params.set('brand',brand);
    params.set('sort',sorting);params.set('purpose',$('purpose').value||'gaming');if(specKey&&specValue){params.set('filter_key',specKey);params.set('filter_value',specValue);}
    const data=await api('/v1/parts?'+params); rows=data.parts; total=data.total;
  }
  if((total && offset>=total)||(!total&&offset)){go(modelRoute(total?Math.ceil(total/size):1));return;}
  $('listing-description').textContent=selected.length?'แสดงเฉพาะ'+categoryTitles[category]+'ที่ใช้ร่วมกับชุดของคุณได้':'เลือก'+categoryTitles[category];
  $('page-select').replaceChildren();for(let n=1;n<=Math.max(1,Math.ceil(total/size));n++) $('page-select').add(new Option(String(n),String(n)));$('page-select').value=String(Math.floor(offset/size)+1);
  $('count').textContent=total.toLocaleString()+' รายการ';$('parts').replaceChildren();
  if(!rows.length){
    const empty=node('div',undefined,'empty-state');
    empty.append(node('b',hasBuildConflict?'ชุดของคุณมีอุปกรณ์ที่ใช้ร่วมกันไม่ได้':'ไม่พบสินค้าที่ตรงเงื่อนไข'),node('p',hasBuildConflict?'แก้ปัญหาในสรุปชุดก่อน แล้วรายการจะกลับมา':'ลองล้างคำค้นหรือตัวกรอง'));
    const reset=node('button',hasBuildConflict?'ดูสรุปชุด':'ล้างตัวกรอง','secondary');reset.onclick=hasBuildConflict?showResults:resetFilters;empty.append(reset);$('parts').append(empty);
  }
  for(const p of rows)$('parts').append(productCard(p));
}
function resetFilters(){brand=null;specKey=null;specValue=null;sorting='default';$('search').value='';$('stock').checked=false;go(modelRoute());}
function showResults(){if(selected.length)$('result').scrollIntoView({behavior:'smooth',block:'start'});else announce('เลือกอุปกรณ์อย่างน้อยหนึ่งชิ้นก่อน');}

// ---- Wiring -----------------------------------------------------------------------
$('sort').onchange=()=>{sorting=$('sort').value;go(modelRoute());};
for(const id of ['jump-result','sidebar-result','notice-result'])$(id).onclick=showResults;
$('search-form').onsubmit=e=>{e.preventDefault();go(modelRoute());};
$('brand-select').onchange=()=>{brand=$('brand-select').value||null;go(modelRoute());};
$('reset-filters').onclick=resetFilters;
$('stock').onchange=()=>go(modelRoute());
$('previous').onclick=()=>{go(modelRoute(Math.max(1,Math.floor(offset/size))));$('shop').scrollIntoView({behavior:'smooth',block:'start'});};
$('next').onclick=()=>{go(modelRoute(Math.floor(offset/size)+2));$('shop').scrollIntoView({behavior:'smooth',block:'start'});};
$('page-select').onchange=()=>{go(modelRoute(Number($('page-select').value)));$('shop').scrollIntoView({behavior:'smooth',block:'start'});};
window.addEventListener('hashchange',()=>task(showRoute));
$('clear').onclick=()=>task(async()=>{if(!selected.length)return;snapshot();selected=[];renderSelected();await evaluate();await load();saveDraft();announce('ล้างชุดแล้ว');});
$('undo').onclick=()=>task(async()=>{if(!lastChange)return;selected=lastChange.selected;lastChange=null;renderSelected();await evaluate();await load();saveDraft();announce('เรียกชุดก่อนหน้ากลับมาแล้ว');});
$('dismiss-notice').onclick=()=>{$('notice').hidden=true;};
$('budget').onchange=()=>task(async()=>{await evaluate();saveDraft();await load();});
task(async()=>{
  const [health,categoryData]=await Promise.all([api('/health'),api('/v1/categories')]);
  offersAvailable=health.offers_count!==0;
  if(!offersAvailable){
    for(const option of $('sort').children)if(option.value.startsWith('price_'))option.hidden=true;
    $('budget-row').hidden=true;$('stock-filter').hidden=true;$('total-row').hidden=true;
  } else $('stock-filter').hidden=false;
  categories=buildOrder.filter(c=>categoryData.categories.includes(c));
  for(const c of categories)$('category').add(new Option(categoryTitles[c],c));
  $('category').value='cpu';
  renderPurpose();await restoreDraft();renderPurpose();renderSelected();await evaluate();await showRoute();
});
