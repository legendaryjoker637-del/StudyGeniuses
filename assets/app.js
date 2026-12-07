const $ = (s, root=document) => root.querySelector(s);
const $$ = (s, root=document) => [...root.querySelectorAll(s)];
const api = async (path, options={}) => {
  const r = await fetch(`/api/${path}`, { credentials:"include", ...options, headers:{"Content-Type":"application/json", ...(options.headers||{})} });
  const data = await r.json().catch(()=>({error:"Unexpected server response"}));
  if (!r.ok) throw new Error(data.error || "Request failed");
  return data;
};
const config = window.STUDYGENIUS_CONFIG || {};
const departments = {
  "Faculty of Education": ["B.A. Ed. Arabic","B.A. Ed. English","B.A. Ed. Islamic Studies","B.Sc. Ed. Biology","B.Sc. Ed. Chemistry","B.Sc. Ed. Economics","B.Sc. Ed. Mathematics","B.Sc. Ed. Physics"],
  "Faculty of Humanities": ["B.A. Arabic","B.A. English and Literature","B.A. History and International Studies","B.A. Islamic Studies","B.A. Language and Cultures"],
  "Faculty of Management and Social Sciences": ["B.Sc. Accounting and Finance","B.Sc. Business Administration","B.Sc. Economics","B.Sc. Political Science","B.Sc. Public Administration","B.Sc. Sociology"],
  "Faculty of Science": ["B.Sc. Biochemistry","B.Sc. Plant Science and Biotechnology","B.Sc. Chemistry","B.Sc. Computer Science","B.Sc. Geological Sciences","B.Sc. Mathematics","B.Sc. Microbiology","B.Sc. Physics"],
  "Special free-access group": ["Medicine & Surgery"]
};
function notice(el, message, type="") { if(!el)return; el.className=`notice ${type}`; el.textContent=message; el.classList.remove("hidden"); }
function escapeHtml(s){return String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));}
function setupTheme(){
  const saved=localStorage.getItem("sg-theme")||"light"; document.documentElement.dataset.theme=saved;
  const btn=$("#theme-toggle"); if(btn)btn.addEventListener("click",()=>{const next=document.documentElement.dataset.theme==="dark"?"light":"dark";document.documentElement.dataset.theme=next;localStorage.setItem("sg-theme",next);});
  const menu=$("#menu-toggle"), links=$("#mobile-links"); if(menu&&links)menu.addEventListener("click",()=>links.classList.toggle("open"));
}
async function currentUser(){try{return (await api("auth?action=me")).user;}catch{return null;}}
function renderAuth(user){
  const slot=$("#auth-slot"); if(!slot)return;
  if(user)slot.innerHTML=`<a class="btn btn-soft" href="${user.role==="admin"?"admin.html":"dashboard.html"}">${user.role==="admin"?"Admin panel":"My dashboard"}</a>`;
  else slot.innerHTML='<a class="btn btn-primary" href="login.html">Log in</a>';
}
function fillDepartments(){
  const faculty=$("#faculty"), dept=$("#department"); if(!faculty||!dept)return;
  faculty.innerHTML='<option value="">Choose faculty / group</option>'+Object.keys(departments).map(x=>`<option>${escapeHtml(x)}</option>`).join("");
  faculty.addEventListener("change",()=>{dept.innerHTML='<option value="">Choose department / programme</option>'+(departments[faculty.value]||[]).map(x=>`<option>${escapeHtml(x)}</option>`).join("");});
}
function setupRegister(){
 const form=$("#register-form"); if(!form)return; fillDepartments();
 form.addEventListener("submit",async e=>{e.preventDefault();const msg=$("#form-message");const data=Object.fromEntries(new FormData(form).entries());data.session="2026/2027";
 try{const out=await api("auth?action=register",{method:"POST",body:JSON.stringify(data)});
   if(config.formspreeEndpoint){fetch(config.formspreeEndpoint,{method:"POST",headers:{"Content-Type":"application/json",Accept:"application/json"},body:JSON.stringify({name:data.full_name,username:data.username,faculty:data.faculty,department:data.department,course:data.course,level:data.level,session:data.session,event:"New StudyGenius registration"})}).catch(()=>{});}
   notice(msg,out.message,"success");form.reset();setTimeout(()=>location.href="dashboard.html",900);
 }catch(err){notice(msg,err.message,"error");}});
}
function setupLogin(){
 const form=$("#login-form");if(!form)return;
 form.addEventListener("submit",async e=>{e.preventDefault();const msg=$("#form-message");const data=Object.fromEntries(new FormData(form).entries());
 try{const out=await api("auth?action=login",{method:"POST",body:JSON.stringify(data)});location.href=out.role==="admin"?"admin.html":"dashboard.html";}
 catch(err){notice(msg,err.message,"error");}});
}
async function setupDashboard(){
 const el=$("#dashboard-content");if(!el)return;
 const user=await currentUser();if(!user){location.href="login.html";return;}
 if(user.role==="admin"){location.href="admin.html";return;}
 const active=user.is_free||(user.subscription_expires_at&&new Date(user.subscription_expires_at)>new Date());
 el.innerHTML=`<div class="panel"><div class="eyebrow">Welcome back 👋</div><h2 class="page-title">${escapeHtml(user.full_name)}</h2><p class="muted">${escapeHtml(user.department)} · ${escapeHtml(user.level)} level · ${escapeHtml(user.session)}</p><p>${user.is_free?'<span class="status">Free access active</span>':active?'<span class="status">Subscription active</span>':'<span class="status" style="background:#d94b6218;color:#d94b62">Subscription inactive</span>'}</p>${!user.is_free&&!active?'<p>Your account is ready. Pay for a plan and enter the access code you receive from the administrator.</p><a class="btn btn-primary" href="payment.html">Activate access</a>':`<div class="quicklinks"><a class="quicklink" href="tutor.html">🤖<b>Ask StudyGenius</b><small>Get simple explanations</small></a><a class="quicklink" href="summaries.html">📝<b>Summary & cram</b><small>Turn topics into quick notes</small></a><a class="quicklink" href="learn.html">🧠<b>Learn deeply</b><small>Step-by-step lessons</small></a><a class="quicklink" href="tests.html">✍️<b>Objective tests</b><small>Practice and get scored</small></a><a class="quicklink" href="daily-quiz.html">🏆<b>Daily quiz</b><small>Compete in your department</small></a><a class="quicklink" href="leaderboard.html">🥇<b>Leaderboard</b><small>See department rankings</small></a></div>`}</div>`;
}
async function setupAI(){
 const form=$("#ai-form");if(!form)return;
 form.addEventListener("submit",async e=>{e.preventDefault();const out=$("#ai-answer"),btn=$("button[type=submit]",form);btn.disabled=true;btn.textContent="Thinking…";out.textContent="StudyGenius is preparing your explanation…";
 try{const data=Object.fromEntries(new FormData(form).entries());const result=await api("ai",{method:"POST",body:JSON.stringify(data)});out.textContent=result.answer;}
 catch(err){out.textContent=err.message;}
 finally{btn.disabled=false;btn.textContent="Explain it to me ✨";}});
}
function setupPayment(){
 const plan=$("#plan");if(plan){$$("[data-plan]").forEach(b=>b.addEventListener("click",()=>{plan.value=b.dataset.plan;$("#selected-plan").textContent=`Selected: ${b.dataset.label}`;}));}
 const redeem=$("#redeem-form");if(redeem)redeem.addEventListener("submit",async e=>{e.preventDefault();try{const data=await api("redeem",{method:"POST",body:JSON.stringify({code:$("#access-code").value})});notice($("#redeem-message"),data.message,"success");}catch(err){notice($("#redeem-message"),err.message,"error");}});
 const pay=$("#whatsapp-pay");if(pay){const text=encodeURIComponent("Hello, I want to subscribe to StudyGenius AI. I have made a bank transfer and will send my receipt. My name: ");pay.href=`https://wa.me/${config.whatsappNumber}?text=${text}`;}
}
let activeQuiz=[];
async function setupQuiz(){
 const form=$("#quiz-settings");if(!form)return;
 form.addEventListener("submit",async e=>{e.preventDefault();const count=Number($("#question-count").value);const msg=$("#quiz-message");try{
  const data=await api(`quiz?count=${count}`,{});activeQuiz=data.questions||[];
  if(!activeQuiz.length){notice(msg,data.message||"No questions available yet.","error");return;}
  $("#quiz-settings").classList.add("hidden");const area=$("#quiz-area");area.classList.remove("hidden");
  area.innerHTML=`<div class="panel"><h2>${$("#quiz-title")?.textContent||"Objective test"}</h2><p class="muted">${activeQuiz.length} questions · Select one answer per question.</p><p class="status" id="quiz-timer">Time remaining: --:--</p><form id="answers-form">${activeQuiz.map((q,i)=>`<div class="field"><label>${i+1}. ${escapeHtml(q.question)}</label>${q.options.map((o,j)=>`<label style="font-weight:500"><input type="radio" name="q_${q.id}" value="${j}" required> ${escapeHtml(o)}</label>`).join("")}</div>`).join("")}<button class="btn btn-primary" type="submit">Submit answers</button></form><div id="quiz-result" class="result"></div></div>`;
  const answerForm=$("#answers-form");let secondsLeft=Number($("#time-limit")?.value||20)*60;let timerHandle=null;const timerLabel=$("#quiz-timer");const showTime=()=>{timerLabel.textContent=`Time remaining: ${String(Math.floor(secondsLeft/60)).padStart(2,"0")}:${String(secondsLeft%60).padStart(2,"0")}`;};showTime();timerHandle=setInterval(()=>{secondsLeft--;showTime();if(secondsLeft<=0){clearInterval(timerHandle);answerForm.querySelectorAll("[required]").forEach(x=>x.required=false);answerForm.requestSubmit();}},1000);
  answerForm.addEventListener("submit",async ev=>{ev.preventDefault();clearInterval(timerHandle);const fd=new FormData(ev.target),answers={};activeQuiz.forEach(q=>answers[q.id]=fd.get(`q_${q.id}`));try{const result=await api("quiz",{method:"POST",body:JSON.stringify({answers,quiz_type:document.body.dataset.page==="daily-quiz"?"daily":"practice"})});$("#quiz-result").innerHTML=`<div class="notice success"><strong>Your score: ${result.score}/${result.total}</strong><br>${result.score===result.total?"Excellent work!":result.score>=result.total/2?"Good effort—keep practising!":"Keep learning. You can improve!"}</div>${result.review.map((r,i)=>`<p>${i+1}. ${r.correct?"✅ Correct":"❌ Incorrect"} ${r.explanation?`— ${escapeHtml(r.explanation)}`:""}</p>`).join("")}<a class="btn btn-primary" href="leaderboard.html">View leaderboard</a>`;ev.target.querySelectorAll("input,button").forEach(x=>x.disabled=true);}catch(err){notice($("#quiz-result"),err.message,"error");}});
 }catch(err){notice(msg,err.message,"error");}});
}
async function setupLeaderboard(){
 const box=$("#leaderboard-content");if(!box)return;try{const data=await api("leaderboard");box.innerHTML=`<h2>${escapeHtml(data.department)} leaderboard</h2><div class="table-wrap"><table><thead><tr><th>Rank</th><th>Student</th><th>Points</th><th>Tests</th></tr></thead><tbody>${data.leaderboard.map((x,i)=>`<tr><td>${i+1}</td><td>${escapeHtml(x.full_name)}</td><td>${x.total_points}</td><td>${x.tests_taken}</td></tr>`).join("")||'<tr><td colspan="4">No scores yet. Be the first to take a test!</td></tr>'}</tbody></table></div>`;}catch(e){notice(box,e.message,"error");}
}
async function setupAdmin(){
 const login=$("#admin-login-form"), panel=$("#admin-panel");if(!panel)return;
 const user=await currentUser();
 if(user?.role==="admin"){login?.classList.add("hidden");panel.classList.remove("hidden");loadAdmin();}
 if(login)login.addEventListener("submit",async e=>{e.preventDefault();try{const data=Object.fromEntries(new FormData(login).entries());await api("auth?action=login",{method:"POST",body:JSON.stringify(data)});login.classList.add("hidden");panel.classList.remove("hidden");loadAdmin();}catch(err){notice($("#admin-message"),err.message,"error");}});
 async function loadAdmin(){try{const d=await api("admin");$("#admin-stats").innerHTML=`<div class="stat"><strong>${d.students.length}</strong><span>Registered students</span></div><div class="stat"><strong>${d.codes.length}</strong><span>Access codes generated</span></div><div class="stat"><strong>${d.attempts.length}</strong><span>Recent test attempts</span></div>`;
 $("#students-table").innerHTML=d.students.map(s=>`<tr><td>${escapeHtml(s.full_name)}</td><td>${escapeHtml(s.department)}</td><td>${escapeHtml(s.admission_number)}</td><td>${s.is_free?"Free":s.subscription_expires_at&&new Date(s.subscription_expires_at)>new Date()?new Date(s.subscription_expires_at).toLocaleDateString():"Inactive"}</td><td><button class="btn btn-soft grant" data-id="${s.id}">Grant</button></td></tr>`).join("");
 $("#code-student").innerHTML='<option value="">Any student (not restricted)</option>'+d.students.map(s=>`<option value="${s.id}">${escapeHtml(s.full_name)} — ${escapeHtml(s.admission_number)}</option>`).join("");
 $("#codes-table").innerHTML=d.codes.map(c=>{const target=d.students.find(s=>s.id===c.issued_to);return `<tr><td>${escapeHtml(c.plan)}</td><td>${c.duration_days} days</td><td>${target?escapeHtml(target.full_name):"Any student"}</td><td>${c.redeemed_at?"Redeemed":"Unused"}</td><td>${c.verified_at?new Date(c.verified_at).toLocaleDateString():"—"}</td></tr>`;}).join("");
 $$(".grant").forEach(b=>b.addEventListener("click",async()=>{const days=prompt("Grant access for how many days? Enter 7, 30, or 365.");if(!["7","30","365"].includes(days||""))return;try{const r=await api("admin",{method:"POST",body:JSON.stringify({action:"grant-student",student_id:b.dataset.id,days})});alert(r.message);loadAdmin();}catch(e){alert(e.message);}}));
 }catch(e){notice($("#admin-message"),e.message,"error");}}
 const gen=$("#generate-code-form");if(gen)gen.addEventListener("submit",async e=>{e.preventDefault();try{const r=await api("admin",{method:"POST",body:JSON.stringify({action:"generate-code",plan:$("#code-plan").value,student_id:$("#code-student").value||null})});$("#generated-code").textContent=r.code;notice($("#code-message"),"Code generated. Copy it and send it only to the student whose payment you verified.","success");}catch(err){notice($("#code-message"),err.message,"error");}});
 const qf=$("#question-form");if(qf)qf.addEventListener("submit",async e=>{e.preventDefault();const d=Object.fromEntries(new FormData(qf).entries());d.options=[d.a,d.b,d.c,d.d];d.correct_index=Number(d.correct_index);try{const r=await api("admin",{method:"POST",body:JSON.stringify({...d,action:"create-question"})});notice($("#question-message"),r.message,"success");qf.reset();}catch(err){notice($("#question-message"),err.message,"error");}});
}
async function setupLogout(){const b=$("#logout");if(b)b.addEventListener("click",async()=>{await api("auth?action=logout",{method:"POST",body:"{}"});location.href="index.html";});}
document.addEventListener("DOMContentLoaded",async()=>{
 setupTheme();renderAuth(await currentUser());setupRegister();setupLogin();setupDashboard();setupAI();setupPayment();setupQuiz();setupLeaderboard();setupAdmin();setupLogout();
 const name=$("#student-name");if(name){const u=await currentUser();if(u)name.textContent=u.full_name;}
});
