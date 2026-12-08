"use strict";

const byId = id => document.getElementById(id);
const handle = "@winnieee_1001";
const stickers = [
  ["wave", "揮手黑貓"], ["shy", "害羞黑貓"], ["hug", "抱心黑貓"],
  ["camera", "拍立得"], ["prints", "合照"], ["fingerheart", "指尖愛心"],
  ["letter", "綠心信封"], ["stars", "小星光"], ["paw", "貓掌"],
  ["apron", "黑貓店長"], ["chicken", "鹹水雞"], ["lamp", "夜市攤燈"]
];
const imageCache = new Map();
const custom = byId("custom-caption");
const customChoice = byId("pick-custom");
const notice = byId("notice");
const preview = byId("preview");
const save = byId("save");
const copyImage = byId("copy-image");
const shareCard = byId("share-card");
const shareJpg = byId("share-jpg");
const postHint = byId("post-hint");
const shareHint = postHint.textContent;
const attachHint = "請先儲存圖文卡，再開啟文字草稿，點留言下方的相片圖示選取圖文卡。iPhone 可長按活動頁的預覽圖，選「儲存到照片」。";
const appDraft = byId("threads-app");
const webDraft = byId("threads");
const isAppleMobile = /iPhone|iPad|iPod/i.test(navigator.userAgent)
  || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
let chosen = 0;
let photo = null;
let showCard = false;
let photoRequest = 0;
let loadingPhoto = false;
let exportRequest = 0;
let exportURL = "";
let exportCanvas = null;
let shareData = null;
let sharing = false;
let copyingImage = false;
let copiedCard = false;
let renderTimer;
let options = [captions[0], captions[10], captions[20]];
let deck = captions.filter(line => !options.includes(line));

function stickerPath(index) {
  return "./art/" + stickers[index][0] + ".webp";
}

function loadImage(src) {
  return new Promise((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = reject;
    image.src = src;
  });
}

function stickerImage(index) {
  const url = stickerPath(index);
  if (!imageCache.has(url)) {
    imageCache.set(url, loadImage(url).catch(error => {
      imageCache.delete(url);
      throw error;
    }));
  }
  return imageCache.get(url);
}

function selectedText() {
  if (customChoice.checked) return custom.value.trim();
  return byId("suggestions").querySelector("input:checked")?.value || "";
}

function draftText() {
  const body = selectedText();
  if (!body) return "";
  const hasTag = /(?:^|[^a-z0-9._@])@winnieee_1001(?![a-z0-9_]|\.[a-z0-9_])/i.test(body);
  return (hasTag ? body : body + " " + handle).trimEnd() + " 🫶";
}

function writeOptions() {
  const container = byId("suggestions");
  container.replaceChildren();
  for (const [index, line] of options.entries()) {
    const label = document.createElement("label");
    const radio = document.createElement("input");
    radio.type = "radio";
    radio.name = "caption";
    radio.value = line;
    label.append(radio, document.createTextNode(line));
    container.append(label);
    radio.checked = index === 0 && !customChoice.checked;
  }
}

function reroll() {
  const excluded = new Set(options);
  options = [];
  while (options.length < 3) {
    if (!deck.length) deck = captions.slice();
    const eligible = deck.filter(line => !excluded.has(line));
    const line = eligible[Math.floor(Math.random() * eligible.length)];
    deck.splice(deck.indexOf(line), 1);
    options.push(line);
    excluded.add(line);
  }
  writeOptions();
  updateText();
}

function setDraftLink(link, url) {
  if (url) link.href = url;
  else link.removeAttribute("href");
  link.setAttribute("aria-disabled", String(!url));
}

function updateText() {
  custom.hidden = !customChoice.checked;
  const text = draftText();
  const param = "?text=" + encodeURIComponent(text);
  setDraftLink(webDraft, text && "https://www.threads.com/intent/post" + param);
  if (isAppleMobile) setDraftLink(appDraft, text && "barcelona://create" + param);
  byId("copy").disabled = !text;
  byId("copy-fallback").hidden = true;
  scheduleRender();
}

