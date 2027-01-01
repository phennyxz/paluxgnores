/* global chrome,PRESETS,LABELS */
const $=id=>document.getElementById(id), FIELDS=['input','send','assistant','stop'];
let verified=null, verifiedAll={}, bindings={},drafts={}, scanGeneration=0,diagnostics='';
const hosts={Q:['chat.qwen.ai','chat.qwenlm.ai'],D:['chat.deepseek.com'],G:['gemini.google.com'],C:['chatgpt.com']};
function status(t){$('status').textContent=t;}
function reset(){verified=null;$('authorize').disabled=true;}
function invalidateScan(){scanGeneration++;verifiedAll={};$('authorize-all').disabled=true;}
function showBinding(){
 const role=$('role').value, active=bindings[role]?.selectors;
 $('active-selector').textContent=active?(bindings[role].detectorVersion===3?'Dica autorizada: ':'Dica anterior (revalidar): ')+active.input:'Nenhum editor autorizado para '+LABELS[role]+'.';
 $('draft-status').textContent=drafts[role]?'Alteração pendente: valide e autorize para aplicar.':'';
}
function updateDraft(){
 const role=$('role').value, sel=selectors();
 drafts[role]=sel;
 reset();invalidateScan();showBinding();
 chrome.storage.local.set({drafts:{...drafts}}).catch(e=>status('Falha ao salvar rascunho de seletor: '+e.message));
}

