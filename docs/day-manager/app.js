"use strict";

const get = (id) => document.getElementById(id);
const camera = get("camera");
const album = get("album");
const photo = get("photo");
const sharePanel = get("share");
const handoff = get("handoff");
const message = get("notice");
const caption = get("caption").textContent;
const destinations = {
  ig: {
    label: "Instagram",
    open: "開啟 Instagram",
    url: "https://www.instagram.com/",
    next: "開啟 Instagram，新增限時動態，再從相簿選取照片。"
  },
  threads: {
    label: "Threads",
    open: "開啟 Threads 發文",
    url: "https://www.threads.com/intent/post?text=" + encodeURIComponent(caption),
    next: "開啟 Threads 發文，再用圖片按鈕加入這張照片。"
  }
};
let picture = null;
let previewURL = "";
let revision = 0;
let activeShare = false;

function resetHandoff() {
  handoff.hidden = true;
  get("step").textContent = "";
}

function setPhoto(file) {
  const oldURL = previewURL;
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
  resetHandoff();
  if (oldURL) URL.revokeObjectURL(oldURL);
}

async function preparePhoto(input) {
  const selected = input.files[0];
  input.value = "";
  if (!selected) return;
  const current = ++revision;
  sharePanel.hidden = true;
  resetHandoff();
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

async function sharePhoto(key) {
  if (!picture || activeShare) return;
  const target = destinations[key];
  const current = revision;
  const fallback = "請先儲存照片，再" + target.next;
  const link = get("open");
  link.href = target.url;
  link.textContent = target.open + " ↗";
  handoff.hidden = false;
  const status = get("step");
  status.textContent = fallback;
  const data = {files:[picture]};
  try {
    if (typeof navigator.share !== "function" || !navigator.canShare?.(data)) return;
    activeShare = true;
    status.textContent = "請在分享選單中選擇 " + target.label + "。若清單裡找不到，請先儲存照片，再開啟平台。";
    await navigator.share(data);
    if (current === revision) status.textContent = "請在你選擇的 App 內確認並發布。如需手動加入照片，可使用下方按鈕。";
  } catch (error) {
    if (current === revision) status.textContent = (error.name === "AbortError" ? "已關閉分享選單。" : "這個瀏覽器無法傳送照片。") + fallback;
  } finally {
    activeShare = false;
  }
}

get("take").addEventListener("click", () => camera.click());
get("choose").addEventListener("click", () => album.click());
for (const input of [camera, album]) {
  input.addEventListener("change", () => preparePhoto(input));
}
for (const button of document.querySelectorAll(".destination")) {
  button.addEventListener("click", () => sharePhoto(button.dataset.app));
}
get("clear").addEventListener("click", () => {
  ++revision;
  setPhoto(null);
  message.textContent = "已移除照片。";
  get("take").focus();
});
get("copy").addEventListener("click", async () => {
  try {
    await navigator.clipboard.writeText(caption);
    message.textContent = "已複製，可在貼文或限時動態中貼上。";
  } catch {
    const range = document.createRange();
    range.selectNodeContents(get("caption"));
    const selection = window.getSelection();
    selection.removeAllRanges();
    selection.addRange(range);
    message.textContent = "請長按或使用複製指令，複製已選取的文字。";
  }
});
