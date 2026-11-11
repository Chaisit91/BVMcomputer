'use strict';
const $ = id => document.getElementById(id);
const labels = {cpu:'CPU',gpu:'GPU',motherboard:'เมนบอร์ด',ram:'RAM',psu:'PSU',cpu_cooler:'CPU Cooler',case:'เคส',ssd:'SSD',hdd:'HDD'};
// Compatibility uses neutral wording/colours; green/yellow/red are reserved for performance tiers.
const statuses = {pass:'เข้ากันได้',fail:'ใช้ร่วมกันไม่ได้',unknown:'เข้ากันได้ · ข้อมูลบางข้อยังไม่ครบ',advisory:'ตรวจตอนประกอบ'};
let selected = [], workloads = [], offset = 0, mode = 'recommend', total = 0, busy = false;
let brand = null, step = 'categories', categories = [], pendingTask = null;
const brandCache = new Map();
const filterCache = new Map();
let specKey=null,specValue=null,sorting='default';
const browseMemory = new Map();
const buildOrder=['cpu','motherboard','ram','gpu','ssd','psu','cpu_cooler','case','hdd'];
const coreCategories=['cpu','motherboard','ram','psu','cpu_cooler','case'];
const draftKey='bvm-builder-draft-v1';
let lastChange=null;
let persistenceAvailable=true;
let offersAvailable=true;
const categoryHints={cpu:'หน่วยประมวลผล',gpu:'การ์ดจอ',motherboard:'เมนบอร์ด',ram:'หน่วยความจำ',psu:'พาวเวอร์ซัพพลาย',cpu_cooler:'ชุดระบายความร้อน',case:'เคสคอมพิวเตอร์',ssd:'SSD',hdd:'ฮาร์ดดิสก์'};
const categorySymbols={cpu:'CPU',gpu:'GPU',motherboard:'MB',ram:'RAM',psu:'PSU',cpu_cooler:'FAN',case:'CASE',ssd:'SSD',hdd:'HDD'};
const categoryTitles={cpu:'ซีพียู',gpu:'การ์ดจอ',motherboard:'เมนบอร์ด',ram:'แรม',psu:'พาวเวอร์ซัพพลาย',cpu_cooler:'พัดลม / ชุดระบายความร้อนซีพียู',case:'เคส',ssd:'เอสเอสดี / M.2',hdd:'ฮาร์ดดิสก์'};
const size = 12;
function node(tag, text, cls) { const el = document.createElement(tag); if(text !== undefined) el.textContent = text; if(cls) el.className = cls; return el; }
function badge(status) { return node('span', statuses[status] || status, 'badge '+status); }
const topicNames={cpu_socket:'socket ของ CPU และเมนบอร์ด',cpu_support_bios:'รายการรองรับ CPU และ BIOS',ram_generation:'ชนิด DDR ของ RAM และเมนบอร์ด',cpu_ram_generation:'ชนิด DDR ที่ CPU รองรับ',ram_module_format:'รูปแบบแผง RAM',ram_slot_count:'จำนวนแผงและช่อง RAM',board_memory_capacity:'ความจุ RAM ที่เมนบอร์ดรองรับ',cpu_memory_capacity:'ความจุ RAM ที่ CPU รองรับ',board_case_form:'ขนาดเมนบอร์ดกับเคส',cooler_socket:'ชุดยึด cooler กับ CPU',cooler_board_socket:'ชุดยึด cooler กับเมนบอร์ด',cooler_height:'ความสูง cooler กับเคส',cooling_capacity:'ความสามารถระบายความร้อน CPU',gpu_length:'ความยาวการ์ดจอกับเคส',gpu_slots:'ความหนาการ์ดจอกับช่องเคส',gpu_clearance:'พื้นที่การ์ดจอและสายไฟ',psu_case_form:'รูปแบบ PSU กับเคส',psu_length:'ความยาว PSU กับเคส',psu_power_budget:'กำลังไฟทั้งชุดกับ PSU',psu_recommended_wattage:'วัตต์ PSU ที่แนะนำ',psu_power_lower_bound:'กำลังไฟเบื้องต้นกับ PSU',psu_verified_load_exceeds_rating:'โหลดไฟที่ทราบกับพิกัด PSU',cpu_power_connectors:'จำนวนสายไฟเลี้ยง CPU',board_main_power:'ขั้วไฟเลี้ยงเมนบอร์ด',display_path:'อุปกรณ์สำหรับแสดงภาพ',m2_slot_count:'จำนวน SSD และช่อง M.2',m2_interface_size:'ชนิดและขนาด SSD M.2',sata_ports:'จำนวนช่อง SATA',gpu_pcie_slot:'ช่อง PCIe สำหรับการ์ดจอ',gpu_slot_resources:'การแชร์ช่องและเลน PCIe',ram_ecc_registered:'การรองรับ RAM ECC/registered',mixed_memory_kits:'การใช้ RAM ต่างชุด',radiator_fit:'พื้นที่ติดตั้งหม้อน้ำ',radiator_mount:'ตำแหน่งยึดหม้อน้ำ',sata_shared_resources:'ช่อง SATA ที่แชร์ทรัพยากร',m2_key_shared_resources:'M.2 key และการแชร์เลน',gpu_power_connectors:'ข้อมูลสายไฟการ์ดจอ',cooler_ram_clearance:'ระยะระหว่าง cooler กับ RAM',rear_connectors:'ขั้วต่อเมนบอร์ดด้านหลัง'};
const limitNames={psu_length:['PSU ยาว','เคสรับ PSU ยาวได้ไม่เกิน','mm','psu'],gpu_length:['การ์ดจอยาว','เคสรับการ์ดจอยาวได้ไม่เกิน','mm','gpu'],cooler_height:['cooler สูง','เคสรับ cooler สูงได้ไม่เกิน','mm','cpu_cooler'],ram_slot_count:['RAM ที่เลือกมี','เมนบอร์ดมีช่อง','แผง/ช่อง','ram'],board_memory_capacity:['RAM รวม','เมนบอร์ดรับได้ไม่เกิน','GB','ram'],cpu_memory_capacity:['RAM รวม','CPU รับได้ไม่เกิน','GB','ram'],cooler_ram_clearance:['RAM สูง','cooler เว้นระยะได้','mm','cpu_cooler'],gpu_slots:['การ์ดจอหนา','เคสมีช่อง','slot','gpu'],psu_power_budget:['โหลดรวมพร้อมส่วนเผื่อที่ระบบคำนวณ','PSU จ่ายได้','W','psu'],cpu_power_connectors:['ต้องใช้ขั้วไฟ CPU','PSU มี','ขั้ว','psu'],board_main_power:['เมนบอร์ดต้องใช้ขั้ว 24-pin','PSU มี','ขั้ว','psu'],gpu_6_8_pin:['การ์ดจอต้องใช้สาย 6/8-pin','PSU มีสาย 6+2-pin','ขั้ว','psu'],gpu_12vhpwr:['ต้องใช้สาย 12VHPWR','PSU มี','ขั้ว','psu'],gpu_12v_2x6:['ต้องใช้สาย 12V-2x6','PSU มี','ขั้ว','psu'],m2_slot_count:['SSD M.2 ที่เลือก','เมนบอร์ดมีช่อง M.2','ตัว/ช่อง','ssd'],sata_ports:['อุปกรณ์ SATA ที่เลือก','เมนบอร์ดมีช่อง SATA','ตัว/ช่อง','ssd']};
function valueText(value){return value==null||value===''||Array.isArray(value)&&!value.length?'ไม่มีข้อมูล':Array.isArray(value)?value.join(', '):String(value);}
function checkTitle(c) {
  if(['cpu_ram_registration','motherboard_ram_registration'].includes(c.code))return c.status==='fail'?'ชนิด RAM Registered/Unbuffered ไม่ตรงกับแพลตฟอร์ม':c.status==='pass'?'ชนิด RAM Registered/Unbuffered ตรงกับแพลตฟอร์ม':'ยังไม่มีข้อมูลยืนยันชนิด RAM Registered/Unbuffered';
  if(c.conflict_class==='catalog_conflict_needs_review')return 'ข้อมูลระบุข้อขัดแย้ง: '+(topicNames[c.code]||'เงื่อนไขฮาร์ดแวร์');
  if(c.status==='fail'){
    if(['cooler_socket','cooler_board_socket'].includes(c.code))return 'cooler ใช้กับ socket ที่เลือกไม่ได้';
    if(c.code==='psu_length')return 'PSU ยาวเกินพื้นที่ในเคส';
    if(c.code==='gpu_length')return 'การ์ดจอยาวเกินพื้นที่ในเคส';
    if(c.code==='cooler_height')return 'cooler สูงเกินพื้นที่ในเคส';
    if(c.code==='cpu_socket')return 'CPU กับเมนบอร์ดใช้ socket คนละแบบ';
    if(['ram_generation','cpu_ram_generation'].includes(c.code))return 'RAM เป็น DDR ชนิดที่อุปกรณ์ไม่รองรับ';
  }
  const topic=topicNames[c.code]||(c.code.startsWith('gpu_')?'ขนาดและการเชื่อมต่อการ์ดจอ':c.code.startsWith('drive_bays_')?'จำนวนช่องติดตั้งไดรฟ์':'ข้อจำกัดการติดตั้งอุปกรณ์');
  return (c.status==='pass'&&c.basis==='estimate'?'ผ่านแบบประมาณการ: ':c.status==='unknown'?'ยังตรวจยืนยันไม่ได้: ':c.status==='advisory'?'ตรวจตอนประกอบ: ':c.status==='fail'?'ไม่ผ่าน: ':'ผ่านเฉพาะข้อนี้: ')+topic;
}
function checkReason(c){
  const values=c.observed_values||[], config=limitNames[c.code], comparison=c.comparison;
  if(config&&comparison){const [actual,maximum,unit]=config;return `${actual} ${valueText(comparison.required)}${comparison.required==null?'':' '+unit} · ${maximum} ${valueText(comparison.available)}${comparison.available==null?'':' '+unit}`;}
  if(['cooler_socket','cooler_board_socket'].includes(c.code)&&values.length)return `cooler รองรับ socket: ${valueText(values[0])} · ${c.related_checks?'CPU และเมนบอร์ด':c.code==='cooler_socket'?'CPU':'เมนบอร์ด'}ที่เลือกใช้: ${valueText(values[1])}`;
  if(c.code==='cpu_socket'&&values.length)return `CPU ใช้ ${valueText(values[0])} · เมนบอร์ดใช้ ${valueText(values[1])}`;
  if(c.code==='cpu_support_bios'&&c.support_requirement){const r=c.support_requirement;return `ผู้ผลิตระบุ BIOS ขั้นต่ำ ${valueText(r.minimum_bios_version)} · BIOS ที่ติดตั้งจริง: ${valueText(r.installed_bios)} · ต้องยืนยันรุ่น BIOS ตามรายการรองรับก่อนสรุปว่าผ่าน`;}
  if(c.code==='ram_generation'&&values.length)return `RAM เป็น ${valueText(values[0])} · เมนบอร์ดรองรับ ${valueText(values[1])}`;
  if(c.code==='cpu_ram_generation'&&values.length)return `CPU รองรับ ${valueText(values[0])} · RAM ที่เลือกเป็น ${valueText(values[1])}`;
  if(['psu_case_form','board_case_form'].includes(c.code)&&values.length)return `เคสรองรับ ${valueText(values[0])} · อุปกรณ์ที่เลือกเป็น ${valueText(values[1])}`;
  if(c.code==='cooling_capacity')return 'รองรับ socket ไม่ได้ยืนยันว่าจะระบายความร้อนได้พอ ยังไม่มีผลทดสอบหรือหลักฐานความสามารถระบายความร้อนที่เทียบกับ CPU นี้';
  if(c.code==='cpu_support_bios')return c.status==='fail'?'รายการรองรับที่มีหลักฐานระบุว่าเมนบอร์ดไม่รองรับ CPU รุ่นนี้':c.status==='pass'?'มีหลักฐานรายการรองรับ CPU และเงื่อนไข BIOS ที่ใช้ตรวจข้อนี้':'ต้องตรวจรุ่น CPU ในรายการรองรับของเมนบอร์ด และ BIOS ที่ติดตั้งจริง ข้อมูลปัจจุบันยังยืนยันเงื่อนไขนี้ไม่ได้';
  if(c.code==='psu_recommended_wattage'&&c.estimate){const e=c.estimate;return `แนะนำ PSU อย่างน้อย ${e.required_w}W (CPU ${e.cpu_w}W + การ์ดจอ ${e.gpu_w}W + ค่าเผื่อชิ้นอื่น ${e.allowance_w}W แล้วเผื่อเพิ่ม 25%)`+(c.status==='fail'?` แต่ PSU นี้ ${c.comparison?.available}W`:'');}
  if(c.code==='psu_power_budget'&&c.basis==='estimate'&&c.estimate){const e=c.estimate;const t=`CPU ${e.cpu_w}W + การ์ดจอ ${e.gpu_w}W + ค่าเผื่อชิ้นอื่น ${e.allowance_w}W = ${e.total_w}W เผื่อเพิ่ม 25% ต้องการ ${e.required_w}W`;return c.status==='pass'?'ผ่านแบบประมาณการ: '+t+' ใช้ค่ากำลังไฟสูงสุดของ CPU/การ์ดจอจากผู้ผลิตบวกค่าเผื่อคงที่ ไม่ใช่ค่าวัดจริงของทั้งเครื่อง':'ประมาณการ '+t+' มากกว่ากำลัง PSU ควรเลือก PSU ที่ใหญ่ขึ้น หรือยืนยันโหลดจริง';}
  if(c.code==='psu_power_budget'&&c.status==='unknown')return 'ข้อมูลโหลดไฟสูงสุดหรือรายการอุปกรณ์ยังไม่ครบ จึงยังยืนยันว่า PSU เพียงพอไม่ได้';
  if(c.status==='advisory')return 'ฐานข้อมูลไม่มีสเปกที่ใช้ตัดสินข้อนี้ได้ จึงไม่นับในผลรวม เป็นข้อเตือนให้ตรวจกับคู่มือหรือหน้างานตอนประกอบ';
  if(c.status==='unknown')return 'ข้อมูลสำหรับเงื่อนไขนี้ยังไม่ครบ เป็นข้อที่ต้องตรวจเพิ่ม ยังไม่ได้ตัดสินว่าอุปกรณ์ใช้ร่วมกันไม่ได้';
  return c.status==='pass'?'ข้อมูลที่มีผ่านเงื่อนไขนี้เท่านั้น ไม่ได้ยืนยันทั้งชุด':c.detail||'พบข้อจำกัดตามข้อมูลอุปกรณ์ที่เลือก';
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
function fixCategory(c){return ['cooler_socket','cooler_board_socket','cooler_height','cooler_ram_clearance'].includes(c.code)?'cpu_cooler':limitNames[c.code]?.[3]||({cpu_socket:'motherboard',ram_generation:'ram',cpu_ram_generation:'ram',board_case_form:'case',psu_case_form:'psu',psu_recommended_wattage:'psu'})[c.code];}
function checkCard(c,names,actions=false){
  const row=node('article',undefined,'check check-'+c.status);row.append(badge(c.status),node('h3',checkTitle(c),'check-title'),node('p',checkReason(c),'check-reason'));
  if(c.conflict_class)row.append(node('p',c.conflict_class==='reviewed_input_conflict'?'ขัดแย้งตามค่าที่มีหลักฐานตรวจไว้ — ยังต้องดูเงื่อนไขในแหล่งอ้างอิง':'ขัดแย้งตามข้อมูลแคตตาล็อก — ควรตรวจสเปกต้นทางก่อนยืนยันว่าใช้ไม่ได้','hint'));
  if(c.rule_topic==='performance_or_stability')row.append(node('p','หัวข้อนี้เกี่ยวกับประสิทธิภาพหรือเสถียรภาพ ไม่ใช่แค่ขนาดและขั้วต่อ','hint'));
  if(c.input_evidence?.length){
    const proof=node('details');proof.append(node('summary','ค่าที่ใช้ตรวจและแหล่งข้อมูล'));
    for(const input of c.input_evidence){
      proof.append(node('p',`${names.get(input.part_id)||input.part_id} · ${input.field}: ${valueText(input.value)} · ${input.source_kind==='reviewed_field'?'มีหลักฐานตรวจค่ารายช่อง':input.source_kind==='missing'?'ยังไม่มีข้อมูล':'ข้อมูลจากแคตตาล็อก'}`));
      for(const source of input.sources){
        try {const url=new URL(source.source_url);if(url.protocol!=='https:')continue;const link=node('a','ดูแหล่งอ้างอิง · '+source.checked_at);link.href=url.href;link.target='_blank';link.rel='noopener noreferrer';proof.append(link);if(source.note)proof.append(node('p',source.note,'hint'));}catch{}
      }
    }
    row.append(proof);
  }
  if(c.status!=='pass')row.append(node('p','ทำต่อ: '+checkAdvice(c),'check-action'));
  const involved=node('details');involved.append(node('summary',c.related_checks?'อุปกรณ์ที่เกี่ยวข้อง · รวมผล socket ของ CPU และบอร์ด':'อุปกรณ์ที่เกี่ยวข้อง'));
  for(const id of c.part_ids)involved.append(node('p',names.get(id)||id,'hint'));row.append(involved);
  if(actions&&c.status==='fail'){const category=fixCategory(c);if(category){const button=node('button','เลือก '+labels[category]+' ใหม่');button.onclick=()=>openCategory(category);row.append(button);}}
  return row;
}
function checkAdvice(c) {
  if(['cpu_ram_registration','motherboard_ram_registration'].includes(c.code))return 'ตรวจชนิด Registered (RDIMM) หรือ Unbuffered (UDIMM) ตามคู่มือ CPU และเมนบอร์ด ชนิด DDR ตรงกันอย่างเดียวยังไม่เพียงพอ';
  if(['gpu_12vhpwr','gpu_12v_2x6'].includes(c.code)&&c.status==='unknown')return 'หัวฝั่งการ์ดจอ 12VHPWR และ 12V-2x6 ใช้ร่วมกันได้ แต่ต้องยืนยันสายที่ผู้ผลิต PSU รองรับ จำนวนสาย และกำลังจ่ายสำหรับการ์ดรุ่นนี้';
  if(c.status==='pass') return 'ผ่านเงื่อนไขนี้ตามข้อมูลที่มี';
  if(c.code==='cpu_socket') return c.status==='fail'?'เปลี่ยน CPU หรือเมนบอร์ดให้ใช้ socket เดียวกัน':'ตรวจ socket ของ CPU และเมนบอร์ดจากผู้ผลิต';
  if(['ram_generation','cpu_ram_generation'].includes(c.code)) return c.status==='fail'?'เลือก RAM ชนิด DDR ให้ตรงกับที่ CPU และเมนบอร์ดรองรับ':'ตรวจชนิด DDR ที่อุปกรณ์รองรับ';
  if(c.code==='cpu_support_bios') return c.status==='fail'?'เลือก CPU ที่อยู่ในรายการรองรับของเมนบอร์ด':'ดูรายชื่อ CPU ที่บอร์ดรองรับและตรวจ BIOS ที่ติดตั้งจริง';
  if(c.code.includes('psu_power')) return c.status==='fail'?'เลือก PSU ที่มีกำลังไฟเพียงพอสำหรับชุดนี้':'ยังมีข้อมูลกำลังไฟสูงสุดไม่ครบ จึงยืนยัน PSU ไม่ได้';
  if(['cooler_socket','cooler_board_socket'].includes(c.code))return c.status==='fail'?`เลือก cooler พร้อมชุดยึดที่ระบุรองรับ ${valueText(c.observed_values?.[1])} หรือชุดอัปเกรดจากผู้ผลิตที่ยืนยันใช้กับรุ่นนี้`:'ตรวจรายการ socket และชุดยึดที่มากับ cooler รุ่นนี้';
  if(c.code==='psu_length')return c.status==='fail'?`เลือก PSU ยาวไม่เกิน ${valueText(c.comparison?.available)} mm หรือเปลี่ยนเคสที่มีพื้นที่เพียงพอ`:'ตรวจความยาว PSU และพื้นที่ติดตั้งในเคส';
  if(c.code==='cooling_capacity')return 'ตรวจผลทดสอบ/คำแนะนำผู้ผลิต cooler สำหรับ CPU และ power limits ที่จะใช้';
  if(c.code.includes('cooler')) return c.status==='fail'?'เลือก cooler ที่มีขนาดและระยะติดตั้งอยู่ในขีดจำกัดของเคส/RAM':'ตรวจชุดยึดและระยะติดตั้งจากคู่มือ cooler / เคส';
  if(c.status==='advisory')return 'ตรวจกับคู่มือผู้ผลิตหรือขณะประกอบจริง';
  return c.status==='fail'?'เปลี่ยนอุปกรณ์ที่เกี่ยวข้องให้ผ่านเงื่อนไขนี้':'ข้อมูลยังไม่พอ ต้องตรวจคู่มือหรือสเปกผู้ผลิตเพิ่มเติม';
}
async function api(path, body) {
  const r = await fetch(path, body === undefined ? {} : {method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)});
  const data = await r.json(); if(!r.ok){const error=new Error(data.detail || data.error);error.status=r.status;throw error;} return data;
}
async function task(fn) {
  if(busy) {pendingTask=fn;return;} busy = true; $('error').hidden = true; $('activity').textContent = 'กำลังตรวจข้อมูล…';
  document.querySelectorAll('button,input,select').forEach(e=>e.disabled=true);
  try { await fn(); } catch(e) { $('error').textContent = 'ดำเนินการไม่สำเร็จ: '+e.message; $('error').hidden = false; }
  finally {busy=false; $('activity').textContent=''; document.querySelectorAll('button,input,select').forEach(e=>e.disabled=false); $('previous').disabled=offset===0; $('next').disabled=offset+size>=total;document.querySelectorAll('[data-selected="true"],[data-coverage-disabled="true"]').forEach(e=>e.disabled=true);if(!offersAvailable){$('budget').disabled=true;$('stock').disabled=true;}if(pendingTask){const next=pendingTask;pendingTask=null;void task(next);}}
}
function modelRoute(page=1) {
  const params=new URLSearchParams({page,q:$('search').value,mode});
  if(mode==='catalog')params.set('show_all','1');
  if(brand)params.set('brand',brand);
  if($('workload').value)params.set('workload',$('workload').value);
  if($('strict').checked)params.set('strict','1');
  if($('stock').checked)params.set('stock','1');
  if(specKey&&specValue){params.set('filter_key',specKey);params.set('filter_value',specValue);}
  if(sorting!=='default')params.set('sort',sorting);
  return '/models/'+$('category').value+'?'+params;
}
function go(route) {const hash='#'+route;if(location.hash===hash) task(showRoute);else location.hash=hash;}
function openCategory(category) {
  if(step==='models')browseMemory.set($('category').value,modelRoute(Math.floor(offset/size)+1));
  go(browseMemory.get(category)||'/models/'+category);
  $('shop').scrollIntoView({behavior:'smooth',block:'start'});
}
function announce(text) {$('notice-text').textContent=text;$('notice').hidden=false;$('undo').hidden=!lastChange;}
function saveDraft() {
  try{localStorage.setItem(draftKey,JSON.stringify({selected,budget:$('budget').value,bios:$('bios').value,purpose:$('purpose').value}));}catch{persistenceAvailable=false;}
}
async function restoreDraft(){
  let draft;
  try{draft=JSON.parse(localStorage.getItem(draftKey)||'null');}catch{persistenceAvailable=false;return;}
  if(!draft)return;
  if(!Array.isArray(draft.selected)||draft.selected.length>20||draft.selected.some(p=>!p||typeof p.part_id!=='string'))return;
  const resolved=await api('/v1/resolve',{selected_ids:[...new Set(draft.selected.map(p=>p.part_id))]});
  selected=resolved.parts;
  $('budget').value=offersAvailable&&typeof draft.budget==='string'&&Number(draft.budget)>0?draft.budget:'';
  $('bios').value=typeof draft.bios==='string'?draft.bios:'';
  if(['gaming','editing','render','general'].includes(draft.purpose))$('purpose').value=draft.purpose;
  if(!selected.some(p=>p.category==='motherboard'))$('bios').value='';
  saveDraft();
  announce(resolved.removed_ids.length?`เก็บอุปกรณ์เดิมไว้ ${selected.length} รายการ · นำ ${resolved.removed_ids.length} รายการที่ไม่อยู่ในชุดหลักปี 2020–2026 ออกจากชุดที่เลือก ข้อมูลยังเก็บไว้ กรุณาเลือกทดแทน`:'เรียกชุดที่เลือกไว้ครั้งก่อนกลับมาแล้ว');
}
function snapshot() {lastChange={selected:selected.map(p=>({...p})),bios:$('bios').value};}
function renderCategoryNav() {
  $('category-nav').replaceChildren();
  for(const c of buildOrder.filter(c=>categories.includes(c))){
    const count=selected.filter(p=>p.category===c).length;
    const button=node('button'),icon=node('img');icon.src='/assets/'+c+'.svg';icon.alt='';icon.className='category-icon';
    button.append(icon,node('span',categoryTitles[c],'category-label'),node('span',count?'✓ '+count:'+', 'category-selection'));
    button.className=step!=='categories'&&$('category').value===c?'category-tab active':'category-tab';
    if(count)button.className+=' filled';button.setAttribute('aria-pressed',String(step!=='categories'&&$('category').value===c));
    button.onclick=()=>openCategory(c);$('category-nav').append(button);
  }
}
function crumb(text,route) {const b=node('button',text);b.onclick=()=>go(route);return b;}
function renderSpecFilters(category){
  $('spec-filters').replaceChildren();
  for(const filter of filterCache.get(category)||[]){
    const label=node('label',filter.label,'filter-pill'),select=node('select');
    select.setAttribute('aria-label','กรอง'+filter.label);select.add(new Option('ทั้งหมด',''));
    for(const value of filter.values)select.add(new Option(value,value));
    select.value=specKey===filter.key?specValue:'';
    select.onchange=()=>{specKey=select.value?filter.key:null;specValue=select.value||null;go(modelRoute());};
    label.append(select);$('spec-filters').append(label);
  }
}
function renderBrands(){
  const brands=brandCache.get($('category').value)||[], query=$('brand-search').value.trim().toLocaleLowerCase();
  const matches=brands.filter(b=>b.name.toLocaleLowerCase().includes(query)).sort((a,b)=>b.count-a.count||a.name.localeCompare(b.name));
  $('brand-grid').replaceChildren();
  for(const b of [{key:null,name:'ทุกแบรนด์',count:brands.reduce((sum,b)=>sum+b.count,0)},...matches]){
    const card=node('button',undefined,'browse-card');card.append(node('strong',b.name),node('small',b.count.toLocaleString()+' รุ่น'));
    card.onclick=()=>{brand=b.key;mode='recommend';$('search').value='';$('strict').checked=false;$('stock').checked=false;$('workload').value='';go(modelRoute());};$('brand-grid').append(card);
  }
  if(!matches.length)$('brand-grid').append(node('p','ไม่พบแบรนด์นี้ ลองเปลี่ยนคำค้นหรือเลือกทุกแบรนด์','hint'));
}
async function showRoute() {
  const route=new URL((location.hash.slice(1)||'/models/cpu'),location.origin), bits=route.pathname.split('/').filter(Boolean);
  step=bits[0]||'categories';const category=bits[1];
  if(!['categories','brands','models'].includes(step)||(step!=='categories'&&!categories.includes(category))){go('/categories');return;}
  if(category && category!==$('category').value){$('category').value=category;updateWorkloads();}
  $('catalog-heading').textContent=categoryTitles[category]||'เลือกอุปกรณ์';
  renderCategoryNav();
  $('browse-categories').hidden=step!=='categories';$('browse-brands').hidden=step!=='brands';$('browse-models').hidden=step!=='models';$('count').textContent='';
  $('breadcrumbs').replaceChildren(crumb('1 หมวดอุปกรณ์','/categories'));
  if(step==='categories') return;
  $('breadcrumbs').append(node('span','›'),crumb('2 '+labels[category],'/brands/'+category));
  let brands=brandCache.get(category);if(!brands){brands=(await api('/v1/brands?'+new URLSearchParams({category}))).brands;brandCache.set(category,brands);}
  if(!filterCache.has(category))filterCache.set(category,(await api('/v1/filters?'+new URLSearchParams({category}))).filters);
  if(step==='brands'){
    $('brand-heading').textContent='2. เลือกแบรนด์ '+labels[category];$('brand-grid').replaceChildren();
    $('brand-search').value='';renderBrands();
    return;
  }
  brand=route.searchParams.get('brand');const selectedBrand=brands.find(b=>b.key===brand);
  if(brand&&!selectedBrand){go('/brands/'+category);return;}
  $('breadcrumbs').append(node('span','›'),node('strong','3 '+(selectedBrand?.name||'ทุกแบรนด์')));
  $('model-heading').textContent=labels[category]+' / '+(selectedBrand?.name||'ทุกแบรนด์');
  $('brand-select').replaceChildren(new Option('ทุกแบรนด์',''));for(const b of brands)$('brand-select').add(new Option(b.name+' ('+b.count+')',b.key));$('brand-select').value=brand||'';
  const wantedWorkload=route.searchParams.get('workload')||'';
  $('workload').value=workloads.some(w=>w.kind===category&&w.workload_id===wantedWorkload)?wantedWorkload:'';
  $('strict').checked=route.searchParams.get('strict')==='1';$('stock').checked=route.searchParams.get('stock')==='1';
  $('search').value=(route.searchParams.get('q')||'').slice(0,200);
  // Existing bookmarked mode=catalog URLs should also get automatic filtering.
  // Showing incompatible products now requires this explicit testing override.
  mode=route.searchParams.get('show_all')==='1'?'catalog':'recommend';
  sorting=['name_asc','name_desc','price_asc','price_desc'].includes(route.searchParams.get('sort'))?route.searchParams.get('sort'):'default';
  if(!offersAvailable&&sorting.startsWith('price_'))sorting='default';$('sort').value=sorting;
  specKey=route.searchParams.get('filter_key');specValue=route.searchParams.get('filter_value');
  if(!(filterCache.get(category)||[]).some(f=>f.key===specKey&&f.values.includes(specValue))){specKey=null;specValue=null;}
  renderSpecFilters(category);
  const page=Number(route.searchParams.get('page')||1);offset=(Number.isSafeInteger(page)&&page>0?page-1:0)*size;
  if(!Number.isSafeInteger(offset)) offset=0;
  browseMemory.set(category,modelRoute(Math.floor(offset/size)+1));
  await load();
}
function payload() {
  const p = {selected_ids:selected.map(x=>x.part_id),purpose:$('purpose').value||'gaming'};
  if($('budget').value) { const budget=Number($('budget').value); if(!Number.isFinite(budget)||budget<=0) throw new Error('กรุณาระบุงบมากกว่า 0'); p.budget_thb=budget; }
  const board=selected.find(x=>x.category==='motherboard');
  if(board && $('bios').value.trim()) p.installed_bios = {[board.part_id]:$('bios').value.trim()};
  return p;
}
function renderSelected() {
  $('selection-count').textContent=selected.length+' ชิ้น';
  $('selected').replaceChildren();
  if(!selected.length) $('selected').append(node('p','ยังไม่ได้เลือกอุปกรณ์ เริ่มจากหมวดใดก็ได้','hint'));
  for(const p of selected) {
    const row=node('div',undefined,'selected-part part-top'), title=node('div'); title.append(node('small',labels[p.category]),node('div',p.name));
    const actions=node('div',undefined,'build-actions');
    const edit=node('button',['ram','ssd','hdd'].includes(p.category)?'เลือกเพิ่ม':'เปลี่ยน');edit.onclick=()=>openCategory(p.category);
    const remove=node('button','นำออก'); remove.onclick=()=>task(async()=>{snapshot();selected=selected.filter(x=>x.part_id!==p.part_id); if(p.category==='motherboard') $('bios').value=''; renderSelected(); await evaluate(); await load();saveDraft();announce('นำ '+p.name+' ออกจากชุดแล้ว');});
    actions.append(edit,remove);row.append(title,actions); $('selected').append(row);
  }
  const chosen=new Set(selected.map(p=>p.category)), coreCount=coreCategories.filter(c=>chosen.has(c)).length;
  $('build-progress').textContent=`หมวดหลัก ${coreCount}/${coreCategories.length} · รวม ${selected.length} รายการ`+(persistenceAvailable?' · จำชุดไว้เมื่อรีเฟรช':'');
  $('next-category').replaceChildren();const next=buildOrder.find(c=>categories.includes(c)&&!chosen.has(c));
  if(next){const button=node('button','เลือก '+labels[next]+' ต่อ →','primary');button.onclick=()=>openCategory(next);$('next-category').append(button);}
  renderCategoryNav();
}
// Performance colour: green/yellow/red rank within a comparable Blender group; red also marks a bottleneck.
const perfNames={high:'ประสิทธิภาพสูง',mid:'ประสิทธิภาพพอใช้',low:'ประสิทธิภาพต่ำ'};
const purposeNames={gaming:'เล่นเกม',editing:'ตัดต่อวิดีโอ',render:'เรนเดอร์ 3D',general:'ใช้งานทั่วไป'};
const purposeBasis={gaming:'คะแนนเกม 0–100 (≥ 80 เขียว, 60–79 เหลือง, < 60 แดง) จากผลรีวิวที่ BottleneckPC รวบรวม รุ่นที่ไม่มีข้อมูลใช้ ML ประมาณจากสเปก ไม่ใช่ FPS ที่วัดจริง',editing:'CPU หลายคอร์ (คะแนน Blender หรือสเปก) และการ์ดจอจากสเปก ไม่ใช่ผลทดสอบโปรแกรมตัดต่อ',render:'คะแนนเรนเดอร์ Blender (วัดจริงหรือ ML ประมาณ)',general:'ดูจำนวนเธรดของ CPU งานทั่วไปไม่ต้องใช้การ์ดจอแรง'};
function perfChip(tier,bottleneck,partId){
  if(bottleneck){const other=bottleneck.category==='cpu'?'การ์ดจอ':'CPU';
    // partId given = product card: say whether this part is the weak side or would be held back.
    const warn=node('span',partId&&bottleneck.part_id!==partId?'ไม่แนะนำ: '+labels[bottleneck.category]+' ที่เลือกจะเป็นคอขวด':'คอขวด: อ่อนกว่า '+other+' มาก','perf perf-low');
    warn.title=(tier?perfNames[tier.level]+(tier.score!=null?` (คะแนน ${Math.round(tier.score)}/100)`:'')+' · ':'')+'CPU กับการ์ดจออยู่คนละระดับ (ฝั่งหนึ่งสูง อีกฝั่งต่ำ)';
    return warn;}
  if(!tier)return null;
  const chip=node('span',perfNames[tier.level],'perf perf-'+tier.level);
  const rank=tier.relative_to_best!=null?`${Math.round(tier.relative_to_best*100)}% ของตัวที่แรงที่สุด · `:tier.percentile==null?'':`อันดับ ${Math.round(tier.percentile*100)}% จาก ${tier.group_size} รุ่น · `;
  const src={spec:'ประมาณจากสเปก',measured:'วัดจริง',bottleneckpc:'คะแนนจาก BottleneckPC',predicted:'ML ประมาณจากสเปก'}[tier.source]||'ML ประมาณ';
  if(tier.score!=null){chip.title=`${purposeNames[tier.purpose]||''}: คะแนนเกม ${Math.round(tier.score)}/100 · ${src}${tier.typical_error?` (คลาดเคลื่อนเฉลี่ย ±${tier.typical_error})`:''}`;return chip;}
  chip.title=`${purposeNames[tier.purpose]||''}: ${rank}${src}${tier.adjustment?' · ลดระดับ: '+tier.adjustment:''}`;
  return chip;
}
function renderPerformance(perf){
  if(!perf||!Object.keys(perf.tiers||{}).length)return null;
  const box=node('div',undefined,'perf-summary');box.append(node('h4','ประสิทธิภาพสำหรับ'+(purposeNames[perf.purpose]||'')));
  for(const [cat,t] of Object.entries(perf.tiers)){const line=node('p');line.append(node('span',labels[cat]+': '));const chip=perfChip(t,perf.bottleneck?.category===cat?perf.bottleneck:null)||node('span','ยังไม่มีคะแนน','hint');line.append(chip);if(t?.score!=null)line.append(node('span',` ${Math.round(t.score)}/100`+(t.source==='predicted'?' (ML ประมาณ)':''),'hint'));box.append(line);}
  if(perf.bottleneck)box.append(node('p',`${labels[perf.bottleneck.category]} อยู่ระดับต่ำ ขณะที่อีกฝั่งอยู่ระดับสูง อาจเป็นคอขวด ควรเลือกให้ระดับใกล้เคียงกัน`,'hint'));
  box.append(node('small',(perf.purpose==='gaming'?'':'สีเทียบกับทุกรุ่นในหมวดเดียวกัน · การ์ด NVIDIA และ AMD เทียบแยกกัน · ')+(purposeBasis[perf.purpose]||'')));
  if(perf.attribution){const a=node('a','Data from '+perf.attribution.name);a.href=perf.attribution.url;a.target='_blank';a.rel='noopener';const line=node('small');line.append(node('span',' · '),a,node('span',' ('+perf.attribution.license.split(' - ')[0]+')'));box.append(line);}
  return box;
}
function renderEvaluation(data) {
  $('result').hidden=selected.length===0;
  const s=data.selection, b=data.budget, box=node('div',undefined,'summary');
  $('build-total').textContent=!offersAvailable?'ยังไม่มีราคาจริง':b.missing_price_part_ids.length?'รอราคาครบทุกรายการ':'฿'+b.known_total_thb.toLocaleString('th-TH');
  const displayChecks=groupChecks(s.assessment?.applicable_checks||s.checks),counts={pass:0,fail:0,unknown:0,advisory:0}; for(const c of displayChecks) counts[c.status]++;
  $('build-status').replaceChildren();if(selected.length){$('build-status').append(badge(s.status==='unknown'&&!(counts.unknown+counts.advisory)?'pass':s.status),node('p',`${counts.fail} จุดที่ต้องแก้ · ${counts.unknown+counts.advisory} หมายเหตุ`,'hint'));}
  $('result-count').textContent=selected.length+' ชิ้นที่เลือก';
  const headline=!selected.length?'เริ่มด้วยปุ่มตัวอย่างด้านบน':s.status==='fail'?'พบข้อขัดแย้งที่ต้องตรวจสอบก่อนจัดชุด':s.missing_categories.length?'ชิ้นที่เลือกเข้ากันได้ เลือกหมวดที่เหลือต่อได้เลย':s.status==='unknown'?'เข้ากันได้ตามข้อมูลที่มี มีหมายเหตุบางข้อให้ตรวจ':'เข้ากันได้ทั้งชุด';
  box.append(node('h3',headline,'result-headline '+(selected.length?s.status:'')));
  const stats=node('div',undefined,'result-stats'); for(const [key,title,n] of [['fail','จุดที่ต้องแก้',counts.fail],['unknown','หมายเหตุ',counts.unknown+counts.advisory],['pass','เงื่อนไขที่ผ่าน',counts.pass]]) stats.append(node('div',n+' '+title,key)); box.append(stats);
  box.append(node('small','ชิ้นที่ใช้ร่วมกันไม่ได้จะถูกซ่อนจากรายการให้อัตโนมัติ · หมายเหตุคือข้อที่ข้อมูลสเปกยังไม่ครบหรือควรตรวจตอนประกอบ ไม่ได้แปลว่าใช้ไม่ได้'));
  box.append(node('p','ค่าที่เปรียบเทียบอ่านจากสเปกในฐานข้อมูล หากสเปกไม่ตรงคู่มือผู้ผลิตต้องทบทวนข้อมูลก่อนตัดสิน ไม่ใช่ผลทดสอบประกอบเครื่องจริง','hint'));
  box.append(node('p',!selected.length?'กดตัวอย่างเพื่อดูทั้งกรณี socket ตรงกัน และกรณีที่มีปัญหา':counts.fail?'ทำต่อ: เปลี่ยนอุปกรณ์ตามรายการสีแดงด้านล่าง แล้วระบบจะตรวจใหม่ให้ทันที':counts.unknown+counts.advisory?'ทำต่อ: เลือกอุปกรณ์ที่ยังขาด และอ่านหมายเหตุก่อนประกอบ':'ทำต่อ: เลือกอุปกรณ์ที่ขาด หรืออ่านรายละเอียดการตรวจ'));
  const missing=s.assessment?.missing_categories||s.missing_categories;
  box.append(node('p',missing.length?'หมวดหลักที่ยังขาด: '+missing.map(c=>c==='storage'?'SSD หรือ HDD':labels[c]).join(', '):'เลือกครบหมวดหลักแล้ว'));
  if(s.assessment?.deferred_checks.length)box.append(node('p','รอเลือกชุดครบก่อนตรวจ: '+s.assessment.deferred_checks.map(c=>topicNames[c.code]||c.code).join(', ')+' — ยังไม่นับเป็นผ่านหรือข้อมูลสเปกขาด','hint'));
  if(offersAvailable){
    box.append(node('p',b.missing_price_part_ids.length?'งบประมาณ: ยังประเมินไม่ได้ เพราะไม่มีราคาครบทุกรายการ':'ราคารวมเฉพาะที่ทราบ: ฿'+b.known_total_thb.toLocaleString('th-TH')));
    box.append(node('small',b.status==='over_budget'?'เกินงบที่กำหนด':b.status==='within_selected_budget'?'รายการที่เลือกอยู่ในงบ ยังไม่รวมหมวดที่ขาด':b.missing_price_part_ids.length?'ขาดราคา '+b.missing_price_part_ids.length+' รายการ — ยังยืนยันงบไม่ได้':'กรอกงบเพื่อเปรียบเทียบราคา'));
  }
  const perfBox=renderPerformance(data.performance);if(perfBox)box.append(perfBox);
  $('summary').replaceChildren(box); $('checks').replaceChildren();
  const names=new Map(selected.map(p=>[p.part_id,p.name]));
  const severity={fail:0,unknown:1,advisory:2,pass:3};
  const passed=node('details'); passed.append(node('summary','เงื่อนไขที่ผ่านแล้ว ('+counts.pass+')'));
  const unknown=node('details');unknown.open=!counts.fail;unknown.append(node('summary','ข้อมูลที่ต้องตรวจเพิ่ม ('+counts.unknown+' เรื่อง) — ไม่ใช่ข้อสรุปว่าใช้ไม่ได้'));
  const advisory=node('details');advisory.append(node('summary','ข้อควรตรวจตอนประกอบ ('+counts.advisory+' เรื่อง) — ไม่นับในผลรวม'));
  if(counts.fail)$('checks').append(node('h3','แก้จุดเหล่านี้ก่อน'));
  for(const c of [...displayChecks].sort((a,b)=>severity[a.status]-severity[b.status])) {
    const row=checkCard(c,names,true);if(c.status==='pass') passed.append(row);else if(c.status==='unknown')unknown.append(row);else if(c.status==='advisory')advisory.append(row);else $('checks').append(row);
  }
  if(counts.unknown)$('checks').append(unknown);
  if(counts.advisory)$('checks').append(advisory);
  if(counts.pass) $('checks').append(passed);
  $('raw').textContent=JSON.stringify(data,null,2);
}
async function evaluate() { renderEvaluation(await api('/v1/evaluate',payload())); }
function updateWorkloads() {
  $('workload').replaceChildren(new Option('ไม่ใช้คะแนน / เรียงตามรหัสสินค้า',''));
  for(const w of workloads.filter(w=>w.kind===$('category').value)) $('workload').add(new Option(`${w.scene} · ${w.backend} · ${w.os || 'ไม่ระบุ OS'} · Blender ${w.version || ''}`,w.workload_id));
}
async function choose(p) {
  if(selected.some(x=>x.part_id===p.part_id)) return;
  const replacing=!['ram','ssd','hdd'].includes(p.category)&&selected.some(x=>x.category===p.category);
  if(selected.length>=20&&!replacing) throw new Error('เลือกได้สูงสุด 20 รายการ');
  snapshot();
  if(!['ram','ssd','hdd'].includes(p.category)) selected=selected.filter(x=>x.category!==p.category);
  if(p.category==='motherboard') $('bios').value='';
  selected.push({part_id:p.part_id,name:p.name,category:p.category}); renderSelected(); await evaluate(); await load();saveDraft();announce((replacing?'เปลี่ยนเป็น ':'เพิ่ม ')+p.name+' แล้ว เลือกหมวดต่อได้จากแถบด้านบน');
}
async function load() {
  if(step!=='models') return;
  const category=$('category').value; let rows,hasBuildConflict=false;
  const filterRequest=mode==='recommend'&&(selected.length>0||$('workload').value||$('strict').checked||$('stock').checked);
  if(filterRequest) {
    const p={...payload(),category,q:$('search').value,offset,limit:size,include_unknown:!$('strict').checked,in_stock_only:$('stock').checked,sort:sorting};if(brand)p.brand=brand;
    if(specKey&&specValue){p.filter_key=specKey;p.filter_value=specValue;}
    if($('workload').value) p.workload_id=$('workload').value;
    const data=await api('/v1/recommend',p); rows=data.candidates; total=data.candidate_count;hasBuildConflict=data.selection.status==='fail';renderEvaluation(data);
  } else {
    const params=new URLSearchParams({category,offset,limit:size,q:$('search').value});if(brand)params.set('brand',brand);
    params.set('sort',sorting);params.set('purpose',$('purpose').value||'gaming');if(specKey&&specValue){params.set('filter_key',specKey);params.set('filter_value',specValue);}
    const data=await api('/v1/parts?'+params); rows=data.parts; total=data.total;
  }
  if((total && offset>=total)||(!total&&offset)){go(modelRoute(total?Math.ceil(total/size):1));return;}
  $('listing-description').textContent=mode==='catalog'?'ปิดการกรองเพื่อทดสอบ: รายการนี้รวมสินค้าที่ใช้ร่วมกับชุดปัจจุบันไม่ได้ด้วย':selected.length?'กรองอัตโนมัติแล้ว: ซ่อนรายการที่พบข้อขัดแย้งกับชุดที่เลือก · รายการที่ข้อมูลไม่พอยังแสดงว่ายืนยันไม่ได้':'เลือกอุปกรณ์ชิ้นแรก แล้วระบบจะกรองตัวที่ใช้ร่วมกันไม่ได้ออกจากหมวดอื่นให้โดยอัตโนมัติ';
  $('listing-description').className=mode==='catalog'?'hint unfiltered-warning':'hint';
  $('catalog').setAttribute('aria-pressed',String(mode==='catalog'));$('recommend').setAttribute('aria-pressed',String(mode==='recommend'));
  $('page-select').replaceChildren();for(let p=1;p<=Math.max(1,Math.ceil(total/size));p++) $('page-select').add(new Option(String(p),String(p)));$('page-select').value=String(Math.floor(offset/size)+1);
  $('count').textContent=total.toLocaleString()+' ตัวเลือก'; $('page').textContent=total?`${offset+1}–${Math.min(offset+size,total)} / ${total}`:'0 รายการ'; $('parts').replaceChildren();
  if(!rows.length){const empty=node('div',undefined,'empty-state');empty.append(node('b',hasBuildConflict?'ชุดปัจจุบันมีข้อขัดแย้งที่ต้องแก้ก่อน':'ไม่พบสินค้าที่ตรงเงื่อนไขนี้'),node('p',hasBuildConflict?'ตรวจรายการสีแดงในผลตรวจ แล้วเปลี่ยนหรือนำชิ้นที่ขัดแย้งออก การเพิ่มชิ้นส่วนในหมวดอื่นอาจยังแก้ปัญหาเดิมไม่ได้':$('stock').checked?'ยังไม่มีข้อมูลสต็อกสำหรับตัวกรองนี้ ลองปิด “เฉพาะสินค้าที่มีสต็อกจริง”':'ลองล้างคำค้น เปลี่ยนแบรนด์ หรือปิดตัวเลือกที่ซ่อนรายการซึ่งยังยืนยันไม่ได้'));const reset=node('button',hasBuildConflict?'ดูจุดที่ต้องแก้':'ล้างตัวกรองและดูทุกแบรนด์');reset.onclick=hasBuildConflict?showResults:resetFilters;empty.append(reset);$('parts').append(empty);}
  for(const p of rows) {
    const row=node('article',undefined,'part'),visual=node('div',undefined,'product-visual'),picture=node('img');picture.src='/assets/'+p.category+'.svg';picture.alt='ภาพประกอบหมวด '+labels[p.category];
    visual.append(picture,node('span','ภาพประกอบหมวด','illustration-label'));
    row.append(visual,node('p',p.brand||'ไม่ระบุแบรนด์','part-brand'),node('b',p.name,'part-title'));
    row.append(node('small',p.review_status==='manufacturer_fields_reviewed'?'มีหลักฐานผู้ผลิตเฉพาะบางสเปก':'สเปกจาก catalog · ยังไม่ได้ตรวจยืนยันผู้ผลิต'));
    if(p.release_year)row.append(node('small','ปีเปิดตัวตาม catalog: '+p.release_year));
    // Listed candidates already passed the compatibility filter; colour is left for performance tiers.
    if(p.status)row.append(node('span',p.status==='fail'?statuses.fail:'เข้ากันได้','badge compat '+(p.status==='fail'?'fail':'ok')));
    const chip=perfChip(p.performance_tier,p.bottleneck,p.part_id);if(chip)row.append(chip);
    const facts=node('dl',undefined,'product-specs');
    for(const spec of (p.specs||[]).slice(0,3)){const pair=node('div',undefined,'spec-row');pair.append(node('dt',spec.label),node('dd',valueText(spec.value)));facts.append(pair);}row.append(facts);
    const bottom=node('div',undefined,'card-bottom'),isSelected=selected.some(x=>x.part_id===p.part_id),add=node('button',isSelected?'✓':'+','add-part');
    add.setAttribute('aria-label',(isSelected?'อยู่ในชุดแล้ว: ':'เพิ่มลงในชุด: ')+p.name);add.title=isSelected?'อยู่ในชุดแล้ว':'เพิ่มลงในชุด';if(isSelected)add.dataset.selected='true';
    add.onclick=()=>task(()=>choose(p));bottom.append(node('span',p.offer?'฿'+p.offer.price_thb.toLocaleString('th-TH'):'ยังไม่มีราคาจริง','price'+(p.offer?'':' missing')),add);row.append(bottom);
    if(p.evaluable_rules?.length){const details=node('details');details.append(node('summary','ตรวจอะไรได้บ้าง'),node('p',p.evaluable_rules.map(code=>topicNames[code]||code).join(' · ')));if(p.pending_rules?.length)details.append(node('p','ยังยืนยันไม่ได้: '+p.pending_rules.map(code=>topicNames[code]||code).join(' · ')));row.append(details);}
    if(p.score_detail&&p.score_detail.score!=null) {const d=p.score_detail; row.append(node('small',d.score==null?'ไม่มีคะแนนที่เทียบได้':`${d.source==='measured'?'วัดจริง':'ML ทำนาย'}: ${d.score.toFixed(2)} ${d.unit}`));}
    if(p.checks?.length) {const details=node('details'), summary=node('summary','ดูผลตรวจเมื่อนำตัวนี้ใส่ในชุด'); details.append(summary);const names=new Map([...selected,p].map(item=>[item.part_id,item.name]));for(const c of groupChecks(p.checks))details.append(checkCard(c,names));row.append(details);}
    $('parts').append(row);
  }
}
function resetFilters(){brand=null;specKey=null;specValue=null;sorting='default';mode='recommend';$('search').value='';$('strict').checked=false;$('stock').checked=false;$('workload').value='';go(modelRoute());}
$('sort').onchange=()=>{sorting=$('sort').value;go(modelRoute());};
function showResults(){if(selected.length)$('result').scrollIntoView({behavior:'smooth',block:'start'});else announce('เลือกอุปกรณ์จากรายการก่อน แล้วระบบจะตรวจชุดให้ทันที');}
for(const id of ['jump-result','sidebar-result'])$(id).onclick=showResults;
$('search-form').onsubmit=e=>{e.preventDefault();go(modelRoute());};
$('brand-select').onchange=()=>{brand=$('brand-select').value||null;go(modelRoute());};
$('brand-search').oninput=renderBrands;
$('reset-filters').onclick=resetFilters;
$('catalog').onclick=()=>{mode='catalog';go(modelRoute());};
$('back-categories').onclick=()=>go('/categories');
$('back-brands').onclick=()=>go('/brands/'+$('category').value);
$('recommend').onclick=()=>{mode='recommend';go(modelRoute());};
for(const id of ['workload','strict','stock']) $(id).onchange=()=>{mode='recommend';go(modelRoute());};
$('previous').onclick=()=>{go(modelRoute(Math.max(1,Math.floor(offset/size))));$('shop').scrollIntoView({behavior:'smooth',block:'start'});};
$('next').onclick=()=>{go(modelRoute(Math.floor(offset/size)+2));$('shop').scrollIntoView({behavior:'smooth',block:'start'});};
$('page-select').onchange=()=>{go(modelRoute(Number($('page-select').value)));$('shop').scrollIntoView({behavior:'smooth',block:'start'});};
window.addEventListener('hashchange',()=>task(showRoute));
$('evaluate').onclick=()=>task(async()=>{await evaluate();saveDraft();if(mode==='recommend') await load();if(selected.length)$('result').scrollIntoView({behavior:'smooth',block:'start'});else announce('เลือกอุปกรณ์อย่างน้อยหนึ่งรายการก่อนดูผลตรวจ');});
$('clear').onclick=()=>task(async()=>{snapshot();selected=[];$('bios').value='';renderSelected();await evaluate();await load();saveDraft();announce('ล้างชุดแล้ว กดเลิกทำเพื่อเรียกชุดเดิมกลับมาได้');});
$('undo').onclick=()=>task(async()=>{if(!lastChange)return;selected=lastChange.selected;$('bios').value=lastChange.bios;lastChange=null;renderSelected();await evaluate();await load();saveDraft();announce('เรียกชุดก่อนหน้ากลับมาแล้ว');});
$('dismiss-notice').onclick=()=>{$('notice').hidden=true;};
$('notice-result').onclick=()=>{if(selected.length)$('result').scrollIntoView({behavior:'smooth',block:'start'});};
for(const id of ['budget','bios','purpose'])$(id).onchange=()=>task(async()=>{await evaluate();saveDraft();await load();});
$('validation').onclick=()=>task(async()=>{
  const report=await api('/v1/validation'), s=report.summary, target=$('validation-results');
  target.replaceChildren(node('h3',`ตรงกับเอกสาร ${s.correct} / ${s.labelled_constraints} ข้อ`));
  target.append(node('p','ผลชุดนำร่องนี้ใช้ catalog เดิมก่อนคัดรายการ จึงไม่ใช่คะแนนความถูกต้องของสินค้าชุดใช้งานปัจจุบัน','hint'));
  target.append(node('p',`บอกผ่านผิด ${s.false_accept} ข้อ · บอกไม่ผ่านผิด ${s.false_reject} ข้อ · ยังยืนยันไม่ได้ ${s.unknown_on_labelled} ข้อ · ไม่มีผลตรวจ/ผิดพลาด ${s.missing_or_error} ข้อ`));
  target.append(node('p',`ตอบว่ายังยืนยันไม่ได้เมื่อข้อมูลไม่พอ ${s.abstention_policy_correct} / ${s.abstention_policy_cases} กรณี (นับแยกจากความถูกต้อง)`));
  target.append(node('p','เป็นชุดนำร่องขนาดเล็กที่เลือกเอง ตรวจทีละเงื่อนไขจากเอกสาร ไม่ใช่ผลประกอบจริง ไม่ใช่การประเมินจากบุคคลภายนอก และใช้บางรุ่น/แหล่งข้อมูลเดียวกับตอนพัฒนาระบบ จึงยังใช้ยืนยันความถูกต้องทั้งระบบไม่ได้','hint'));
  target.append(node('small','วันที่ตรวจแหล่งอ้างอิง '+report.reviewed_on+' · ผลบันทึกเมื่อ '+new Date(report.generated_at).toLocaleString('th-TH')));
  for(const row of report.cases){const item=node('div',undefined,'check');item.append(node('b',row.title),node('p',`เอกสาร: ${statuses[row.expected]} · ระบบ: ${statuses[row.observed]||row.observed} · ${row.agrees?'ตรงกัน':'ต้องทบทวน'}`));for(const key of row.sources){const link=node('a',key);link.href=report.sources[key].url;link.target='_blank';link.rel='noopener noreferrer';item.append(link,document.createTextNode(' '));}target.append(item);}
  for(const a of report.catalog_audit.filter(a=>!a.agrees)) target.append(node('p',`ข้อมูลต้องทบทวน: ${a.part}.${a.field} ใน catalog = ${a.catalog_value} แต่เอกสารปัจจุบัน = ${a.reference_value} ต้องตรวจ revision/เงื่อนไขติดตั้งก่อนแก้ข้อมูล`,'hint'));
});
async function showCoverage(category,offset=0){
  const report=await api('/v1/catalog-coverage?'+new URLSearchParams({category,offset,limit:50})),target=$('coverage-results');
  target.replaceChildren(node('h3',`มีผลประเมินพื้นฐาน ${report.evaluable_count.toLocaleString()} รายการ · ยังมีเงื่อนไขที่ต้องตรวจเพิ่ม`));
  target.append(node('p','ตรวจรายสินค้าโดยจับคู่กับสินค้าตัวแทนจริง ไม่ได้ทดสอบทุกคู่หรือรับรองเครื่องทั้งชุด สเปกจาก catalog และหลักฐานผู้ผลิตแยกสถานะกัน','hint'));
  target.append(node('p',`แสดงหมวด ${labels[category]} · ${offset+1}–${Math.min(offset+report.parts.length,report.total_parts)} / ${report.total_parts.toLocaleString()} รายการ`));
  for(const p of report.parts){const row=node('div',undefined,'check');row.append(node('b',p.name),node('p','ประเมินได้: '+p.evaluated_rules.map(code=>topicNames[code]||code).join(' · ')));if(p.issues.length)row.append(node('p','ยังยืนยันไม่ได้: '+[...new Set(p.issues.map(c=>topicNames[c.code]||c.code))].join(' · '),'hint'));target.append(row);}
  for(const [title,next] of [['ก่อนหน้า',offset-50],['ถัดไป',offset+50]]){const button=node('button',title);button.disabled=next<0||next>=report.total_parts;button.dataset.coverageDisabled=String(button.disabled);button.onclick=()=>task(()=>showCoverage(category,next));target.append(button);}
}
$('coverage').onclick=()=>task(()=>showCoverage($('category').value));
$('main-audit').onclick=()=>task(async()=>{
  const report=await api('/v1/main-audit'),target=$('main-audit-results'),d=report.manufacturer_diagnostic;
  target.replaceChildren(node('h3',`เรียกประเมินสำเร็จ ${report.http_evaluated.toLocaleString()} / ${report.catalogue_count.toLocaleString()} รายการ`));
  if(report.stale)target.append(node('p','รายงานไม่ตรงกับข้อมูลหรือกฎปัจจุบัน ต้องประเมินใหม่ก่อนใช้อ้างอิง','unfiltered-warning'));
  target.append(node('p',`API error ${report.http_errors} · ตรวจตัวกรอง ${report.filter_scenarios} สถานการณ์ · ตัวที่พบข้อขัดแย้งหลุดมา ${report.filter_fail_leaks}`));
  target.append(node('p',`ตรวจ ${report.catalog_constraint_count.toLocaleString()} เงื่อนไขจากข้อมูล catalog พบคำตอบไม่ตรงกับเฉลยคำนวณ ${report.catalog_disagreements} ข้อ — วัดความสอดคล้องของโปรแกรม ไม่ได้รับรองสเปกต้นทาง`));
  target.append(node('p',`เทียบเอกสารผู้ผลิตเฉพาะ ${d.part_count} สินค้า: ตรง ${d.correct}/${d.labelled_constraints} เงื่อนไข · ยังยืนยันความแม่นยำของสินค้าทั้งหมดเป็นเปอร์เซ็นต์ไม่ได้`));
  target.append(node('p',`${report.partial_core_probes.toLocaleString()} รายการยังมีบางกฎพื้นฐานที่ตอบไม่ได้ BIOS/QVL กำลังไฟ ความร้อน สายไฟ และตำแหน่งติดตั้งยังต้องตรวจตามชุดจริง`,'hint'));
  target.append(node('small','ผลบันทึกเมื่อ '+new Date(report.generated_at).toLocaleString('th-TH')));
});
task(async()=>{
  const [health,categoryData,ws,examples]=await Promise.all([api('/health'),api('/v1/categories'),api('/v1/workloads'),api('/examples.json')]);
  $('health').textContent=(health.year_range?'ชุดหลักปี '+health.year_range.join('–'):'เชื่อมต่อฐานข้อมูลแล้ว')+' · '+health.catalog_count.toLocaleString()+' รายการ';
  offersAvailable=health.offers_count!==0;
  if(!offersAvailable){for(const option of $('sort').children)if(option.value.startsWith('price_')){option.disabled=true;option.textContent+=' (ยังไม่มีราคา)';}}
  $('catalog-scope').textContent=`ชุดหลัก${health.year_range?'ปี '+health.year_range.join('–'):''} ${health.catalog_count.toLocaleString()} รายการ · แยกเก็บรายการอื่น ${health.excluded_count?.toLocaleString()||0} รายการ โดยไม่ได้ลบข้อมูล รุ่นที่ไม่ทราบปีไม่ถูกเดาให้เข้าชุดหลัก ข้อมูล compatibility ที่ขาดยังแสดงว่ายืนยันไม่ได้`;
  if(!offersAvailable){$('budget').disabled=true;$('budget').value='';$('budget').placeholder='ยังไม่มีข้อมูลราคาจริง';$('stock').disabled=true;$('stock').checked=false;}
  categories=Object.keys(labels).filter(c=>categoryData.categories.includes(c));
  for(const c of categories){
    $('category').add(new Option(labels[c],c));
    const card=node('button',undefined,'browse-card category-card');card.append(node('span',categorySymbols[c],'category-symbol'),node('strong',labels[c]),node('small',categoryHints[c]));card.onclick=()=>openCategory(c);$('category-grid').append(card);
  }
  for(const ex of examples){
    const button=node('button',ex.title);button.onclick=()=>task(async()=>{snapshot();selected=ex.parts.map(p=>({...p}));$('bios').value='';$('budget').value='';$('strict').checked=false;$('stock').checked=false;$('search').value='';mode='recommend';offset=0;$('example-note').textContent=ex.note;renderSelected();await evaluate();await load();saveDraft();announce('เปิดชุดตัวอย่างแล้ว · '+ex.note);$('result').scrollIntoView({behavior:'smooth',block:'start'});});$('examples').append(button);
  }
  $('category').value='cpu';workloads=ws.workloads;updateWorkloads();await restoreDraft();renderSelected();await evaluate();await showRoute();
});