function fillStickerTray() {
  const tray = byId("stickers");
  stickers.forEach(([, name], index) => {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "sticker";
    button.setAttribute("aria-pressed", String(index === chosen));
    const image = document.createElement("img");
    image.src = stickerPath(index);
    image.alt = "";
    image.width = image.height = 72;
    const label = document.createElement("span");
    label.textContent = name;
    button.append(image, label);
    button.addEventListener("click", () => {
      tray.children[chosen].setAttribute("aria-pressed", "false");
      chosen = index;
      button.setAttribute("aria-pressed", "true");
      byId("sample-sticker").src = stickerPath(index);
      byId("sticker-count").textContent = (index + 1) + " / " + stickers.length;
      scheduleRender();
    });
    tray.append(button);
  });
  byId("sticker-count").textContent = "1 / " + stickers.length;
  const back = byId("prev");
  const forward = byId("next");
  function updateArrows() {
    back.disabled = tray.scrollLeft <= 2;
    forward.disabled = tray.scrollLeft + tray.clientWidth >= tray.scrollWidth - 2;
  }
  for (const [button, direction] of [[back, -1], [forward, 1]]) {
    button.addEventListener("click", () => {
      const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      const step = tray.children[1].offsetLeft - tray.children[0].offsetLeft;
      const count = Math.max(1, Math.round(tray.clientWidth / step));
      tray.scrollBy({left: direction * count * step, behavior: reduceMotion ? "instant" : "smooth"});
    });
  }
  tray.addEventListener("scroll", updateArrows, {passive: true});
  new ResizeObserver(updateArrows).observe(tray);
  updateArrows();
}

function newCanvas(width, height) {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  return canvas;
}

function makePhoto(sticker) {
  const width = Math.max(photo.width, 800);
  const scale = Math.min(width / photo.width, 2048 / photo.height);
  const imageWidth = Math.round(photo.width * scale);
  const imageHeight = Math.round(photo.height * scale);
  const left = Math.floor((width - imageWidth) / 2);
  const pad = Math.round(width * 0.055);
  const fontSize = Math.round(width * 0.038);
  const lineHeight = Math.round(fontSize * 1.55);
  const font = fontSize + 'px "PingFang TC","Noto Sans CJK TC",sans-serif';
  const canvas = newCanvas(width, 1);
  const ctx = canvas.getContext("2d");
  ctx.font = font;
  const lines = wrapText(ctx, selectedText(), width - 2 * pad);
  canvas.height = imageHeight + 2 * pad + lineHeight * (lines.length + 1);

  ctx.fillStyle = "#fffaf0";
  ctx.fillRect(0, 0, width, canvas.height);
  ctx.drawImage(photo, left, 0, imageWidth, imageHeight);
  const edge = Math.min(imageWidth, imageHeight);
  const size = Math.round(edge * 0.32);
  const inset = Math.round(edge * 0.024);
  ctx.drawImage(sticker, left + imageWidth - size - inset, imageHeight - size - inset, size, size);

  ctx.fillStyle = "#c0cea6";
  ctx.fillRect(0, imageHeight, width, Math.max(2, Math.round(width / 400)));
  ctx.textBaseline = "top";
  ctx.fillStyle = "#263f2e";
  ctx.font = font;
  lines.forEach((line, index) => ctx.fillText(line, pad, imageHeight + pad + index * lineHeight));
  ctx.fillStyle = "#527149";
  ctx.font = "600 " + Math.round(fontSize * 0.79) + "px sans-serif";
  ctx.fillText(handle, pad, imageHeight + pad + lines.length * lineHeight + fontSize * 0.15);
  return canvas;
}

