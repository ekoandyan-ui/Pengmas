# 🏥 Aplikasi Sertifikat Pengabdian Masyarakat
### Fikri Organizer

---

## 📋 Fitur Aplikasi

- **Form Input Publik** — Peserta mengisi data penyuluhan, upload foto dokumentasi
- **Admin Login** — Sistem login aman untuk admin
- **Admin Dashboard** — Melihat semua data peserta yang masuk
- **Download Sertifikat PDF** — Generate sertifikat bergaya emas otomatis
- **Download Daftar Hadir PDF** — Generate daftar hadir peserta otomatis
- **Pencarian Data** — Filter data berdasarkan nama, profesi, judul materi
- **Hapus Data** — Manajemen data peserta

---

## 🚀 Cara Menjalankan

### Prasyarat
- **Node.js** versi 16 atau lebih baru ([download](https://nodejs.org))
- **VS Code** (opsional, untuk editing)

### Langkah-Langkah

1. **Buka Terminal di VS Code** (`Ctrl + `` ` ``)

2. **Masuk ke folder aplikasi:**
   ```bash
   cd sertifikat-app
   ```

3. **Install dependencies:**
   ```bash
   npm install
   ```

4. **Jalankan server:**
   ```bash
   npm start
   ```

5. **Buka browser:**
   - 📋 **Form Input Peserta:** http://localhost:3000
   - 🔐 **Admin Login:** http://localhost:3000/admin

---

## 🔐 Kredensial Admin

| Field | Value |
|-------|-------|
| Username | `admin` |
| Password | `fikri2024` |

> ⚠️ **Ganti password** di file `server.js` baris `const ADMIN_PASS = 'fikri2024'`

---

## 📁 Struktur Folder

```
sertifikat-app/
├── server.js              # Server utama (Node.js/Express)
├── package.json           # Konfigurasi & dependencies
├── data/
│   └── peserta.json       # Database peserta (otomatis dibuat)
├── public/
│   ├── index.html         # Form input publik
│   ├── admin-login.html   # Halaman login admin
│   ├── admin-dashboard.html # Dashboard admin
│   └── uploads/           # Foto dokumentasi yang diupload
└── README.md
```

---

## 🔄 Alur Penggunaan

```
Peserta mengisi form → Klik kirim → Data tersimpan
        ↓
Admin login → Dashboard → Lihat data masuk
        ↓
Admin download: Sertifikat PDF + Daftar Hadir PDF
```

---

## 🛠️ Kustomisasi

### Ubah Nama Organisasi
Edit `server.js` dan file HTML untuk mengganti nama organisasi.

### Ubah Logo Sertifikat
Tambahkan file logo di `public/` dan referensikan di route `/admin/download/sertifikat/:id`

### Deploy ke Hosting
- **Railway:** `railway up`
- **Render:** Connect GitHub repository
- **VPS:** `pm2 start server.js`

---

## 📞 Teknologi

- **Backend:** Node.js + Express
- **PDF:** PDFKit
- **Upload:** Multer  
- **Session:** express-session
- **Storage:** JSON file (data/peserta.json)
