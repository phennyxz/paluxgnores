// Node-only DOM fixture; no live sites, login, or browser permissions.
const assert=require('node:assert/strict'), fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const worker=fs.readFileSync(path.join(__dirname,'chrome-bridge/worker.js'),'utf8');
const fn=worker.slice(worker.indexOf('function runTask('));
async function fixture({draft='',changedUrl=false,sendDelay=0,missingSend=false,wrapper=false,noneditable=false,clickThrows=false,quill=false,alter=false,lateAlter=false,fixedResponse=false,message="linha 1\nlinha 2"}={}){
 let time=0, clicks=0, generated=false, output, resolveReport;
 const promise=new Promise(resolve=>resolveReport=resolve);
 class Element { constructor(text=''){this.innerText=text;this.disabled=false} getClientRects(){return [1]} getAttribute(){return null} querySelectorAll(){return []} contains(other){return other===this} focus(){} dispatchEvent(){}}
 class Textarea extends Element{get value(){return this._v||''}set value(v){this._v=v}}
 class Input extends Element{}
 const input=quill?new Element(draft):new Textarea();input.value=draft;input.tagName=quill?'DIV':'TEXTAREA';input.id='actual-editor';
 if(quill){input.isContentEditable=true;input.matches=sel=>sel==='.ql-editor[contenteditable]';input.childNodes=[];}
 const setQuill=text=>{
   input.value=text;
   input.innerText=text.replace(/\n/g,'\n\n')+'\n';
   input.childNodes=text.split('\n').map(line=>({nodeType:1,tagName:'P',childNodes:line?[{nodeType:3,nodeValue:line}]:[{nodeType:1,tagName:'BR'}]}));
 };
 const container=new Element();container.tagName='DIV';container.id='wrapper';container.querySelectorAll=()=>noneditable?[]:[input];
 const send=new Element();
 const old=new Element('previous answer'),reply=new Element('{"message":"Paluk","public_summary":"Resumo"}'),stop=new Element();
 const messages=[];
 send.click=()=>{clicks++;messages.push(input.value);input.value='';generated=true;if(clickThrows)throw Error('click interrupted');};
 const doc={execCommand(command,ui,text){assert.equal(command,'insertText');setQuill(alter?text+'!':text);return true;},querySelectorAll(sel){
  if(sel==='#editor')return [wrapper||noneditable?container:input];
  if(sel==='#send'){if(lateAlter&&time>=sendDelay&&quill)setQuill(input.value+'!');return !missingSend&&time>=sendDelay?[send]:[];}
  if(sel==='#assistant'||sel.startsWith('#model-response-message-content'))return generated&&time>3000?[old,reply]:[old];
  if(sel==='#stop')return generated&&time<=3000?[stop]:[];
  return [];
 }};
 const context={document:doc,location:{href:changedUrl?'https://chat.qwen.ai/c/other':'https://chat.qwen.ai/c/test'},getComputedStyle:()=>({visibility:'visible'}),
    HTMLTextAreaElement:Textarea,HTMLInputElement:Input,Event:class {},
    Date:{now:()=>time},setTimeout:(cb,ms)=>{time+=ms;queueMicrotask(cb)},
    chrome:{runtime:{sendMessage:async r=>{output=r;resolveReport()}}},
    task:{id:'id',role:quill||fixedResponse?'G':'Q',url:'https://chat.qwen.ai/c/test',text:message},
    selectors:{input:'#editor',send:'#send',assistant:fixedResponse?'#model-response-message-content_abc':'#assistant',stop:'#stop'}};
 vm.createContext(context);
 vm.runInContext(fn+'\nrunTask(task,selectors)',context);
 await promise;
 return {output,clicks,messages};
}
// Popup fixture: typing a selector must not keep using the previously authorized one.
async function popupFixture(){
 const popup=fs.readFileSync(path.join(__dirname,'chrome-bridge/popup.js'),'utf8');
 const presets=fs.readFileSync(path.join(__dirname,'chrome-bridge/presets.js'),'utf8');
 const controls=new Proxy({}, {get:(o,k)=>o[k]??(o[k]={value:'',textContent:'',disabled:false})});
 controls.role.value='G';
 const urls={Q:'https://chat.qwen.ai/c/1',D:'https://chat.deepseek.com/a/chat/s/2',G:'https://gemini.google.com/app/3',C:'https://chatgpt.com/c/4'};
 const stored={key:'test',drafts:{},bindings:Object.fromEntries(Object.entries(urls).map(([role,url])=>[role,{url,selectors:{input:'#old',send:'#send',assistant:'#response',stop:'#stop'}}]))};
 let invalidRole=null;const scans=[];
 const context={URL,document:{getElementById:id=>controls[id]},fetch:async()=>({ok:true,json:async()=>({urls})}),
 chrome:{storage:{local:{get:async keys=>Object.fromEntries(keys.map(k=>[k,structuredClone(stored[k])])),set:async x=>Object.assign(stored,structuredClone(x))}},permissions:{request:async()=>true},tabs:{query:async()=>Object.entries(urls).map(([id,url])=>({id,url}))},scripting:{executeScript:async({target,args})=>{scans.push([target.tabId,args[0].input]);return [{result:{input:target.tabId===invalidRole?0:1,matches:1,editorInfo:'div',draftLength:0,send:0,assistant:1,stop:0,preview:'PRONTO'}}]}},runtime:{sendMessage:async()=>{}}}};
 vm.createContext(context);vm.runInContext(presets+'\n'+popup,context);
 await new Promise(r=>setImmediate(r));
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
 console.log('3 regressões do popup aprovadas: seletor editado, invalidação e autorização sem papéis reprovados.');
}
(async()=>{
 let r=await fixture();assert.equal(r.clicks,1);assert.deepEqual(r.messages,['linha 1\nlinha 2']);
 assert.equal(r.output.text,'{"message":"Paluk","public_summary":"Resumo"}');
 r=await fixture({draft:'rascunho'});assert.equal(r.clicks,0);assert.match(r.output.error,/rascunho/);
 r=await fixture({changedUrl:true});assert.equal(r.clicks,0);assert.match(r.output.error,/mudou/);
 r=await fixture({sendDelay:1800});assert.equal(r.clicks,1);
 r=await fixture({missingSend:true});assert.equal(r.clicks,0);assert.match(r.output.error,/Botão de envio/);
 r=await fixture({wrapper:true});assert.equal(r.clicks,1);assert.deepEqual(r.messages,['linha 1\nlinha 2']);
 r=await fixture({noneditable:true});assert.equal(r.clicks,0);assert.match(r.output.error,/Não enviado.*0 campo.*editável.*div#wrapper/);
 r=await fixture({clickThrows:true});assert.equal(r.clicks,1);assert.match(r.output.error,/Envio possivelmente efetuado/);
 r=await fixture({quill:true});assert.equal(r.clicks,1);assert.deepEqual(r.messages,['linha 1\nlinha 2']);
 r=await fixture({quill:true,message:'Pãluxgnores  α\n\nlinha 3\n'});assert.equal(r.clicks,1);assert.deepEqual(r.messages,['Pãluxgnores  α\n\nlinha 3\n']);
 r=await fixture({quill:true,alter:true});assert.equal(r.clicks,0);assert.match(r.output.error,/Editor alterou/);
 r=await fixture({quill:true,lateAlter:true,sendDelay:1800});assert.equal(r.clicks,0);assert.match(r.output.error,/mudou antes do envio/);
 r=await fixture({fixedResponse:true});assert.equal(r.clicks,0);assert.match(r.output.error,/mensagem antiga/);
 console.log('13 cenários DOM simulados aprovados: inclui contêiner editável, editor inválido e clique incerto.');
 await popupFixture();
})().catch(e=>{console.error(e);process.exitCode=1;});