function wrapText(ctx, text, width) {
  const lines = [];
  // Keep long, deliberately line-broken messages within mobile canvas limits.
  const paragraphs = text.trim().replace(/\n{3,}/g, "\n\n").split("\n");
  const segmenter = typeof Intl.Segmenter === "function" ? new Intl.Segmenter("zh-Hant") : null;
  for (const paragraph of paragraphs.length > 12 ? [paragraphs.join(" ")] : paragraphs) {
    let line = "";
    const letters = segmenter ? Array.from(segmenter.segment(paragraph), part => part.segment) : paragraph;
    for (const letter of letters) {
      if (line && ctx.measureText(line + letter).width > width) {
        lines.push(line.trimEnd());
        line = "";
      }
      line += letter;
    }
    lines.push(line);
  }
  return lines;
}

function makeCard(sticker) {
  const canvas = newCanvas(1000, 1260);
  const ctx = canvas.getContext("2d");
  const font = '42px "PingFang TC","Noto Sans CJK TC",sans-serif';
  ctx.font = font;
  const lines = wrapText(ctx, selectedText(), 772);
  canvas.height = Math.max(1180, 820 + lines.length * 64);
  const height = canvas.height;
  ctx.fillStyle = "#f9f4e5";
  ctx.fillRect(0, 0, 1000, height);
  ctx.strokeStyle = "#e1ddc9";
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (let x = 0; x < 1000; x += 30) { ctx.moveTo(x, 0); ctx.lineTo(x, height); }
  for (let y = 0; y < height; y += 30) { ctx.moveTo(0, y); ctx.lineTo(1000, y); }
  ctx.stroke();
  ctx.fillStyle = "#fffaf0";
  ctx.strokeStyle = "#365638";
  ctx.lineWidth = 5;
  ctx.fillRect(43, 43, 914, height - 86);
  ctx.strokeRect(43, 43, 914, height - 86);
  ctx.fillStyle = "#304b30";
  ctx.textAlign = "center";
  ctx.font = "600 32px sans-serif";
  ctx.fillText("鹹水雞一日店長", 500, 148);
  ctx.font = 'bold 80px "Noto Serif CJK TC",serif';
  ctx.fillText("今天見到妳了！", 500, 270);
  ctx.drawImage(sticker, 314, 310, 372, 372);
  ctx.font = font;
  lines.forEach((line, i) => ctx.fillText(line, 500, 756 + i * 64));
  ctx.font = "600 34px sans-serif";
  ctx.fillStyle = "#59714d";
  ctx.fillText(handle, 500, height - 112);
  return canvas;
}

function updatePreview() {
  const useExport = Boolean(photo) || showCard;
  byId("sample").hidden = useExport && Boolean(exportURL);
  preview.hidden = !useExport || !exportURL;
  byId("card-mode").hidden = Boolean(photo);
  byId("card-mode").setAttribute("aria-pressed", String(showCard));
  byId("card-mode").textContent = showCard ? "查看示意照" : "預覽留言小卡";
  byId("clear").hidden = !photo && !loadingPhoto;
  save.textContent = photo ? "儲存圖文卡" : "儲存留言小卡";
  save.download = photo ? "今天見到妳了-圖文卡.jpg" : "今天見到妳了-留言小卡.jpg";
}

function invalidateExport() {
  if (copiedCard) {
    copiedCard = false;
    notice.textContent = "圖文卡已更新，要帶上新版請再複製一次。";
  }
  clearTimeout(renderTimer);
  ++exportRequest;
  exportCanvas = null;
  shareData = null;
  shareCard.disabled = true;
  shareJpg.disabled = true;
  copyImage.disabled = true;
  save.removeAttribute("href");
  save.setAttribute("aria-disabled", "true");
}

