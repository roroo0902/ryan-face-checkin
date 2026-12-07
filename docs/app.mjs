import {questions, emptyAnswers, choose, summarize} from "./model.mjs";

import {regions,sides,mapFace,togglePoint} from "./face.mjs";
import {initExperience} from "./experience.mjs";
import {apiOrigin} from "./api.mjs";

const byId = id => document.getElementById(id);
let answers = emptyAnswers();
let step = 0;
let completedOn = "";
let locations = {};
let goal = "", approved = "";
const note = () => byId("own-words").value.trim();
const aiAvailable = Boolean(apiOrigin.trim());
const consultationNote = document.createElement("p");
consultationNote.className = "note";
consultationNote.textContent = aiAvailable
  ? "出示或列印摘要不會自動傳送資料。"
  : "目前可使用原始摘要、範例與本機照片比較；AI 線上整理尚未啟用。";
byId("result-actions").before(consultationNote);
if (!aiAvailable) {
  byId("try-ai").hidden = true;
  const aiHint = document.createElement("p");
  aiHint.className = "note";
  aiHint.textContent = "AI 個人情境尚未啟用。你仍可用範例體驗，或選擇「維持現在的樣子」在本機預覽照片。";
  byId("sim").querySelector("h1").after(aiHint);
}
const finish = document.createElement("button");
finish.type = "button";
finish.className = "secondary";
finish.textContent = "結束並清除資料";
byId("doctor-actions").append(finish);
byId("restart").textContent = "清除資料並重新填寫";
function faceLabels() {
  return questions[1].options.filter(([id]) => answers[1].includes(id)).map(([id,t]) =>
    locations[id] && locations[id] !== "unspecified" ? t + "（" + sides[locations[id]] + "）" : t);
}
function sourceFacts() {
  const items=summarize(answers).map(row=>({key:row.key,label:row.label,text:row.key==="face"?faceLabels().join("、"):row.values.join("、")}));
  if(note())items.push({key:"note",label:"我想補充",text:note()});
  return items;
}
const resetExperience = initExperience({show,report,sourceFacts,saveGoal:s=>{goal=s;},saveText:s=>{approved=s;}});
function syncFace() {
  const isFace=step===1;
  byId("face-detail").hidden=!isFace;
  if(!isFace)return;
  for(const key of Object.keys(locations))if(!answers[1].includes(key))delete locations[key];
  const updateMap=()=>mapFace(byId("pick-map"),answers[1],locations,(key,side)=>{
    const next=togglePoint(locations[key],side);
    if(next){
      if(!answers[1].includes(key))answers[1]=choose(questions[1],answers[1],key);
      locations[key]=next;
    }else{
      delete locations[key];answers[1]=answers[1].filter(id=>id!==key);
    }
    approved="";syncChoices();
  });
  updateMap();
  const nodes=answers[1].filter(key=>regions[key]).map(key=>{
    const label=document.createElement("label"),select=document.createElement("select");
    label.append(regions[key].name+"的位置");
    for(const [value,text] of Object.entries(sides))select.add(new Option(text,value));
    select.value=locations[key]||"unspecified";select.onchange=()=>{locations[key]=select.value;approved="";updateMap();};
    label.append(select);return label;
  });
  byId("side-fields").replaceChildren(...nodes);
}
byId("own-words").addEventListener("input",()=>{approved="";});

function show(id) {
  for (const name of ["intro","quiz","result","sim","compare","ai","follow"]) byId(name).hidden = name !== id;
  window.scrollTo(0, 0);
  if (!["intro","quiz","result"].includes(id)) byId(id).querySelector("h1").focus({preventScroll:true});
}

function focusTitle(id) {
  byId(id).focus({preventScroll: true});
}

