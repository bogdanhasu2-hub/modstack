const assert = require("node:assert/strict");
const BASE="http://127.0.0.1:8799";
(async()=>{
 const login=await fetch(BASE+"/api/auth/login",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({login:"admin@modstack.local",password:"ModstackAdmin!2026"})});
 const {token}=await login.json();
 const bad=await fetch(BASE+"/api/admin/packs/neo-city",{method:"PUT",headers:{"Content-Type":"application/json",Authorization:"Bearer "+token},body:JSON.stringify({sourceUrl:"javascript:alert(1)"})});
 assert.equal(bad.status,422,"must reject javascript URL");
 const body=await bad.json();
 assert.ok(body.fields.sourceUrl);
 const good=await fetch(BASE+"/api/admin/mods/fabric-api",{method:"PUT",headers:{"Content-Type":"application/json",Authorization:"Bearer "+token},body:JSON.stringify({sourceUrl:"https://github.com/FabricMC/fabric-api"})});
 assert.equal(good.status,200,JSON.stringify(await good.json()));
 console.log(JSON.stringify({ok:true,bad:bad.status,field:body.fields.sourceUrl,good:good.status},null,2));
})().catch((e)=>{console.error(e);process.exit(1)});