function scheduleRender() {
  invalidateExport();
  updatePreview();
  if (loadingPhoto) return;
  const request = exportRequest;
  renderTimer = setTimeout(async () => {
    try {
      const sticker = await stickerImage(chosen);
      if (request !== exportRequest) return;
      const canvas = photo ? makePhoto(sticker) : makeCard(sticker);
      const blob = await new Promise(resolve => canvas.toBlob(resolve, "image/jpeg", 0.91));
      if (request !== exportRequest) return;
      if (!blob) throw new Error("Encoding failed");
      const oldURL = exportURL;
      exportURL = URL.createObjectURL(blob);
      preview.src = save.href = exportURL;
      exportCanvas = canvas;
      shareData = prepareShare(blob);
      shareCard.hidden = !shareData;
      shareCard.disabled = sharing || !shareData;
      byId("share-help").hidden = !shareData?.text;
      shareJpg.disabled = sharing || !shareData?.text;
      postHint.textContent = !shareData ? attachHint : shareData.text ? shareHint
        : "在分享選單選 Threads。留言已印在圖上，如需貼文文字，可點「複製留言」。清單沒有 Threads 時，先儲存圖文卡，再從草稿的相片圖示加入。";
      copyImage.disabled = copyingImage;
      save.setAttribute("aria-disabled", "false");
      updatePreview();
      if (oldURL) URL.revokeObjectURL(oldURL);
    } catch {
      if (request === exportRequest) notice.textContent = "紀念圖尚未產生，請再點一次心情貼圖。";
    }
  }, 55);
}

async function importPhoto(input) {
  const file = input.files[0];
  input.value = "";
  if (!file) return;
  const request = ++photoRequest;
  loadingPhoto = true;
  invalidateExport();
  updatePreview();
  notice.textContent = "正在準備照片…";
  const url = URL.createObjectURL(file);
  try {
    const image = await loadImage(url);
    if (request !== photoRequest) return;
    const scale = Math.min(1, 2048 / Math.max(image.naturalWidth, image.naturalHeight));
    const canvas = newCanvas(Math.max(1, Math.round(image.naturalWidth * scale)), Math.max(1, Math.round(image.naturalHeight * scale)));
    const ctx = canvas.getContext("2d");
    ctx.fillStyle = "#fff";
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(image, 0, 0, canvas.width, canvas.height);
    photo = canvas;
    showCard = false;
    notice.textContent = "照片已加入。選一句留言和一張貼圖，就會一起排進圖文卡。";
  } catch {
    if (request === photoRequest) notice.textContent = "讀不到這張照片，請改選 JPG、PNG 圖片，或重新拍照。";
  } finally {
    URL.revokeObjectURL(url);
    if (request === photoRequest) {
      loadingPhoto = false;
      scheduleRender();
    }
  }
}

for (const [button, input] of [["take", "camera"], ["choose", "album"]]) {
  byId(button).addEventListener("click", () => byId(input).click());
  byId(input).addEventListener("change", e => importPhoto(e.target));
}
byId("clear").addEventListener("click", () => {
  ++photoRequest;
  photo = null;
  loadingPhoto = false;
  showCard = false;
  notice.textContent = "已移除照片，留言和貼圖已保留。";
  scheduleRender();
});
byId("card-mode").addEventListener("click", () => { showCard = !showCard; updatePreview(); });
byId("reroll").addEventListener("click", reroll);
byId("choices").addEventListener("change", () => {
  updateText();
  if (customChoice.checked) custom.focus();
});
custom.addEventListener("input", updateText);
function manualImageCopy() {
  if (!photo) { showCard = true; updatePreview(); }
  notice.textContent = "請長按上方圖文卡選「拷貝」，再到 Threads 草稿貼上。也可以儲存圖片，在草稿按相片圖示加入。";
}

function prepareShare(blob) {
  if (!navigator.share || !navigator.canShare || !window.File) return null;
  const name = photo ? "一日店長-合照圖文卡.jpg" : "一日店長-留言小卡.jpg";
  const files = [new File([blob], name, {type: blob.type})];
  const text = draftText();
  try {
    if (!navigator.canShare({files})) return null;
    if (text && navigator.canShare({files, text})) return {files, text};
    return {files};
  } catch {
    return null;
  }
}

