export function generateProgramme({days=3,experience="beginner",equipment=[],duration=30}={},library=[]){
 if(![2,3,4,5].includes(days)||![20,30,45,60].includes(duration)||!["beginner","intermediate"].includes(experience))throw Error("Invalid preferences");
 const available=library.filter(x=>x.equipment==="Bodyweight"||equipment.includes(x.equipment));
 const safe=available.filter(x=>!["Bench dip","Burpee","Jumping jack","Mountain climber"].includes(x.name));
 const patterns=days<=3?Array.from({length:days},()=>["Lower body","Upper body","Core"]):Array.from({length:days},(_,i)=>i%2?["Lower body","Core"]:["Upper body","Core"]);
 return patterns.map((groups,i)=>({day:i+1,warmup:"5 minutes easy movement",cooldown:"5 minutes easy movement and comfortable mobility",exercises:groups.flatMap(g=>{const pool=safe.filter(x=>x.group===g&&!["Wall sit","Plank","Side plank"].includes(x.name));const count=duration>=45?2:1;return Array.from({length:Math.min(count,pool.length)},(_,j)=>({...pool[(i+j)%pool.length],sets:experience==="beginner"?2:3,reps:8,rest:90}))})}));
}
export function estimated1RM(weight,reps){if(!Number.isFinite(weight)||weight<=0||!Number.isInteger(reps)||reps<1||reps>10)return null;return reps===1?weight:weight*(1+reps/30)}
export function sessionVolume(sets){return sets.reduce((total,s)=>{const w=Number(s.weight),r=Number(s.reps);return total+(Number.isFinite(w)&&w>=0&&Number.isInteger(r)&&r>0?w*r:0)},0)}
export function nextLoad({weight,reps,target,rpe}){if(![weight,reps,target,rpe].every(Number.isFinite)||weight<=0||target<=0||reps<target||rpe<1||rpe>7)return null;return weight*1.025}

export function performanceSummary(rows){
 const records=new Map();let volume=0,sets=0;
 for(const r of rows){if(r.set_type==="warmup")continue;sets++;if(r.weight_kg==null)continue;const w=Number(r.weight_kg),n=Number(r.reps);if(!Number.isFinite(w)||w<0||!Number.isInteger(n)||n<1)continue;volume+=w*n;const key=r.exercise.trim().toLowerCase();const old=records.get(key)||{exercise:r.exercise,maxWeight:0,estimatedMax:null};old.maxWeight=Math.max(old.maxWeight,w);const est=estimated1RM(w,n);if(est!==null)old.estimatedMax=Math.max(old.estimatedMax??0,est);records.set(key,old)}
 return {volume,sets,records:[...records.values()]};
}
export function substitutions(exercise,library,equipment){const original=library.find(x=>x.name===exercise);return original?library.filter(x=>x.name!==exercise&&x.group===original.group&&(x.equipment==="Bodyweight"||equipment.includes(x.equipment))):[]}
