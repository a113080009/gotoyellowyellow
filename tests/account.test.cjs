const { test } = require('node:test');
const assert = require('node:assert/strict');
const vm = require('node:vm');
const fs = require('node:fs');
function account({ user = {id:'owner'}, profile = null, dbError = null, unlocked = '["y005"]' } = {}) {
  const calls = [], options = [], drawings = [];
  const api = {
    auth: {
      getUser: async () => ({data:{user}, error:null}),
      getSession: async () => ({data:{session:user ? {user} : null}}),
      signInWithOAuth: async config => { calls.push({login:config}); return {data:{}}; },
      signOut: async config => { calls.push({logout:config}); return {}; },
    },
    from: table => ({
      select: () => ({eq: (key, value) => ({maybeSingle: async () => { calls.push({table,key,value}); return {data:profile,error:dbError}; }})}),
      upsert: async (value, config) => { calls.push({table,value,config}); return {error:dbError}; },
    }),
    storage: {from: bucket => ({
      upload: async (path, blob, settings) => { calls.push({bucket,path,blob,settings}); return {}; },
      createSignedUrl: async path => ({data:{signedUrl:`signed:${path}`}}),
    })},
  };
  const context = vm.createContext({
    window:{YELLOW_CLOUD_CONFIG:{url:'https://example.supabase.co',publishableKey:'public'},
      supabase:{createClient:(url,key,config)=>{options.push(config);return api;}}, location:{href:'https://example.github.io/project/profile.html?code=test'}},
    URL, crypto, localStorage:{getItem:()=>unlocked},
    document:{createElement:()=>({getContext:()=>({fillRect(){},drawImage:(...args)=>drawings.push(args)}),toBlob:fn=>fn(new Blob(['jpeg'],{type:'image/jpeg'}))})},
    createImageBitmap:async()=>({width:1000,height:600,close(){calls.push({closed:true});}}),
  });
  vm.runInContext(fs.readFileSync('account.js','utf8'),context);
  return {api:context.window.YellowAccount,calls,options,drawings};
}
test('Google PKCE 登入返回同網站 profile.html，玩家 session 獨立於後台', async()=>{
  const p=account(); await p.api.login();
  assert.equal(p.options[0].auth.storageKey,'yellow_player_auth');
  assert.equal(p.options[0].auth.flowType,'pkce');
  assert.equal(p.calls[0].login.provider,'google');
  assert.equal(p.calls[0].login.options.redirectTo,'https://example.github.io/project/profile.html');
  await p.api.logout(); assert.equal(p.calls[1].logout.scope,'local');
});
test('只讀自己的 profile，首次登入沒有資料時返回 null',async()=>{
  const p=account(); assert.equal(await p.api.profile(),null);
  assert.equal(p.calls[0].key,'user_id');assert.equal(p.calls[0].value,'owner');
});
test('預設、黃黃、照片頭像的資料互斥；每次儲存只寫當前使用者',async()=>{
  const p=account();
  await p.api.save({nickname:' 小黃 ',kind:'default',ownerId:'owner',cardId:'y005',path:'old.jpg'});
  assert.equal(p.calls[0].value.nickname,'小黃');assert.equal(p.calls[0].value.user_id,'owner');
  assert.equal(p.calls[0].value.avatar_path,null);assert.equal(p.calls[0].value.avatar_card_id,null);
  await p.api.save({nickname:'小黃',kind:'card',cardId:'y005'});
  assert.equal(p.calls[1].value.avatar_card_id,'y005');assert.equal(p.calls[1].value.avatar_path,null);
  await p.api.save({nickname:'小黃',kind:'upload',path:'owner/new.jpg'});
  assert.equal(p.calls[2].value.avatar_path,'owner/new.jpg');assert.equal(p.calls[2].value.avatar_card_id,null);
});
test('空暱稱、空頭像、未登入及切換帳號時不能寫入',async()=>{
  const p=account();
  await assert.rejects(p.api.save({nickname:' ',kind:'default'}),/暱稱/);
  await assert.rejects(p.api.save({nickname:'x',kind:'card'}),/頭像/);
  await assert.rejects(p.api.save({nickname:'x',kind:'upload'}),/頭像/);
  await assert.rejects(p.api.save({nickname:'x',kind:'default',ownerId:'different'}),/切換/);
  assert.equal(p.calls.length,0);
  await assert.rejects(account({user:null}).api.save({nickname:'x',kind:'default'}),/登入/);
});
test('上傳只用自己 UID 下的新路徑、不覆寫檔案',async()=>{
  const p=account(),blob=new Blob(['jpeg'],{type:'image/jpeg'});
  const path=await p.api.uploadAvatar(blob,'owner');
  assert.match(path,/^owner\/[a-f0-9-]+\.jpg$/);assert.equal(p.calls[0].bucket,'player-avatars');
  assert.equal(p.calls[0].settings.upsert,false);
  await assert.rejects(p.api.uploadAvatar(new Blob(['svg'],{type:'image/svg+xml'})),/頭像/);
  await assert.rejects(p.api.uploadAvatar(blob,'different'),/切換/);
});
test('照片置中裁切、縮至 512 方形並拒絕非照片或過大原檔',async()=>{
  const p=account();const blob=await p.api.preparePhoto({type:'image/png',size:100});
  assert.equal(blob.type,'image/jpeg');
  assert.deepEqual(p.drawings[0].slice(1),[200,0,600,600,0,0,512,512]);
  assert.ok(p.calls.some(call=>call.closed));
  await assert.rejects(p.api.preparePhoto({type:'image/svg+xml',size:100}),/照片/);
  await assert.rejects(p.api.preparePhoto({type:'image/jpeg',size:11*1024*1024}),/照片/);
});
test('本機收藏只讀取原本解鎖紀錄，格式錯誤不破壞設定',()=>{
  assert.deepEqual([...account().api.unlockedIds()],['y005']);
  assert.deepEqual([...account({unlocked:'{}'}).api.unlockedIds()],[]);
  assert.deepEqual([...account({unlocked:'bad'}).api.unlockedIds()],[]);
});
test('資料庫尚未升級時顯示設定提示，SQL 錯誤不當成新 profile 覆寫',async()=>{
  const p=account({dbError:{code:'PGRST205'}});
  await assert.rejects(p.api.profile(),/SQL/);
});
