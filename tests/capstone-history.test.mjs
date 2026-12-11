import test from 'node:test';
import assert from 'node:assert/strict';
import {recordCapstone,mergeCapstoneHistory,capstoneStats} from '../src/utils/capstone-history.js';
import {initialProgress} from '../src/utils/progress.js';
import {validProgress} from '../src/utils/progress-validation.js';
import {mergeProgressSnapshots} from '../src/utils/sync-journal.js';
const first={id:'00000000-0000-4000-8000-000000000001',track:'general',band:'A1',total:20,correct:14,finishedAt:'2026-12-11T01:00:00.000Z'};
const second={...first,id:'00000000-0000-4000-8000-000000000002',correct:18,finishedAt:'2026-12-11T02:00:00.000Z'};
test('capstone history preserves attempts, separates tracks and never awards XP',()=>{
 const p=recordCapstone(initialProgress,first),q=recordCapstone(initialProgress,second);
 const merged=mergeProgressSnapshots(p,q);
 assert.equal(merged.xp,0);assert.ok(validProgress(merged));
 assert.deepEqual(capstoneStats(merged.capstoneHistory,'general','A1'),{count:2,latest:second,best:90});
 assert.deepEqual(capstoneStats(merged.capstoneHistory,'it','A1'),{count:0,latest:null,best:null});
 assert.equal(Object.keys(mergeCapstoneHistory(merged.capstoneHistory,merged.capstoneHistory)).length,2);
 assert.equal(validProgress(recordCapstone(initialProgress,{...first,correct:21})),false);
 assert.equal(validProgress(recordCapstone(initialProgress,{...first,track:'unknown'})),false);
});
