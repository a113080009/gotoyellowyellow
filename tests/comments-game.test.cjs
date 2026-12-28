const {test} = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
function home({returning='',unlocked=[]}={}) {
  const elements=Object.fromEntries(['draw-btn','result-card','card-rarity','card-tag','card-img','card-quote','result-comments'].map(id=>[id,{
    className:'',events:{},querySelectorAll:()=>[],classList:{contains:()=>false},addEventListener(type,fn){this.events[type]=fn;},
  }]));
  const stored={yellow_unlocked_ids:JSON.stringify(unlocked)},timers=[],mounted=[];
  let disposed=0;
  const context=vm.createContext({
    window:{YELLOW_BUILTIN_GALLERY:[{id:'y005',rarity:'SR',tag:'交通',src:'yellow.jpg',quote:'滑滑的'}],
      location:{search:returning?'?card='+returning:''},
      YellowComments:{mount:(root,item)=>{mounted.push(item.id);return()=>{disposed++;};}}},
    document:{getElementById:id=>elements[id],addEventListener(){}},
    localStorage:{getItem:key=>stored[key]??null,setItem:(key,value)=>{stored[key]=value;},removeItem:key=>{delete stored[key];}},
    URLSearchParams,Image:function(){},setTimeout:fn=>{timers.push(fn);},
  });
  vm.runInContext(fs.readFileSync('script.js','utf8'),context);vm.runInContext('initHomePage()',context);
  return {elements,stored,timers,mounted,get disposed(){return disposed;}};
}
test('保留抽卡翻轉與圖片預載，揭曉並保存收藏後才掛載評論',()=>{
  const p=home();p.elements['draw-btn'].events.click();
  assert.match(p.elements['result-card'].className,/flipping/);assert.equal(p.mounted.length,0);
  p.timers[0]();assert.equal(p.elements['card-img'].src,'yellow.jpg');
  assert.deepEqual(JSON.parse(p.stored.yellow_unlocked_ids),['y005']);assert.deepEqual(p.mounted,['y005']);
  p.elements['draw-btn'].events.click();assert.equal(p.disposed,1);
});
test('登入返回只顯示已抽過的卡，不增加抽卡紀錄或解鎖未抽卡片',()=>{
  const p=home({returning:'y005',unlocked:['y005']});assert.equal(p.elements['card-img'].src,'yellow.jpg');
  assert.deepEqual(p.mounted,['y005']);assert.equal(p.stored.yellow_round_drawn,undefined);
  const locked=home({returning:'y005'});assert.equal(locked.mounted.length,0);
  assert.deepEqual(JSON.parse(locked.stored.yellow_unlocked_ids),[]);
});