async function display(){
 const s=await chrome.storage.local.get(['key','bindings','drafts','detectorVersion','diagnostic']);
 bindings=s.bindings||{};drafts=s.drafts||{};$('key').value=s.key||'';
 if(s.detectorVersion!==3){
  // Start C/G with fresh adaptive hints. Retain the user's earlier calibration
  // in storage, and keep Q/D drafts unchanged.
  const legacyDrafts={C:drafts.C||bindings.C?.selectors||null,G:drafts.G||bindings.G?.selectors||null};
  delete drafts.C;delete drafts.G;
  await chrome.storage.local.set({drafts,legacyDrafts,detectorVersion:3});
 }
 diagnostics=s.diagnostic||'';$('diagnostic').textContent=diagnostics;
 loadRole();status(s.key?'Pareado; autorizações 0.3.x: '+Object.values(bindings).filter(b=>b.detectorVersion===3).length+'/4. Valide as URLs do Lab.':'Não pareado.');
}
function validationReport(d){
 const issues=[];
 if(d.input!==1)issues.push('editor: '+d.matches+' elemento(s) visível(is), '+d.input+' editável(is) (esperado 1). '+d.editorInfo);
 if(d.draftLength)issues.push('rascunho de '+d.draftLength+' caracteres: guarde e limpe o editor antes de autorizar');
 if(d.send>1)issues.push('envio '+d.send+' (ambíguo)');
 
 if(d.assistant<1||!d.preview.trim())issues.push('resposta '+d.assistant+' (nenhum texto)');
 if(d.stop)issues.push('geração '+d.stop+' (aguarde)');
 const counts='editor='+d.input+' · envio='+d.send+' · respostas='+d.assistant+' · gerando='+d.stop;
 return {ok:issues.length===0,counts,issues:issues.join('; '),deferred:d.send===0};
}
// Both validation and send use the exact same isolated-world detector.
async function inspect(tab,sel,role,url){
 await chrome.scripting.executeScript({target:{tabId:tab.id},files:['detector.js']});
 const [res]=await chrome.scripting.executeScript({target:{tabId:tab.id},func:(s,r,u)=>{
  if(location.href!==u)throw Error('A aba mudou de conversa durante a validação.');
  return globalThis.PalukDetect.inspect(r,s);
 },args:[sel,role,url]});
 if(!res?.result)throw Error('Detector não retornou diagnóstico.');
 return res.result;
}
function defaultFor(role,url){
 const bound=bindings[role];
 return bound&&(!['C','G'].includes(role)||(bound.detectorVersion===3&&(!url||bound.url===url)))?bound.selectors:PRESETS[role];
}
function selectors(){return Object.fromEntries(FIELDS.map(k=>[k,$(k).value.trim()]));}
function loadRole(){let r=$('role').value;for(const k of FIELDS)$(k).value=(drafts[r]||defaultFor(r))[k];reset();showBinding();$('preview').textContent=bindings[r]?.url||'';}
$('role').onchange=loadRole;for(const k of FIELDS)$(k).oninput=updateDraft;
$('reset-presets').onclick=()=>{for(const k of FIELDS)$(k).value=PRESETS[$('role').value][k];updateDraft();status('Detecção automática restaurada para este papel. Valide e autorize.');};
$('pair').onclick=async()=>{
 try{
  let key=$('key').value.trim();if(!key)throw Error('Informe a chave.');
  let r=await fetch('http://127.0.0.1:8765/bridge/poll',{method:'POST',headers:{'Content-Type':'application/json','X-Bridge-Key':key},body:'{}'});
  if(!r.ok)throw Error('Chave inválida ou servidor inacessível.');
  await chrome.storage.local.set({key});status('Pareado. Valide as quatro abas antes de executar.');
  chrome.runtime.sendMessage({type:'lab-kick'});
 }catch(e){status(e.message);}
};
$('scan').onclick=async()=>{
 invalidateScan();const generation=scanGeneration;
 try{
  const granted=await chrome.permissions.request({origins:Object.values(hosts).flat().map(x=>'https://'+x+'/*')});
  if(!granted)throw Error('Permissões não concedidas.');
  const key=$('key').value.trim();
  if(!key)throw Error('Pareie primeiro.');
  const resp=await fetch('http://127.0.0.1:8765/bridge/config',{method:'POST',headers:{'Content-Type':'application/json','X-Bridge-Key':key},body:'{}'});
  if(!resp.ok)throw Error('Servidor indisponível ou chave inválida.');
  const {urls}=await resp.json();
  const tabs=await chrome.tabs.query({}),lines=[],reports=[];
  for(const role of Object.keys(hosts)){
   try{
    const url=urls[role];if(!url)throw Error('Defina a URL no Lab e crie o experimento.');
    if(!hosts[role].includes(new URL(url).hostname))throw Error('Origem incorreta.');
    const matches=tabs.filter(t=>t.url===url);if(matches.length!==1)throw Error('Abra exatamente uma aba com esta conversa.');
    const sel=drafts[role]||defaultFor(role,url);
    const d=await inspect(matches[0],sel,role,url);
    if(generation!==scanGeneration)return;
    reports.push(LABELS[role]+'\n'+(d.diagnostic||''));
    const check=validationReport(d);
    if(!check.ok)throw Error(check.counts+' — '+check.issues+'. Valide individualmente.');
    verifiedAll[role]={url,selectors:sel,detectorVersion:3};lines.push(LABELS[role]+' ✓ '+check.counts+(check.deferred?' — botão de envio será verificado após digitar, antes de clicar.':'')+' · '+d.editorInfo+'\nDica de editor: '+sel.input+'\n'+d.preview);
   }catch(e){lines.push(LABELS[role]+' — '+e.message);reports.push(LABELS[role]+': '+e.message);}
  }
  if(generation!==scanGeneration)return;
  diagnostics=reports.join('\n\n');$('diagnostic').textContent=diagnostics;await chrome.storage.local.set({diagnostic:diagnostics});
  if(generation!==scanGeneration)return;
  $('scan-preview').textContent=lines.join('\n\n');$('authorize-all').disabled=!Object.keys(verifiedAll).length;
  status('Confira as prévias. Autorizar aplica somente os '+Object.keys(verifiedAll).length+' papéis validados neste teste; os demais precisam de nova validação.');
 }catch(e){status(e.message);}
};
$('authorize-all').onclick=async()=>{
 const generation=scanGeneration;
 const s=await chrome.storage.local.get(['pending']);
 if(s.pending){status('Há tarefa pendente.');return;}
 if(generation!==scanGeneration||!Object.keys(verifiedAll).length)return;
 bindings={...verifiedAll};
 for(const r of Object.keys(verifiedAll))delete drafts[r];
 await chrome.storage.local.set({bindings,drafts});invalidateScan();showBinding();
 status('Autorizado. '+Object.keys(bindings).length+'/4 papéis.');
 chrome.runtime.sendMessage({type:'lab-kick'});
};
$('pick').onclick=async()=>{
 reset();
 try{
  const role=$('role').value,field=$('pick-field').value;
  const granted=await chrome.permissions.request({origins:hosts[role].map(x=>'https://'+x+'/*')});
  if(!granted)throw Error('Permissão negada.');
  let [tab]=await chrome.tabs.query({active:true,currentWindow:true});
  if(!tab?.url||!hosts[role].includes(new URL(tab.url).hostname)){
   const key=$('key').value.trim();
   if(!key)throw Error('Abra a conversa do papel escolhido ou pareie o Lab.');
   const resp=await fetch('http://127.0.0.1:8765/bridge/config',{method:'POST',headers:{'Content-Type':'application/json','X-Bridge-Key':key},body:'{}'});
   if(!resp.ok)throw Error('Abra a conversa do papel escolhido.');
   const {urls}=await resp.json();
   const url=urls[role];
   const found=(await chrome.tabs.query({})).filter(x=>x.url===url);
   if(found.length!==1||!hosts[role].includes(new URL(url).hostname))throw Error('Abra exatamente uma aba da conversa configurada para este papel.');
   tab=found[0];
  }
  const id=crypto.randomUUID();
  await chrome.storage.local.set({pickRequest:{id,role,field,tabId:tab.id,url:tab.url,selectors:selectors()}});
  await chrome.scripting.executeScript({target:{tabId:tab.id},func:(id,field,url)=>{
    if(location.href!==url)throw Error('A conversa mudou antes da seleção visual.');
    let target=null,outline=null;
    const choose=e=>{
      const el=e.shiftKey?e.target.parentElement:e.target;
      if(!el?.closest)return el;
      if(field==='send'||field==='stop')return el.closest('button,[role="button"]')||el;
      if(field==='input')return el.closest('textarea,input,[contenteditable="true"],[contenteditable="plaintext-only"]')||el;
      if(field==='assistant')return el.closest('[data-dil-response][data-dil-message-id],model-response [id^="model-response-message-content"],model-response message-content,[data-message-author-role="assistant"] .markdown,[data-role="assistant"] .markdown,.qwen-markdown,.ds-markdown,[data-message-author-role="assistant"],[data-role="assistant"],model-response')||el;
      return el;
    };
    const remove=()=>{if(target)target.style.outline=outline||'';document.removeEventListener('pointerover',hover,true);document.removeEventListener('click',click,true);document.removeEventListener('keydown',key,true);};
    const hover=e=>{if(target)target.style.outline=outline||'';target=choose(e);if(!target?.style)return;outline=target.style.outline;target.style.outline='3px solid #29c17a';};
    const key=e=>{if(e.key==='Escape'){remove();e.stopPropagation();}};
    const click=e=>{
      e.preventDefault();e.stopImmediatePropagation();const el=choose(e);remove();
      if(!(el instanceof Element))return;
      if(field==='input'&&!(el instanceof HTMLTextAreaElement||el instanceof HTMLInputElement||el.isContentEditable)){
        alert('Clique dentro da área onde você realmente digita, não na borda ou no contêiner externo.');return;
      }
      let candidates=[];
      const tag=el.tagName.toLowerCase();
      if(field==='assistant'&&el.matches('[data-dil-response][data-dil-message-id]'))candidates.push('[data-dil-response][data-dil-message-id]');
      if(field==='assistant'&&el.id.startsWith('model-response-message-content')&&el.closest('model-response'))candidates.push('model-response [id^="model-response-message-content"]');
      if(field==='assistant'&&el.closest('[data-message-author-role="assistant"]')&&el.matches('.markdown'))candidates.push('[data-message-author-role="assistant"] .markdown');
      if(field==='assistant'&&el.closest('model-response')&&el.matches('message-content'))candidates.push('model-response message-content');
      if(field==='assistant'&&el.matches('[data-message-author-role="assistant"],[data-role="assistant"],model-response')){
       if(el.matches('model-response'))candidates.push('model-response');
       else candidates.push(el.hasAttribute('data-message-author-role')?'[data-message-author-role="assistant"]':'[data-role="assistant"]');
      }
      if(field==='send'||field==='stop'){
       const icon=el.querySelector('mat-icon[data-mat-icon-name]');
       if(icon)candidates.push('button:has(mat-icon[data-mat-icon-name="'+CSS.escape(icon.getAttribute('data-mat-icon-name'))+'"])');
      }
      if(el.id&&field!=='assistant'&&el.id!=='composer-submit-button')candidates.push('#'+CSS.escape(el.id));
      for(let attr of ['data-testid','data-role','data-message-author-role','aria-label','role','contenteditable']){
        if(el.hasAttribute(attr))candidates.push(tag+'['+attr+'="'+CSS.escape(el.getAttribute(attr))+'"]');
      }
      const cls=Array.from(el.classList).slice(0,4);
      for(let i=1;i<=cls.length;i++)candidates.push(tag+cls.slice(0,i).map(x=>'.'+CSS.escape(x)).join(''));
      let sel=candidates.find(c=>{try{const n=document.querySelectorAll(c);return field==='assistant'?n.length>0:n.length===1}catch{return false}});
      if(!sel){alert('Não encontrei um seletor estável. Escolha um elemento mais específico.');return;}
      chrome.runtime.sendMessage({type:'lab-picker',id,selector:sel}).then(r=>{if(!r?.ok)alert('Não foi possível salvar a seleção. Reabra a Bridge e tente novamente.');}).catch(()=>alert('Falha ao salvar a seleção.'));
    };
    document.addEventListener('pointerover',hover,true);document.addEventListener('click',click,true);document.addEventListener('keydown',key,true);
  },args:[id,field,tab.url]});
  if(!tab.active){await chrome.tabs.update(tab.id,{active:true});}
  window.close();
 }catch(e){status(e.message);}
};
$('probe').onclick=async()=>{
 reset();
 try{
  const role=$('role').value,sel=selectors(), generation=scanGeneration;
  // Empty hints are allowed: the detector can discover semantic controls.
  // Explicit user consent grants host access, never cookie access.
  const granted=await chrome.permissions.request({origins:hosts[role].map(x=>'https://'+x+'/*')});
  if(!granted)throw Error('Permissão necessária para validar a aba.');
  const [tab]=await chrome.tabs.query({active:true,currentWindow:true});
  const url=tab?.url, parsed=new URL(url);
  if(!hosts[role].includes(parsed.hostname)||parsed.protocol!=='https:')throw Error('Abra a conversa ativa do papel selecionado.');
  const data=await inspect(tab,sel,role,url);
  if(generation!==scanGeneration||role!==$('role').value)return;
  diagnostics=LABELS[role]+'\n'+(data.diagnostic||'');$('diagnostic').textContent=diagnostics;await chrome.storage.local.set({diagnostic:diagnostics});
  if(generation!==scanGeneration||role!==$('role').value)return;
  $('preview').textContent='URL: '+url+'\nEditor: '+data.input+' · Enviar: '+data.send+' · Respostas: '+data.assistant+' · Gerando: '+data.stop+'\nElemento: '+data.editorInfo+' · rascunho: '+data.draftLength+' caracteres\n\nPrévia:\n'+data.preview;
  const check=validationReport(data);
  if(!check.ok)throw Error(check.issues+'. Ajuste e valide novamente.');
  verified={role,url,selectors:sel,detectorVersion:3};$('authorize').disabled=false;status(check.deferred?'Confira a prévia. O envio será verificado após digitar, antes de clicar.':'Confira a prévia antes de autorizar.');
 }catch(e){status(e.message);}
};
$('authorize').onclick=async()=>{
 if(!verified)return;
 const selected=verified;
 const s=await chrome.storage.local.get(['pending']);
 if(s.pending){status('Há tarefa pendente. Aguarde ou resolva no Lab.');return;}
 if(verified!==selected)return;
 bindings[selected.role]={url:selected.url,selectors:selected.selectors,detectorVersion:3};
 delete drafts[selected.role];await chrome.storage.local.set({bindings,drafts});reset();invalidateScan();showBinding();status('Autorizado. '+Object.keys(bindings).length+'/4 papéis.');
 chrome.runtime.sendMessage({type:'lab-kick'});
};
$('copy-diagnostic').onclick=async()=>{
 try{await navigator.clipboard.writeText(diagnostics);status('Diagnóstico técnico copiado (sem texto das conversas).');}
 catch{status('Não consegui copiar automaticamente. Selecione o diagnóstico abaixo e copie manualmente.');}
};
$('clear').onclick=async()=>{
 if(!confirm('O Lab está pausado e a aba não está mais gerando? Isso NÃO cancela uma mensagem enviada.'))return;
 await chrome.storage.local.remove(['pending','result']);status('Tarefa local esquecida. Resolva o estado incerto no Lab antes de retomar.');
};
$('disconnect').onclick=async()=>{
 if(!confirm('Desparear sem enviar outras mensagens? Verifique se o Lab está pausado.'))return;
 await chrome.storage.local.remove(['key','bindings','pending','result','drafts','pickRequest','diagnostic','legacyDrafts']);
 for(const domains of Object.values(hosts))await chrome.permissions.remove({origins:domains.map(x=>'https://'+x+'/*')});
 await display();
};
display();

