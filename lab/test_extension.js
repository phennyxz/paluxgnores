// Node-only DOM fixture; no live sites, login, or browser permissions.
const assert=require('node:assert/strict'), fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const worker=fs.readFileSync(path.join(__dirname,'chrome-bridge/worker.js'),'utf8');
const fn=worker.slice(worker.indexOf('function runTask('));
async function fixture({draft='',changedUrl=false,sendDelay=0,missingSend=false,wrapper=false,noneditable=false,clickThrows=false,quill=false,alter=false,lateAlter=false,fixedResponse=false,role=null,oldMutation=false,repeat=false,multi=false,longGeneration=false,thinking=false,delayedJson=0,invalidJson=false,fencedJson=false,purpose='turn',message="linha 1\nlinha 2"}={}){
 let time=0, clicks=0, generated=false, output, resolveReport;
 const promise=new Promise(resolve=>resolveReport=resolve);
 class Element { constructor(text=''){this.innerText=text;this.disabled=false} getClientRects(){return [1]} getAttribute(){return null} querySelectorAll(){return []} contains(other){return other===this||this.children?.includes(other)} closest(){return this.thought?this:null} focus(){} dispatchEvent(){}}
 class Textarea extends Element{get value(){return this._v||''}set value(v){this._v=v}}
 class Input extends Element{}
 const input=quill?new Element(draft):new Textarea();input.value=draft;input.tagName=quill?'DIV':'TEXTAREA';input.id='actual-editor';
 if(quill){input.isContentEditable=true;input.matches=sel=>sel.includes(role==='C'?'#prompt-textarea.ProseMirror[contenteditable]':'.ql-editor[contenteditable]');input.childNodes=[];}
 const setQuill=text=>{
   input.value=text;
   input.innerText=text.replace(/\n/g,'\n\n')+'\n';
   input.childNodes=text.split('\n').map(line=>({nodeType:1,tagName:'P',childNodes:line?[{nodeType:3,nodeValue:line}]:[{nodeType:1,tagName:'BR'}]}));
 };
 const container=new Element();container.tagName='DIV';container.id='wrapper';container.querySelectorAll=()=>noneditable?[]:[input];
 const send=new Element();
 const old=new Element('previous answer'),reply=new Element('{"message":"Paluk","public_summary":"Resumo"}'),stop=new Element();
 const actualRole=role||(quill||fixedResponse?'G':'Q');
 const fragment=new Element('second block'),thought=new Element('private widget');thought.thought=true;
 const oldRoot=new Element(),newRoot=new Element();oldRoot.children=[old];newRoot.children=[reply,fragment,thought];
 if(purpose==='setup')reply.innerText='PRONTO';
 const complete=reply.innerText;
 const partial='{"message":"Tonalidade e `exemplo';
 if(repeat)reply.innerText=old.innerText;
 if(invalidJson||delayedJson)reply.innerText=partial;
 if(fencedJson)reply.innerText='```json\n'+complete+'\n```';
 const messages=[];
 send.click=()=>{clicks++;messages.push(input.value);input.value='';generated=true;if(clickThrows)throw Error('click interrupted');};
 const doc={execCommand(command,ui,text){assert.equal(command,'insertText');setQuill(alter?text+'!':text);return true;},querySelectorAll(sel){
  if(sel==='#editor')return [wrapper||noneditable?container:input];
  if(sel==='#send'){if(lateAlter&&time>=sendDelay&&quill)setQuill(input.value+'!');return !missingSend&&time>=sendDelay?[send]:[];}
  if(sel==='model-response'||sel==='[data-message-author-role="assistant"]')return generated&&time>3000&&!oldMutation?[oldRoot,newRoot]:[oldRoot];
  if(sel==='#assistant'||sel.startsWith('#model-response-message-content')){
   if(delayedJson&&time>=delayedJson&&!invalidJson)reply.innerText=complete;
   if(generated&&time>3000&&oldMutation){old.innerText='old changed';return [old];}
   return generated&&time>3000?[old,reply,...(multi?[fragment]:[]),...(thinking?[thought]:[])]:[old];
  }
  if(sel==='#stop')return generated&&time<=(longGeneration?20000:3000)?[stop]:[];
  return [];
 }};
 const detector={
  editor(){return {element:noneditable?null:input};},
  control(r,s,field){const e=doc.querySelectorAll(field==='send'?'#send':'#stop');return {element:e[0]||null,ambiguous:false};},
  assistant(){
   if(fixedResponse)return {count:0,last:'',roots:[],keys:[]};
   const nodes=doc.querySelectorAll('#assistant').filter(x=>!x.thought);
   const grouped=['C','G'].includes(actualRole),roots=grouped?doc.querySelectorAll('model-response'):nodes;
   const anchor=roots.at(-1),last=grouped?nodes.filter(x=>anchor?.contains(x)).map(x=>x.innerText).join('\n'):anchor?.innerText||'';
   return {count:roots.length,anchor,roots,keys:[],last};
  },
  isNew(b,a){return a.count>b.count&&!b.roots.includes(a.anchor);},
  busy(){return !!doc.querySelectorAll('#stop').length;},
  value(el){return quill?el.innerText:el.value;},find:s=>doc.querySelectorAll(s),friendly:()=>noneditable?'div#wrapper':'editor',
  inspect:()=>({diagnostic:'fixture'})
 };
 const context={document:doc,location:{href:changedUrl?'https://chat.qwen.ai/c/other':'https://chat.qwen.ai/c/test'},getComputedStyle:()=>({visibility:'visible'}),
    HTMLTextAreaElement:Textarea,HTMLInputElement:Input,Event:class {},PalukDetect:detector,
    Date:{now:()=>time},setTimeout:(cb,ms)=>{time+=ms;queueMicrotask(cb)},
    chrome:{runtime:{sendMessage:async r=>{output=r;resolveReport()}}},
    task:{id:'id',role:actualRole,purpose,url:'https://chat.qwen.ai/c/test',text:message},
    selectors:{input:'#editor',send:'#send',assistant:fixedResponse?'#model-response-message-content_abc':'#assistant',stop:'#stop'}};
 vm.createContext(context);
 vm.runInContext(fn+'\nrunTask(task,selectors)',context);
 await promise;
 return {output,clicks,messages,time};
}
// Popup fixture: typing a selector must not keep using the previously authorized one.
async function popupFixture(){
 const popup=fs.readFileSync(path.join(__dirname,'chrome-bridge/popup.js'),'utf8');
 const presets=fs.readFileSync(path.join(__dirname,'chrome-bridge/presets.js'),'utf8');
 const controls=new Proxy({}, {get:(o,k)=>o[k]??(o[k]={value:'',textContent:'',disabled:false})});
 controls.role.value='G';
 const urls={Q:'https://chat.qwen.ai/c/1',D:'https://chat.deepseek.com/a/chat/s/2',G:'https://gemini.google.com/app/3',C:'https://chatgpt.com/c/4'};
 const stored={key:'test',drafts:{G:{input:'#stale-draft'},C:{input:'#stale-draft'}},bindings:Object.fromEntries(Object.entries(urls).map(([role,url])=>[role,{url,selectors:{input:'#old',send:'#send',assistant:'#response',stop:'#stop'}}]))};
 let invalidRole=null;const scans=[];
 const context={URL,document:{getElementById:id=>controls[id]},fetch:async()=>({ok:true,json:async()=>({urls})}),
 chrome:{storage:{local:{get:async keys=>Object.fromEntries(keys.map(k=>[k,structuredClone(stored[k])])),set:async x=>Object.assign(stored,structuredClone(x))}},permissions:{request:async()=>true},tabs:{query:async()=>Object.entries(urls).map(([id,url])=>({id,url}))},scripting:{executeScript:async({target,args,files})=>{if(files)return [];scans.push([target.tabId,args[0].input]);return [{result:{input:target.tabId===invalidRole?0:1,matches:1,editorInfo:'div',draftLength:0,send:0,assistant:1,stop:0,preview:'PRONTO'}}]}},runtime:{sendMessage:async()=>{}}}};
 vm.createContext(context);vm.runInContext(presets+'\n'+popup,context);
 await new Promise(r=>setImmediate(r));
 assert.equal(stored.detectorVersion,3);assert.equal(stored.legacyDrafts.G.input,'#stale-draft');assert.equal(stored.drafts.G,undefined);
 controls.input.value='.ql-editor[contenteditable="true"]';controls.input.oninput();
 assert.equal(stored.drafts.G.input,controls.input.value);
 assert.equal(stored.bindings.G.selectors.input,'#old');
 assert.match(controls['draft-status'].textContent,/pendente/);
 await controls.scan.onclick();
 assert.equal(scans.find(([role])=>role==='G')[1],controls.input.value);
 await controls['authorize-all'].onclick();
 assert.equal(stored.bindings.G.selectors.input,controls.input.value);
 assert.equal(stored.drafts.G,undefined);
 assert.match(controls['active-selector'].textContent,/ql-editor/);
 await controls.scan.onclick();
 controls.input.value='#another';controls.input.oninput();
 assert.equal(controls['authorize-all'].disabled,true);
 await controls['authorize-all'].onclick();
 assert.notEqual(stored.bindings.G.selectors.input,'#another');
 invalidRole='G';await controls.scan.onclick();await controls['authorize-all'].onclick();
 assert.equal(stored.bindings.G,undefined);
 assert.equal(Object.keys(stored.bindings).length,3);
 assert.equal(stored.drafts.G.input,'#another');
 invalidRole=null;delete stored.drafts.G;
 controls['reset-presets'].onclick();assert.match(controls.input.value,/ql-editor/);assert.match(controls.send.value,/arrow_upward/);
 await controls.scan.onclick();await controls['authorize-all'].onclick();
 urls.C='https://chatgpt.com/c/new';
 scans.length=0;await controls.scan.onclick();assert.match(scans.find(([role])=>role==='C')[1],/prompt-textarea/);
 console.log('5 regressões do popup aprovadas: inclui restaurar padrões e novos chats.');
}
(async()=>{
 let r=await fixture();assert.equal(r.clicks,1);assert.deepEqual(r.messages,['linha 1\nlinha 2']);
 assert.equal(r.output.text,'{"message":"Paluk","public_summary":"Resumo"}');
 r=await fixture({draft:'rascunho'});assert.equal(r.clicks,0);assert.match(r.output.error,/rascunho/);
 r=await fixture({changedUrl:true});assert.equal(r.clicks,0);assert.match(r.output.error,/mudou/);
 r=await fixture({sendDelay:1800});assert.equal(r.clicks,1);
 r=await fixture({missingSend:true});assert.equal(r.clicks,0);assert.match(r.output.error,/Botão de envio/);
 r=await fixture({wrapper:true});assert.equal(r.clicks,1);assert.deepEqual(r.messages,['linha 1\nlinha 2']);
 r=await fixture({noneditable:true});assert.equal(r.clicks,0);assert.match(r.output.error,/Não enviado.*Editor não identificado/);
 r=await fixture({clickThrows:true});assert.equal(r.clicks,1);assert.match(r.output.error,/Envio possivelmente efetuado/);
 r=await fixture({quill:true});assert.equal(r.clicks,1);assert.deepEqual(r.messages,['linha 1\nlinha 2']);
 r=await fixture({quill:true,message:'Pãluxgnores  α\n\nlinha 3\n'});assert.equal(r.clicks,1);assert.deepEqual(r.messages,['Pãluxgnores  α\n\nlinha 3\n']);
 r=await fixture({quill:true,alter:true});assert.equal(r.clicks,0);assert.match(r.output.error,/Editor alterou/);
 r=await fixture({quill:true,lateAlter:true,sendDelay:1800});assert.equal(r.clicks,0);assert.match(r.output.error,/mudou antes do envio|alterou o texto/);
 r=await fixture({fixedResponse:true});assert.equal(r.clicks,0);assert.match(r.output.error,/Nenhuma resposta anterior/);
 for(const role of ['G','C']){
  r=await fixture({role,oldMutation:true});assert.equal(r.clicks,1);assert.match(r.output.error,/tempo limite/);
  r=await fixture({role,repeat:true});assert.equal(r.output.text,'previous answer');
  r=await fixture({role,multi:true,thinking:true});assert.equal(r.output.text,'{"message":"Paluk","public_summary":"Resumo"}\nsecond block');
  r=await fixture({role,longGeneration:true});assert.ok(r.time>=30000);assert.equal(r.output.text,'{"message":"Paluk","public_summary":"Resumo"}');
 }
 r=await fixture({role:'C',quill:true,message:'Pãluxgnores α\n\nlinha 3\n'});assert.equal(r.clicks,1);assert.deepEqual(r.messages,['Pãluxgnores α\n\nlinha 3\n']);
 for(const role of ['Q','D']){
  r=await fixture({role,delayedJson:26000});
  assert.equal(r.output.text,'{"message":"Paluk","public_summary":"Resumo"}');assert.ok(r.time>=36000);assert.equal(r.clicks,1);
  r=await fixture({role,invalidJson:true});
  assert.equal(r.output.text,'{"message":"Tonalidade e `exemplo');assert.ok(r.time>=63000);assert.equal(r.clicks,1);
 }
 r=await fixture({role:'Q',fencedJson:true});
 assert.equal(r.output.text,'```json\n{"message":"Paluk","public_summary":"Resumo"}\n```');assert.ok(r.time<25000);
 r=await fixture({role:'Q',purpose:'setup'});assert.equal(r.output.text,'PRONTO');assert.ok(r.time<25000);
 console.log('28 cenários DOM simulados aprovados: inclui turnos C/G, resposta repetida, widgets de pensamento e estabilidade após geração.');
 await popupFixture();
})().catch(e=>{console.error(e);process.exitCode=1;});

