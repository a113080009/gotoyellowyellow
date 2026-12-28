const { test } = require('node:test');
const assert = require('node:assert/strict');
const vm = require('node:vm');
const fs = require('node:fs');
class Element {
  constructor(tag = 'section') { this.tag = tag; this.children = []; this.events = {}; this.textContent = ''; this.value = ''; this.isConnected = true; }
  append(...nodes) { this.children.push(...nodes); }
  replaceChildren(...nodes) { this.children = nodes; }
  setAttribute() {}
  addEventListener(type, fn) { this.events[type] = fn; }
  emit(type) { return this.events[type]?.({preventDefault(){}}); }
  querySelectorAll(selector) { return this.children.flatMap(node => [...(selector.split(', ').includes(node.tag) ? [node] : []), ...node.querySelectorAll(selector)]); }
}
const settle = () => new Promise(resolve => setImmediate(resolve));
const find = (node, fn) => fn(node) ? node : node.children.map(child => find(child, fn)).find(Boolean);
const text = node => [node.textContent, ...node.children.map(text)].join(' ');
async function page({ session = {user:{id:'owner'}}, unlocked = ['y005'], rows = [], profile = {nickname:'小黃'}, handler } = {}) {
  const calls = [], storage = {}, root = new Element(); let onAuth, unsubscribed = false;
  const api = {
    auth:{onAuthStateChange:fn => { onAuth = fn; return {data:{subscription:{unsubscribe(){unsubscribed=true;}}}}; }},
    rpc:async(name,args) => {
      calls.push({name,args});
      if (handler) { const override = await handler(name,args); if (override) return override; }
      if (name === 'list_yellow_comments') return {data:rows.slice()};
      if (name === 'save_yellow_comment') rows = [{user_id:'owner',body:args.p_body,nickname:'小黃'}, ...rows.filter(row=>row.user_id!=='owner')];
      if (name === 'delete_yellow_comment') rows = rows.filter(row=>row.user_id!=='owner');
      return {data:null};
    },
  };
  const context = vm.createContext({
    window:{location:{pathname:'/index.html'},confirm:()=>true},
    document:{createElement:tag=>new Element(tag)},
    sessionStorage:{setItem:(key,value)=>{storage[key]=value;}}, setTimeout,
    YellowAccount:{client:async()=>api,session:async()=>session,unlockedIds:()=>unlocked,
      profile:async()=>profile,avatarUrl:async path=>'signed:'+path,login:async()=>{calls.push({name:'login'});}},
  });
  vm.runInContext(fs.readFileSync('comments.js','utf8'),context);
  const dispose = context.window.YellowComments.mount(root,{id:'y005'},[]); await settle();
  return {root,calls,storage,dispose,onAuth,get unsubscribed(){return unsubscribed;}};
}
test('未登入不讀取評論、顯示指定提示，登入保留安全返回卡片',async()=>{
  const p=await page({session:null});
  assert.match(text(p.root),/登入後才可以評論與查看評論/); assert.equal(p.calls.length,0);
  await find(p.root,n=>n.tag==='button').emit('click');
  assert.equal(p.calls[0].name,'login');
  assert.deepEqual(JSON.parse(p.storage.yellow_comment_return),{page:'index.html',cardId:'y005'});
});
test('已登入但未抽到，不讀取評論或提供表單',async()=>{
  const p=await page({unlocked:[]});
  assert.match(text(p.root),/抽到這個黃黃後/); assert.equal(p.calls.length,0);
  assert.equal(find(p.root,n=>n.tag==='form'),undefined);
});
test('每人每張編輯原評論；HTML 內容只當文字，刪除僅傳卡片 ID',async()=>{
  const p=await page({rows:[{user_id:'owner',body:'<img onerror=bad()>',nickname:'<script>'}]});
  assert.match(text(p.root),/<img onerror=bad\(\)>/);
  let input=find(p.root,n=>n.tag==='textarea'); assert.equal(input.value,'<img onerror=bad()>');
  input.value=' 修改過 '; find(p.root,n=>n.tag==='form').emit('submit'); await settle();
  assert.equal(p.calls.find(c=>c.name==='save_yellow_comment').args.p_body,'修改過');
  find(p.root,n=>n.textContent==='刪除我的評論').emit('click'); await settle();
  const deletion=p.calls.find(c=>c.name==='delete_yellow_comment'); assert.deepEqual(Object.keys(deletion.args),['p_card_id']);
  assert.match(text(p.root),/這個黃黃還沒有評論/);
});
test('80 字限制與失敗保留草稿，重複按送出只發一次請求',async()=>{
  let finish; const p=await page({handler:async name=>name==='save_yellow_comment' ? await new Promise(resolve=>{finish=resolve;}) : null});
  const input=find(p.root,n=>n.tag==='textarea'), form=find(p.root,n=>n.tag==='form');
  input.value='黃'.repeat(81); form.emit('submit'); await settle();
  assert.equal(p.calls.filter(c=>c.name==='save_yellow_comment').length,0);
  input.value='我的草稿';form.emit('submit');form.emit('submit');await settle();
  assert.equal(p.calls.filter(c=>c.name==='save_yellow_comment').length,1);
  finish({error:{code:'network'}});await settle();
  assert.equal(input.value,'我的草稿');assert.equal(input.disabled,false); assert.match(text(p.root),/操作未完成/);
});
test('讀取失敗不顯示空列表，可重新整理，收起與展開不遺漏評論',async()=>{
  let fail=true;
  const p=await page({rows:Array.from({length:5},(_,i)=>({user_id:'u'+i,body:'comment'+i,nickname:'朋友'})),
    handler:async name=>{if(name==='list_yellow_comments'&&fail){fail=false;return {error:{code:'offline'}};}}});
  assert.doesNotMatch(text(p.root),/這個黃黃還沒有評論/);
  find(p.root,n=>n.textContent==='重新整理評論').emit('click');await settle();
  assert.doesNotMatch(text(p.root),/comment4/);
  find(p.root,n=>n.textContent==='查看全部評論（5）').emit('click');
  assert.match(text(p.root),/comment4/);
  assert.equal(find(p.root,n=>n.textContent==='刪除我的評論'),undefined);
});
test('切換卡片後舊請求不會填回已關閉區域，並釋放登入監聽',async()=>{
  let finish; const p=await page({handler:async name=>name==='list_yellow_comments' ? await new Promise(resolve=>{finish=resolve;}) : null});
  p.dispose(); finish({data:[{user_id:'old',nickname:'舊卡',body:'不應出現'}]});await settle();
  assert.equal(p.root.children.length,0);assert.equal(p.root.hidden,true);assert.equal(p.unsubscribed,true);
});
test('沒有暱稱設定的帳號能看評論，先設定才可發表',async()=>{
  const p=await page({profile:null}); assert.match(text(p.root),/先設定暱稱與頭像/);
  assert.equal(find(p.root,n=>n.tag==='form'),undefined);
  assert.equal(find(p.root,n=>n.tag==='a').href,'profile.html');
});

test('展開列表保留未送出草稿，登出立即清空顯示的評論',async()=>{
  const p=await page({rows:Array.from({length:4},(_,i)=>({user_id:'u'+i,body:'評論'+i,nickname:'朋友'}))});
  const input=find(p.root,n=>n.tag==='textarea');input.value='尚未送出';input.emit('input');
  find(p.root,n=>n.textContent==='查看全部評論（4）').emit('click');
  assert.equal(find(p.root,n=>n.tag==='textarea').value,'尚未送出');
  p.onAuth('SIGNED_IN',{user:{id:'owner'}});await settle();
  assert.equal(find(p.root,n=>n.tag==='textarea').value,'尚未送出');
  p.onAuth('SIGNED_OUT');
  assert.doesNotMatch(text(p.root),/評論0/);p.dispose();await settle();
});
