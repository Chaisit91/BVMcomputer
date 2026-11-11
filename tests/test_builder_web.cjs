// Navigation/state tests with a small DOM stub; does not replace browser visual QA.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const path = require('node:path');
class Element {
  constructor(tag='div') { this.tag=tag;this.children=[];this.value='';this.dataset={};this.hidden=false;this.checked=false; }
  append(...items) {this.children.push(...items);}
  replaceChildren(...items) {this.children=[...items];if(this.tag==='select')this.value='';}
  add(option) {this.children.push(option);if(!this.value)this.value=option.value;}
  scrollIntoView() {this.scrollCount=(this.scrollCount||0)+1;}
  setAttribute(name,value) {this[name]=value;}
}
const root=path.resolve(__dirname,'..');
const html=fs.readFileSync(path.join(root,'web/pc-builder/index.html'),'utf8');
const elements=new Map([...html.matchAll(/<(\w+)[^>]*\bid="([^"]+)"/g)].map(m=>[m[2],new Element(m[1])]));
const listeners={};const calls=[];
const products=Array.from({length:13},(_,i)=>({part_id:'cpu-'+i,name:'AMD Model '+i,category:'cpu',brand:'AMD',offer:null}));
const context=vm.createContext({console,URL,URLSearchParams,Map,Date,Number,Promise,
  localStorage:{values:new Map(),getItem(key){return this.values.get(key)||null;},setItem(key,value){this.values.set(key,value);}},
  location:{hash:'',origin:'http://localhost'},
  window:{addEventListener:(name,fn)=>listeners[name]=fn},
  document:{getElementById:id=>{assert(elements.has(id),'missing element '+id);return elements.get(id);},createElement:tag=>new Element(tag),createTextNode:text=>text,querySelectorAll:()=>[]},
  Option:class extends Element {constructor(text,value){super('option');this.textContent=text;this.value=value;}},
  fetch:async (url,options)=>{
    calls.push({url,options});const u=new URL(url,'http://localhost');let data;
    if(u.pathname==='/health') data={catalog_count:13};
    else if(u.pathname==='/v1/categories') data={categories:['cpu','gpu']};
    else if(u.pathname==='/v1/workloads') data={workloads:[]};
    else if(u.pathname==='/examples.json') data=[];
    else if(u.pathname==='/v1/brands') data={brands:[{key:'amd',name:'AMD',count:13},{key:'intel',name:'Intel',count:1}]};
    else if(u.pathname==='/v1/filters') data={filters:[{key:'socket',label:'Socket',values:['AM5','LGA1700']}]};
    else if(u.pathname==='/v1/main-audit') data={http_evaluated:2852,catalogue_count:2852,http_errors:0,filter_scenarios:135,filter_fail_leaks:0,catalog_constraint_count:2120418,catalog_disagreements:0,partial_core_probes:1063,stale:false,generated_at:'2026-11-09T07:00:00Z',manufacturer_diagnostic:{part_count:13,correct:25,labelled_constraints:25}};
    else if(u.pathname==='/v1/parts') {const start=Number(u.searchParams.get('offset'));data={total:13,parts:products.slice(start,start+12)};}
    else if(u.pathname==='/v1/recommend') {const body=JSON.parse(options.body);data={candidate_count:13,candidates:products.slice(body.offset,body.offset+body.limit).map(p=>({...p,status:'unknown',checks:[]})),selection:{status:'unknown',checks:[],missing_categories:['motherboard']},budget:{missing_price_part_ids:['cpu-0'],known_total_thb:0,status:'unknown'}};}
    else if(u.pathname==='/v1/evaluate') data={selection:{status:'unknown',checks:[],missing_categories:['motherboard']},budget:{missing_price_part_ids:['cpu-0'],known_total_thb:0,status:'unknown'}};
    else if(u.pathname==='/v1/resolve') {const ids=JSON.parse(options.body).selected_ids;data={parts:products.filter(p=>ids.includes(p.part_id)).map(({part_id,name,category})=>({part_id,name,category})),removed_ids:ids.filter(id=>!products.some(p=>p.part_id===id))};}
    else throw Error('Unexpected request '+url);
    return {ok:true,json:async()=>data};
  }
});
function state(code){return vm.runInContext(code,context);}
async function idle(){for(let i=0;i<100;i++){await new Promise(resolve=>setImmediate(resolve));if(!state('busy'))return;}throw Error('App did not finish');}
async function route(hash){context.location.hash=hash;listeners.hashchange();await idle();}
(async()=>{
  vm.runInContext(fs.readFileSync(path.join(root,'web/pc-builder/app.js'),'utf8'),context);
  await idle();assert.equal(state('step'),'models','open with products immediately');assert.equal(elements.get('parts').children.length,12);
  const coolerCheck={code:'cooler_socket',status:'fail',observed_values:[['LGA1150','LGA1200'],'AM5'],part_ids:['cooler','cpu']};
  const boardCheck={...coolerCheck,code:'cooler_board_socket',part_ids:['cooler','board']};
  const grouped=state('groupChecks('+JSON.stringify([coolerCheck,boardCheck])+')');
  assert.equal(grouped.length,1,'same cooler/socket conflict must be explained once');
  assert.equal(grouped[0].part_ids.length,3,'group retains all affected parts');
  assert(state('checkReason('+JSON.stringify(grouped[0])+')').includes('AM5'));
  assert(state('checkReason('+JSON.stringify(grouped[0])+')').includes('LGA1200'));
  const psuCheck={code:'psu_length',status:'fail',comparison:{required:200,available:175},part_ids:['psu','case']};
  assert(state('checkTitle('+JSON.stringify(psuCheck)+')').includes('ยาวเกิน'));
  assert(!state('checkTitle('+JSON.stringify(psuCheck)+')').includes('ใส่เคสได้'));
  assert(state('checkReason('+JSON.stringify(psuCheck)+')').includes('200 mm'));
  assert(state('checkReason('+JSON.stringify(psuCheck)+')').includes('175 mm'));
  assert(state('checkTitle({code:"psu_length",status:"unknown"})').includes('ยังตรวจยืนยันไม่ได้'));
  assert(state('checkTitle({code:"gpu_clearance",status:"advisory"})').includes('ตรวจตอนประกอบ'),'advisory is not shown as a pass');
  assert(state('checkTitle({code:"psu_power_budget",status:"pass",basis:"estimate"})').includes('ประมาณการ'),'estimated pass is labelled');
  const tier={level:'high',percentile:0.9,group_size:10,source:'measured',workload:{backend:'OPTIX'}};
  assert.equal(state('perfChip('+JSON.stringify(tier)+',null).textContent'),'ประสิทธิภาพสูง','performance tier is shown');
  assert(state('perfChip('+JSON.stringify(tier)+',{category:"cpu"}).textContent').includes('คอขวด'),'bottleneck overrides tier colour');
  assert.equal(state('perfChip(null,null)'),null,'unscored parts get no colour');
  assert.equal(state('groupChecks('+JSON.stringify([coolerCheck,{...boardCheck,status:'unknown'}])+').length'),2,'different verdicts must not be merged');
  await route('#/brands/cpu');assert.equal(elements.get('browse-models').hidden,true);assert.equal(elements.get('brand-grid').children.length,3);
  await route('#/models/cpu?brand=amd&page=1');assert.equal(elements.get('parts').children.length,12);assert.equal(state('brand'),'amd');
  await route('#/models/cpu?brand=amd&page=2');assert.equal(elements.get('parts').children.length,1);assert.equal(state('offset'),12);
  assert(calls.some(c=>c.url.includes('brand=amd')&&c.url.includes('offset=12')));
  await state('task(()=>choose({part_id:"cpu-0",name:"AMD Model 0",category:"cpu"}))');await idle();
  assert.equal(state('mode'),'recommend','compatibility filter is automatic after first selection');
  assert.equal(calls.at(-1).url,'/v1/recommend');
  assert.deepEqual(JSON.parse(calls.at(-1).options.body).selected_ids,['cpu-0']);
  assert.equal(JSON.parse(calls.at(-1).options.body).include_unknown,true,'unknown is retained without pretending it passed');
  assert.equal(elements.get('result').scrollCount||0,0,'adding must not jump away from shopping');
  assert.equal(elements.get('notice').hidden,false,'adding gives visible feedback');
  assert.equal(elements.get('category-nav').children.length,2,'category switching stays available on model page');
  state('openCategory("gpu")');assert.equal(context.location.hash,'#/models/gpu');listeners.hashchange();await idle();
  state('openCategory("cpu")');assert(context.location.hash.includes('page=2'),'returning to a category restores browsing page');listeners.hashchange();await idle();
  assert.equal(state('selected.length'),1);
  elements.get('brand-select').value='intel';elements.get('brand-select').onchange();listeners.hashchange();await idle();
  assert.equal(state('brand'),'intel','brand can change directly on model page');
  elements.get('reset-filters').onclick();listeners.hashchange();await idle();
  assert.equal(state('brand'),null);
  const lastRecommendation=JSON.parse(calls.filter(c=>c.url==='/v1/recommend').at(-1).options.body);
  assert.equal(Object.hasOwn(lastRecommendation,'brand'),false,'all-brands must omit filter, not send brand=null');
  await route('#/models/cpu?filter_key=socket&filter_value=AM5&sort=name_desc');
  assert.equal(state('specKey'),'socket');assert.equal(elements.get('sort').value,'name_desc');
  const filteredBody=JSON.parse(calls.filter(c=>c.url==='/v1/recommend').at(-1).options.body);
  assert.equal(filteredBody.filter_value,'AM5');assert.equal(filteredBody.sort,'name_desc');
  elements.get('reset-filters').onclick();listeners.hashchange();await idle();assert.equal(state('specKey'),null);
  elements.get('clear').onclick();await idle();assert.equal(state('selected.length'),0);
  elements.get('undo').onclick();await idle();assert.equal(state('selected.length'),1,'clear can be undone');
  state('selected=[]');await state('task(restoreDraft)');await idle();assert.equal(state('selected.length'),1,'saved build survives refresh');
  state('localStorage.setItem(draftKey,JSON.stringify({selected:[{part_id:"cpu-0",name:"old",category:"cpu"},{part_id:"removed",name:"old GPU",category:"gpu"}]}))');
  await state('task(restoreDraft)');await idle();assert.equal(state('selected.length'),1,'excluded item must not erase remaining saved build');
  assert.equal(state('selected[0].name'),'AMD Model 0','restored names come from server');
  await route('#/models/gpu?mode=catalog');assert.equal(state('mode'),'recommend','old catalog URLs also enable filtering');
  assert.equal(JSON.parse(calls.at(-1).options.body).category,'gpu','changing category filters against current build');
  elements.get('catalog').onclick();listeners.hashchange();await idle();assert.equal(state('mode'),'catalog','unfiltered browsing is an explicit test override');
  assert(context.location.hash.includes('show_all=1'));assert(calls.at(-1).url.startsWith('/v1/parts'));
  elements.get('recommend').onclick();listeners.hashchange();await idle();assert.equal(calls.at(-1).url,'/v1/recommend');
  await state('task(()=>choose({part_id:"gpu-selected",name:"GPU Selected",category:"gpu"}))');await idle();
  assert.deepEqual(JSON.parse(calls.at(-1).options.body).selected_ids,['cpu-0','gpu-selected']);
  elements.get('selected').children[0].children[1].children[1].onclick();await idle();
  assert.deepEqual(JSON.parse(calls.at(-1).options.body).selected_ids,['gpu-selected'],'removing a selected part reruns filtering with the remaining build');
  elements.get('clear').onclick();await idle();assert(calls.at(-1).url.startsWith('/v1/parts'),'clearing the build restores the full catalog');
  await route('#/brands/gpu');assert.equal(state('selected.length'),0,'changing category keeps the cleared build');
  await route('#/models/cpu?brand=amd&page=2');assert.equal(state('selected.length'),0,'back navigation does not resurrect removed parts');
  assert.equal(elements.get('error').hidden,true);
  elements.get('main-audit').onclick();await idle();
  assert.equal(elements.get('main-audit-results').children[0].textContent,'เรียกประเมินสำเร็จ 2,852 / 2,852 รายการ');
  assert(elements.get('main-audit-results').children.some(p=>p.textContent?.includes('ยังยืนยันความแม่นยำของสินค้าทั้งหมดเป็นเปอร์เซ็นต์ไม่ได้')),'report must distinguish documentary sample from population accuracy');
  state(`renderEvaluation({selection:{status:'unknown',checks:[],missing_categories:[],assessment:{applicable_checks:[],missing_categories:['storage'],deferred_checks:[{code:'psu_power_budget',status:'unknown'}]}},budget:{missing_price_part_ids:[],known_total_thb:0,status:'not_requested'}})`);
  const summaryText=elements.get('summary').children[0].children.map(p=>p.textContent||'').join(' ');
  assert(summaryText.includes('SSD หรือ HDD'),'storage is required for a complete witness');
  assert(summaryText.includes('รอเลือกชุดครบก่อนตรวจ'),'pending selection is separate from missing evidence');
  assert.equal(elements.get('checks').children.length,0,'deferred power is not rendered as a failed or unknown applicable rule');
  state(`renderEvaluation({selection:{status:'pass',checks:[],missing_categories:[],assessment:{applicable_checks:[{code:'cpu_socket',status:'pass',part_ids:['a','b']},{code:'gpu_clearance',status:'advisory',part_ids:['c','d']}],missing_categories:[],deferred_checks:[]}},budget:{missing_price_part_ids:[],known_total_thb:0,status:'not_requested'}})`);
  assert.equal(elements.get('checks').children.length,2,'advisory reminders render in their own group, separate from failures');
  assert(state('checkTitle({code:"cpu_socket",status:"fail",conflict_class:"catalog_conflict_needs_review"})').includes('ข้อมูลระบุข้อขัดแย้ง'),'catalog conflicts must not be presented as physical certification');
  console.log('PASS: automatic compatibility filtering, unknown handling, removal/clear refresh, explicit test override, category switching, page memory, brand/spec filters, undo, draft restore, pagination, deferred evaluation');
})().catch(error=>{console.error(error);process.exitCode=1;});
