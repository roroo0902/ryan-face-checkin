"use strict";

const get = (id) => document.getElementById(id);
const camera = get("camera");
const album = get("album");
const photo = get("photo");
const sharePanel = get("share");
const message = get("notice");
const caption = get("caption").textContent;
get("threads-post").href = "https://www.threads.com/intent/post?text=" + encodeURIComponent(caption);

let picture = null;
let previewURL = "";
let revision = 0;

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
