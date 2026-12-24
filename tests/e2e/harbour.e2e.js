/* Harbour has its own room engine. Exercise that engine with isolated phones and a read-only laptop. */
const test = require('node:test');
const assert = require('node:assert/strict');
const { world, text, until } = require('./harness');
const T = { timeout: 180000 };

async function hostRoom(w) {
  const host=await w.page('Harbour host phone',{mobile:true});
  await host.goto(w.base+'/games/harbour.html?dessie=1');
  await host.fill('#oname','Ad');await host.click('#create');
  const code=await until(()=>w.tables.hb_rooms?.[0]?.code,'Harbour room code');
  await host.waitForSelector('#lstart');
  return {host,code};
}
async function guestPage(w,name,code) {
  const guest=await w.page('Harbour '+name+' phone',{mobile:true});
  await guest.goto(w.base+'/games/harbour.html?dessie=1');
  await guest.fill('#oname',name);await guest.fill('#ocode',code);
  return guest;
}
async function laptopRoom(w,code) {
  const laptop=await w.page('Harbour laptop');
  await laptop.goto(w.base+'/games/laptop.html?game=harbour#'+code);
  const stage=await until(()=>laptop.frames().find(f=>/\/games\/tv\.html/.test(f.url())),'Harbour laptop stage');
  await until(async()=>await stage.locator('#live-code').textContent()===code,'laptop room connection');
  await until(async()=>await stage.locator('.hb-stage-board').count()===1,'public Harbour board');
  return {laptop,stage};
}
const names = page=>page.evaluate(()=>G.players.map(p=>p.name));
const phase = page=>page.evaluate(()=>G.phase);
async function boardPhase(stage,value) {
  await until(()=>stage.evaluate(value=>document.body.getAttribute('data-stage-phase')===value,value),'laptop phase '+value);
}

