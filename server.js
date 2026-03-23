const express = require("express");
const multer = require("multer");
const sqlite3 = require("sqlite3").verbose();
const { v4: uuidv4 } = require("uuid");
const fs = require("fs");
const path = require("path");

const app = express();
const PORT = 3001;

const uploadsDir = path.join(__dirname, "uploads");
const publicDir = path.join(__dirname, "public");
const databasePath = path.join(__dirname, "files.db");

// Tu dong tao thu muc uploads neu chua co.
if (!fs.existsSync(uploadsDir)) {
  fs.mkdirSync(uploadsDir, { recursive: true });
}

// Ket noi SQLite.
const db = new sqlite3.Database(databasePath, (error) => {
  if (error) {
    console.error("Khong the ket noi SQLite:", error.message);
    return;
  }

  console.log("Da ket noi SQLite.");
});

// Tao bang luu thong tin file neu chua ton tai.
db.serialize(() => {
  db.run(`
    CREATE TABLE IF NOT EXISTS files (
      id TEXT PRIMARY KEY,
      original_name TEXT NOT NULL,
      saved_name TEXT NOT NULL,
      uploaded_at TEXT NOT NULL
    )
  `);
});

// Cau hinh multer de luu file vao /uploads.
const storage = multer.diskStorage({
  destination: (request, file, callback) => {
    callback(null, uploadsDir);
  },
  filename: (request, file, callback) => {
    const extension = path.extname(file.originalname);
    const safeName = `${Date.now()}-${Math.round(Math.random() * 1e9)}${extension}`;
    callback(null, safeName);
  }
});

const upload = multer({ storage });

app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(express.static(publicDir));

// Upload file va tra ve link chia se dang JSON.
app.post("/upload", upload.single("file"), (request, response) => {
  if (!request.file) {
    return response.status(400).json({
      success: false,
      message: "Vui long chon file truoc khi upload."
    });
  }

  const id = uuidv4();
  const originalName = request.file.originalname;
  const savedName = request.file.filename;
  const uploadedAt = new Date().toISOString();

  const query = `
    INSERT INTO files (id, original_name, saved_name, uploaded_at)
    VALUES (?, ?, ?, ?)
  `;

  db.run(query, [id, originalName, savedName, uploadedAt], (error) => {
    if (error) {
      console.error("Loi khi luu du lieu:", error.message);
      return response.status(500).json({
        success: false,
        message: "Khong the luu thong tin file."
      });
    }

    response.json({
      success: true,
      link: `http://localhost:${PORT}/file/${id}`
    });
  });
});

// API lay danh sach file de frontend /files hien thi.
app.get("/api/files", (request, response) => {
  const page = Math.max(Number.parseInt(request.query.page, 10) || 1, 1);
  const limit = Math.max(Number.parseInt(request.query.limit, 10) || 10, 1);
  const offset = (page - 1) * limit;

  const query = `
    SELECT id, original_name, saved_name, uploaded_at
    FROM files
    ORDER BY uploaded_at DESC
    LIMIT ? OFFSET ?
  `;

  db.get("SELECT COUNT(*) AS total FROM files", [], (countError, countRow) => {
    if (countError) {
      console.error("Loi khi dem so file:", countError.message);
      return response.status(500).json({
        success: false,
        message: "Khong the lay danh sach file."
      });
    }

    db.all(query, [limit, offset], (error, rows) => {
      if (error) {
        console.error("Loi khi doc danh sach file:", error.message);
        return response.status(500).json({
          success: false,
          message: "Khong the lay danh sach file."
        });
      }

      const totalFiles = countRow.total;
      const totalPages = Math.max(Math.ceil(totalFiles / limit), 1);

      response.json({
        success: true,
        files: rows,
        pagination: {
          page,
          limit,
          totalFiles,
          totalPages
        }
      });
    });
  });
});

app.delete("/api/files/:id", (request, response) => {
  const { id } = request.params;

  db.get("SELECT * FROM files WHERE id = ?", [id], (error, row) => {
    if (error) {
      console.error("Loi khi tim file de xoa:", error.message);
      return response.status(500).json({
        success: false,
        message: "Khong the xoa file."
      });
    }

    if (!row) {
      return response.status(404).json({
        success: false,
        message: "Khong tim thay file."
      });
    }

    const filePath = path.join(uploadsDir, row.saved_name);

    const deleteDatabaseRecord = () => {
      db.run("DELETE FROM files WHERE id = ?", [id], (deleteError) => {
        if (deleteError) {
          console.error("Loi khi xoa file trong database:", deleteError.message);
          return response.status(500).json({
            success: false,
            message: "Khong the xoa file."
          });
        }

        response.json({
          success: true,
          message: "Da xoa file thanh cong."
        });
      });
    };

    if (fs.existsSync(filePath)) {
      fs.unlink(filePath, (unlinkError) => {
        if (unlinkError) {
          console.error("Loi khi xoa file tren server:", unlinkError.message);
          return response.status(500).json({
            success: false,
            message: "Khong the xoa file tren server."
          });
        }

        deleteDatabaseRecord();
      });
      return;
    }

    deleteDatabaseRecord();
  });
});

// Trang danh sach file.
app.get("/files", (request, response) => {
  response.sendFile(path.join(publicDir, "files.html"));
});

// Download file bang link chia se.
app.get("/file/:id", (request, response) => {
  const { id } = request.params;

  db.get("SELECT * FROM files WHERE id = ?", [id], (error, row) => {
    if (error) {
      console.error("Loi khi tim file:", error.message);
      return response.status(500).send("Co loi xay ra.");
    }

    if (!row) {
      return response.status(404).send("Khong tim thay file.");
    }

    const filePath = path.join(uploadsDir, row.saved_name);

    if (!fs.existsSync(filePath)) {
      return response.status(404).send("File khong ton tai tren server.");
    }

    response.download(filePath, row.original_name);
  });
});

app.listen(PORT, () => {
  console.log(`Server dang chay tai http://localhost:${PORT}`);
});
