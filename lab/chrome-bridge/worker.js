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
   const {task}=await post('poll',{bindings:Object.fromEntries(Object.entries(s.bindings||{}).map(([role,b])=>[role,b.url]))},s.key);
   if(!task)return;
   if(s.pending){
      // Worker restarts must not send a claimed message again. The Lab will time out.
      return;
   }
   const bound=s.bindings?.[task.role];
   let tab, failure;
   try{
      if(!bound||bound.url!==task.url)throw Error('URL não validada/autorizada para este papel.');
      tab=await exactTab(task.url);
      if(!await chrome.permissions.contains({origins:[new URL(task.url).origin+'/*']}))throw Error('Permissão do site revogada.');
   }catch(e){failure=e.message;}
   if(!(await post('claim',{id:task.id},s.key)).ok)return;
   if(failure){await post('result',{id:task.id,error:'Não enviado: '+failure},s.key);return;}
   await chrome.storage.local.set({pending:{id:task.id,role:task.role,url:task.url,tabId:tab.id}});
   try{
      // executeScript starts a content-world job, which reports its final result separately.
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
   if(!p||p.id!==msg.id||p.tabId!==sender.tab.id||p.url!==sender.url||typeof msg.selector!=='string'||msg.selector.length>500)return;
   const drafts=st.drafts||{};drafts[p.role]={...p.selectors,[p.field]:msg.selector};await chrome.storage.local.set({drafts});await chrome.storage.local.remove('pickRequest');
  })().catch(e=>console.warn(e.message));return;
 }
 if(msg?.type!=='lab-result'||!sender.tab)return;
 (async()=>{
  const s=await stored();
  if(!s.pending||s.pending.id!==msg.id||s.pending.tabId!==sender.tab.id||s.pending.url!==sender.url)return;
  if(s.result)return;
  const result={id:msg.id};
  if(typeof msg.error==='string')result.error=msg.error;
  else if(typeof msg.text==='string')result.text=msg.text;
  else result.error='Resultado sem texto.';
  await chrome.storage.local.set({result});
  await tick();
 })().catch(e=>console.warn(e.message));
});
void tick();

