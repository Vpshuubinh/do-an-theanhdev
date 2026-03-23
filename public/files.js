const filesContainer = document.getElementById("filesContainer");
const limit = 10;
let currentPage = 1;

loadFiles(currentPage);

async function loadFiles(page) {
  currentPage = page;
  filesContainer.innerHTML = '<div class="empty-text">Đang tải dữ liệu...</div>';

  try {
    const response = await fetch(`/api/files?page=${page}&limit=${limit}`);
    const data = await readJsonResponse(response, "Không thể tải danh sách file.");
    const files = Array.isArray(data.files) ? data.files : [];
    const pagination = normalizePagination(data.pagination, files.length, page);

    renderFiles(files, pagination);
  } catch (error) {
    filesContainer.innerHTML = `<div class="empty-text">${escapeHtml(error.message)}</div>`;
  }
}

function normalizePagination(pagination, fileCount, page) {
  if (pagination && typeof pagination === "object") {
    return {
      page: Number(pagination.page) || page,
      limit: Number(pagination.limit) || limit,
      totalFiles: Number(pagination.totalFiles) || fileCount,
      totalPages: Math.max(Number(pagination.totalPages) || 1, 1)
    };
  }

  return {
    page,
    limit,
    totalFiles: fileCount,
    totalPages: 1
  };
}

function renderFiles(files, pagination) {
  if (!files.length) {
    filesContainer.innerHTML = `
      <div class="empty-state">
        <img src="/iconmxh/empty.gif" alt="Chưa có file" class="empty-image" />
        <div class="empty-title">Chưa có file nào được upload</div>
        <div class="empty-subtitle">Hãy quay lại trang chủ để tải file đầu tiên lên hệ thống.</div>
      </div>
    `;
    return;
  }

  const rows = files
    .map((file) => {
      const uploadedAt = new Date(file.uploaded_at).toLocaleString("vi-VN");

      return `
        <tr>
          <td>${escapeHtml(file.original_name)}</td>
          <td>${escapeHtml(file.id)}</td>
          <td>${uploadedAt}</td>
          <td>
            <div class="table-actions">
              <a class="download-link" href="/file/${file.id}">Tải file</a>
              <button class="delete-btn" type="button" data-id="${escapeHtml(file.id)}">Xóa</button>
            </div>
          </td>
        </tr>
      `;
    })
    .join("");

  const previousDisabled = pagination.page <= 1 ? "disabled" : "";
  const nextDisabled = pagination.page >= pagination.totalPages ? "disabled" : "";
  const shouldShowPagination = pagination.totalPages > 1;

  filesContainer.innerHTML = `
    <table class="file-table">
      <thead>
        <tr>
          <th>Tên file</th>
          <th>ID</th>
          <th>Thời gian upload</th>
          <th>Thao tác</th>
        </tr>
      </thead>
      <tbody>${rows}</tbody>
    </table>

    ${
      shouldShowPagination
        ? `
          <div class="pagination-bar">
            <div class="pagination-info">
              Trang ${pagination.page}/${pagination.totalPages} • ${pagination.totalFiles} file
            </div>
            <div class="pagination-actions">
              <button class="page-btn" type="button" data-page="${pagination.page - 1}" ${previousDisabled}>
                Trang trước
              </button>
              <button class="page-btn" type="button" data-page="${pagination.page + 1}" ${nextDisabled}>
                Trang sau
              </button>
            </div>
          </div>
        `
        : ""
    }
  `;

  bindTableActions();
}

function bindTableActions() {
  document.querySelectorAll(".delete-btn").forEach((button) => {
    button.addEventListener("click", async () => {
      const { id } = button.dataset;
      const shouldDelete = window.confirm("Bạn có chắc muốn xóa file này không?");

      if (!shouldDelete) {
        return;
      }

      button.disabled = true;
      button.textContent = "Đang xóa...";

      try {
        const response = await fetch(`/api/files/${id}`, {
          method: "DELETE"
        });

        await readJsonResponse(
          response,
          "Không thể xóa file. Nếu vừa sửa server.js, hãy tắt server cũ và chạy lại node server.js."
        );

        loadFiles(currentPage);
      } catch (error) {
        button.disabled = false;
        button.textContent = "Xóa";
        window.alert(error.message);
      }
    });
  });

  document.querySelectorAll(".page-btn").forEach((button) => {
    button.addEventListener("click", () => {
      if (button.disabled) {
        return;
      }

      loadFiles(Number(button.dataset.page));
    });
  });
}

async function readJsonResponse(response, fallbackMessage) {
  const contentType = response.headers.get("content-type") || "";
  const responseText = await response.text();

  if (!contentType.includes("application/json")) {
    throw new Error(fallbackMessage);
  }

  let data;

  try {
    data = JSON.parse(responseText);
  } catch (error) {
    throw new Error(fallbackMessage);
  }

  if (!response.ok || !data.success) {
    throw new Error(data.message || fallbackMessage);
  }

  return data;
}

function escapeHtml(text) {
  const map = {
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#039;"
  };

  return String(text).replace(/[&<>"']/g, (char) => map[char]);
}
