import { test } from 'node:test';
import assert from 'node:assert/strict';
import { DiaryStore, mergeDiary, importGuestDiary, hasConcurrentDiaryConflict } from '../lib/diary-store.ts';
import { isStoredPersonalProfile, isPersonalProfile, calculateNutritionEstimate } from '../lib/nutrition-calculations.ts';
const empty = () => ({ entries: [], waterLogs: {}, goals: {calories: 2000} });
const storage = () => {
  const values = new Map();
  return {values, getItem: async k => values.get(k) ?? null, setItem: async (k,v) => {values.set(k,v);}};
};
test('out-of-range historical health profile syncs unchanged but cannot generate recommendations', async () => {
  const profile = { age: 30, heightCm: 170, currentWeightKg: 10,
    sexForFormula: 'male', activityLevel: 'light', goal: 'maintain' };
  assert.equal(isStoredPersonalProfile(profile), true);
  assert.equal(isPersonalProfile(profile), false);
  assert.equal(calculateNutritionEstimate(profile), null);
  const remote = { ...empty(), personalProfile: profile };
  const writes = [];
  const validate = value => {
    if (value.personalProfile != null && !isStoredPersonalProfile(value.personalProfile)) throw new Error('Invalid profile');
    return value;
  };
  const store = new DiaryStore('owner', storage(), empty(), validate, {
    get: async () => ({ snapshot: remote, updatedAt: 'v1' }),
    put: async snapshot => {
      writes.push(snapshot);
      return { snapshot, updatedAt: 'v2' };
    },
  }, () => {});
  await store.load();
  await store.sync();
  assert.equal(store.syncStatus, 'synced');
  assert.deepEqual(store.current.personalProfile, profile);
  assert.equal(writes.length, 0);
  store.update({ ...store.current, goals: { calories: 2100 } });
  await store.sync();
  assert.equal(store.syncStatus, 'synced');
  assert.equal(writes.length, 1);
  assert.deepEqual(writes[0].personalProfile, profile);
  for (const bad of [-1, NaN, Infinity, '10']) {
    assert.equal(isStoredPersonalProfile({ ...profile, currentWeightKg: bad }), false);
  }
  assert.equal(isPersonalProfile({ ...profile, currentWeightKg: 70 }), true);
});
test('empty or malformed server envelopes cannot erase local data or trigger writes', async () => {
  for (const remote of [null, undefined, {}, { snapshot: null }, { snapshot: [], updatedAt: null }]) {
    let writes = 0;
    const snapshot = { ...empty(), entries: [{ id: 'local-record' }] };
    const store = new DiaryStore('owner', storage(), snapshot, x => x, {
      get: async () => remote,
      put: async () => { writes++; throw new Error('Unexpected write'); },
    }, () => {});
    await store.load();
    await store.sync();
    assert.equal(writes, 0);
    assert.deepEqual(store.current.entries, snapshot.entries);
    assert.equal(store.syncFailureStage, 'account-response');
  }
});
test('profile targets and weight persist without changing historical nutrition or the guest owner', async () => {
  const io = storage();
  const historical = { id: 'past-meal', date: '2026-10-20', calories: 410, protein: 25, carbs: 55, fat: 10 };
  const defaults = { ...empty(), goals: { calories: 2000, protein: 130, carbs: 220, fat: 65 }, waterGoal: 2000,
    personalProfile: { currentWeightKg: 75 }, weightLogs: [], entries: [historical] };
  const guest = new DiaryStore('guest', io, defaults, x => x, null, () => {});
  await guest.load();
  const owner = new DiaryStore('account', io, defaults, x => x, null, () => {});
  await owner.load();
  const goals = { calories: 2100, protein: 135.5, carbs: 230, fat: 68 };
  owner.update({ ...owner.current, goals, waterGoal: 2750,
    personalProfile: { currentWeightKg: 76.5 },
    weightLogs: [{ id: 'new-weight', date: '2026-10-27', kilograms: 76.5 }] });
  assert.equal(await owner.persist(), true);
  const returning = new DiaryStore('account', io, defaults, x => x, null, () => {});
  await returning.load();
  assert.deepEqual(returning.current.goals, goals);
  assert.equal(returning.current.waterGoal, 2750);
  assert.equal(returning.current.personalProfile.currentWeightKg, 76.5);
  assert.deepEqual(returning.current.entries, [historical]);
  assert.equal(guest.current.personalProfile.currentWeightKg, 75);
  assert.equal(guest.current.goals.calories, 2000);
  assert.equal(guest.current.waterGoal, 2000);
});
test('an active workout and edited sets survive leaving and reopening the app', async () => {
  const io = storage();
  const store = new DiaryStore('owner', io, empty(), value => value, null, () => {});
  await store.load();
  const activeWorkout = {
    id: 'workout-active', planName: 'Push day',
    exercises: [{
      id: 'exercise-1', name: 'Chest press',
      sets: [{ id: 'set-1', reps: 10, weightKg: 20, restSeconds: 90, completed: true }],
    }],
  };
  store.update({ ...store.current, activeWorkout });
  assert.equal(await store.persist(), true);

  const reopened = new DiaryStore('owner', io, empty(), value => value, null, () => {});
  await reopened.load();
  assert.deepEqual(reopened.current.activeWorkout, activeWorkout);
});
test('a superseded local read or read error cannot replace the successful retry', async () => {
  let rejectOld;
  let reads = 0;
  const io = { getItem: () => ++reads === 1 ? new Promise((_, reject) => { rejectOld = reject; })
    : Promise.resolve(JSON.stringify({ ...empty(), entries: [{ id: 'latest' }] })), setItem: async () => {} };
  const store = new DiaryStore('owner', io, empty(), x => x, null, () => {});
  const first = store.load();
  await store.load();
  rejectOld(new Error('late read failure')); await first;
  assert.equal(store.ready, true);
  assert.equal(store.current.entries[0].id, 'latest');
  assert.equal(store.status, 'saved');
});
test('fresh addition during first remote GET survives without importing old offline entries', async () => {
  const io = storage();
  io.values.set('owner', JSON.stringify({ ...empty(), entries: [{ id: 'legacy' }] }));
  let resolveGet;
  let entered;
  const started = new Promise(resolve => { entered = resolve; });
  const store = new DiaryStore('owner', io, empty(), x => x, {
    get: () => { entered(); return new Promise(resolve => { resolveGet = resolve; }); },
    put: async snapshot => ({ snapshot, updatedAt: 'v2' }),
  }, () => {});
  await store.load();
  const syncing = store.sync();
  await started;
  store.update({ ...store.current, entries: [...store.current.entries, { id: 'fresh' }] });
  resolveGet({ snapshot: { ...empty(), entries: [{ id: 'remote' }] }, updatedAt: 'v1' });
  await syncing;
  assert.deepEqual(store.current.entries.map(e => e.id).sort(), ['fresh', 'remote']);
  assert.ok(io.values.has('owner:before-versioned-sync'));
});
test('guest copy preserves account records on same date, settings, zeros and tombstones', () => {
  const account = {
    ...empty(),
    weightLogs: [{ id: 'account-weight', date: '2026-10-27', kilograms: 80 }],
    bodyLogs: [{ id: 'account-body', date: '2026-10-27', measurements: { waist: 90 } }],
    waterLogs: { '2026-10-27': 0 },
    personalProfile: { age: 30 },
    activeWorkout: { id: 'active-account' },
    _deleted: { entries: ['removed'] },
  };
  const guest = {
    ...empty(), goals: { calories: 1200 },
    entries: [{ id: 'removed' }, { id: 'new' }, { id: 'new' }],
    weightLogs: [
      { id: 'guest-weight', date: '2026-10-27', kilograms: 55 },
      { id: 'guest-new-weight', date: '2026-10-26', kilograms: 56 },
    ],
    bodyLogs: [
      { id: 'guest-body', date: '2026-10-27', measurements: { waist: 60 } },
      { id: 'guest-new-body', date: '2026-10-26', measurements: { waist: 61 } },
    ],
    waterLogs: { '2026-10-27': 500, '2026-10-26': 250 },
    personalProfile: { age: 18 }, activeWorkout: { id: 'guest-active' },
  };
  const copied = importGuestDiary(account, guest);
  assert.deepEqual(copied.weightLogs[0], account.weightLogs[0]);
  assert.deepEqual(copied.bodyLogs[0], account.bodyLogs[0]);
  assert.equal(copied.weightLogs.length, 2);
  assert.equal(copied.bodyLogs.length, 2);
  assert.deepEqual(copied.goals, account.goals);
  assert.deepEqual(copied.personalProfile, account.personalProfile);
  assert.deepEqual(copied.activeWorkout, account.activeWorkout);
  assert.equal(copied.waterLogs['2026-10-27'], 0);
  assert.equal(copied.waterLogs['2026-10-26'], 250);
  assert.deepEqual(copied.entries, [{id:'new'}]);
  assert.deepEqual(importGuestDiary(copied, guest), copied);
  // The next ordinary sync also cannot turn a skipped collision into an edit.
  const synced = mergeDiary(account, copied, account);
  assert.deepEqual(synced.weightLogs[0], account.weightLogs[0]);
  assert.deepEqual(synced.bodyLogs[0], account.bodyLogs[0]);
});
test('observed deletion wins over stale data and concurrent edit', () => {
  const base = {...empty(), entries:[{id:'a',meal:'old'}]};
  assert.deepEqual(mergeDiary(base, base, empty()).entries, []);
  assert.deepEqual(mergeDiary(base, empty(), {...base, entries:[{id:'a',meal:'edit'}]}).entries, []);
});
test('separate additions merge and water increments add', () => {
  const result = mergeDiary(empty(), {...empty(),entries:[{id:'a'}],waterLogs:{today:250}},
    {...empty(),entries:[{id:'b'}],waterLogs:{today:500}});
  assert.equal(result.entries.length,2); assert.equal(result.waterLogs.today,750);
});
test('independent diary changes do not create a device-conflict notice', () => {
  const base = { ...empty(), entries: [{ id: 'same', meal: 'breakfast' }] };
  const local = { ...base, entries: [...base.entries, { id: 'local', meal: 'lunch' }] };
  const remote = { ...base, entries: [...base.entries, { id: 'remote', meal: 'dinner' }] };
  assert.equal(hasConcurrentDiaryConflict(base, local, remote), false);
  assert.equal(hasConcurrentDiaryConflict(base,
    { ...base, entries: [{ id: 'same', meal: 'lunch' }] },
    { ...base, entries: [{ id: 'same', meal: 'snack' }] }), true);
});
test('sync notice is shown for a real same-record conflict, not separate additions', async () => {
  const base = { ...empty(), entries: [{ id: 'seed', meal: 'breakfast', calories: 100 }] };
  const localOnly = { ...base, entries: [...base.entries, { id: 'local', meal: 'lunch', calories: 200 }] };
  const remoteOnly = { ...base, entries: [...base.entries, { id: 'remote', meal: 'dinner', calories: 300 }] };
  const makeStore = async (current, remote) => {
    const local = storage();
    local.values.set('diary', JSON.stringify({ format: 2, current, base, version: 'v1' }));
    const store = new DiaryStore('diary', local, empty(), (value) => value, {
      get: async () => ({ snapshot: remote, updatedAt: 'v1' }),
      put: async (snapshot) => ({ snapshot, updatedAt: 'v2' }),
    }, () => {});
    await store.load();
    await store.sync();
    return store;
  };

  const independentStore = await makeStore(localOnly, remoteOnly);
  assert.equal(independentStore.notice, '');
  const conflictingStore = await makeStore(
    { ...base, entries: [{ id: 'seed', meal: 'breakfast', calories: 110 }] },
    { ...base, entries: [{ id: 'seed', meal: 'breakfast', calories: 120 }] },
  );
  assert.match(conflictingStore.notice, /تُعتمد نسخة الحساب/);
});
test('separate workout-set edits merge without overwriting either device', () => {
  const workout = {
    id: 'active-1', planName: 'Push', exercises: [{
      id: 'exercise-1', name: 'Press', sets: [
        { id: 'set-1', reps: 10, weightKg: 20, completed: false },
        { id: 'set-2', reps: 10, weightKg: 22, completed: false },
      ],
    }],
  };
  const base = { ...empty(), activeWorkout: workout };
  const local = structuredClone(base);
  local.activeWorkout.exercises[0].sets[0].weightKg = 24;
  const remote = structuredClone(base);
  remote.activeWorkout.exercises[0].sets[1].reps = 12;

  const merged = mergeDiary(base, local, remote);
  assert.equal(merged.activeWorkout.exercises[0].sets[0].weightKg, 24);
  assert.equal(merged.activeWorkout.exercises[0].sets[1].reps, 12);
  assert.equal(hasConcurrentDiaryConflict(base, local, remote), false);
});
test('same workout set conflicts keep the account copy and are reported', () => {
  const workout = { id: 'active-1', exercises: [{
    id: 'exercise-1', sets: [{ id: 'set-1', reps: 10, weightKg: 20 }],
  }] };
  const base = { ...empty(), activeWorkout: workout };
  const local = structuredClone(base);
  local.activeWorkout.exercises[0].sets[0].weightKg = 25;
  const remote = structuredClone(base);
  remote.activeWorkout.exercises[0].sets[0].weightKg = 27;

  const merged = mergeDiary(base, local, remote);
  assert.equal(merged.activeWorkout.exercises[0].sets[0].weightKg, 27);
  assert.equal(hasConcurrentDiaryConflict(base, local, remote), true);
});
test('deleted workout sets do not reappear when another device edits them', () => {
  const workout = { id: 'active-1', exercises: [{
    id: 'exercise-1', sets: [
      { id: 'set-1', reps: 10, weightKg: 20 },
      { id: 'set-2', reps: 8, weightKg: 15 },
    ],
  }] };
  const base = { ...empty(), activeWorkout: workout };
  const local = structuredClone(base);
  local.activeWorkout.exercises[0].sets = local.activeWorkout.exercises[0].sets.filter((set) => set.id !== 'set-1');
  const remote = structuredClone(base);
  remote.activeWorkout.exercises[0].sets[0].weightKg = 25;

  const merged = mergeDiary(base, local, remote);
  assert.deepEqual(merged.activeWorkout.exercises[0].sets.map((set) => set.id), ['set-2']);
  assert.equal(hasConcurrentDiaryConflict(base, local, remote), true);
});
test('server tombstone suppresses pre-baseline stale record', () => {
  assert.deepEqual(mergeDiary(empty(), {...empty(),entries:[{id:'a'}]},
    {...empty(),_deleted:{entries:['a']}}).entries, []);
});
test('read error does not overwrite saved data or permit edits', async () => {
  let writes=0;
  const store=new DiaryStore('a',{getItem:async()=>{throw Error();},setItem:async()=>{writes++;}},empty(),x=>x,null,()=>{});
  await store.load();store.update({entries:[{id:'a'}]});
  assert.equal(store.ready,false);assert.equal(store.status,'error');assert.equal(writes,0);
});
test('write failure explicit, retry saves pending changes', async () => {
  const disk=storage();let fail=true;
  const store=new DiaryStore('a',{...disk,setItem:async(k,v)=>{if(fail)throw Error(); await disk.setItem(k,v);}},empty(),x=>x,null,()=>{});
  await store.load();store.update({...empty(),entries:[{id:'a'}]});await store.persist();
  assert.equal(store.status,'error');fail=false;await store.persist();assert.equal(store.status,'saved');
  assert.equal(JSON.parse(disk.values.get('a')).current.entries.length,1);
});
test('two owners never read one another; guest never auto imported', async () => {
  const disk=storage();disk.values.set('guest',JSON.stringify({...empty(),entries:[{id:'private'}]}));
  const a=new DiaryStore('user:a',disk,empty(),x=>x,null,()=>{});
  const b=new DiaryStore('user:b',disk,empty(),x=>x,null,()=>{});
  await a.load();a.update({...empty(),entries:[{id:'a'}]});await a.persist();await b.load();
  assert.equal(b.current.entries.length,0);assert.ok(disk.values.get('guest'));
});
test('old unversioned device preserved separately, not merged into server', async () => {
  const disk=storage();disk.values.set('a',JSON.stringify({...empty(),entries:[{id:'deleted'}]}));
  const store=new DiaryStore('a',disk,empty(),x=>x,{
    get:async()=>({snapshot:empty(),updatedAt:'v1'}),
    put:async(snapshot)=>({snapshot,updatedAt:'v2'}),
  },()=>{});
  await store.load();await store.sync();
  assert.equal(store.current.entries.length,0);assert.ok(disk.values.get('a:before-versioned-sync'));
});
test('409 refetch merges independent concurrent edits', async () => {
  const disk=storage();disk.values.set('a',JSON.stringify({format:2,current:{...empty(),entries:[{id:'local'}]},base:empty(),version:'v1'}));
  let calls=0;
  const store=new DiaryStore('a',disk,empty(),x=>x,{
    get:async()=>({snapshot:calls?{...empty(),entries:[{id:'remote'}]}:empty(),updatedAt:`v${calls+1}`}),
    put:async(snapshot)=>{if(!calls++){throw Object.assign(Error(),{status:409});}return {snapshot,updatedAt:'v3'};},
  },()=>{});
  await store.load();await store.sync();assert.equal(store.current.entries.length,2);assert.equal(store.syncStatus,'synced');
});

