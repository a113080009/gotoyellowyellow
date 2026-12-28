const { test } = require('node:test');
const assert = require('node:assert/strict');
const vm = require('node:vm');
const fs = require('node:fs');
class Element {
  constructor(value='') { this.value=value;this.children=[];this.events={};this.files=[];this.classList={toggle(){}}; }
  addEventListener(type,fn){this.events[type]=fn;}
  async emit(type){await this.events[type]?.({preventDefault(){}});}
  replaceChildren(...items){this.children=items;this.value=items[0]?.value||'';}
  add(item){this.children.push(item);}
  querySelectorAll(){return [];}
  reset(){}
}
const settle=()=>new Promise(resolve=>setImmediate(resolve));
async function page({session={user:{id:'owner'}},profile=null,save=async()=>{},returnTarget=null}={}){
  const ids=['profile-form','player-login','profile-status','avatar-kind','avatar-card','avatar-file','avatar-preview',
    'player-nickname','profile-save','google-login','photo-fields','card-fields','profile-title','player-logout','comment-return'];
  const els=Object.fromEntries(ids.map(id=>[id,new Element()]));
  els['profile-form'].reset=()=>{els['avatar-kind'].value='default';};
  const calls={upload:0,save:[],revoked:[]};let onAuth;
  const context=vm.createContext({
    document:{getElementById:id=>els[id]},
    window:{YELLOW_BUILTIN_GALLERY:[],location:{search:'',hash:'',pathname:'/profile.html'},addEventListener(){}},
    YellowAccount:{
      client:async()=>({auth:{onAuthStateChange:fn=>{onAuth=fn;}}}),session:async()=>session,
      profile:async()=>profile,unlockedIds:()=>['y005'],avatarUrl:async path=>'signed:'+path,
      preparePhoto:async()=>new Blob(['jpeg'],{type:'image/jpeg'}),
      uploadAvatar:async()=>{calls.upload++;return 'owner/avatar.jpg';},
      save:async values=>{calls.save.push({...values});await save(values);},logout:async()=>{},
    },
    YellowCloud:{catalog:async()=>[
      {id:'y005',quote:'已抽到',rarity:'SR',src:'unlocked.jpg'},
      {id:'y006',quote:'未抽到',rarity:'SSR',src:'locked.jpg'},
    ]},
    Option:function(text,value){const e=new Element(value);e.textContent=text;return e;},
    URL:{createObjectURL:()=> 'blob:preview',revokeObjectURL:url=>calls.revoked.push(url)},
    sessionStorage:{getItem:()=>JSON.stringify(returnTarget)},
    URLSearchParams,history:{replaceState(){}},setTimeout:fn=>{fn();},
  });
  vm.runInContext(fs.readFileSync('profile.js','utf8'),context);await settle();
  return {els,calls,onAuth};
}
test('首次登入顯示預設頭像與空暱稱，只能新選本機已解鎖卡片',async()=>{
  const {els}=await page();
  assert.equal(els['profile-form'].hidden,false);
  assert.equal(els['player-nickname'].value,'');
  assert.equal(els['avatar-preview'].src,'assets/avatar-default.svg');
  assert.deepEqual(els['avatar-card'].children.map(el=>el.value),['','y005']);
});

test('評論登入返回只接受本站已知頁面；首次登入先完成暱稱設定',async()=>{
  const p=await page({returnTarget:{page:'yellow.html',cardId:'y005'}});
  assert.equal(p.els['comment-return'].hidden,true);
  p.els['player-nickname'].value='新朋友';await p.els['profile-form'].emit('submit');
  assert.equal(p.els['comment-return'].hidden,false);
  assert.equal(p.els['comment-return'].href,'yellow.html?card=y005');
  const bad=await page({profile:{nickname:'朋友',avatar_kind:'default'},returnTarget:{page:'https://evil.example/',cardId:'y005'}});
  assert.equal(bad.els['comment-return'].hidden,true);
});
test('下次登入讀取已儲存暱稱與照片，不要求再次設定',async()=>{
  const {els}=await page({profile:{nickname:'小黃',avatar_kind:'upload',avatar_path:'owner/saved.jpg'}});
  assert.equal(els['player-nickname'].value,'小黃');
  assert.equal(els['avatar-preview'].src,'signed:owner/saved.jpg');
  assert.equal(els['profile-title'].textContent,'我的暱稱與頭像');
});
test('跨裝置沒有該卡收藏時，保留已儲存的卡片頭像',async()=>{
  const {els}=await page({profile:{nickname:'小黃',avatar_kind:'card',avatar_card_id:'y006'}});
  assert.equal(els['avatar-card'].value,'y006');
  assert.equal(els['avatar-preview'].src,'locked.jpg');
});
test('照片已上傳但儲存失敗時保留預覽，重試不重複上傳',async()=>{
  let attempts=0;
  const {els,calls}=await page({save:async()=>{if(++attempts===1)throw new Error('暫時斷線');}});
  els['player-nickname'].value='小黃';els['avatar-kind'].value='upload';
  els['avatar-file'].files=[{name:'test.jpg'}];await els['avatar-file'].emit('change');
  await els['profile-form'].emit('submit');
  assert.match(els['profile-status'].textContent,/斷線/);
  assert.equal(els['avatar-preview'].src,'blob:preview');
  await els['profile-form'].emit('submit');
  assert.equal(calls.upload,1);assert.equal(calls.save.length,2);
  assert.equal(calls.save[1].ownerId,'owner');
  assert.match(els['profile-status'].textContent,/已儲存/);
});
test('未登入只顯示 Google 登入，登出清除表單與照片預覽',async()=>{
  const guest=await page({session:null});
  assert.equal(guest.els['profile-form'].hidden,true);assert.equal(guest.els['google-login'].disabled,false);
  const p=await page();p.onAuth('SIGNED_OUT',null);await settle();
  assert.equal(p.els['profile-form'].hidden,true);assert.equal(p.els['player-login'].hidden,false);
});
