const uploadForm = document.getElementById("uploadForm");
const fileInput = document.getElementById("fileInput");
const browseButton = document.getElementById("browseButton");
const dropZone = document.getElementById("dropZone");
const filePreview = document.getElementById("filePreview");
const fileBadge = document.getElementById("fileBadge");
const fileName = document.getElementById("fileName");
const fileInfo = document.getElementById("fileInfo");
const clearButton = document.getElementById("clearButton");
const statusMessage = document.getElementById("statusMessage");
const progressCard = document.getElementById("progressCard");
const progressBar = document.getElementById("progressBar");
const progressLabel = document.getElementById("progressLabel");
const progressPercent = document.getElementById("progressPercent");
const resultBox = document.getElementById("resultBox");
const fileLink = document.getElementById("fileLink");
const copyButton = document.getElementById("copyButton");
const uploadButton = document.getElementById("uploadButton");

browseButton.addEventListener("click", () => fileInput.click());
dropZone.addEventListener("click", () => fileInput.click());
dropZone.addEventListener("keydown", (event) => {
  if (event.key === "Enter" || event.key === " ") {
    event.preventDefault();
    fileInput.click();
  }
});

fileInput.addEventListener("change", () => {
  if (fileInput.files.length > 0) {
    updateSelectedFile(fileInput.files[0]);
  } else {
    resetSelectedFile();
  }
});

["dragenter", "dragover"].forEach((eventName) => {
  dropZone.addEventListener(eventName, (event) => {
    event.preventDefault();
    dropZone.classList.add("dragover");
  });
});

["dragleave", "drop"].forEach((eventName) => {
  dropZone.addEventListener(eventName, (event) => {
    event.preventDefault();
    dropZone.classList.remove("dragover");
  });
});

dropZone.addEventListener("drop", (event) => {
  const files = event.dataTransfer.files;

  if (!files.length) {
    return;
  }

  const transfer = new DataTransfer();
  transfer.items.add(files[0]);
  fileInput.files = transfer.files;
  updateSelectedFile(files[0]);
});

clearButton.addEventListener("click", () => {
  fileInput.value = "";
  resetSelectedFile();
  hideStatus();
  hideProgress();
  resultBox.classList.add("hidden");
});

uploadForm.addEventListener("submit", (event) => {
  event.preventDefault();

  if (!fileInput.files.length) {
    showMessage("Vui lòng chọn file trước khi upload.", "error");
    return;
  }

  uploadFile(fileInput.files[0]);
});

copyButton.addEventListener("click", async () => {
  if (!fileLink.value) {
    return;
  }

  try {
    await navigator.clipboard.writeText(fileLink.value);
    copyButton.textContent = "Đã sao chép";

    setTimeout(() => {
      copyButton.textContent = "Sao chép link";
    }, 1500);
  } catch (error) {
    showMessage("Không thể sao chép link. Hãy copy thủ công.", "error");
  }
});

function updateSelectedFile(file) {
  const extension = getExtension(file.name);

  filePreview.classList.remove("empty");
  fileBadge.textContent = extension || "FILE";
  fileName.textContent = file.name;
  fileInfo.textContent = `${formatFileSize(file.size)} • ${file.type || "Không xác định định dạng"}`;
  clearButton.classList.remove("hidden");
  hideStatus();
  resultBox.classList.add("hidden");
}

function resetSelectedFile() {
  filePreview.classList.add("empty");
  fileBadge.textContent = "--";
  fileName.textContent = "Chưa có file nào được chọn";
  fileInfo.textContent = "Thông tin file sẽ hiển thị tại đây";
  clearButton.classList.add("hidden");
}

function uploadFile(file) {
  const formData = new FormData();
  const xhr = new XMLHttpRequest();

  formData.append("file", file);

  uploadButton.disabled = true;
  uploadButton.textContent = "Đang upload...";
  resultBox.classList.add("hidden");
  showProgress(0);
  showMessage("Đang tải file lên server. Vui lòng đợi trong giây lát.", "success");

  xhr.open("POST", "/upload", true);

  xhr.upload.addEventListener("progress", (event) => {
    if (!event.lengthComputable) {
      return;
    }

    const percent = Math.round((event.loaded / event.total) * 100);
    showProgress(percent);
  });

  xhr.addEventListener("load", () => {
    uploadButton.disabled = false;
    uploadButton.textContent = "Tải file lên";

    try {
      const data = JSON.parse(xhr.responseText);

      if (xhr.status < 200 || xhr.status >= 300 || !data.success) {
        throw new Error(data.message || "Upload thất bại.");
      }

      showProgress(100);
      progressLabel.textContent = "Tải lên hoàn tất";
      fileLink.value = data.link;
      resultBox.classList.remove("hidden");
      showMessage("Upload thành công. Link đã sẵn sàng để sao chép và gửi đi.", "success");
    } catch (error) {
      hideProgress();
      showMessage(error.message, "error");
    }
  });

  xhr.addEventListener("error", () => {
    uploadButton.disabled = false;
    uploadButton.textContent = "Tải file lên";
    hideProgress();
    showMessage("Không thể kết nối tới server. Hãy thử lại.", "error");
  });

  xhr.send(formData);
}

function showProgress(percent) {
  progressCard.classList.remove("hidden");
  progressBar.style.width = `${percent}%`;
  progressPercent.textContent = `${percent}%`;
  progressLabel.textContent = percent < 100 ? "Đang tải lên..." : "Tải lên hoàn tất";
}

function hideProgress() {
  progressCard.classList.add("hidden");
  progressBar.style.width = "0%";
  progressPercent.textContent = "0%";
  progressLabel.textContent = "Đang tải lên...";
}

function showMessage(message, type) {
  statusMessage.textContent = message;
  statusMessage.className = `status-message ${type}`;
}

function hideStatus() {
  statusMessage.textContent = "";
  statusMessage.className = "status-message hidden";
}

function getExtension(fileNameValue) {
  const parts = fileNameValue.split(".");
  return parts.length > 1 ? parts.pop().slice(0, 4).toUpperCase() : "";
}

function formatFileSize(bytes) {
  if (bytes < 1024) {
    return `${bytes} B`;
  }

  if (bytes < 1024 * 1024) {
    return `${(bytes / 1024).toFixed(1)} KB`;
  }

  if (bytes < 1024 * 1024 * 1024) {
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  }

  return `${(bytes / (1024 * 1024 * 1024)).toFixed(1)} GB`;
}
