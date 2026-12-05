// Posts synthetic solo runs to the local harness so Race the Crowd has rivals. Usage: node tools/seed-ghosts.mjs [base] [count]
import { encodePath } from '../src/shared/run.ts';

const base = process.argv[2] ?? 'http://localhost:5290';
const count = Number(process.argv[3] ?? 6);
const names = ['mossy', 'ember_kid', 'lantern', 'wisp', 'crypt_cat', 'nightowl', 'bonepile', 'hexa', 'gloom'];
const spawn = { x: 60, y: 2960 };
for (let n = 0; n < count; n++) {
  const climbRate = 7 + n * 1.6; // px per 0.1 s sample
  const height = 60 + n * 28; // metres
  const samples = Math.round((height * 10) / climbRate);
  const path = Array.from({ length: samples + 1 }, (_, i) => [Math.round(spawn.x + 200 + Math.sin(i / 6 + n) * 140), Math.round(spawn.y - i * climbRate)]);
  path[0] = [spawn.x, spawn.y];
  const res = await fetch(base + '/api/run', {
    method: 'POST',
    headers: { 'content-type': 'application/json', cookie: 'as=' + (names[n] ?? 'ghost' + n) },
    body: JSON.stringify({ mode: 'solo', ticks: samples * 6, finished: false, path: encodePath(path) }),
  });
  console.log(names[n], res.status, JSON.stringify(await res.json()));
}
