import assert from "node:assert/strict";
import {generateProgramme,estimated1RM,sessionVolume,nextLoad} from "../v30-training-engine.mjs";
assert.equal(estimated1RM(60,5),70);
assert.equal(estimated1RM(60,11),null);
assert.equal(sessionVolume([{weight:20,reps:10},{weight:30,reps:5}]),350);
assert.equal(nextLoad({weight:40,reps:10,target:10,rpe:9}),null);
assert.equal(generateProgramme({days:4},[]).length,4);
assert.throws(()=>generateProgramme({days:7},[]));
