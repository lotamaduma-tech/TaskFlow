import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const cfg = window.TASKFLOW_CONFIG || {};
const configured = cfg.supabaseUrl && cfg.supabaseAnonKey &&
  !cfg.supabaseUrl.includes("YOUR_") && !cfg.supabaseAnonKey.includes("YOUR_");
const supabase = configured ? createClient(cfg.supabaseUrl, cfg.supabaseAnonKey) : null;
const $ = (id) => document.getElementById(id);
const todayISO = () => new Intl.DateTimeFormat("en-CA", { timeZone: "Africa/Lagos" }).format(new Date());
const dateLabel = (value, opts = { weekday:"long", day:"numeric", month:"long", year:"numeric" }) =>
  new Date(value + "T12:00:00").toLocaleDateString("en-GB", opts);
const timeLabel = (value) => value ? String(value).slice(0,5) : "";
let user = null, selectedDate = todayISO(), schedule = [], tasks = [], templates = [], toastTimer;

const defaultRoutine = [
  ["Wake up and make your bed","Personal","06:30","06:40"],
  ["Prayer and Bible reading","Faith","06:40","07:00"],
  ["Morning exercise","Health","07:00","07:30"],
  ["Bath and get ready","Personal","07:30","08:00"],
  ["Breakfast","Health","08:00","08:30"],
  ["Help around the house","Home","08:30","09:00"],
  ["Academic study","Study","09:00","11:00"],
  ["Break and rest","Personal","11:00","11:30"],
  ["Programming practice","Programming","11:30","13:00"],
  ["Lunch and family time","Home","13:00","14:00"],
  ["Academic revision","Study","14:00","15:30"],
  ["Rest and reset","Personal","15:30","16:00"],
  ["Programming or personal development","Programming","16:00","17:00"],
  ["Family time and recreation","Home","17:00","18:30"],
  ["Dinner","Health","18:30","19:30"],
  ["Reading or light revision","Study","19:30","20:30"],
  ["Reflection and prayer","Faith","20:30","21:00"],
  ["Prepare for sleep","Personal","21:00","21:30"]
];

function showToast(message) {
  const el = $("toast"); el.textContent = message; el.classList.add("show");
  clearTimeout(toastTimer); toastTimer = setTimeout(() => el.classList.remove("show"), 2600);
}
function setAuthMode(signUp) {
  $("authTitle").textContent = signUp ? "Create your account." : "Welcome back.";
  $("authSubtitle").textContent = signUp ? "Set up your private TaskFlow space." : "Sign in to continue your daily progress.";
  $("authSubmit").textContent = signUp ? "Create account" : "Sign in";
  $("authToggle").textContent = signUp ? "I already have an account" : "Create your private account";
  $("authPassword").autocomplete = signUp ? "new-password" : "current-password";
  $("authForm").dataset.mode = signUp ? "signup" : "signin";
}
function showAuth(message = "") {
  $("appShell").classList.add("hidden"); $("authScreen").classList.remove("hidden"); $("authError").textContent = message;
}
function showApp() {
  $("authScreen").classList.add("hidden"); $("appShell").classList.remove("hidden");
  $("userEmail").textContent = user.email || "Personal account";
  $("userAvatar").textContent = (user.email || "K").charAt(0).toUpperCase();
  updateDateHeader();
}
function updateDateHeader() {
  $("topDate").textContent = dateLabel(todayISO(), {day:"numeric",month:"short",year:"numeric"});
  const hour = Number(new Intl.DateTimeFormat("en-GB",{timeZone:"Africa/Lagos",hour:"2-digit",hourCycle:"h23"}).format(new Date()));
  $("greeting").textContent = hour < 12 ? "Good morning. Start with purpose." : hour < 17 ? "Keep your day moving." : "Finish today with intention.";
  $("todayLabel").textContent = dateLabel(todayISO(), {weekday:"long",day:"numeric",month:"long"}).toUpperCase();
}
function switchView(view) {
  document.querySelectorAll(".view").forEach(el => el.classList.toggle("active", el.id === "view-" + view));
  document.querySelectorAll(".nav-item[data-view]").forEach(el => el.classList.toggle("active", el.dataset.view === view));
  $("currentSection").textContent = ({today:"Today",schedule:"Daily schedule",tasks:"My tasks",journal:"Journal",progress:"Progress"})[view] || "Today";
  $("sidebar").classList.remove("open");
  if (view === "progress") loadProgress();
  if (view === "journal") loadJournal();
}
function navigateTo(view) { switchView(view); }

