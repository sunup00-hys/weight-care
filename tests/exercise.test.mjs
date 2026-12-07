import assert from 'node:assert/strict';
import {routines,intervals} from '../exercise-data.mjs';
assert.equal(routines.core.moves.length,6);
assert.equal(routines.cardio.moves.length,5);
for(const routine of Object.values(routines)){assert.equal(routine.moves.length,routine.images.length);assert.equal(new Set(routine.images).size,routine.moves.length);assert.ok(routine.images.every(url=>url.startsWith('https://mblogthumb-phinf.pstatic.net/')));}
assert.ok(routines.core.images[3].includes('/5.gif?'));
assert.ok(routines.core.images[5].includes('/4.gif?'));
for(const n of [1,3,4,5]){const q=intervals(n);assert.equal(q.length,n*10);assert.equal(q.reduce((sum,x)=>sum+x.seconds,0),n*150);assert.equal(q.at(-1).round,n);assert.equal(q.at(-1).phase,'휴식');for(let i=0;i<q.length;i+=2){assert.equal(q[i].phase,'운동');assert.equal(q[i].seconds,20);assert.equal(q[i+1].seconds,10);assert.equal(q[i].index,q[i+1].index);}}
assert.throws(()=>intervals(2));
console.log('Exercise pictures, movement counts and timer schedules passed');
