"use strict";

const get = (id) => document.getElementById(id);
const camera = get("camera");
const album = get("album");
const photo = get("photo");
const sharePanel = get("share");
const message = get("notice");
const suggestions = Array.from(document.querySelectorAll("#suggestions input"));
const customChoice = get("pick-custom");
const customText = get("custom-caption");
const caption = get("caption");
const captions = [
  "今日店長我給一百分",
  "誰同意讓今天的店長再當一天？我先舉手。",
  "今日考核只有一題。還想不想再拍一張？想。",
  "店長請簽收，你今天的成績單是一張照片。",
  "這張留著，以後可以說我認識當過店長的人。",
  "說好只挑一張發，結果我還在相簿裡選。",
  "相簿裡多了一位店長，這張就叫《上班中》。",
  "如果這張是電影海報，片名就叫《店長請看鏡頭》。",
  "幫店長想個出場音樂，這張照片就完整了。",
  "一日店長的工作證，可以用這張當大頭照嗎？",
  "假裝自己是攝影師三秒。店長，看這邊！",
  "拍照亭開張，我來留一張到此一遊。",
  "今天這張可以直接寄給未來的自己。",
  "把瑞恩的這一天，放進我的相簿裡。",
  "這是我的店長日限定明信片。收件人是正在滑脆的你。",
  "今天手機裡最有紀念價值的一格，留給店長。",
  "平常用照片記得去哪裡，這張用來記得遇到誰。",
  "想了半天文案，還是想跟店長說聲「今天見到你真好」。",
  "店長下班後，今天的照片還可以再看一次。",
  "如果今天只能帶走一樣紀念品，我選這張。",
  "來都來了，當然要留下店長的專屬劇照。",
  "有人負責當店長，我負責把這一幕帶回家。",
  "這張照片的主角只有一天任期，請把握時間欣賞。",
  "請店長示範一下，除了比耶，拍照還有哪一招？",
  "下一屆店長選舉，我提名照片裡這位。",
  "店長的試用期只有一天，我投續約一票。",
  "來應徵一日店長的請注意，履歷照可以照這個角度拍。",
  "今天沒有頒獎典禮，只好在脆上把最佳店長獎頒出去。",
  "店長的年終考核先放一邊，今天先收一個讚。",
  "照片有了，現在就差店長的親筆簽名。",
  "如果換你當一日店長，上任第一件事想做什麼？",
  "這張合照要叫什麼名字？留言區交給你們。",
  "認真問，當店長最難的是顧店，還是想拍照姿勢？",
  "這位店長適合什麼稱號？我先提名「鏡頭擔當」。",
  "你們拍照會比耶，還是雙手突然不知道放哪裡？",
  "如果開放點歌，這位店長的下班曲該是哪一首？",
  "這張適合配什麼表情符號？我先放一個 📸",
  "有沒有人也會拍完照才想到更好的姿勢？",
  "給這張照片加一句台詞，你會寫什麼？",
  "如果有第二集，想看店長挑戰什麼？",
  "今日份的瑞恩小日記，就從這張照片開始。",
  "今天的值班表上，有一位只上這一天的店長。",
  "在瑞恩收集到一張期間限定的日常。",
  "瑞恩一日店長，今天這一頁由照片來寫。",
  "瑞恩今天誰當家？答案藏在照片裡。",
  "今天用一張照片打卡，一日店長任務完成！",
  "這張先放上來，哪天回顧相簿還能想起今天。",
  "對店長說一句辛苦了，順便送上一張紀念照。",
  "手機快門按下去，普通的一天多了一個小故事。",
  "今天的店長日記寫到這裡。散會，大家可以存照片了！"
];
let remaining = [];

function formatThreadsDraft(text) {
  if (!text) return "";
  const closing = "店長，下次見！📸";
  const body = text.endsWith(closing) ? text.slice(0, -closing.length).trimEnd() : text;
  const hasMention = /(?:^|[^a-z0-9._@])@toyzlol(?![a-z0-9_]|\.[a-z0-9_])/i.test(body);
  const tagged = hasMention ? body : [body, "@toyzlol"].filter(Boolean).join(" ");
  return tagged + "\n" + closing;
}

