/* global chrome */
importScripts('presets.js');
let busy=false,pollTimer;
const BASE='http://127.0.0.1:8765';
chrome.storage.local.setAccessLevel({accessLevel:'TRUSTED_CONTEXTS'}).catch(()=>{});
async function stored(){return chrome.storage.local.get(['key','bindings','pending','result']);}
async function post(path,body,key){
 const r=await fetch(BASE+'/bridge/'+path,{method:'POST',headers:{'Content-Type':'application/json','X-Bridge-Key':key},body:JSON.stringify(body)});
 if(!r.ok)throw Error('Ponte HTTP '+r.status);
 return r.json();
}
async function exactTab(url){
 const tabs=await chrome.tabs.query({});
 const found=tabs.filter(t=>t.url===url);
 if(found.length!==1)throw Error(found.length?'Mais de uma aba para a URL.':'Abra a URL exata da conversa.');
 return found[0];
}
async function flush(s){
 if(!s.result)return;
 // A result is never retried as a *send*. Only delivery to the local server is retried.
 await post('result',s.result,s.key);
 await chrome.storage.local.remove(['pending','result']);
}
async function tick(){
 if(busy)return;
 clearTimeout(pollTimer);busy=true;
 try{
   let s=await stored();
   if(!s.key)return;
   if(s.result){await flush(s);s=await stored();}
   const {task}=await post('poll',{bindings:Object.fromEntries(Object.entries(s.bindings||{}).filter(([,b])=>b.detectorVersion===3).map(([role,b])=>[role,b.url]))},s.key);
   if(!task)return;
   if(s.pending){
      // Worker restarts must not send a claimed message again. The Lab will time out.
      return;
   }
   const bound=s.bindings?.[task.role];
   let tab, failure;
   try{
      if(!bound||bound.url!==task.url||bound.detectorVersion!==3)throw Error('URL não validada/autorizada na Bridge 0.3.x para este papel. Valide novamente.');
      tab=await exactTab(task.url);
      if(!await chrome.permissions.contains({origins:[new URL(task.url).origin+'/*']}))throw Error('Permissão do site revogada.');
   }catch(e){failure=e.message;}
   if(!(await post('claim',{id:task.id},s.key)).ok)return;
   if(failure){await post('result',{id:task.id,error:'Não enviado: '+failure},s.key);return;}
   await chrome.storage.local.set({pending:{id:task.id,role:task.role,url:task.url,tabId:tab.id}});
   try{
      // executeScript starts a content-world job, which reports its final result separately.
      await chrome.scripting.executeScript({target:{tabId:tab.id},files:['detector.js']});
      await chrome.scripting.executeScript({target:{tabId:tab.id},func:runTask,args:[task,bound.selectors]});
   }catch(e){
      await chrome.storage.local.set({result:{id:task.id,error:'Falha ao iniciar na aba: '+e.message}});
      await flush(await stored());
   }
 }catch(e){
   // Server offline or expired connection. No site actions until reconnection.
   console.warn('Ponte local:',e.message);
 }finally{busy=false;pollTimer=setTimeout(()=>void tick(),3000);}
}
chrome.alarms.create('lab-poll',{periodInMinutes:0.5});
chrome.alarms.onAlarm.addListener(a=>{if(a.name==='lab-poll')void tick();});
chrome.runtime.onStartup.addListener(()=>void tick());
chrome.runtime.onInstalled.addListener(()=>void tick());
chrome.runtime.onMessage.addListener((msg,sender,respond)=>{
 if(msg?.type==='lab-kick'&&!sender.tab){void tick();respond({ok:true});return;}
 if(msg?.type==='lab-picker'&&sender.tab){
  (async()=>{const st=await chrome.storage.local.get(['pickRequest','drafts']),p=st.pickRequest;
   if(!p||p.id!==msg.id||p.tabId!==sender.tab.id||p.url!==sender.url||typeof msg.selector!=='string'||msg.selector.length>500){respond({ok:false});return;}
   const drafts=st.drafts||{};drafts[p.role]={...p.selectors,[p.field]:msg.selector};await chrome.storage.local.set({drafts});await chrome.storage.local.remove('pickRequest');respond({ok:true});
  })().catch(e=>{console.warn(e.message);respond({ok:false});});return true;
 }
 if(msg?.type!=='lab-result'||!sender.tab)return;
 (async()=>{
  const s=await stored();
  if(!s.pending||s.pending.id!==msg.id||s.pending.tabId!==sender.tab.id||s.pending.url!==sender.url){respond({ok:false});return;}
  if(s.result){respond({ok:true});return;}
  const result={id:msg.id};
  if(typeof msg.error==='string')result.error=msg.error;
  else if(typeof msg.text==='string')result.text=msg.text;
  else result.error='Resultado sem texto.';
  await chrome.storage.local.set({result});respond({ok:true});
  void tick();
 })().catch(e=>{console.warn(e.message);respond({ok:false});});return true;
});
void tick();