async function ensureTemplates() {
  const {data,error} = await supabase.from("schedule_templates").select("*").eq("user_id",user.id).eq("active",true).order("sort_order");
  if (error) throw error;
  templates = data || [];
  if (!templates.length) {
    const rows = defaultRoutine.map((r,i) => ({user_id:user.id,title:r[0],category:r[1],start_time:r[2],end_time:r[3],sort_order:i,active:true}));
    const inserted = await supabase.from("schedule_templates").insert(rows).select();
    if (inserted.error) throw inserted.error;
    templates = inserted.data || [];
  }
}
async function ensureDailySchedule(date) {
  const existing = await supabase.from("daily_schedule_items").select("*").eq("user_id",user.id).eq("schedule_date",date).order("start_time");
  if (existing.error) throw existing.error;
  if (existing.data?.length) return existing.data;
  if (!templates.length) await ensureTemplates();
  const rows = templates.map(t => ({user_id:user.id,template_id:t.id,schedule_date:date,title:t.title,category:t.category,start_time:t.start_time,end_time:t.end_time,sort_order:t.sort_order,completed:false}));
  if (rows.length) {
    const inserted = await supabase.from("daily_schedule_items").upsert(rows,{onConflict:"user_id,schedule_date,template_id",ignoreDuplicates:true});
    if (inserted.error) throw inserted.error;
  }
  const refreshed = await supabase.from("daily_schedule_items").select("*").eq("user_id",user.id).eq("schedule_date",date).order("start_time");
  if (refreshed.error) throw refreshed.error;
  return refreshed.data || [];
}
async function loadDay() {
  try {
    await ensureTemplates();
    schedule = await ensureDailySchedule(selectedDate);
    const result = await supabase.from("tasks").select("*").eq("user_id",user.id).eq("task_date",selectedDate).order("created_at");
    if (result.error) throw result.error;
    tasks = result.data || [];
    renderSchedule(); renderTasks(); updateProgress();
  } catch (e) { console.error(e); showToast("Could not load your day. Check your connection."); }
}
function percentDone(items) { return items.length ? Math.round(items.filter(x=>x.completed).length/items.length*100) : 0; }
function updateProgress() {
  const pct = percentDone(schedule), done = schedule.filter(x=>x.completed).length, total = schedule.length;
  $("progressPercent").textContent = pct; $("ringPercent").textContent = pct + "%";
  $("progressFill").style.width = pct + "%"; $("progressRing").style.background = "conic-gradient(var(--green) " + pct*3.6 + "deg,#344239 0deg)";
  $("completedCount").textContent = done + " completed"; $("remainingCount").textContent = (total-done) + " remaining";
  $("progressCaption").textContent = pct===100 && total ? "You completed your planned routine. Take a moment to reflect." : total ? "Every completed activity moves you forward." : "Your day is ready when you are.";
  $("schedulePercent").textContent = pct; $("scheduleFill").style.width = pct+"%"; $("scheduleCount").textContent = done+" of "+total+" activities";
}
function renderSchedule() {
  const target = $("scheduleTimeline"); target.innerHTML = "";
  $("scheduleDate").textContent = dateLabel(selectedDate);
  if (!schedule.length) { target.innerHTML = '<div class="empty-state">No activities planned for this day.</div>'; return; }
  schedule.forEach(item => {
    const row = document.createElement("div"); row.className = "timeline-item" + (item.completed ? " done" : "");
    const start = timeLabel(item.start_time), end = timeLabel(item.end_time);
    row.innerHTML = '<div class="timeline-time"></div><div class="timeline-marker"></div><div class="activity-card"></div>';
    row.querySelector(".timeline-time").textContent = start;
    const card = row.querySelector(".activity-card"); card.classList.toggle("done",item.completed);
    const check = document.createElement("input"); check.type="checkbox"; check.className="activity-check"; check.checked=item.completed; check.setAttribute("aria-label","Mark "+item.title+" complete");
    check.addEventListener("change",()=>toggleScheduleItem(item,check.checked));
    const dot=document.createElement("span");dot.className="category-dot "+item.category;
    const info=document.createElement("div");info.className="activity-info";
    const title=document.createElement("strong");title.textContent=item.title;
    const meta=document.createElement("small");meta.textContent=item.category+" · "+start+(end?" – "+end:"");
    info.append(title,meta);card.append(check,dot,info);
    if(selectedDate===todayISO()){const edit=document.createElement("button");edit.className="activity-edit";edit.type="button";edit.textContent="⋯";edit.title="Edit activity";edit.addEventListener("click",()=>editScheduleItem(item));card.append(edit);}
    target.append(row);
  });
}
async function toggleScheduleItem(item,completed) {
  const {error}=await supabase.from("daily_schedule_items").update({completed,completed_at:completed?new Date().toISOString():null}).eq("id",item.id).eq("user_id",user.id);
  if(error){showToast("Could not update activity.");return;}
  item.completed=completed;renderSchedule();updateProgress();showToast(completed?"Activity completed":"Activity reopened");
}
async function editScheduleItem(item) {
  const title=prompt("Edit activity name:",item.title);if(title===null)return;if(!title.trim())return;
  const {error}=await supabase.from("daily_schedule_items").update({title:title.trim()}).eq("id",item.id).eq("user_id",user.id);
  if(error){showToast("Could not update activity.");return;}item.title=title.trim();renderSchedule();showToast("Activity updated");
}
function renderTasks() {
  const todayTarget=$("todayTasks"),allTarget=$("allTasks");
  const search=($("taskSearch")?.value||"").toLowerCase(),filter=$("taskFilter")?.value||"all";
  const filtered=tasks.filter(t=>(t.title||"").toLowerCase().includes(search)&&(filter==="all"||(filter==="completed"&&t.completed)||(filter==="pending"&&!t.completed)));
  const make=(target,items)=>{
    target.innerHTML="";
    if(!items.length){target.innerHTML='<div class="empty-state">No tasks here yet. Add a task when you need one.</div>';return;}
    items.forEach(task=>{
      const row=document.createElement("div");row.className="task-row"+(task.completed?" done":"");
      const cb=document.createElement("input");cb.type="checkbox";cb.checked=task.completed;cb.className="activity-check";cb.addEventListener("change",()=>toggleTask(task,cb.checked));
      const title=document.createElement("span");title.className="task-title";title.textContent=task.title;
      const meta=document.createElement("span");meta.className="task-meta";meta.textContent=task.category+(task.due_time?" · "+timeLabel(task.due_time):"");
      const del=document.createElement("button");del.className="task-delete";del.textContent="×";del.setAttribute("aria-label","Delete task");del.addEventListener("click",()=>deleteTask(task));
      row.append(cb,title,meta,del);target.append(row);
    });
  };
  make(todayTarget,tasks.slice(0,5));make(allTarget,filtered);
}
async function toggleTask(task,completed) {
  const {error}=await supabase.from("tasks").update({completed,completed_at:completed?new Date().toISOString():null}).eq("id",task.id).eq("user_id",user.id);
  if(error){showToast("Could not update task.");return;}task.completed=completed;renderTasks();showToast(completed?"Task completed":"Task reopened");
}
async function deleteTask(task) {
  if(!confirm("Delete this task?"))return;
  const {error}=await supabase.from("tasks").delete().eq("id",task.id).eq("user_id",user.id);
  if(error){showToast("Could not delete task.");return;}tasks=tasks.filter(t=>t.id!==task.id);renderTasks();showToast("Task deleted");
}
async function addTask(e) {
  e.preventDefault();const title=$("newTaskName").value.trim();if(!title)return;
  const row={user_id:user.id,task_date:selectedDate,title,category:$("newTaskCategory").value,priority:$("newTaskPriority").value,due_time:$("newTaskTime").value||null};
  const {data,error}=await supabase.from("tasks").insert(row).select().single();
  if(error){$("taskError").textContent=error.message;return;}
  tasks.push(data);renderTasks();$("taskDialog").close();$("newTaskForm").reset();showToast("Task saved to your day");
}
function openTaskDialog(){ $("taskError").textContent="";$("taskDialog").showModal();$("newTaskName").focus(); }
async function loadJournal() {
  const {data,error}=await supabase.from("journal_entries").select("*").eq("user_id",user.id).eq("entry_date",todayISO()).maybeSingle();
  if(error){showToast("Could not load journal.");return;}
  $("journalText").value=data?.content||"";$("journalStatus").textContent=data?"Last saved "+new Date(data.updated_at).toLocaleTimeString():"No reflection saved for today.";
}
async function saveJournal() {
  const content=$("journalText").value;
  const {error}=await supabase.from("journal_entries").upsert({user_id:user.id,entry_date:todayISO(),content,updated_at:new Date().toISOString()},{onConflict:"user_id,entry_date"});
  if(error){showToast("Could not save reflection.");return;}
  $("journalStatus").textContent="Saved just now";showToast("Reflection saved privately");
}
async function loadProgress() {
  const [days,items]=await Promise.all([
    supabase.from("daily_schedule_items").select("schedule_date,completed").eq("user_id",user.id),
    supabase.from("daily_schedule_items").select("completed").eq("user_id",user.id)
  ]);
  if(days.error||items.error){showToast("Could not load progress.");return;}
  const byDate={};(days.data||[]).forEach(x=>{byDate[x.schedule_date]??={total:0,done:0};byDate[x.schedule_date].total++;if(x.completed)byDate[x.schedule_date].done++;});
  const entries=Object.entries(byDate).sort((a,b)=>b[0].localeCompare(a[0]));
  const total=(items.data||[]).length,done=(items.data||[]).filter(x=>x.completed).length;
  $("daysRecorded").textContent=entries.length;$("activitiesDone").textContent=done;
  $("averageProgress").textContent=entries.length?Math.round(entries.reduce((s,[,v])=>s+(v.done/v.total*100),0)/entries.length)+"%":"0%";
  $("historyList").innerHTML=entries.length?"":'<div class="empty-state">Your daily history will appear here as you complete activities.</div>';
  entries.slice(0,14).forEach(([date,v])=>{
    const pct=Math.round(v.done/v.total*100),row=document.createElement("div");row.className="history-row";
    const d=document.createElement("span");d.className="history-date";d.textContent=dateLabel(date,{weekday:"short",day:"numeric",month:"short"});
    const bar=document.createElement("div");bar.className="history-mini";const fill=document.createElement("span");fill.style.width=pct+"%";bar.append(fill);
    const value=document.createElement("span");value.className="history-value";value.textContent=pct+"%";row.append(d,bar,value);$("historyList").append(row);
  });
}
function addTemplateRow(item={title:"",category:"Personal",start_time:"09:00",end_time:"10:00"}) {
  const row=document.createElement("div");row.className="template-row";
  const start=document.createElement("input");start.type="time";start.value=timeLabel(item.start_time);
  const title=document.createElement("input");title.placeholder="Activity";title.value=item.title;title.required=true;title.maxLength=120;
  const category=document.createElement("select");["Faith","Study","Programming","Health","Home","Personal"].forEach(v=>{const o=document.createElement("option");o.value=v;o.textContent=v;category.append(o)});category.value=item.category||"Personal";
  const end=document.createElement("input");end.type="time";end.value=timeLabel(item.end_time);
  const remove=document.createElement("button");remove.type="button";remove.className="remove-row";remove.textContent="×";remove.addEventListener("click",()=>row.remove());
  row.append(start,title,category,end,remove);$("templateRows").append(row);
}
async function openTemplateEditor() {
  await ensureTemplates();$("templateRows").innerHTML="";templates.forEach(addTemplateRow);
  if(!templates.length)defaultRoutine.forEach(r=>addTemplateRow({title:r[0],category:r[1],start_time:r[2],end_time:r[3]}));
  $("templateDialog").showModal();
}
async function saveTemplate(e) {
  e.preventDefault();const rows=[...$("templateRows").querySelectorAll(".template-row")].map((r,i)=>({user_id:user.id,title:r.children[1].value.trim(),category:r.children[2].value,start_time:r.children[0].value,end_time:r.children[3].value||null,sort_order:i,active:true})).filter(r=>r.title&&r.start_time);
  if(!rows.length){$("templateError").textContent="Add at least one activity with a start time.";return;}
  const oldIds=templates.map(t=>t.id);
  if(oldIds.length){const del=await supabase.from("schedule_templates").delete().eq("user_id",user.id);if(del.error){$("templateError").textContent=del.error.message;return;}}
  const ins=await supabase.from("schedule_templates").insert(rows);
  if(ins.error){$("templateError").textContent=ins.error.message;return;}
  templates=[];$("templateDialog").close();await loadDay();showToast("Your default routine was updated. Future days will use it.");
}
async function boot() {
  if(!supabase){showAuth("Supabase is not configured yet. The project connection will be added during setup.");return;}
  const {data:{session}}=await supabase.auth.getSession();
  if(session){user=session.user;showApp();await loadDay();}else showAuth();
  supabase.auth.onAuthStateChange(async(_event,session)=>{if(session){user=session.user;showApp();await loadDay();}else{user=null;showAuth();}});
}
$("authToggle").addEventListener("click",()=>setAuthMode($("authForm").dataset.mode!=="signup"));
$("authForm").addEventListener("submit",async e=>{
  e.preventDefault();if(!supabase){$("authError").textContent="Supabase project setup is still required.";return;}
  $("authError").textContent="";$("authSubmit").disabled=true;
  const email=$("authEmail").value.trim(),password=$("authPassword").value,mode=$("authForm").dataset.mode;
  const result=mode==="signup"?await supabase.auth.signUp({email,password,options:{data:{full_name:email.split("@")[0]}}}):await supabase.auth.signInWithPassword({email,password});
  $("authSubmit").disabled=false;
  if(result.error){$("authError").textContent=result.error.message;return;}
  if(mode==="signup"&&!result.data.session){$("authError").textContent="Check your email to confirm your account, then sign in. If you want no email confirmation, this can be disabled in Supabase Auth settings.";return;}
  if(result.data.session){user=result.data.user;showApp();await loadDay();}
});
$("signOutBtn").addEventListener("click",async()=>{await supabase.auth.signOut();});
document.querySelectorAll("[data-view]").forEach(b=>b.addEventListener("click",()=>navigateTo(b.dataset.view)));
document.querySelectorAll("[data-goto]").forEach(b=>b.addEventListener("click",()=>navigateTo(b.dataset.goto)));
$("addTaskOpen").addEventListener("click",openTaskDialog);$("addTaskOpen2").addEventListener("click",openTaskDialog);
$("closeTaskDialog").addEventListener("click",()=>$("taskDialog").close());$("cancelTask").addEventListener("click",()=>$("taskDialog").close());
$("newTaskForm").addEventListener("submit",addTask);$("saveJournal").addEventListener("click",saveJournal);
$("taskSearch").addEventListener("input",renderTasks);$("taskFilter").addEventListener("change",renderTasks);
$("prevDay").addEventListener("click",async()=>{selectedDate=shiftDate(selectedDate,-1);await loadDay();});
$("nextDay").addEventListener("click",async()=>{selectedDate=shiftDate(selectedDate,1);await loadDay();});
$("todayBtn").addEventListener("click",async()=>{selectedDate=todayISO();await loadDay();});
function shiftDate(date,delta){const d=new Date(date+"T12:00:00");d.setDate(d.getDate()+delta);return new Intl.DateTimeFormat("en-CA",{timeZone:"Africa/Lagos"}).format(d);}
$("editTemplateBtn").addEventListener("click",openTemplateEditor);$("closeTemplateDialog").addEventListener("click",()=>$("templateDialog").close());$("cancelTemplate").addEventListener("click",()=>$("templateDialog").close());
$("addTemplateRow").addEventListener("click",()=>addTemplateRow());$("templateForm").addEventListener("submit",saveTemplate);
$("settingsBtn").addEventListener("click",()=>showToast("Account and privacy settings are planned for the next build stage."));
$("refreshBtn").addEventListener("click",loadDay);$("menuBtn").addEventListener("click",()=>$("sidebar").classList.toggle("open"));
setAuthMode(false);boot();