function showQuestion(index) {
  step = index;
  show("quiz");
  const q = questions[index];
  byId("question-title").textContent = q.title;
  byId("hint").textContent = q.hint;
  byId("step").textContent = "第 " + (index + 1) + " 題，共 " + questions.length + " 題";
  Array.from(byId("track").children).forEach((bar, i) => bar.classList.toggle("filled", i <= index));
  byId("back").hidden = index === 0;
  byId("next").textContent = index === questions.length - 1 ? "查看本次摘要" : "下一題";
  const options = q.options.map(([id, label]) => {
    const option = document.createElement("label");
    option.className = "choice";
    const control = document.createElement("input");
    control.type = q.multiple ? "checkbox" : "radio";
    control.name = q.key;
    control.value = id;
    const text = document.createElement("span");
    text.textContent = label;
    option.append(control, text);
    return option;
  });
  byId("choices").replaceChildren(...options);
  syncChoices();
  focusTitle("question-title");
}

function syncChoices() {
  for (const input of byId("choices").querySelectorAll("input")) {
    input.checked = answers[step].includes(input.value);
  }
  byId("next").disabled = answers[step].length === 0;
  syncFace();
}

function report(doctor = false) {
  show("result");
  const rows = summarize(answers);
  const face = {values:faceLabels()};
  mapFace(byId("report-map"),answers[1],locations);
  byId("report-words").textContent=note() ? "我的補充　"+note() : "";
  byId("report-words").hidden=!note();
  byId("goal-text").textContent=goal;
  byId("goal-box").hidden=!goal;
  byId("approved-text").textContent=approved;
  byId("approved-box").hidden=!approved;
  byId("face-values").replaceChildren(...face.values.map(label => {
    const item = document.createElement("li");
    item.textContent = label;
    return item;
  }));
  const context = rows.filter(row => row.key !== "face").map(row => {
    const group = document.createElement("div");
    const title = document.createElement("dt");
    title.textContent = row.label;
    const value = document.createElement("dd");
    value.textContent = row.values.join("、");
    group.append(title, value);
    return group;
  });
  byId("context").replaceChildren(...context);
  byId("date").textContent = completedOn;
  byId("report-kicker").textContent = doctor ? "供醫師閱覽" : "本次自評";
  byId("result-title").textContent = doctor ? "患者自述摘要" : "我的門診摘要";
  byId("report-help").hidden = doctor;
  consultationNote.hidden = doctor;
  byId("result").classList.toggle("doctor", doctor);
  byId("result-actions").hidden = doctor;
  byId("restart").hidden = doctor;
  byId("doctor-actions").hidden = !doctor;
  focusTitle("result-title");
}

byId("choices").addEventListener("change", event => {
  approved="";
  if(step===1&&questions[1].exclusive.includes(event.target.value)&&event.target.checked){
    locations={};
  }
  answers[step] = choose(questions[step], answers[step], event.target.value);
  syncChoices();
});
byId("start").addEventListener("click", () => showQuestion(0));
byId("back").addEventListener("click", () => { if (step > 0) showQuestion(step - 1); });
byId("next").addEventListener("click", () => {
  if (!answers[step].length) return;
  if (step < questions.length - 1) return showQuestion(step + 1);
  completedOn = new Intl.DateTimeFormat("zh-TW", {
    timeZone: "Asia/Taipei", year: "numeric", month: "2-digit", day: "2-digit"
  }).format(new Date());
  report();
});
byId("present").addEventListener("click", () => report(true));
byId("exit-doctor").addEventListener("click", () => report());
byId("edit").addEventListener("click", () => showQuestion(0));
byId("print").addEventListener("click", () => window.print());
function clearSession(restart) {
  if (!window.confirm("清除本次填答、補充與照片？這些資料無法復原。")) return;
  answers = emptyAnswers();
  completedOn = "";locations={};goal="";approved="";
  byId("own-words").value="";resetExperience();
  for(const id of ["report-words","goal-text","approved-text","face-values","context","report-map","date"])byId(id).replaceChildren();
  if (restart) showQuestion(0);
  else {show("intro");byId("start").focus({preventScroll:true});}
}
byId("restart").addEventListener("click", () => clearSession(true));
finish.addEventListener("click", () => clearSession(false));
