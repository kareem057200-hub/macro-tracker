import { test } from 'node:test';
import assert from 'node:assert/strict';
import { validDiary, retainDiaryDeletions } from '../src/lib/diary-validation';
const empty = () => ({
  entries: [],customFoods:[],weightLogs:[],bodyLogs:[],waterLogs:{},
  waterGoal:2000,mealCountGoal:4,goals:{calories:2000,protein:130,carbs:220,fat:65},
  personalProfile:null,workoutPlans:[],workoutSessions:[],activeWorkout:null,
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
