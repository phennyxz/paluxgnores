// Node-only DOM fixture; no live sites, login, or browser permissions.
const assert=require('node:assert/strict'), fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const worker=fs.readFileSync(path.join(__dirname,'chrome-bridge/worker.js'),'utf8');
const fn=worker.slice(worker.indexOf('function runTask('));
async function fixture({draft='',changedUrl=false,sendDelay=0,missingSend=false,wrapper=false,noneditable=false,clickThrows=false}={}){
 let time=0, clicks=0, generated=false, output, resolveReport;
 const promise=new Promise(resolve=>resolveReport=resolve);
 class Element { constructor(text=''){this.innerText=text;this.disabled=false} getClientRects(){return [1]} getAttribute(){return null} querySelectorAll(){return []} contains(other){return other===this} focus(){} dispatchEvent(){}}
 class Textarea extends Element{get value(){return this._v||''}set value(v){this._v=v}}
 class Input extends Element{}
 const input=new Textarea();input.value=draft;input.tagName='TEXTAREA';input.id='actual-editor';
 const container=new Element();container.tagName='DIV';container.id='wrapper';container.querySelectorAll=()=>noneditable?[]:[input];
 const send=new Element();
 const old=new Element('previous answer'),reply=new Element('{"message":"Paluk","public_summary":"Resumo"}'),stop=new Element();
 const messages=[];
 send.click=()=>{clicks++;messages.push(input.value);input.value='';generated=true;if(clickThrows)throw Error('click interrupted');};
 const doc={querySelectorAll(sel){
  if(sel==='#editor')return [wrapper||noneditable?container:input];
  if(sel==='#send')return !missingSend&&time>=sendDelay?[send]:[];
  if(sel==='#assistant')return generated&&time>3000?[old,reply]:[old];
  if(sel==='#stop')return generated&&time<=3000?[stop]:[];
  return [];
 }};
 const context={document:doc,location:{href:changedUrl?'https://chat.qwen.ai/c/other':'https://chat.qwen.ai/c/test'},getComputedStyle:()=>({visibility:'visible'}),
    HTMLTextAreaElement:Textarea,HTMLInputElement:Input,Event:class {},
    Date:{now:()=>time},setTimeout:(cb,ms)=>{time+=ms;queueMicrotask(cb)},
    chrome:{runtime:{sendMessage:async r=>{output=r;resolveReport()}}},
    task:{id:'id',url:'https://chat.qwen.ai/c/test',text:'linha 1\nlinha 2'},
    selectors:{input:'#editor',send:'#send',assistant:'#assistant',stop:'#stop'}};
 vm.createContext(context);
 vm.runInContext(fn+'\nrunTask(task,selectors)',context);
 await promise;
 return {output,clicks,messages};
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
 console.log('8 cenários DOM simulados aprovados: inclui contêiner editável, editor inválido e clique incerto.');
})().catch(e=>{console.error(e);process.exitCode=1;});