async function shareExport(event) {
  if (!shareData || sharing) return;
  sharing = true;
  shareCard.disabled = true;
  shareJpg.disabled = true;
  notice.textContent = "";
  try {
    // The export is ready before the tap so opening the share sheet keeps user activation.
    const data = event.currentTarget === shareJpg ? {files: shareData.files} : shareData;
    await navigator.share(data);
    notice.textContent = "若 Threads 草稿只有圖，可回來點「複製留言」，再貼到草稿。";
  } catch (error) {
    notice.textContent = error.name === "AbortError"
      ? "分享已關閉。圖文卡還在，可以再分享或先儲存。"
      : attachHint;
  } finally {
    sharing = false;
    shareCard.disabled = !shareData;
    shareJpg.disabled = !shareData?.text;
  }
}
shareCard.addEventListener("click", shareExport);
shareJpg.addEventListener("click", shareExport);

copyImage.addEventListener("click", async () => {
  if (!exportCanvas || copyingImage) return;
  if (!window.ClipboardItem || !navigator.clipboard?.write) {
    manualImageCopy();
    return;
  }
  const request = exportRequest;
  copyingImage = true;
  copyImage.disabled = true;
  notice.textContent = "正在複製圖文卡…";
  try {
    // Safari needs clipboard.write to start in the tap handler, before PNG encoding finishes.
    const png = new Promise((resolve, reject) => {
      exportCanvas.toBlob(blob => blob ? resolve(blob) : reject(new Error("PNG encoding failed")), "image/png");
    });
    await navigator.clipboard.write([new ClipboardItem({"image/png": png})]);
    copiedCard = request === exportRequest;
    if (!copiedCard) {
      notice.textContent = "圖片已變更，請再複製一次目前的圖文卡。";
    } else if (isAppleMobile) {
      notice.textContent = appDraft.hasAttribute("href")
        ? "圖文卡已複製。點「開啟 Threads 文字草稿」，再長按留言末尾選「貼上」。"
        : "圖文卡已複製。選一句或寫下留言後，就能開啟文字草稿。";
    } else {
      const intent = webDraft.getAttribute("href");
      if (intent) {
        notice.textContent = "圖片已複製。到草稿長按留言末尾選「貼上」。若仍停在此頁，請點「開啟文字草稿」。";
        window.location.assign(intent);
      } else {
        notice.textContent = "圖片已複製。寫下留言後點「開啟文字草稿」，再長按貼上。";
      }
    }
  } catch {
    if (request === exportRequest) manualImageCopy();
  } finally {
    copyingImage = false;
    copyImage.disabled = !exportCanvas;
  }
});
if (isAppleMobile) {
  // Launch the composer from the user's tap. Never send a successful image copy to the website.
  appDraft.hidden = false;
  copyImage.textContent = "複製圖文卡";
  copyImage.after(webDraft);
  webDraft.className = "save-link";
  webDraft.textContent = "使用 Threads 網頁版";
  appDraft.addEventListener("click", () => {
    if (appDraft.hasAttribute("href")) {
      notice.textContent = "若手機詢問是否打開 Threads，請選「打開」。若仍停在這裡，請用 Safari 開啟活動頁後再試。";
    }
  });
}
webDraft.addEventListener("click", event => {
  if (!isAppleMobile && copyingImage) {
    event.preventDefault();
    notice.textContent = "正在複製圖文卡，完成後再開啟草稿。";
  }
});
save.addEventListener("click", e => {
  if (!save.hasAttribute("href")) { e.preventDefault(); return; }
  if (!photo) { showCard = true; updatePreview(); }
  notice.textContent = "已準備下載。iPhone 也可以長按上方紀念圖，選「儲存到照片」。";
});
byId("copy").addEventListener("click", async () => {
  const text = draftText();
  if (!text) return;
  try {
    await navigator.clipboard.writeText(text);
    notice.textContent = "留言已複製，可貼到 Threads 或 IG。";
  } catch {
    const fallback = byId("copy-fallback");
    fallback.value = text;
    fallback.hidden = false;
    fallback.focus();
    fallback.select();
    notice.textContent = "請複製下方已選取的留言。";
  }
});
fillStickerTray();
writeOptions();
updateText();
