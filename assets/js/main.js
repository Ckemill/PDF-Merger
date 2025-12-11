// Simple state
// Added 'isEncrypted' property
const files = []; // {id, file, name, size, type, isEncrypted: boolean}
let pageCount = 0;

const drop = document.getElementById("drop");
const fileInput = document.getElementById("fileInput");
const pickBtn = document.getElementById("pickBtn");
const fileList = document.getElementById("fileList");
const emptyHint = document.getElementById("emptyHint");
const mergeBtn = document.getElementById("mergeBtn");
const clearBtn = document.getElementById("clearBtn");
const pageCountEl = document.getElementById("pageCount");
const encryptionWarningEl = document.getElementById("encryptionWarning"); // New element // Utility: generate short id

const uid = () => Math.random().toString(36).slice(2, 9); // New function to check if a PDF is encrypted

async function checkIfEncrypted(file) {
  if (file.type !== "application/pdf") return false;

  try {
    const arrayBuffer = await file.arrayBuffer(); // Attempt to load without ignoring encryption. This will throw an error if encrypted.
    await PDFLib.PDFDocument.load(arrayBuffer);
    return false; // Loaded successfully, not encrypted
  } catch (e) {
    // Check for the specific encryption error message from pdf-lib
    if (
      e.message &&
      (e.message.includes("encrypted") ||
        e.message.includes("Password protected"))
    ) {
      return true; // Encrypted
    } // Other errors (e.g., corrupted file) are treated as non-encrypted but are still logged.
    console.warn("Error checking file:", file.name, e);
    return false;
  }
} // Add file(s)

async function addFiles(fileArray) {
  for (const f of fileArray) {
    if (f.type !== "application/pdf" && !f.type.startsWith("image/")) continue;
    const id = uid();
    const isEncrypted = await checkIfEncrypted(f); // Check encryption status
    files.push({
      id,
      file: f,
      name: f.name,
      size: f.size,
      type: f.type,
      isEncrypted, // Store encryption status
    });
  }
  renderList();
} // Drag and drop handlers

["dragenter", "dragover"].forEach((ev) => {
  drop.addEventListener(ev, (e) => {
    e.preventDefault();
    drop.classList.add("border-blue-400");
  });
});
["dragleave", "drop"].forEach((ev) => {
  drop.addEventListener(ev, (e) => {
    e.preventDefault();
    drop.classList.remove("border-blue-400");
  });
});

drop.addEventListener("drop", (e) => {
  // If dropping inside the fileList area, DO NOT process here
  if (fileList.contains(e.target)) return;

  const dt = e.dataTransfer;
  if (!dt) return;

  const list = Array.from(dt.files || []);
  addFiles(list);
}); // --- Enable dropping new files directly onto the file list ---

fileList.addEventListener("dragover", (e) => {
  e.preventDefault();
  fileList.classList.add("bg-blue-50");
});

fileList.addEventListener("dragleave", () => {
  fileList.classList.remove("bg-blue-50");
});

fileList.addEventListener("drop", async (e) => {
  e.preventDefault();

  const dt = e.dataTransfer;
  const newFiles = Array.from(dt.files || []);
  const draggedId = dt.getData("text/plain");
  const draggedIndex = files.findIndex((f) => f.id === draggedId);

  // Determine where the user wants to insert
  const newIndex = Array.from(fileList.children).indexOf(placeholder);

  // --- Case 1: Adding NEW FILES from OS ---
  if (newFiles.length > 0) {
    const insertAt = newIndex >= 0 ? newIndex : files.length;

    // Load & check encryption BEFORE inserting
    for (const f of newFiles) {
      if (f.type !== "application/pdf" && !f.type.startsWith("image/"))
        continue;

      const id = uid();
      const isEncrypted = await checkIfEncrypted(f);

      files.splice(insertAt, 0, {
        id,
        file: f,
        name: f.name,
        size: f.size,
        type: f.type,
        isEncrypted,
      });
    }

    placeholder.remove();
    renderList();
    return;
  }

  // --- Case 2: Internal reorder ---
  if (draggedIndex >= 0 && newIndex >= 0) {
    const [moved] = files.splice(draggedIndex, 1);
    files.splice(newIndex, 0, moved);
    renderList();
  }

  if (placeholder.parentNode) placeholder.remove();
});

pickBtn.addEventListener("click", () => fileInput.click());
fileInput.addEventListener("change", (e) =>
  addFiles(Array.from(e.target.files || []))
);

let sortingEnabled = false;
const placeholder = document.createElement("li");
placeholder.className = "placeholder";

