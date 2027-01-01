// Shared DOM detector, loaded in the extension's isolated world only.
// Never reads network data, hidden reasoning, cookies or site application state.
(() => {
 // Observed in the user's actual ChatGPT response DOM (31 Dec 2026).
 const chatgptResponse='[data-dil-response][data-dil-message-id]';
 const profiles={
  C:{roots:chatgptResponse+',[data-message-author-role="assistant"],[data-role="assistant"],[data-author="assistant"],[data-turn="assistant"],[data-author-role="assistant"]',content:chatgptResponse+',.markdown,.markdown-new,.prose,[data-testid="assistant-message-content"],[data-testid="message-content"],[data-message-content]',edit:'#prompt-textarea,[data-testid="prompt-textarea"],.ProseMirror[contenteditable]',scope:'form,[data-testid*="composer"],[id*="composer"]'},
  G:{roots:'model-response,[data-message-author-role="assistant"],[data-role="assistant"]',content:'[id^="model-response-message-content"],message-content,.model-response-text,.markdown',edit:'rich-textarea [contenteditable],.ql-editor[contenteditable]',scope:'input-area,rich-textarea,form,[class*="input-area"]'},
  Q:{roots:'[data-role="assistant"],[data-message-author-role="assistant"]',content:'.markdown,.qwen-markdown',edit:'textarea,[contenteditable][role="textbox"]',scope:'form,[class*="composer"],[class*="chat-input"]'},
  D:{roots:'[data-role="assistant"],[data-message-author-role="assistant"]',content:'.ds-markdown,.markdown',edit:'#chat-input,textarea.ds-scroll-area,textarea[placeholder]',scope:'form,[class*="composer"],[class*="chat-input"]'}
 };
 const thoughts='details,model-thoughts,[data-testid*="thinking"],[data-testid*="reasoning"],[data-role="reasoning"],[aria-label="Thinking"]';
 const user='[data-message-author-role="user"],[data-role="user"],[data-author="user"],user-query';
 const noEditor='[role="dialog"],[role="search"],[data-message-author-role],model-response,user-query,'+chatgptResponse;
 const buttons='button,[role="button"],input[type="submit"]';
 const query=(root,sel)=>{try{return sel?Array.from(root.querySelectorAll(sel)):[]}catch{return []}};
 const visible=e=>!!e&&e.getClientRects().length>0&&!e.closest?.('[hidden],[inert],[aria-hidden="true"]')&&getComputedStyle(e).visibility!=='hidden'&&getComputedStyle(e).display!=='none';
 const find=(s,root=document)=>query(root,s).filter(visible);
 const matches=(e,s)=>{try{return !!s&&e.matches(s)}catch{return false}};
 const attr=(e,k)=>e?.getAttribute?.(k)||'';
 const enabled=e=>!e.disabled&&!e.readOnly&&!e.closest?.('[inert],[aria-disabled="true"]');
 const value=e=>e?(matches(e,'textarea,input')?e.value:e.innerText||''):'';
 const editable=e=>visible(e)&&enabled(e)&&!e.closest?.(noEditor)&&(matches(e,'textarea,input[type="text"],input:not([type])')||e.isContentEditable);
 const name=e=>[attr(e,'aria-label'),attr(e,'title'),attr(e,'data-tooltip'),attr(e,'mattooltip'),attr(e,'data-testid'),e.id||'',attr(e,'name')].filter(Boolean).join(' ');
 const friendly=e=>!e?'—':(e.tagName||'?').toLowerCase()+(e.id?'#'+e.id:'')+(name(e)?' ('+name(e).slice(0,100)+')':'');
 const distinct=a=>[...new Set(a)];
 const outer=a=>a.filter(x=>!a.some(y=>x!==y&&y.contains(x)));
 const normalize=t=>t.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[_-]/g,' ');
 const editingLabel=/\b(prompt|message|mensagem|ask|pergunt|digite|type|escrev|chat|convers|gemini|deepseek|qwen)\w*/i;
 const otherEditor=/\b(search|buscar|pesquis|filter|filtro|rename|renome|title|titulo)\w*/i;
 // Providers may localize these labels. Keep the vocabulary narrow: a generic
 // unlabeled button is still rejected unless the operator calibrated it.
 const sendWords=/\b(send|submit|enviar|envie|enviar mensagem|enviar pedido)\b|发送|送出/i;
 const stopWords=/\b(stop|parar|interromper|interrompa|cancel generation|cancelar geracao)\b|停止|取消生成/i;
 const otherControl=/\b(voice|audio|microphone|microfone|voz|record|gravar|dictat|ditado|attach|anex|upload|carregar|share|compartilh|copy|copiar|search|pesquis|regenerate|regener|retry|repetir|scroll|rolar|read aloud|ler em voz|edit|editar|menu)\w*/i;
 function rank(items,threshold,margin=15){
  const list=items.sort((a,b)=>b.score-a.score);
  const best=list[0],next=list[1];
  const ok=best&&best.score>=threshold&&(!next||best.score-next.score>=margin);
  return {element:ok?best.el:null,score:best?.score||0,ambiguous:!!best&&best.score>=threshold&&!ok,candidates:list.slice(0,4).map(x=>friendly(x.el)+' ['+x.score+']')};
 }
 function editor(role,s={}){
  const p=profiles[role];if(!p)return rank([],70);
  const explicit=find(s.input).flatMap(e=>editable(e)?[e]:find('textarea,input,[contenteditable]',e).filter(editable));
  const options=distinct([...explicit,...find('textarea,[contenteditable="true"],[contenteditable="plaintext-only"]').filter(editable)]);
  const scored=options.map(el=>{
   const label=normalize(name(el)+' '+attr(el,'placeholder')+' '+attr(el,'data-placeholder'));
   let score=0;
   if(explicit.includes(el))score+=65;
   if(matches(el,p.edit))score+=85;
   if(el.closest(p.scope))score+=30;
   if(el.isContentEditable)score+=15;
   if(el.closest('input-area,rich-textarea,[data-testid*="composer"],[id*="composer"]'))score+=15;
   if(editingLabel.test(label))score+=35;
   if(attr(el,'role')==='textbox')score+=15;
   if(matches(el,'textarea'))score+=15;
   if(otherEditor.test(label))score-=120;
   return {el,score};
  });
  return rank(scored,65);
 }
 function distance(input,el){
  if(!input)return Infinity;
  let a=input;
  for(let i=0;a&&i<=7;i++,a=a.parentElement){
   if(a===document.body||a===document.documentElement)break;
   if(a.contains(el))return i;
  }
  return Infinity;
 }
 function control(role,s={},field,input){
  const p=profiles[role];if(!p)return rank([],80);
  const explicit=distinct(find(s[field]).map(e=>e.closest?.(buttons)).filter(Boolean));
  const pool=distinct([...explicit,...find(buttons)]);
  const scored=[];
  for(const el of pool){
   if(!visible(el)||!enabled(el)||el.closest(user+','+thoughts+','+p.roots+',[role="dialog"]'))continue;
   const primary=normalize([attr(el,'aria-label'),attr(el,'title'),attr(el,'data-tooltip'),attr(el,'mattooltip'),(el.innerText||'').trim().slice(0,50)].filter(Boolean).join(' '));
   const shared=el.id==='composer-submit-button';
   const metadata=normalize([attr(el,'data-testid'),shared?'':el.id||'',attr(el,'name')].join(' '));
   const icon=normalize(query(el,'mat-icon,[data-mat-icon-name],[data-icon],[aria-label]').map(x=>attr(x,'data-mat-icon-name')||attr(x,'data-icon')||attr(x,'aria-label')||x.innerText||'').join(' '));
   const semanticLabel=primary+' '+icon;
   const hasAction=sendWords.test(semanticLabel)||stopWords.test(semanticLabel)||otherControl.test(semanticLabel)||/^(arrow upward|arrow up)$/.test(icon);
   const label=hasAction?semanticLabel:metadata+' '+semanticLabel;
   const send=sendWords.test(label)||/^(send|arrow upward|arrow up|发送|送出)$/.test(icon);
   const stop=stopWords.test(label)||/^(stop|stop circle|stop square|停止|取消生成)$/.test(icon);
   // A changing composer button must never be confused with voice or stop.
   if(otherControl.test(label)||(field==='send'&&stop)||(field==='stop'&&send))continue;
   const semantic=field==='send'?send:stop;
   const dist=distance(input,el);
   let sameScope=!input&&!!el.closest(p.scope);
   for(let a=input;a&&a!==document.body;a=a.parentElement){if(matches(a,p.scope)&&a.contains(el)){sameScope=true;break;}}
   const near=Number.isFinite(dist)&&dist<=6;
   const selected=explicit.includes(el);
   // Do not use unlabelled generic buttons unless explicitly calibrated
   // and in the composer's own neighbourhood. Never infer from position alone.
   if(!semantic&&(!selected||explicit.length!==1||!near||shared||(field==='stop'&&find(s.send).includes(el))))continue;
   if(semantic&&!primary&&!sameScope&&!selected&&icon)continue;
   if(!near&&!sameScope&&(!selected||input))continue;
   let score=(semantic?90:0)+(selected?45:0)+(sameScope?30:0)+(near?Math.max(5,30-dist*4):0);
   if(!near&&!sameScope)score-=30;
   if(!semantic&&selected&&near)score=Math.max(score,80);
   scored.push({el,score});
  }
  return rank(scored,80);
 }
 const key=e=>e&&(attr(e,'data-message-id')||attr(e,'data-dil-message-id')||attr(e,'data-turn-id')||attr(e,'data-response-id')||e.id||'');
 const clean=e=>!e.closest?.(thoughts+','+user);
 function assistant(role,s={}){
  const p=profiles[role];if(!p)return {count:0,last:'',roots:[],keys:[],anchor:null};
  let roots=outer(query(document,p.roots).filter(x=>clean(x)&&(visible(x)||find(p.content,x).length)));
  const hints=find(s.assistant).filter(clean);
  let method='turno semântico';
  // Legacy Q/D markup or a calibrated, repeatable content selector. A broad
  // selector (div, p, *, etc.) is not a valid substitute for assistant turns.
  if(!roots.length){
   const candidate=typeof s.assistant==='string'&&/(assistant|response|message-content|qwen-markdown|ds-markdown)/i.test(s.assistant)?hints:[];
   const known=role==='Q'?find('.qwen-markdown'):role==='D'?find('.ds-markdown'):[];
   roots=outer(distinct([...known,...candidate]).filter(clean));
   method='bloco de resposta calibrado';
  }
  const root=roots.at(-1);
  let last='',blocks=[];
  if(root){
   // Prefer narrowly scoped provider content over a manually selected
   // surrounding turn (which can include action labels or thinking UI).
   const observed=role==='C'?(matches(root,chatgptResponse)?[root]:outer(find(chatgptResponse,root))):[];
   // The observed response container is the full rendered answer. Prefer
   // that container to incidental prose fragments nested in its content.
   const known=observed.length?observed:outer(find(p.content,root).filter(x=>clean(x)&&!query(x,thoughts).length));
   const selected=outer(hints.filter(x=>root.contains(x)&&x!==root));
   blocks=known.length?known:selected;
   if(!blocks.length&&method==='bloco de resposta calibrado'&&!query(root,buttons).length)blocks=[root];
   else if(!blocks.length&&matches(root,p.content))blocks=[root];
   // Explicit assistant root with plain text, not one wrapping tool/thought
   // widgets or action buttons. Fail closed for richer unknown layouts.
   else if(!blocks.length&&!query(root,thoughts+','+buttons).length&&root.innerText?.trim())blocks=[root];
   blocks=blocks.filter(x=>clean(x)&&!query(x,thoughts).length);
   last=blocks.map(x=>x.innerText||'').join('\n');
  }
  return {count:roots.length,last,roots,keys:roots.map(key).filter(Boolean),anchor:root,key:key(root),method,blocks:blocks.length};
 }
 function isNew(b,a){
  if(!a.anchor||b.roots.includes(a.anchor))return false;
  if(a.key&&b.keys.includes(a.key))return false;
  return a.count>b.count||!!(a.key&&b.keys.length&&!b.keys.includes(a.key));
 }
 function busy(role,s,input,current){
  const active=control(role,s,'stop',input);
  // aria-busy and known streaming marker belong to the conversation, not the
  // entire site (which may load unrelated resources).
  const a=current||assistant(role,s);
  const streaming=a.anchor&&(matches(a.anchor,'[aria-busy="true"],[data-is-streaming="true"],.result-streaming')||query(a.anchor,'[aria-busy="true"],[data-is-streaming="true"],.result-streaming').some(visible));
  return !!(active.element||active.ambiguous||streaming);
 }
 function inspect(role,s={}){
  const i=editor(role,s),a=assistant(role,s),send=control(role,s,'send',i.element),stop=control(role,s,'stop',i.element);
  return {input:i.element?1:0,matches:i.candidates.length,editorInfo:friendly(i.element),draftLength:value(i.element).trim().length,send:send.ambiguous?2:send.element?1:0,assistant:a.count,stop:busy(role,s,i.element,a)?1:0,preview:a.last.slice(0,800),
   diagnostic:'Editor: '+i.candidates.join(' | ')+'\nEnviar: '+send.candidates.join(' | ')+'\nParar: '+stop.candidates.join(' | ')+'\nResposta: '+a.method+', '+a.count+' turno(s), '+a.blocks+' bloco(s)'+(i.ambiguous?'\nEditor ambíguo.':'')+(send.ambiguous?'\nEnvio ambíguo.':'')};
 }
 globalThis.PalukDetect=Object.freeze({find,visible,editor,control,assistant,isNew,busy,inspect,value,friendly,editable});
})();
