// Pure food diary calculations. Units must match the confirmed source basis.
export const nutrients = ["kcal","protein","carbs","fat","fiber","sugar","sodium_mg"];
export function calculatePortion(values, amount) {
  if(typeof amount !== "number" || !Number.isFinite(amount) || amount<=0 || amount>5000) throw new RangeError("Invalid portion");
  return Object.fromEntries(nutrients.map(k=>{
    const v=values[k+"_per100"];
    if(v==null)return [k,null];
    const n=typeof v==="number"?v:typeof v==="string"&&v.trim()!==""?Number(v):NaN;
    if(!Number.isFinite(n)||n<0)throw new RangeError("Invalid nutrient: "+k);
    return [k,n*amount/100];
  }));
}
export function dailyTotals(rows) {
  const totals=Object.fromEntries(nutrients.map(k=>[k,{known:0,missing:0}]));
  for(const row of rows){
    if(row.basis_confirmed!==true||!["g","ml"].includes(row.unit))throw new Error("Unconfirmed serving basis");
    const p=calculatePortion(row,Number(row.amount));
    for(const k of nutrients){if(p[k]===null)totals[k].missing++;else totals[k].known+=p[k]}
  }
  return totals;
}
