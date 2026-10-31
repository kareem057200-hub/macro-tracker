import { test } from 'node:test';
import assert from 'node:assert/strict';
import { validDiary, retainDiaryDeletions } from '../src/lib/diary-validation';
const empty = () => ({
  entries: [],customFoods:[],weightLogs:[],bodyLogs:[],waterLogs:{},
  waterGoal:2000,mealCountGoal:4,goals:{calories:2000,protein:130,carbs:220,fat:65},
  personalProfile:null,workoutPlans:[],workoutSessions:[],activeWorkout:null,
});
test('independent per-set targets survive sync; malformed or incomplete targets rejected', () => {
  const plan = { id: 'plan', name: 'صدر', createdAt: '2026-10-31', exercises: [{
    id: 'exercise', name: 'ضغط', sets: 3, reps: 12, weightKg: 20, restSeconds: 90,
    setTargets: [{ reps: 12, weightKg: 20, restSeconds: 90 }, { reps: 10, weightKg: 20, restSeconds: 90 }, { reps: 8, weightKg: 15, restSeconds: 120 }],
  }] };
  const payload = { ...empty(), workoutPlans: [plan] };
  assert.equal(validDiary(payload), true);
  const roundtrip = JSON.parse(JSON.stringify(payload));
  assert.equal(roundtrip.workoutPlans[0].exercises[0].setTargets[1].reps, 10);
  plan.exercises[0].setTargets.pop();
  assert.equal(validDiary(payload), false);
  // Legacy plans remain valid without optional targets.
  delete (plan.exercises[0] as any).setTargets;
  assert.equal(validDiary(payload), true);
});
test('valid snapshot and rejection of malformed nested records', () => {
  assert.equal(validDiary(empty()),true);
  for (const field of ['entries','customFoods','weightLogs','bodyLogs','workoutPlans','workoutSessions']) {
    assert.equal(validDiary({...empty(),[field]:[{}]}),false);
  }
  assert.equal(validDiary({...empty(),waterLogs:{'bad-date':NaN}}),false);
  assert.equal(validDiary({...empty(),activeWorkout:{}}),false);
});
test('server deletion is durable and ignores client tombstone tampering', () => {
  const previous={...empty(),entries:[{id:'a'}]};
  const deleted=retainDiaryDeletions(previous,empty());
  assert.deepEqual(deleted._deleted.entries,['a']);
  const stale=retainDiaryDeletions(deleted,{...previous,_deleted:{}});
  assert.deepEqual(stale.entries,[]);
});

test('library links and personal seat settings survive sync without breaking older workouts', () => {
  const e={id:'exercise',name:'ضغط صدر بالجهاز',sets:3,reps:10,weightKg:0,restSeconds:90};
  const plan={id:'plan',name:'جدولي',createdAt:'2026-10-31T00:00:00Z',exercises:[e]};
  assert.equal(validDiary({...empty(),workoutPlans:[plan]}),true);
  const linked={...e,libraryId:'machine-chest-press',seatNote:'المقعد 4'};
  const snapshot={...empty(),workoutPlans:[{...plan,exercises:[linked]}]};
  assert.equal(validDiary(snapshot),true);
  assert.deepEqual(JSON.parse(JSON.stringify(snapshot)).workoutPlans[0].exercises[0],linked);
  assert.equal(validDiary({...empty(),workoutPlans:[{...plan,exercises:[{...linked,seatNote:4}]}]}),false);
});