function enableDragSorting() {
  if (sortingEnabled) return;
  sortingEnabled = true;

  let dragEl = null;

  fileList.addEventListener("dragstart", (e) => {
    const li = e.target.closest("li");
    if (!li || !li.draggable) return;

    dragEl = li;
    li.classList.add("dragging");
    e.dataTransfer.effectAllowed = "move";
    e.dataTransfer.setData("text/plain", li.dataset.id);
  });

  fileList.addEventListener("dragend", () => {
    dragEl = null;
    fileList
      .querySelectorAll(".dragging")
      .forEach((n) => n.classList.remove("dragging"));
    if (placeholder.parentNode) placeholder.remove();
  });

  fileList.addEventListener("dragover", (e) => {
    e.preventDefault();
    const target = e.target.closest("li");

    // drag over empty area → append placeholder once
    if (!target) {
      if (!placeholder.parentNode) fileList.appendChild(placeholder);
      return;
    }

    const rect = target.getBoundingClientRect();
    const offset = e.clientY - rect.top;

    if (!placeholder.parentNode) {
      fileList.insertBefore(placeholder, target);
    }

    if (offset > rect.height / 2) {
      fileList.insertBefore(placeholder, target.nextSibling);
    } else {
      fileList.insertBefore(placeholder, target);
    }
  });
} // Render file list

function renderList() {
  fileList.innerHTML = "";
  const hasEncryptedFile = files.some((f) => f.isEncrypted);
  const canMerge = files.length >= 2 && !hasEncryptedFile;
  if (!files.length) {
    emptyHint.style.display = "";
    mergeBtn.disabled = true;
    pageCountEl.textContent = "0";
    encryptionWarningEl.classList.add("hidden"); // Hide warning
    return;
  }

  emptyHint.style.display = "none"; // Disable merge button if less than 2 files OR if any file is encrypted
  mergeBtn.disabled = !canMerge; // Show/Hide encryption warning
  if (hasEncryptedFile) {
    encryptionWarningEl.classList.remove("hidden");
  } else {
    encryptionWarningEl.classList.add("hidden");
  }

  files.forEach((entry, idx) => {
    const li = document.createElement("li"); // Add 'encrypted-file' class for red background
    const encryptionClass = entry.isEncrypted ? "encrypted-file" : "bg-gray-50";
    li.className = `${encryptionClass} border rounded p-3 flex items-center draggable transition-all duration-150`;
    li.draggable = !entry.isEncrypted; // Optionally disable drag for encrypted files
    li.dataset.id = entry.id; // Add warning emoji and text if encrypted

    const warningHtml = entry.isEncrypted
      ? '<span class="text-red-600 font-semibold mr-2" title="Encrypted File">⚠️</span>'
      : "";
    li.innerHTML = ` <div class="flex-1 flex items-center gap-3"> <svg class="w-5 h-5 text-gray-400 cursor-move" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">  <path d="M10 6h4v2h-4zM6 6h2v2H6zM16 6h2v2h-2zM10 11h4v2h-4zM6 11h2v2H6zM16 11h2v2h-2zM10 16h4v2h-4zM6 16h2v2H6zM16 16h2v2h-2z"/> </svg> <div>  <div class="font-medium">${warningHtml}${escapeHtml(
      entry.name
    )}</div>  <div class="text-xs text-gray-500">${formatBytes(
      entry.size
    )}</div> </div> </div>
 <div class="flex items-center gap-2"> <button class="move-up reorder-btn text-sm px-2 py-1 border rounded" title="Move up">↑</button> <button class="move-down reorder-btn text-sm px-2 py-1 border rounded" title="Move down">↓</button> <button class="remove-btn text-sm px-2 py-1 text-red-600 rounded transition-all" title="Remove">Remove</button> </div>
`; // buttons // Remove

    li.querySelector(".remove-btn").addEventListener("click", () => {
      const i = files.findIndex((x) => x.id === entry.id);
      if (i >= 0) files.splice(i, 1);
      renderList();
    }); // Move up

    li.querySelector(".move-up").addEventListener("click", () => {
      const i = files.findIndex((x) => x.id === entry.id);
      if (i > 0) {
        const [item] = files.splice(i, 1);
        files.splice(i - 1, 0, item);
        renderList();
      }
    }); // Move down

    li.querySelector(".move-down").addEventListener("click", () => {
      const i = files.findIndex((x) => x.id === entry.id);
      if (i >= 0 && i < files.length - 1) {
        const [item] = files.splice(i, 1);
        files.splice(i + 1, 0, item);
        renderList();
      }
    }); // disable arrows visually

    const upBtn = li.querySelector(".move-up");
    const downBtn = li.querySelector(".move-down"); // Disable reorder buttons and drag/drop functionality for encrypted files
    if (entry.isEncrypted) {
      upBtn.disabled = true;
      downBtn.disabled = true;
      li.querySelector("svg").classList.add("opacity-40", "cursor-not-allowed");
    }
    if (idx === 0) upBtn.classList.add("opacity-40", "cursor-not-allowed");
    if (idx === files.length - 1)
      downBtn.classList.add("opacity-40", "cursor-not-allowed");

    fileList.appendChild(li);
  }); // Count pages lazily — we will scan files to approximate pages using pdf-lib

  enableDragSorting();
  countPages();
}

