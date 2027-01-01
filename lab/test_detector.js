// Dependency-free DOM-shaped fixtures exercising the actual shared detector.
// CSS support below is intentionally limited to the selectors the detector uses.
// These are synthetic layouts, not snapshots from the providers.
const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const source=fs.readFileSync(path.join(__dirname,'chrome-bridge/detector.js'),'utf8');
function split(s,sep){
 const out=[];let start=0,depth=0,quote='';
 for(let i=0;i<s.length;i++){
  const c=s[i];
  if(quote){if(c===quote&&s[i-1]!=='\\')quote='';continue;}
  if(c==='"'||c==="'"){quote=c;continue;}
  if(c==='['||c==='(')depth++;
  if(c===']'||c===')')depth--;
  if(!depth&&(sep===','?c===',':/\s/.test(c))){if(s.slice(start,i).trim())out.push(s.slice(start,i).trim());start=i+1;}
 }
 if(s.slice(start).trim())out.push(s.slice(start).trim());
 return out;
}
function simple(el,s){
 const tag=s.match(/^[a-z][\w-]*/i);if(tag){if(el.tagName!==tag[0].toUpperCase())return false;s=s.slice(tag[0].length);}
 while(s){
  let m;
  if((m=s.match(/^([.#])([\w-]+)/))){if(m[1]==='#'?el.id!==m[2]:!el.classList.includes(m[2]))return false;}
  else if((m=s.match(/^\[([\w-]+)(?:(\*=|\^=|=)"([^"]*)")?\]/))){
   const v=el.getAttribute(m[1]);if(v===null)return false;
   if(m[2]==='='&&v!==m[3]||m[2]==='*='&&!v.includes(m[3])||m[2]==='^='&&!v.startsWith(m[3]))return false;
  }else if((m=s.match(/^:(not|has)\(([^)]*)\)/))){if(m[1]==='not'?el.matches(m[2]):!el.querySelectorAll(m[2]).length)return false;}
  else throw Error('Unsupported fixture selector: '+s);
  s=s.slice(m[0].length);
 }
 return true;
}
function matches(el,s){
 return split(s,',').some(sel=>{
  const parts=split(sel,' ');let x=el;if(!simple(x,parts.pop()))return false;
  while(parts.length){const part=parts.pop();x=x.parentElement;while(x&&!simple(x,part))x=x.parentElement;if(!x)return false;}
  return true;
 });
}
class El{
 constructor(tag,attrs={},text='',children=[]){this.tagName=tag.toUpperCase();this.attrs={...attrs};this.text=text;this.children=[];this.parentElement=null;this.value='';children.forEach(x=>this.append(x));}
 append(x){x.parentElement=this;this.children.push(x);return x;}
 remove(x){this.children=this.children.filter(a=>a!==x);x.parentElement=null;}
 get id(){return this.attrs.id||'';}get classList(){return (this.attrs.class||'').split(/\s+/);}
 get disabled(){return 'disabled' in this.attrs;}get readOnly(){return 'readonly' in this.attrs;}
 get isContentEditable(){return ['true','plaintext-only'].includes(this.attrs.contenteditable);}
 get innerText(){return [this.text,...this.children.map(x=>x.innerText)].filter(Boolean).join('\n');}
 getAttribute(k){return this.attrs[k]??null;}
 getClientRects(){return this.attrs.hidden!==undefined?[]:[{}];}
 matches(s){return matches(this,s);}
 closest(s){for(let x=this;x;x=x.parentElement)if(x.matches(s))return x;return null;}
 contains(x){return x===this||this.children.some(y=>y.contains(x));}
 querySelectorAll(s){const all=[];const visit=e=>{for(const c of e.children){if(c.matches(s))all.push(c);visit(c);}};visit(this);return all;}
}
const e=(tag,attrs,text,children)=>new El(tag,attrs,text,children);
function fixture(children){
 const body=e('body',{},'',children),html=e('html',{},'',[body]);
 const doc={body,documentElement:html,querySelectorAll:s=>html.querySelectorAll(s)};
 const ctx={document:doc,getComputedStyle:()=>({visibility:'visible',display:'block'})};
 vm.createContext(ctx);vm.runInContext(source,ctx);
 return {d:ctx.PalukDetect,body};
}
const stale={input:'#stale-editor',send:'#stale-send',stop:'#stale-stop',assistant:'#stale-response'};
const rich=e('div',{id:'prompt-textarea',contenteditable:'true',role:'textbox','aria-label':'Message ChatGPT'});
const search=e('input',{type:'text',placeholder:'Search conversations'});
const voice=e('button',{id:'composer-submit-button','aria-label':'Start voice mode'});
const unlabeled=e('button',{id:'composer-submit-button'});
const send=e('button',{'aria-label':'Send prompt','data-testid':'send-button'});
const stop=e('button',{id:'composer-submit-button','aria-label':'Stop generating','data-testid':'stop-button'});
const old=e('article',{'data-turn':'assistant','data-message-id':'old'},'',[e('div',{class:'markdown'},'old answer')]);
const user=e('article',{'data-message-author-role':'user'},'',[e('div',{class:'markdown'},'never capture')]);
const form=e('form',{},'',[rich,voice]);
const c=fixture([search,user,old,form]);
assert.equal(c.d.editor('C',stale).element,rich);
assert.equal(c.d.control('C',{send:'#composer-submit-button'},'send',rich).element,null);
assert.equal(c.d.busy('C',stale,rich),false);
assert.equal(c.d.inspect('C',stale).preview,'old answer');
form.remove(voice);form.append(unlabeled);assert.equal(c.d.control('C',{send:'#composer-submit-button'},'send',rich).element,null);form.remove(unlabeled);form.append(send);
assert.equal(c.d.control('C',stale,'send',rich).element,send);
const duplicate=form.append(e('button',{'aria-label':'Send prompt','data-testid':'send-button'}));
assert.equal(c.d.control('C',stale,'send',rich).ambiguous,true);
form.remove(duplicate);form.remove(send);form.append(stop);
assert.equal(c.d.control('C',{send:'#composer-submit-button'},'send',rich).element,null);
assert.equal(c.d.busy('C',stale,rich),true);
const baseline=c.d.assistant('C',stale);
const newer=e('article',{'data-turn':'assistant','data-message-id':'new'},'',[
 e('details',{},'',[e('div',{class:'markdown'},'thinking widget')]),
 e('div',{class:'markdown'},'first'),e('div',{class:'markdown'},'second')
]);
c.body.append(newer);
const result=c.d.assistant('C',stale);
assert.equal(result.last,'first\nsecond');assert.equal(c.d.isNew(baseline,result),true);
c.body.remove(newer);const rerender=e('article',{'data-turn':'assistant','data-message-id':'old'},'',[e('div',{class:'markdown'},'old changed')]);
c.body.remove(old);c.body.append(rerender);
assert.equal(c.d.isNew(baseline,c.d.assistant('C',stale)),false);
c.body.remove(rerender);c.body.append(newer);
assert.equal(c.d.isNew(baseline,c.d.assistant('C',stale)),true); // virtualization, same count, new durable ID

const ge=e('div',{class:'ql-editor',contenteditable:'true'},'');
const gsend=e('button',{},'',[e('mat-icon',{'data-mat-icon-name':'arrow_upward'},'arrow_upward')]);
const gvoice=e('button',{'aria-label':'Microfone'},'');
const gr=e('model-response',{},'',[e('message-content',{id:'model-response-message-content_0'},'PRONTO')]);
const ga=e('input-area',{},'',[e('rich-textarea',{},'',[ge]),gsend,gvoice]);
const g=fixture([gr,ga]);
assert.equal(g.d.editor('G',stale).element,ge);
assert.equal(g.d.control('G',stale,'send',ge).element,gsend);
assert.equal(g.d.inspect('G',stale).preview,'PRONTO');
assert.equal(g.d.assistant('G',{assistant:'#model-response-message-content_0'}).last,'PRONTO');
const gb=g.d.assistant('G',stale);
const newg=e('model-response',{'aria-busy':'true'},'',[e('message-content',{id:'model-response-message-content_1'},'PRONTO')]);
g.body.append(newg);
assert.equal(g.d.isNew(gb,g.d.assistant('G',{assistant:'#model-response-message-content_0'})),true);
assert.equal(g.d.busy('G',stale,ge),true);
delete newg.attrs['aria-busy'];ga.remove(gsend);
const gstop=ga.append(e('button',{},'',[e('mat-icon',{'data-mat-icon-name':'stop'},'stop')]));
assert.equal(g.d.control('G',stale,'stop',ge).element,gstop);
assert.equal(g.d.control('G',stale,'send',ge).element,null);
ga.remove(gstop);
const custom=ga.append(e('button',{id:'custom-action'},''));
assert.equal(g.d.control('G',{send:'#custom-action'},'send',ge).element,custom);
assert.equal(g.d.control('G',stale,'send',ge).element,null);
const other=e('input-area',{},'',[e('rich-textarea',{},'',[e('div',{class:'ql-editor',contenteditable:'true'},'')])]);
g.body.append(other);assert.equal(g.d.editor('G',stale).ambiguous,true);
g.body.remove(other);
ge.attrs.hidden='';assert.equal(g.d.editor('G',stale).element,null);delete ge.attrs.hidden;
assert.equal(g.d.inspect('G',{input:'[',send:'[',assistant:'[',stop:'['}).input,1);
for(const [role,cls] of [['Q','qwen-markdown'],['D','ds-markdown']]){
 const q=e('textarea',{placeholder:'Type message'}),b=e('button',{'aria-label':'Enviar'});
 const f=fixture([e('div',{class:cls},'ready'),e('form',{},'',[q,b])]);
 assert.equal(f.d.editor(role,stale).element,q);
 assert.equal(f.d.control(role,stale,'send',q).element,b);
 assert.equal(f.d.assistant(role,stale).last,'ready');
}
// DeepSeek/Qwen can expose localized labels. They must remain semantic and
// must not be confused with a stop control.
const zhInput=e('textarea',{placeholder:'Message DeepSeek'});
const zhSend=e('button',{'aria-label':'发送'});
const zhStop=e('button',{'aria-label':'停止'});
const zhForm=e('form',{},'',[zhInput,zhSend]);
const zh=fixture([e('div',{class:'ds-markdown'},'ready'),zhForm]);
assert.equal(zh.d.editor('D',{}).element,zhInput);
assert.equal(zh.d.control('D',{},'send',zhInput).element,zhSend);
zhForm.remove(zhSend);zhForm.append(zhStop);
assert.equal(zh.d.control('D',{},'send',zhInput).element,null);
assert.equal(zh.d.control('D',{},'stop',zhInput).element,zhStop);
// Regression based on the actual ChatGPT structure inspected by the operator:
// generated class names are deliberately arbitrary; the response attributes
// persist across messages and the identity changes for a new message.
const observed=(id,children)=>e('div',{'dir':'auto',class:'random-class','data-dil-response':'','data-dil-message-id':id,'data-direction':'col'},'',children);
const observedOld=observed('old-observed',[e('p',{},'Parágrafo inicial'),e('div',{class:'prose'},'Bloco intermediário'),e('p',{},'Parágrafo final')]);
const unrelated=e('div',{'data-dil-message-id':'user-id'},'Texto que não pertence à resposta');
const observedWrap=e('div',{'data-markdown-copy':'contents'},'',[observedOld]);
const cActual=fixture([unrelated,observedWrap,e('form',{},'',[e('div',{contenteditable:'true','aria-label':'Trabalhe com o ChatGPT',role:'textbox'})])]);
const observedBaseline=cActual.d.assistant('C',stale);
assert.equal(observedBaseline.count,1);
assert.equal(observedBaseline.key,'old-observed');
assert.equal(observedBaseline.last,'Parágrafo inicial\nBloco intermediário\nParágrafo final');
assert.equal(cActual.d.inspect('C',stale).preview,observedBaseline.last);
const observedNext=observed('new-observed',[e('p',{},'Resposta seguinte')]);
cActual.body.append(observedNext);
assert.equal(cActual.d.isNew(observedBaseline,cActual.d.assistant('C',stale)),true);
assert.equal(cActual.d.assistant('C',stale).last,'Resposta seguinte');
cActual.body.remove(observedWrap);
assert.equal(cActual.d.isNew(observedBaseline,cActual.d.assistant('C',stale)),true);
cActual.body.remove(observedNext);
cActual.body.append(observed('old-observed',[e('p',{},'Mesmo turno remontado')]));
assert.equal(cActual.d.isNew(observedBaseline,cActual.d.assistant('C',stale)),false);
console.log('Detector compartilhado: regressões passaram (inclui ChatGPT observado e controles localizados de Qwen/DeepSeek).');