test('sync requested while a read is pending queues a follow-up pass', async () => {
  const disk = storage();
  let reads = 0;
  let resolveFirstRead;
  let firstReadStarted;
  const firstReadEntered = new Promise(resolve => { firstReadStarted = resolve; });
  let writes = 0;
  const store = new DiaryStore('owner', disk, empty(), x => x, {
    get: async () => {
      reads++;
      if (reads === 1) {
        firstReadStarted();
        return new Promise(resolve => { resolveFirstRead = resolve; });
      }
      return { snapshot: { ...empty(), entries: [{ id: 'fresh' }] }, updatedAt: 'v2' };
    },
    put: async snapshot => {
      writes++;
      return { snapshot, updatedAt: 'v2' };
    },
  }, () => {});
  await store.load();
  const firstSync = store.sync();
  await firstReadEntered;
  store.update({ ...store.current, entries: [{ id: 'fresh' }] });
  void store.sync();
  resolveFirstRead({ snapshot: empty(), updatedAt: 'v1' });
  await firstSync;
  assert.equal(reads, 2);
  assert.equal(writes, 1);
  assert.equal(store.syncStatus, 'synced');
});

test('invalid remote account snapshot reports its safe failure stage', async () => {
  const store = new DiaryStore('owner', storage(), empty(), () => {
    throw new Error('invalid remote snapshot');
  }, {
    get: async () => ({ snapshot: { invalid: true }, updatedAt: 'v1' }),
    put: async snapshot => ({ snapshot, updatedAt: 'v2' }),
  }, () => {});
  await store.load();
  await store.sync();
  assert.equal(store.syncStatus, 'error');
  assert.equal(store.syncFailureStage, 'account-data');
});