test('Harbour laptop stays a spectator while two phones join, start, roll and reconnect',T,async()=>{
  const w=await world();
  try {
    const {host,code}=await hostRoom(w),{laptop,stage}=await laptopRoom(w,code);
    assert.deepEqual(await names(host),['Ad']);
    assert.equal(w.tables.hb_rooms[0].state.players.length,1,'laptop must not take a player place');
    assert.equal(await host.locator('#lstart').isEnabled(),false);
    await boardPhase(stage,'lobby');
    await until(async()=>/Waiting for another player/i.test(await stage.locator('.hb-stage-center').textContent()),'one-phone waiting message');
    assert.ok(!/Ad's turn/i.test(await stage.locator('.hb-stage-center').textContent()),'lobby must not pretend a turn has started');
    assert.equal(await stage.locator('.hb-stage-active').count(),0,'no active player before the game starts');

    const guest=await guestPage(w,'Niamh',code);await guest.click('#join');
    await until(async()=>(await names(host)).length===2,'second phone on host');
    await until(async()=>await stage.locator('.hb-stage-player').count()===2,'second phone on laptop');
    assert.deepEqual(await names(host),['Ad','Niamh']);
    assert.deepEqual(await names(guest),['Ad','Niamh']);
    assert.equal(await phase(host),'lobby');assert.equal(await phase(guest),'lobby');
    assert.equal(await host.locator('#lstart').isEnabled(),true);
    await host.click('#lstart');await host.waitForSelector('#roll');
    await boardPhase(stage,'roll');
    await until(async()=>(await text(guest)).includes('Waiting for Ad'),'guest waits for the active player');
    assert.equal(await guest.locator('#roll').count(),0,'guest cannot roll for the host');

    // Seed only this roll so it lands on Rockabill: the test still clicks the real controls and runs movement.
    await host.evaluate(()=>{const original=Math.random,values=[0,.2];Math.random=()=>values.length?values.shift():original();});
    await host.click('#roll');
    await until(()=>host.evaluate(()=>G.phase==='buy'&&G.players[0].pos===3&&!busy),'host reaches property');
    await until(()=>guest.evaluate(()=>G.phase==='buy'&&G.players[0].pos===3),'guest follows movement');
    await until(async()=>await stage.locator('[data-player-index="0"]').getAttribute('data-position')==='3','laptop follows movement');
    await boardPhase(stage,'buy');
    assert.deepEqual(await host.evaluate(()=>G.dice),[1,2]);
    assert.deepEqual(await guest.evaluate(()=>G.dice),[1,2]);
    await host.click('#skip');await host.click('#endTurn');
    await until(()=>guest.evaluate(()=>G.turn===1&&G.phase==='roll'),'guest receives the next turn');
    await guest.waitForSelector('#roll');
    await until(async()=>/Niamh's turn/.test(await stage.locator('.hb-stage-turn').textContent()),'laptop shows next player');

    const hostId=await host.evaluate(()=>G.host),guestId=await guest.evaluate(()=>myId);
    await guest.reload();await guest.waitForSelector('#roll');
    assert.deepEqual(await names(guest),['Ad','Niamh']);
    assert.equal(await guest.evaluate(()=>myId),guestId,'reload keeps the player identity');
    assert.equal(await guest.evaluate(()=>G.host),hostId,'reload keeps the host');
    await laptop.reload();
    const reconnectedStage=await until(()=>laptop.frames().find(f=>/\/games\/tv\.html/.test(f.url())),'reconnected stage');
    await until(async()=>await reconnectedStage.locator('#live-code').textContent()===code,'laptop reconnects to same room');
    await until(async()=>await reconnectedStage.locator('[data-player-index="0"]').getAttribute('data-position')==='3','reconnected laptop receives current board');
    assert.equal(w.tables.hb_rooms[0].state.players.length,2,'laptop reconnect must not add a player');
    assert.deepEqual(w.errors,[]);
  }finally{await w.close();}
});

test('Harbour joins, missed updates, leaving and queued moves survive connection lifecycle changes',T,async()=>{
  const w=await world();
  try {
    const {host,code}=await hostRoom(w),{stage}=await laptopRoom(w,code);
    const guests=await Promise.all([guestPage(w,'Niamh',code),guestPage(w,'Bea',code)]);
    for(const guest of guests)await guest.evaluate(()=>{
      const original=window.__sb;let held=false;
      window.__sb=async raw=>{
        const result=await original(raw),query=JSON.parse(raw);
        if(!held&&query.table==='hb_rooms'&&query.op==='select'){
          held=true;window.__harbourJoinRead=true;
          await new Promise(resolve=>{window.__releaseHarbourJoin=resolve;});
        }
        return result;
      };
    });
    await Promise.all(guests.map(guest=>guest.click('#join')));
    await until(async()=>(await Promise.all(guests.map(guest=>guest.evaluate(()=>window.__harbourJoinRead===true)))).every(Boolean),'both joiners read the same initial room version');
    await Promise.all(guests.map(guest=>guest.evaluate(()=>window.__releaseHarbourJoin())));
    for(const page of [host,...guests])await until(async()=>(await names(page)).length===3,'all three players converge after concurrent join');
    await until(async()=>await stage.locator('.hb-stage-player').count()===3,'laptop receives both concurrent joiners');
    const players=w.tables.hb_rooms[0].state.players;
    assert.deepEqual(players.map(p=>p.name).sort(),['Ad','Bea','Niamh']);
    for(const property of ['id','char','color'])assert.equal(new Set(players.map(p=>p[property])).size,3,'concurrent players have distinct '+property);
    assert.equal(w.tables.hb_rooms[0].state.phase,'lobby');

    const guest=guests[0];
    await guest.evaluate(()=>{const deliver=window.__sbDeliver;window.__sbDeliver=(...args)=>{if(!window.__dropHarbourUpdates)return deliver(...args);};window.__dropHarbourUpdates=true;});
    await host.click('#lcash [data-v="2000"]');
    await until(()=>w.tables.hb_rooms[0].state.cash===2000,'new starting money is saved');
    await guest.evaluate(()=>{window.dispatchEvent(new Event('focus'));document.dispatchEvent(new Event('visibilitychange'));});
    await until(()=>guest.evaluate(()=>G.cash===2000),'foreground phone reads update missed by realtime');
    assert.equal(await guest.evaluate(()=>G.players.length),3);
    await guest.evaluate(()=>{window.__dropHarbourUpdates=false;});

    // Keep the roster write in flight while leaving tears down the phone's local room state.
    await guest.evaluate(()=>{
      const original=window.__sb;let held=false;
      window.__sb=async raw=>{
        const query=JSON.parse(raw);
        if(!held&&query.table==='hb_rooms'&&query.op==='update'){
          held=true;window.__harbourLeavePending=true;
          await new Promise(resolve=>{window.__releaseHarbourLeave=resolve;});
        }
        return original(raw);
      };
    });
    await guest.click('#leave');
    await until(()=>guest.evaluate(()=>window.__harbourLeavePending===true),'leaving roster write reaches the queue');
    assert.equal(await guest.evaluate(()=>G),null,'leave clears the phone state before its roster write completes');
    assert.equal(await guest.locator('#create').isVisible(),true,'leave immediately restores the setup UI');
    assert.equal(w.tables.hb_rooms[0].state.players.length,3,'delayed leave write has not changed the server yet');
    await guest.evaluate(()=>window.__releaseHarbourLeave());
    await until(()=>w.tables.hb_rooms[0].state.players.length===2,'leave writes the roster after local teardown');
    for(const page of [host,guests[1]])await until(async()=>(await names(page)).join('|')==='Ad|Bea','remaining phones keep only the active players');
    await until(async()=>await stage.locator('.hb-stage-player').count()===2,'laptop removes the guest who left');
    assert.deepEqual(w.tables.hb_rooms[0].state.players.map(p=>p.name),['Ad','Bea']);

    // Renew only the channel between two queued saves. Both same-room moves must still be written.
    const before=w.tables.hb_rooms[0].ver;
    await host.evaluate(()=>{
      const original=window.__sb;let held=false;
      window.__sb=async raw=>{
        const query=JSON.parse(raw);
        if(!held&&query.table==='hb_rooms'&&query.op==='update'){
          held=true;window.__harbourFirstSavePending=true;
          await new Promise(resolve=>{window.__releaseHarbourFirstSave=resolve;});
        }
        return original(raw);
      };
    });
    await host.click('#lcash [data-v="1500"]');
    await until(()=>host.evaluate(()=>window.__harbourFirstSavePending===true),'first host setting save is held');
    await host.click('#lcash [data-v="1000"]');
    assert.equal(await host.evaluate(()=>G.cash),1000,'second setting is queued locally');
    assert.equal(w.tables.hb_rooms[0].state.cash,2000,'server has neither queued setting yet');
    await host.evaluate(()=>subscribe());
    await host.evaluate(()=>window.__releaseHarbourFirstSave());
    await until(()=>w.tables.hb_rooms[0].state.cash===1000,'second queued setting survives the channel renewal');
    assert.equal(w.tables.hb_rooms[0].ver,before+2,'both queued writes reach the database');
    await until(()=>guests[1].evaluate(()=>G.cash===1000),'remaining phone receives the final setting');
    assert.equal(await host.evaluate(()=>G.cash),1000);
    await host.click('#lstart');
    await boardPhase(stage,'roll');
    await until(async()=>{const cash=await stage.locator('#live-scores .score-card span').allTextContents();return cash.length===2&&cash.every(value=>value==='1000');},'laptop starts both players with the final queued setting');
    assert.deepEqual(await guests[1].evaluate(()=>G.players.map(p=>p.cash)),[1000,1000]);
    assert.deepEqual(w.errors,[]);
  }finally{await w.close();}
});
