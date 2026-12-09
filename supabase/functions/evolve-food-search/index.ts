import {createClient} from "npm:@supabase/supabase-js@2";
import {normalizeOFF,normalizeUSDA} from "./normalize.mjs";
Deno.serve(async req=>{
 const origin=req.headers.get("origin")||"";
 const allowed=["https://evolve-evolution.co.za","https://www.evolve-evolution.co.za"];
 const headers={"Content-Type":"application/json","Cache-Control":"no-store","Vary":"Origin","Access-Control-Allow-Origin":allowed.includes(origin)?origin:"https://evolve-evolution.co.za","Access-Control-Allow-Headers":"authorization,apikey,content-type,x-client-info","Access-Control-Allow-Methods":"POST,OPTIONS"};
 const reply=(body:unknown,status=200)=>new Response(JSON.stringify(body),{status,headers});
 if(origin&&!allowed.includes(origin))return reply({error:"Origin not allowed"},403);
 if(req.method==="OPTIONS")return new Response(null,{status:204,headers});
 if(req.method!=="POST")return reply({error:"Method not allowed"},405);
 try{
 const url=Deno.env.get("SUPABASE_URL")!,anon=Deno.env.get("SUPABASE_ANON_KEY")!,service=Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
 const auth=req.headers.get("Authorization")||"";
 if(!auth.startsWith("Bearer "))return reply({error:"Sign in required"},401);
 const client=createClient(url,anon,{global:{headers:{Authorization:auth}},auth:{persistSession:false}});
 const {data:{user},error}=await client.auth.getUser(auth.slice(7));
 if(error||!user?.email_confirmed_at)return reply({error:"Verified account required"},401);
 const consent=await client.rpc("evolve_wellness_allowed");
 if(consent.error||consent.data!==true)return reply({error:"Wellness consent required"},403);
 const raw=await req.text();if(raw.length>2048)return reply({error:"Request too large"},413);
 let body;try{body=JSON.parse(raw)}catch{return reply({error:"Invalid request"},400)}
 const provider=body?.provider,q=typeof body?.query==="string"?body.query.trim():"";
 if(!["off_search","off_barcode","usda"].includes(provider)||q.length<2||q.length>100||(provider==="off_barcode"&&!/^\d{8,14}$/.test(q)))return reply({error:"Invalid search"},400);
 const key=Deno.env.get("USDA_FDC_API_KEY");
 const useOffFallback=provider==="usda"&&!key;
 const dataProvider=useOffFallback?"off_search":provider;
 const admin=createClient(url,service,{auth:{persistSession:false}});
 const memberBudget=await admin.rpc("evolve_food_take_member_budget",{p_user_id:user.id});
 if(memberBudget.error)return reply({error:"Search temporarily unavailable"},503);
 if(memberBudget.data!==true)return reply({error:"Personal search limit reached. Try again shortly."},429);
 const budget=await admin.rpc("evolve_food_take_budget",{p_provider:dataProvider});
 if(budget.error)return reply({error:"Search temporarily unavailable"},503);
 if(budget.data!==true)return reply({error:"Search limit reached. Try again shortly."},429);
 const fields="code,product_name,brands,nutriments,nutrition_data_per";
 const offHost="https://world.openfoodfacts.org";
 const h:Record<string,string>={"User-Agent":"Evolve-Evolution/30 (info@evolve-evolution.co.za)"};
 if(offHost.endsWith(".net"))h.Authorization="Basic "+btoa("off:off");
 let endpoint:URL;
 if(dataProvider==="usda"){endpoint=new URL("https://api.nal.usda.gov/fdc/v1/foods/search");endpoint.search=new URLSearchParams({api_key:key!,query:q,pageSize:"15"}).toString();}
 else if(dataProvider==="off_barcode"){endpoint=new URL(offHost+"/api/v3/product/"+q+".json");endpoint.searchParams.set("fields",fields);}
 else{endpoint=new URL(offHost+"/cgi/search.pl");endpoint.search=new URLSearchParams({search_terms:q,search_simple:"1",action:"process",json:"1",page_size:"15",fields,...(body.southAfrica===true?{tagtype_0:"countries",tag_contains_0:"contains",tag_0:"south-africa"}:{})}).toString();}
 const res=await fetch(endpoint,{headers:dataProvider==="usda"?{}:h,signal:AbortSignal.timeout(12000),redirect:"error"});
 if(res.status===429)return reply({error:"Provider busy. Try again later."},429);
 if(dataProvider==="off_barcode"&&res.status===404)return reply({foods:[],source:dataProvider});
 if(!res.ok)return reply({error:"Provider temporarily unavailable"},502);
 const data=await res.json();
 const rows=dataProvider==="usda"?data.foods:dataProvider==="off_barcode"?(data.product?[data.product]:[]):data.products;
 if(!Array.isArray(rows))return reply({error:"Unexpected provider response"},502);
 return reply({source:dataProvider,foods:rows.slice(0,15).map(dataProvider==="usda"?normalizeUSDA:normalizeOFF),notice:useOffFallback?"USDA is not configured, so these results are from Open Food Facts. Verify nutritional values and serving basis against the label. Missing values are unknown.":"Verify nutritional values and serving basis against the label. Missing values are unknown."});
 }catch{return reply({error:"Food search temporarily unavailable"},503)}
});