// This function is serialized into the isolated content world. No credentials or APIs.
function runTask(task,selectors){
 const report=(data)=>chrome.runtime.sendMessage({type:'lab-result',id:task.id,...data}).catch(()=>{});
 const sleep=ms=>new Promise(r=>setTimeout(r,ms));
 const d=globalThis.PalukDetect;
 const inspect=()=>d.inspect(task.role,selectors);
 const val=el=>d.value(el);
 const find=s=>d.find(s);
 // Quill exposes paragraph layout via innerText (often double newlines).
 // Recover logical lines only from a known, plain rich-text DOM; do not trim
 // whitespace, fold Unicode, or accept arbitrary changed text.
 const normalize=t=>t.replace(/\r\n/g,'\n');
 const richText=el=>{
   if(!el.isContentEditable)return null;
   const inline=node=>{
     if(node.nodeType===3)return node.nodeValue;
     if(node.nodeType!==1||!['SPAN','B','STRONG','I','EM','U','S','CODE','A'].includes(node.tagName))return null;
     const parts=Array.from(node.childNodes,inline);
     return parts.includes(null)?null:parts.join('');
   };
   const lines=Array.from(el.childNodes,node=>{
     if(node.nodeType!==1||!['P','DIV'].includes(node.tagName))return null;
     const children=Array.from(node.childNodes);
     if(children.length===1&&children[0].tagName==='BR')return '';
     const parts=children.map(inline);
     return parts.includes(null)?null:parts.join('');
   });
   return lines.length&&!lines.includes(null)?lines.join('\n'):null;
 };
 const matchesText=(el,text)=>{
   const expected=normalize(text);
   if(normalize(val(el))===expected)return true;
   const logical=richText(el);
   return logical!==null&&normalize(logical)===expected&&
     normalize(val(el)).replace(/\n/g,'')===expected.replace(/\n/g,'');
 };
 // The coordinator remains the authority on the envelope/schema. Here
 // syntax completeness is only an additional signal that a Q/D response
 // is not a prefix interrupted by streaming. Never rewrite the captured text.
 const completeJson=text=>{
   const fence=text.match(/^\s*```(?:json)?[ \t]*\n([\s\S]*?)\n```\s*$/);
   try{JSON.parse(fence?fence[1]:text);return true;}catch{return false;}
 };
 const checkUrl=()=>{if(location.href!==task.url)throw Error('A aba mudou de conversa; envio interrompido.');};
 let sent=false,observer=null,dirty=false;
 const wait=async()=>{await sleep(dirty?300:1200);dirty=false;};
 (async()=>{
   try{
    checkUrl();
    if(!d)throw Error('Detector não carregado. Recarregue a extensão.');
    const resolution=d.editor(task.role,selectors);
    let input=resolution.element;
    if(!input)throw Error('Editor não identificado com confiança. '+inspect().diagnostic);
    if(d.busy(task.role,selectors,input))throw Error('A geração anterior ainda está ativa.');
    if(val(input).trim())throw Error('Editor '+d.friendly(input)+' contém rascunho ('+val(input).trim().length+' caracteres). Guarde e limpe o campo; nada foi enviado.');
    const baseline=d.assistant(task.role,selectors);
    if(!baseline.count||!baseline.last.trim())throw Error('Nenhuma resposta anterior identificada. '+inspect().diagnostic);
    if(typeof MutationObserver!=='undefined'){
      observer=new MutationObserver(()=>{dirty=true;});
      observer.observe(document.documentElement,{subtree:true,childList:true,characterData:true,attributes:true,attributeFilter:['aria-label','aria-busy','aria-disabled','disabled','data-testid','class']});
    }
    input.focus();
    if(input instanceof HTMLTextAreaElement||input instanceof HTMLInputElement){
      const own=input instanceof HTMLTextAreaElement?HTMLTextAreaElement.prototype:HTMLInputElement.prototype;
      Object.getOwnPropertyDescriptor(own,'value').set.call(input,task.text);
      input.dispatchEvent(new Event('input',{bubbles:true}));
      input.dispatchEvent(new Event('change',{bubbles:true}));
    }else if(input.isContentEditable){
      const selection=globalThis.getSelection?.();
      if(selection&&!input.contains(selection.anchorNode)){
        const range=document.createRange();range.selectNodeContents(input);range.collapse(false);
        selection.removeAllRanges();selection.addRange(range);
      }
      if(!document.execCommand('insertText',false,task.text))throw Error('Editor não aceitou inserção; não foi enviado.');
    }else throw Error('Editor deixou de ser editável. Revalide o campo de digitação.');
    await sleep(600);
    checkUrl();
    // Rich-text editors can replace the actual editable node after input.
    // Resolve again, and compare literal text before any click.
    let current=d.editor(task.role,selectors);
    if(!current.element||!matchesText(current.element,task.text))
      throw Error('Editor alterou o texto ou deixou de ser identificável (esperado '+task.text.length+' caracteres). Revise o rascunho; nada enviado.');
    input=current.element;
    let send=d.control(task.role,selectors,'send',input);
    for(let attempt=0;!send.element&&attempt<20;attempt++){
      await sleep(350);checkUrl();current=d.editor(task.role,selectors);
      if(!current.element||!matchesText(current.element,task.text))throw Error('Editor mudou antes do envio.');
      input=current.element;send=d.control(task.role,selectors,'send',input);
      if(send.ambiguous)break;
    }
    if(!send.element)throw Error('Botão de envio ausente, desabilitado ou ambíguo. '+inspect().diagnostic);
    checkUrl();
    current=d.editor(task.role,selectors);
    const finalSend=d.control(task.role,selectors,'send',current.element);
    if(!current.element||!matchesText(current.element,task.text)||finalSend.element!==send.element||d.busy(task.role,selectors,current.element))
      throw Error('Editor ou estado de geração mudou antes do envio.');
    sent=true; // An attempted click is never retried.
    send.element.click();
    let last='',stable=0,started=false,lastAnchor=null;
    const deadline=Date.now()+480000;
    while(Date.now()<deadline){
      await wait();checkUrl();
      // Visible service prompts only, never attempt bypass or solve CAPTCHAs.
      const alert=find('[role="alert"],[role="dialog"]').map(x=>x.innerText).join('\n');
      if(/captcha|rate limit|usage limit|too many requests|limite de uso|tente novamente mais tarde|sign in to continue/i.test(alert))throw Error('Serviço exige intervenção (limite/autenticação/CAPTCHA).');
      const a=d.assistant(task.role,selectors),activeEditor=d.editor(task.role,selectors).element||(input.isConnected?input:null);
      const generating=d.busy(task.role,selectors,activeEditor,a);
      const changed=d.isNew(baseline,a);
      if(generating||changed)started=true;
      if(started&&changed&&a.last.trim()){
        // Stability starts only after the stop control disappears; a long
        // reasoning/streaming pause must not count as completed output.
        if(generating||a.last!==last||!stable||a.anchor!==lastAnchor){last=a.last;lastAnchor=a.anchor;stable=generating?0:Date.now();}
        // Q/D must provide an envelope. A long streaming pause can
        // look like completion when the provider hides the stop indicator.
        // Wait longer on invalid JSON; if it remains invalid, preserve it
        // verbatim for the Lab's strict rejection/logging, never repair it.
        const envelopeRole=task.purpose==='turn'&&(task.role==='Q'||task.role==='D');
        const quietMs=envelopeRole&&!completeJson(last)?60000:10000;
        if(!generating && Date.now()-stable>=quietMs){
          // Return only the configured assistant response, not composer/user text or reasoning widgets.
          await report({text:last});return;
        }
      }else{stable=0;last='';lastAnchor=null;}
    }
    throw Error('Resposta não finalizada no tempo limite. '+inspect().diagnostic);
   }catch(e){await report({error:(sent?'Envio possivelmente efetuado: ':'Não enviado: ')+e.message});}finally{observer?.disconnect();}
 })();
}