// This function is serialized into the isolated content world. No credentials or APIs.
function runTask(task,selectors){
 const report=(data)=>chrome.runtime.sendMessage({type:'lab-result',id:task.id,...data}).catch(()=>{});
 const sleep=ms=>new Promise(r=>setTimeout(r,ms));
 const visible=el=>el&&el.getClientRects().length>0&&getComputedStyle(el).visibility!=='hidden';
 const find=sel=>Array.from(document.querySelectorAll(sel)).filter(visible);
 const editable=el=>!el.disabled&&!el.readOnly&&el.getAttribute('aria-disabled')!=='true'&&
   (el instanceof HTMLTextAreaElement||(el instanceof HTMLInputElement&&['text','search',''].includes(el.type||''))||el.isContentEditable);
 const describe=el=>el.tagName?.toLowerCase()+(el.id?'#'+el.id:'')+(el.getAttribute('contenteditable')!==null?' [contenteditable='+el.getAttribute('contenteditable')+']':'');
 const val=el=>el instanceof HTMLTextAreaElement||el instanceof HTMLInputElement?el.value:el.innerText;
 // Quill exposes paragraph layout via innerText (often double newlines).
 // Recover logical lines only from a known, plain rich-text DOM; do not trim
 // whitespace, fold Unicode, or accept arbitrary changed text.
 const normalize=t=>t.replace(/\r\n/g,'\n');
 const richText=el=>{
   if(!el.matches?.('.ql-editor[contenteditable],#prompt-textarea.ProseMirror[contenteditable]'))return null;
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
 const checkUrl=()=>{if(location.href!==task.url)throw Error('A aba mudou de conversa; envio interrompido.');};
 const getAssistant=()=>{
   let a=find(selectors.assistant);
   const rootSelector=task.role==='G'?'model-response':task.role==='C'?'[data-message-author-role="assistant"]':null;
   if(rootSelector){
     // Count turns, not markdown fragments. Never read a previous turn while
     // the newest assistant turn is present but has no final content yet.
     const roots=find(rootSelector);
     const root=roots.at(-1);
     a=a.filter(x=>root&&root.contains(x)&&!x.closest('details,[data-testid*="thinking"],[data-testid*="reasoning"],model-thoughts'));
     const outer=a.filter(x=>!a.some(y=>x!==y&&y.contains(x)));
     return {count:roots.length,last:outer.map(x=>x.innerText||'').join('\n'),anchor:root};
   }
   const outer=a.filter(x=>!a.some(y=>x!==y&&y.contains(x)));
   return {count:outer.length,last:outer.at(-1)?.innerText||''};
 };
 const ready=()=>find(selectors.send).filter(e=>!e.disabled&&e.getAttribute('aria-disabled')!=='true');
 let sent=false;
 (async()=>{
   try{
    checkUrl();
    if(find(selectors.stop).length)throw Error('A geração anterior ainda está ativa.');
    const matches=find(selectors.input);
    const inputs=[...new Set(matches.flatMap(el=>editable(el)?[el]:Array.from(el.querySelectorAll?.('textarea,input,[contenteditable]')||[]).filter(x=>visible(x)&&editable(x))))];
    if(inputs.length!==1)throw Error('Editor: '+matches.length+' elemento(s) visível(is), '+inputs.length+' campo(s) editável(is). Seletor: '+selectors.input+'. '+(matches.length?'Encontrado: '+matches.map(describe).join(', ')+'. ':'')+'Na extensão, selecione o campo de digitação real e valide novamente.');
    const input=inputs[0];
    if(val(input).trim())throw Error('Editor '+describe(input)+' contém rascunho ('+val(input).trim().length+' caracteres). Guarde e limpe o campo; nada foi enviado.');
    if(task.role==='G'&&/#model-response-message-content[\w-]+/.test(selectors.assistant))
      throw Error('Seletor de resposta aponta para uma mensagem antiga do Gemini. Use model-response [id^="model-response-message-content"], valide e autorize novamente.');
    const baseline=getAssistant();
    if(!baseline.count||!baseline.last.trim())throw Error('Nenhuma resposta anterior identificada; confirme seletor de resposta.');
    input.focus();
    if(input instanceof HTMLTextAreaElement||input instanceof HTMLInputElement){
      const own=input instanceof HTMLTextAreaElement?HTMLTextAreaElement.prototype:HTMLInputElement.prototype;
      Object.getOwnPropertyDescriptor(own,'value').set.call(input,task.text);
      input.dispatchEvent(new Event('input',{bubbles:true}));
      input.dispatchEvent(new Event('change',{bubbles:true}));
    }else if(input.isContentEditable){
      if(!document.execCommand('insertText',false,task.text))throw Error('Editor não aceitou inserção; não foi enviado.');
    }else throw Error('Editor deixou de ser editável. Revalide o campo de digitação.');
    await sleep(600);
    checkUrl();
    if(!matchesText(input,task.text))throw Error('Editor alterou o texto (esperado '+task.text.length+' caracteres; texto visível '+val(input).length+'). Revise o rascunho; nada enviado.');
    // Some sites replace the voice control with Send only after input is entered.
    let sends=ready();
    for(let attempt=0;!sends.length&&attempt<20;attempt++){
      await sleep(250);checkUrl();sends=ready();
    }
    if(sends.length!==1)throw Error('Botão de envio ausente, desabilitado ou ambíguo. Calibre o botão na extensão com o rascunho visível; nada foi enviado.');
    checkUrl();
    if(!matchesText(input,task.text)||find(selectors.stop).length)throw Error('Editor ou estado de geração mudou antes do envio.');
    sent=true; // Once the click is attempted its side effects are uncertain, even if it throws.
    sends[0].click();
    let last='',stable=0,started=false,lastAnchor=null;
    const deadline=Date.now()+480000;
    while(Date.now()<deadline){
      await sleep(1500);checkUrl();
      // Visible service prompts only, never attempt bypass or solve CAPTCHAs.
      const alert=find('[role="alert"],[role="dialog"]').map(x=>x.innerText).join('\n');
      if(/captcha|rate limit|usage limit|too many requests|limite de uso|tente novamente mais tarde|sign in to continue/i.test(alert))throw Error('Serviço exige intervenção (limite/autenticação/CAPTCHA).');
      const a=getAssistant(),generating=find(selectors.stop).length>0;
      const grouped=task.role==='G'||task.role==='C';
      const changed=grouped
        ? a.count>baseline.count&&a.anchor!==baseline.anchor
        : a.count>baseline.count || (a.last && a.last!==baseline.last);
      if(generating||changed)started=true;
      if(started&&changed&&a.last.trim()){
        // Stability starts only after the stop control disappears; a long
        // reasoning/streaming pause must not count as completed output.
        if(generating||a.last!==last||!stable||(grouped&&a.anchor!==lastAnchor)){last=a.last;lastAnchor=a.anchor;stable=generating?0:Date.now();}
        if(!generating && Date.now()-stable>=10000){
          // Return only the configured assistant response, not composer/user text or reasoning widgets.
          await report({text:last});return;
        }
      }else{stable=0;last='';lastAnchor=null;}
    }
    throw Error('Resposta não finalizada no tempo limite.');
   }catch(e){await report({error:(sent?'Envio possivelmente efetuado: ':'Não enviado: ')+e.message});}
 })();
}

