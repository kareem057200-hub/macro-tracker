// Generated projection, never an independently maintained exercise database.
// Bundle the pure mobile catalog with esbuild, then pass its file URL here.
import { writeFile } from 'node:fs/promises';
import { pathToFileURL } from 'node:url';
const catalog = await import(pathToFileURL(process.argv[2]).href);
const exercises = catalog.EXERCISE_LIBRARY.map(ex => ({
  id: ex.id, name: ex.name, englishName: ex.englishName, equipment: ex.equipment,
  muscle: ex.muscle, target: ex.target, defaults: ex.defaults,
  level: ex.level ?? 'beginner', category: ex.category ?? 'strength',
  durationSeconds: ex.durationSeconds ?? (['plank', 'side-plank'].includes(ex.id) ? 30 : 0),
}));
await writeFile('artifacts/api-server/src/lib/workout-planner-catalog.json', JSON.stringify({
  equipment: catalog.EQUIPMENT, exercises,
}, null, 2) + '\n');
await writeFile('generated-artifacts/exercise-media/all-guides.json', JSON.stringify(catalog.EXERCISE_LIBRARY, null, 2));
console.log(`Synced authoritative planner projection: ${exercises.length} exercises`);
