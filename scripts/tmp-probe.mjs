const BASE="http://localhost:3100";
const r=await fetch(BASE+"/api/auth/student/login",{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify({email:"student@pavanpolaka.com",password:"Student@123"})});
const cookie=(r.headers.getSetCookie?.()||[]).map(c=>c.split(";")[0]).join("; ");
const n=await (await fetch(BASE+"/api/student/notifications",{headers:{cookie}})).json();
console.log("notifications:");
for(const x of n.notifications||[]) console.log(" ",x.kind, x.isRead, x.title, "| link:", x.link);
const dash=await (await fetch(BASE+"/api/student/dashboard",{headers:{cookie}})).json().catch(e=>({err:e.message}));
console.log("dashboard keys:",Object.keys(dash));
