(() => {
  "use strict";

  const KEY = "xingbu-farm.harvest-gallery.v1";
  const LIMIT = 10;
  const FILE_LIMIT = 20 * 1024 * 1024;
  const IMAGE_LIMIT = 180_000;
  const ACCEPTED = ["image/jpeg", "image/png", "image/webp"];
  const FONT = '"Microsoft YaHei UI", "PingFang SC", "Noto Sans SC", sans-serif';
  const byId = (id) => document.getElementById(id);
  const form = byId("share-form");
  const file = byId("share-file");
  const zone = byId("share-upload-zone");
  const inputImage = byId("share-upload-image");
  const uploadEmpty = byId("share-upload-empty");
  const title = byId("share-title");
  const crop = byId("share-crop");
  const note = byId("share-note");
  const save = byId("share-save");
  const clear = byId("share-clear");
  const download = byId("share-download");
  const live = byId("share-status");
  const previewEmpty = byId("share-preview-empty");
  const preview = byId("share-card-preview");
  const gallery = byId("share-gallery-grid");
  const galleryEmpty = byId("share-gallery-empty");
  const galleryLive = byId("share-gallery-status");
  const storageInfo = byId("share-storage");
  const dateFormat = new Intl.DateTimeFormat("zh-CN", { dateStyle: "medium" });
  let draftImage = null;
  let imageRequest = 0;
  let storageAccessible = true;

  function announce(node, message, error = false) {
    node.textContent = message;
    node.dataset.tone = error ? "error" : "";
  }

  function isSavedCard(entry) {
    return Boolean(entry && typeof entry.id === "string" && typeof entry.title === "string"
      && typeof entry.crop === "string" && typeof entry.note === "string"
      && Number.isFinite(Date.parse(entry.created)) && typeof entry.image === "string"
      && entry.image.startsWith("data:image/jpeg;base64,") && entry.image.length <= IMAGE_LIMIT);
  }

  function readGallery() {
    try {
      const stored = localStorage.getItem(KEY);
      const entries = stored ? JSON.parse(stored) : [];
      return Array.isArray(entries) ? entries.filter(isSavedCard).slice(0, LIMIT) : [];
    } catch {
      storageAccessible = false;
      announce(galleryLive, "当前页面无法读取本机相册。仍可下载图片卡。", true);
      return [];
    }
  }

  let entries = readGallery();

  function persist(next) {
    try {
      localStorage.setItem(KEY, JSON.stringify(next));
      entries = next;
      storageAccessible = true;
      return true;
    } catch {
      return false;
    }
  }

  function imageAt(src) {
    return new Promise((resolve, reject) => {
      const image = new Image();
      image.onload = () => resolve(image);
      image.onerror = () => reject(new Error("无法读取这张图片。请换一张 JPG、PNG 或 WebP。"));
      image.src = src;
    });
  }

  function compress(image) {
    const canvas = document.createElement("canvas");
    const context = canvas.getContext("2d", { alpha: false });
    if (!context) throw new Error("当前浏览器无法处理图片。");
    const longEdge = Math.max(image.naturalWidth, image.naturalHeight);
    for (const edge of [1280, 1024, 768, 512, 384, 256]) {
      const factor = Math.min(1, edge / longEdge);
      canvas.width = Math.max(1, Math.round(image.naturalWidth * factor));
      canvas.height = Math.max(1, Math.round(image.naturalHeight * factor));
      context.fillStyle = "#f4eddf";
      context.fillRect(0, 0, canvas.width, canvas.height);
      context.drawImage(image, 0, 0, canvas.width, canvas.height);
      for (const quality of [0.86, 0.72, 0.56]) {
        const encoded = canvas.toDataURL("image/jpeg", quality);
        if (encoded.startsWith("data:image/jpeg;base64,") && encoded.length <= IMAGE_LIMIT) return encoded;
      }
    }
    throw new Error("这张图片无法压缩。可以先裁剪，再重新选择。");
  }

  function entryForDraft() {
    return {
      title: title.value.trim() || "我的谷地收成",
      crop: crop.value.trim(),
      note: note.value.trim(),
      created: draftImage.created,
      image: draftImage.data,
    };
  }

  function rounded(context, x, y, width, height, radius) {
    context.beginPath();
    context.moveTo(x + radius, y);
    context.arcTo(x + width, y, x + width, y + height, radius);
    context.arcTo(x + width, y + height, x, y + height, radius);
    context.arcTo(x, y + height, x, y, radius);
    context.arcTo(x, y, x + width, y, radius);
    context.closePath();
  }

  function linesFor(context, text, width, limit) {
    const lines = [""];
    for (const char of text) {
      const next = lines.at(-1) + char;
      if (char === "\n" || context.measureText(next).width > width) {
        if (lines.length >= limit) {
          let last = lines.at(-1).trimEnd();
          while (last && context.measureText(last + "…").width > width) last = Array.from(last).slice(0, -1).join("");
          lines[limit - 1] = last + "…";
          break;
        }
        lines.push(char === "\n" ? "" : char.trimStart());
      } else {
        lines[lines.length - 1] = next;
      }
    }
    return lines;
  }

  function drawCard(canvas, image, entry) {
    const context = canvas.getContext("2d");
    if (!context) throw new Error("当前浏览器无法生成图片卡。");
    context.fillStyle = "#fbf6e9";
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.textBaseline = "middle";

    rounded(context, 55, 56, 66, 66, 20);
    context.fillStyle = "#345342";
    context.fill();
    context.fillStyle = "#f6d88c";
    context.font = "bold 47px " + FONT;
    context.textAlign = "center";
    context.fillText("✦", 88, 90);

    context.textAlign = "left";
    context.fillStyle = "#345342";
    context.font = "bold 31px " + FONT;
    context.fillText("谷地种植簿", 145, 89);
    context.textAlign = "right";
    context.font = "28px " + FONT;
    context.fillStyle = "#656f59";
    context.fillText(dateFormat.format(new Date(entry.created)), 1025, 89);
    context.textAlign = "left";

    const photo = { x: 55, y: 156, width: 970, height: 618 };
    context.save();
    rounded(context, photo.x, photo.y, photo.width, photo.height, 30);
    context.clip();
    context.fillStyle = "#e2e6d8";
    context.fillRect(photo.x, photo.y, photo.width, photo.height);
    const scale = Math.min(photo.width / image.naturalWidth, photo.height / image.naturalHeight);
    const width = image.naturalWidth * scale;
    const height = image.naturalHeight * scale;
    context.drawImage(image, photo.x + (photo.width - width) / 2, photo.y + (photo.height - height) / 2, width, height);
    context.restore();
    rounded(context, photo.x, photo.y, photo.width, photo.height, 30);
    context.strokeStyle = "#d9dfd0";
    context.lineWidth = 2;
    context.stroke();

    if (entry.crop) {
      context.font = "bold 27px " + FONT;
      const tagWidth = Math.min(920, context.measureText(entry.crop).width + 44);
      rounded(context, 55, 809, tagWidth, 49, 21);
      context.fillStyle = "#e0e8d6";
      context.fill();
      context.fillStyle = "#345342";
      context.fillText(entry.crop, 77, 834, tagWidth - 44);
    }

    context.fillStyle = "#253c2f";
    context.font = "bold 59px " + FONT;
    let titleLines = linesFor(context, entry.title, 970, 2);
    if (titleLines.at(-1).endsWith("…")) {
      context.font = "bold 49px " + FONT;
      titleLines = linesFor(context, entry.title, 970, 2);
    }
    const titleTop = entry.crop ? 907 : 848;
    titleLines.forEach((line, index) => context.fillText(line, 55, titleTop + 65 * index));
    if (entry.note) {
      context.fillStyle = "#5c6755";
      context.font = "29px " + FONT;
      const noteTop = titleTop + titleLines.length * 65 - 8;
      linesFor(context, entry.note, 970, 3).forEach((line, index) => context.fillText(line, 55, noteTop + 34 * index));
    }

    context.strokeStyle = "#d2d8c8";
    context.lineWidth = 2;
    context.beginPath();
    context.moveTo(55, 1158);
    context.lineTo(1025, 1158);
    context.stroke();
    context.fillStyle = "#66725d";
    context.font = "27px " + FONT;
    context.fillText("星布谷地 · 收成相册", 55, 1194);
  }

  function updatePreview() {
    if (!draftImage) {
      preview.hidden = true;
      previewEmpty.hidden = false;
      return;
    }
    const entry = entryForDraft();
    drawCard(preview, draftImage.element, entry);
    preview.setAttribute("aria-label", "收成卡预览：" + entry.title);
    preview.hidden = false;
    previewEmpty.hidden = true;
  }

  function updateActions(pending = false) {
    form.setAttribute("aria-busy", String(pending));
    save.disabled = pending || !draftImage;
    download.disabled = pending || !draftImage;
    clear.disabled = !pending && !draftImage && !title.value && !crop.value && !note.value;
  }

  async function selectFile(picked) {
    if (!picked) return;
    if (picked.size > FILE_LIMIT || (!ACCEPTED.includes(picked.type)
      && (picked.type || !/\.(jpe?g|png|webp)$/i.test(picked.name)))) {
      announce(live, "请选择 20 MB 以内的 JPG、PNG 或 WebP 图片。", true);
      return;
    }
    const request = ++imageRequest;
    const src = URL.createObjectURL(picked);
    updateActions(true);
    announce(live, "正在准备预览…");
    try {
      const image = await imageAt(src);
      if (request !== imageRequest) return;
      const data = compress(image);
      const element = await imageAt(data);
      if (request !== imageRequest) return;
      draftImage = { data, element, created: new Date().toISOString() };
      inputImage.src = data;
      inputImage.hidden = false;
      uploadEmpty.hidden = true;
      updatePreview();
      announce(live, "图片已就绪。");
    } catch (error) {
      if (request === imageRequest) announce(live, error.message || "无法处理这张图片。", true);
    } finally {
      URL.revokeObjectURL(src);
      if (request === imageRequest) updateActions();
    }
  }

  function resetDraft() {
    imageRequest++;
    draftImage = null;
    form.reset();
    inputImage.hidden = true;
    inputImage.removeAttribute("src");
    uploadEmpty.hidden = false;
    updatePreview();
    updateActions();
    announce(live, "已清空编辑。");
  }

  function downloadCard(entry, canvas, status) {
    canvas.toBlob((blob) => {
      if (!blob) {
        announce(status, "无法生成 PNG。请重新选择图片。", true);
        return;
      }
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement("a");
      anchor.href = url;
      const name = entry.title.replace(/[<>:"/\\|?*]/g, "").trim().replace(/\.+$/, "").slice(0, 32);
      anchor.download = (name || "谷地收成") + ".png";
      document.body.append(anchor);
      anchor.click();
      anchor.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 60_000);
      announce(status, "已生成 PNG。可在浏览器的下载中查看。");
    }, "image/png");
  }

  function create(tag, className, text) {
    const node = document.createElement(tag);
    node.className = className;
    if (text !== undefined) node.textContent = text;
    return node;
  }

  function action(label, callback, style = "secondary-button") {
    const button = create("button", style, label);
    button.type = "button";
    button.addEventListener("click", callback);
    return button;
  }

  function removeEntry(entry) {
    if (!window.confirm("从本机相册删除「" + entry.title + "」？")) return;
    if (!persist(entries.filter((saved) => saved.id !== entry.id))) {
      announce(galleryLive, "无法修改相册，请检查浏览器的存储设置。", true);
      return;
    }
    renderGallery();
    announce(galleryLive, "已删除「" + entry.title + "」。");
  }

  function renderGallery() {
    gallery.replaceChildren();
    gallery.hidden = !entries.length;
    galleryEmpty.hidden = !!entries.length;
    storageInfo.textContent = storageAccessible
      ? "已保存 " + entries.length + " / " + LIMIT + " 张。照片仅保存在当前浏览器。"
      : "当前浏览器限制了页面存储。";
    for (const entry of entries) {
      const card = create("article", "share-entry");
      const image = create("img", "share-entry-image");
      image.alt = entry.title + "的收成照片";
      image.src = entry.image;
      image.loading = "lazy";
      const content = create("div", "share-entry-content");
      content.append(create("h3", "share-entry-title", entry.title));
      const date = dateFormat.format(new Date(entry.created));
      content.append(create("p", "share-entry-meta", entry.crop ? entry.crop + " · " + date : date));
      if (entry.note) content.append(create("p", "share-entry-note", entry.note));
      const actions = create("div", "share-entry-actions");
      actions.append(action("下载 PNG", async () => {
        try {
          const image = await imageAt(entry.image);
          const canvas = document.createElement("canvas");
          canvas.width = preview.width;
          canvas.height = preview.height;
          drawCard(canvas, image, entry);
          downloadCard(entry, canvas, galleryLive);
        } catch (error) {
          announce(galleryLive, error.message, true);
        }
      }), action("删除", () => removeEntry(entry), "secondary-button share-delete"));
      content.append(actions);
      card.append(image, content);
      gallery.append(card);
    }
  }

  byId("download-example-card")?.addEventListener("click", async () => {
    const imageElement = document.querySelector(".share-showcase img");
    if (!imageElement) return;
    try {
      const image = await imageAt(imageElement.currentSrc || imageElement.src);
      const entry = {
        title: "第一株破土的新苗",
        crop: "谷地日常",
        note: "一株小苗，也是一段新故事。",
        created: "2026-12-04T10:11:31+08:00",
      };
      const canvas = document.createElement("canvas");
      canvas.width = preview.width;
      canvas.height = preview.height;
      drawCard(canvas, image, entry);
      downloadCard(entry, canvas, galleryLive);
    } catch (error) {
      announce(galleryLive, error.message, true);
    }
  });

  file.addEventListener("change", () => {
    selectFile(file.files[0]);
    file.value = "";
  });
  zone.addEventListener("dragover", (event) => {
    event.preventDefault();
    zone.classList.add("is-dragging");
  });
  zone.addEventListener("dragleave", (event) => {
    if (!(event.relatedTarget instanceof Node) || !zone.contains(event.relatedTarget)) zone.classList.remove("is-dragging");
  });
  zone.addEventListener("drop", (event) => {
    event.preventDefault();
    zone.classList.remove("is-dragging");
    selectFile(event.dataTransfer.files[0]);
  });
  for (const field of [title, crop, note]) {
    field.addEventListener("input", () => {
      updatePreview();
      if (form.getAttribute("aria-busy") !== "true") updateActions();
    });
  }
  clear.addEventListener("click", resetDraft);
  download.addEventListener("click", () => {
    if (draftImage) downloadCard(entryForDraft(), preview, live);
  });
  form.addEventListener("submit", (event) => {
    event.preventDefault();
    if (!draftImage || save.disabled) return;
    const draft = entryForDraft();
    if (entries.some((entry) => ["title", "crop", "note", "created", "image"].every((key) => entry[key] === draft[key]))) {
      announce(live, "这张卡片已保存在本机相册。");
      return;
    }
    if (entries.length >= LIMIT) {
      announce(live, "相册已有 " + LIMIT + " 张。可以先删除一张，或直接下载当前图片卡。", true);
      return;
    }
    const id = typeof globalThis.crypto?.randomUUID === "function" ? crypto.randomUUID()
      : Date.now().toString(36) + Math.random().toString(36).slice(2);
    if (!persist([{ ...draft, id }, ...entries])) {
      announce(live, "当前浏览器无法保存。可以使用「下载 PNG」保留图片卡。", true);
      return;
    }
    renderGallery();
    announce(live, "已保存到本机相册。");
  });

  renderGallery();
})();