async function countPages() {
  let total = 0;
  for (const entry of files) {
    // Skip page counting for encrypted files or non-PDFs (if logic is already in checkEncrypted)
    if (entry.isEncrypted || entry.type !== "application/pdf") {
      continue;
    }
    try {
      if (entry.type === "application/pdf") {
        const arrayBuffer = await entry.file.arrayBuffer(); // Use {ignoreEncryption: true} here to count pages on valid PDFs
        const pdfDoc = await PDFLib.PDFDocument.load(arrayBuffer, {
          ignoreEncryption: true,
        });
        const count =
          typeof pdfDoc.getPageCount === "function"
            ? pdfDoc.getPageCount()
            : pdfDoc.getPages().length;
        total += count;
      }
    } catch (e) {
      console.warn("Failed to read pages for", entry.name, e);
    }
  }
  pageCount = total;
  pageCountEl.textContent = String(pageCount);
}

function buildMergedFilename() {
  if (files.length === 0) return "merged.pdf"; // Get filenames without extensions

  const baseNames = files.map(
    (f) => f.name.replace(/\.[^.]+$/, "") // remove extension
  ); // Join with " + "

  let name = baseNames.join(" + "); // Limit length (optional, avoids insane filenames)

  if (name.length > 80) name = name.slice(0, 77) + "...";

  name = name.replace(/[^\w\-+ ]+/g, "");

  return name + ".pdf";
} // Merge and download

mergeBtn.addEventListener("click", async () => {
  const hasEncryptedFile = files.some((f) => f.isEncrypted);
  if (files.length < 2) {
    alert("You need at least TWO files to merge.");
    return; // stop the merge
  }
  if (hasEncryptedFile) {
    alert("Cannot merge while encrypted files are present.");
    return; // stop the merge
  }

  mergeBtn.disabled = true;
  mergeBtn.textContent = "Merging...";
  try {
    const mergedPdf = await PDFLib.PDFDocument.create();

    for (const entry of files) {
      const arrayBuffer = await entry.file.arrayBuffer();
      if (entry.type === "application/pdf") {
        // ----- PDF -----
        // No need to check for encryption here, as the merge button is disabled if one is present.
        // For robustness, we still load with {ignoreEncryption: true} as a fallback for non-critical errors.
        const pdf = await PDFLib.PDFDocument.load(arrayBuffer, {
          ignoreEncryption: true,
        });
        const copied = await mergedPdf.copyPages(pdf, pdf.getPageIndices());
        copied.forEach((p) => mergedPdf.addPage(p));
      } else if (entry.type.startsWith("image/")) {
        // ----- IMAGE -----
        let img;
        if (entry.type === "image/png") {
          img = await mergedPdf.embedPng(arrayBuffer);
        } else {
          img = await mergedPdf.embedJpg(arrayBuffer);
        }

        const dims = img.scale(1);
        const page = mergedPdf.addPage([dims.width, dims.height]);

        page.drawImage(img, {
          x: 0,
          y: 0,
          width: dims.width,
          height: dims.height,
        });
      }
    }

    const mergedBytes = await mergedPdf.save();
    const blob = new Blob([mergedBytes], { type: "application/pdf" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = buildMergedFilename();
    a.click();
    URL.revokeObjectURL(url);
  } catch (err) {
    alert("Merge failed: " + err.message);
    console.error(err);
  } finally {
    // Re-evaluate button state
    mergeBtn.disabled = files.length < 2 || files.some((f) => f.isEncrypted);
    mergeBtn.textContent = "Merge & Download";
  }
});

clearBtn.addEventListener("click", () => {
  files.length = 0;
  renderList();
}); // Helpers

function formatBytes(bytes) {
  if (bytes === 0) return "0 B";
  const k = 1024;
  const sizes = ["B", "KB", "MB", "GB"];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + " " + sizes[i];
}

function escapeHtml(s) {
  return s.replace(
    /[&<>"']/g,
    (c) =>
      ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#39;",
      }[c])
  );
} // Service worker registration (PWA)

if ("serviceWorker" in navigator) {
  window.addEventListener("load", () => {
    navigator.serviceWorker
      .register("/service-worker.js")
      .then((reg) => {
        console.log("SW registered", reg);
      })
      .catch((err) => console.warn("SW register failed", err));
  });
}
