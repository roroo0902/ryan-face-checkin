import {questions, emptyAnswers, choose, summarize} from "./model.mjs";

const byId = id => document.getElementById(id);
let answers = emptyAnswers();
let step = 0;
let completedOn = "";

function show(id) {
  for (const name of ["intro", "quiz", "result"]) byId(name).hidden = name !== id;
  window.scrollTo(0, 0);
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
}

function report(doctor = false) {
  show("result");
  const rows = summarize(answers);
  const face = rows.find(row => row.key === "face");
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
  byId("result").classList.toggle("doctor", doctor);
  byId("result-actions").hidden = doctor;
  byId("restart").hidden = doctor;
  byId("doctor-actions").hidden = !doctor;
  focusTitle("result-title");
}

byId("choices").addEventListener("change", event => {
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
byId("restart").addEventListener("click", () => {
  answers = emptyAnswers();
  completedOn = "";
  showQuestion(0);
});