function updateCaption() {
  const picked = suggestions.find((option) => option.checked);
  const text = customChoice.checked ? customText.value.trim() : (picked?.value || "");
  const instagramCaption = text && !/@tedhuanghuang(?![a-z0-9._])/i.test(text) ? text + " @tedhuanghuang" : text;
  caption.textContent = instagramCaption;
  caption.hidden = true;
  get("copy").disabled = !text;
  const threadsDraft = formatThreadsDraft(text);
  get("threads-post").href = "https://www.threads.com/intent/post" + (threadsDraft ? "?text=" + encodeURIComponent(threadsDraft) : "");
}

function showNewSuggestions() {
  const exclude = new Set(suggestions.map((option) => option.value));
  for (const option of suggestions) {
    if (!remaining.length) remaining = captions.slice();
    const choices = remaining.filter((line) => !exclude.has(line));
    const line = choices[Math.floor(Math.random() * choices.length)];
    remaining.splice(remaining.indexOf(line), 1);
    exclude.add(line);
    option.checked = false;
    option.value = line;
    option.nextElementSibling.textContent = line;
  }
  updateCaption();
}

let picture = null;
let previewURL = "";
let revision = 0;

function setPhoto(file) {
  const oldURL = previewURL;
  if (file && !picture) showNewSuggestions();
  if (!file) {
    customText.value = "";
    customChoice.checked = false;
    for (const option of suggestions) option.checked = false;
    updateCaption();
  }
  picture = file;
  previewURL = file ? URL.createObjectURL(file) : "";
  if (file) {
    photo.src = previewURL;
    get("save").href = previewURL;
  } else {
    photo.removeAttribute("src");
    get("save").removeAttribute("href");
  }
  photo.hidden = !file;
  get("empty").hidden = Boolean(file);
  get("take").textContent = file ? "重新拍照" : "開啟相機";
  sharePanel.hidden = !file;
  if (oldURL) URL.revokeObjectURL(oldURL);
}

async function preparePhoto(input) {
  const selected = input.files[0];
  input.value = "";
  if (!selected) return;
  const current = ++revision;
  sharePanel.hidden = true;
  message.textContent = "正在準備照片…";
  const source = URL.createObjectURL(selected);
  try {
    const image = new Image();
    await new Promise((resolve, reject) => {
      image.onload = resolve;
      image.onerror = reject;
      image.src = source;
    });
    if (current !== revision) return;
    const scale = Math.min(1, 2048 / Math.max(image.naturalWidth, image.naturalHeight));
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round(image.naturalWidth * scale));
    canvas.height = Math.max(1, Math.round(image.naturalHeight * scale));
    const ctx = canvas.getContext("2d");
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(image, 0, 0, canvas.width, canvas.height);
    const jpeg = await new Promise((resolve) => canvas.toBlob(resolve, "image/jpeg", 0.9));
    if (current !== revision) return;
    if (!jpeg || !jpeg.size) throw new Error("Image conversion failed");
    setPhoto(new File([jpeg], "一日店長合照.jpg", {type:"image/jpeg"}));
    message.textContent = "照片已準備好，請選擇分享方式。";
  } catch {
    if (current !== revision) return;
    sharePanel.hidden = !picture;
    message.textContent = "無法讀取這張照片，請重新拍照，或改選 JPG、PNG 圖片。";
  } finally {
    URL.revokeObjectURL(source);
  }
}

get("take").addEventListener("click", () => camera.click());
get("choose").addEventListener("click", () => album.click());
for (const input of [camera, album]) {
  input.addEventListener("change", () => preparePhoto(input));
}
get("clear").addEventListener("click", () => {
  ++revision;
  setPhoto(null);
  message.textContent = "已移除照片。";
  get("take").focus();
});
get("reroll").addEventListener("click", showNewSuggestions);
for (const option of suggestions) option.addEventListener("change", updateCaption);
customChoice.addEventListener("change", () => {
  updateCaption();
  if (customChoice.checked) customText.focus();
});
function selectCustomText() {
  customChoice.checked = true;
  updateCaption();
}
customText.addEventListener("focus", selectCustomText);
customText.addEventListener("input", selectCustomText);
get("copy").addEventListener("click", async () => {
  try {
    await navigator.clipboard.writeText(caption.textContent);
    message.textContent = "已複製，可在貼文或限時動態中貼上。";
  } catch {
    caption.hidden = false;
    const range = document.createRange();
    range.selectNodeContents(caption);
    const selection = window.getSelection();
    selection.removeAllRanges();
    selection.addRange(range);
    message.textContent = "請長按或使用複製指令，複製已選取的文字。";
  }
});
