const express = require('express');
const session = require('express-session');
const bodyParser = require('body-parser');
const multer = require('multer');
const path = require('path');
const fs = require('fs');
const { v4: uuidv4 } = require('uuid');

const app = express();
const PORT = 3000;

// Data storage (JSON file)
const DATA_FILE = path.join(__dirname, 'data', 'peserta.json');
const UPLOADS_DIR = path.join(__dirname, 'public', 'uploads');

// Ensure directories exist
if (!fs.existsSync(path.join(__dirname, 'data'))) fs.mkdirSync(path.join(__dirname, 'data'));
if (!fs.existsSync(UPLOADS_DIR)) fs.mkdirSync(UPLOADS_DIR, { recursive: true });
if (!fs.existsSync(DATA_FILE)) fs.writeFileSync(DATA_FILE, JSON.stringify([]));

// Multer config
const storage = multer.diskStorage({
  destination: UPLOADS_DIR,
  filename: (req, file, cb) => {
    cb(null, Date.now() + '-' + file.originalname);
  }
});
const upload = multer({ storage, limits: { fileSize: 10 * 1024 * 1024 } });

// Middleware
app.use(bodyParser.json());
app.use(bodyParser.urlencoded({ extended: true }));
app.use(express.static(path.join(__dirname, 'public')));
app.use(session({
  secret: 'fikri-organizer-secret-2024',
  resave: false,
  saveUninitialized: false,
  cookie: { maxAge: 24 * 60 * 60 * 1000 }
}));

// Admin credentials
const ADMIN_USER = 'admin';
const ADMIN_PASS = 'fikri2024';

// Helper: read/write data
function readData() {
  try { return JSON.parse(fs.readFileSync(DATA_FILE, 'utf8')); }
  catch { return []; }
}
function writeData(data) {
  fs.writeFileSync(DATA_FILE, JSON.stringify(data, null, 2));
}

// ==================== ROUTES ====================

// Public form page
app.get('/', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

// Submit form
app.post('/submit', upload.array('foto_dokumentasi', 10), (req, res) => {
  try {
    const {
      nama_lengkap, nik, profesi,
      alamat_penyuluhan, judul_materi,
      nama_peserta_list
    } = req.body;

    if (!nama_lengkap || !nik || !profesi || !alamat_penyuluhan || !judul_materi || !nama_peserta_list) {
      return res.status(400).json({ success: false, message: 'Semua field wajib diisi.' });
    }

    const namaPesertaArr = nama_peserta_list.split('\n')
      .map(n => n.trim()).filter(n => n.length > 0);

    if (namaPesertaArr.length < 5) {
      return res.status(400).json({ success: false, message: 'Minimal 5 nama peserta harus diisi.' });
    }

    const fotoFiles = req.files ? req.files.map(f => f.filename) : [];
    if (fotoFiles.length === 0) {
      return res.status(400).json({ success: false, message: 'Wajib upload minimal 1 foto dokumentasi.' });
    }

    const data = readData();
    const nomorSertifikat = `28/ST/FO/${String(data.length + 1).padStart(2,'0')}/2026`;
    const newEntry = {
      id: uuidv4(),
      nomor_sertifikat: nomorSertifikat,
      tanggal_submit: new Date().toISOString(),
      nama_lengkap,
      nik,
      profesi,
      alamat_penyuluhan,
      judul_materi,
      nama_peserta: namaPesertaArr,
      foto_dokumentasi: fotoFiles,
      status: 'pending'
    };

    data.push(newEntry);
    writeData(data);

    res.json({ success: true, message: 'Data berhasil dikirim! Sertifikat akan disiapkan oleh admin.', id: newEntry.id });
  } catch (err) {
    console.error(err);
    res.status(500).json({ success: false, message: 'Terjadi kesalahan server.' });
  }
});

// Admin login page
app.get('/admin', (req, res) => {
  if (req.session.adminLoggedIn) {
    return res.redirect('/admin/dashboard');
  }
  res.sendFile(path.join(__dirname, 'public', 'admin-login.html'));
});

// Admin login POST
app.post('/admin/login', (req, res) => {
  const { username, password } = req.body;
  if (username === ADMIN_USER && password === ADMIN_PASS) {
    req.session.adminLoggedIn = true;
    res.json({ success: true });
  } else {
    res.json({ success: false, message: 'Username atau password salah.' });
  }
});

// Admin logout
app.get('/admin/logout', (req, res) => {
  req.session.destroy();
  res.redirect('/admin');
});

// Admin dashboard
app.get('/admin/dashboard', (req, res) => {
  if (!req.session.adminLoggedIn) return res.redirect('/admin');
  res.sendFile(path.join(__dirname, 'public', 'admin-dashboard.html'));
});

// Admin API: get all data
app.get('/admin/api/peserta', (req, res) => {
  if (!req.session.adminLoggedIn) return res.status(401).json({ error: 'Unauthorized' });
  const data = readData();
  res.json(data);
});

// Admin API: get single peserta
app.get('/admin/api/peserta/:id', (req, res) => {
  if (!req.session.adminLoggedIn) return res.status(401).json({ error: 'Unauthorized' });
  const data = readData();
  const peserta = data.find(p => p.id === req.params.id);
  if (!peserta) return res.status(404).json({ error: 'Data tidak ditemukan' });
  res.json(peserta);
});

// Admin API: delete
app.delete('/admin/api/peserta/:id', (req, res) => {
  if (!req.session.adminLoggedIn) return res.status(401).json({ error: 'Unauthorized' });
  let data = readData();
  data = data.filter(p => p.id !== req.params.id);
  writeData(data);
  res.json({ success: true });
});

// Download sertifikat PDF
app.get('/admin/download/sertifikat/:id', async (req, res) => {
  if (!req.session.adminLoggedIn) return res.status(401).send('Unauthorized');
  
  const data = readData();
  const peserta = data.find(p => p.id === req.params.id);
  if (!peserta) return res.status(404).send('Data tidak ditemukan');

  try {
    const PDFDocument = require('pdfkit');
    const doc = new PDFDocument({ size: 'A4', layout: 'landscape', margin: 40 });

    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `attachment; filename="Sertifikat-${peserta.nama_lengkap.replace(/\s+/g,'-')}.pdf"`);
    doc.pipe(res);

    const W = 841.89;
    const H = 595.28;

    // Gold border
    doc.rect(15, 15, W-30, H-30)
       .lineWidth(6).strokeColor('#C9A84C').stroke();
    doc.rect(22, 22, W-44, H-44)
       .lineWidth(2).strokeColor('#C9A84C').stroke();

    // Header background
    doc.rect(15, 15, W-30, 110).fillColor('#8B6914').fill();

    // Logo area (left gold box)
    doc.rect(30, 25, 80, 90).fillColor('#C9A84C').fill();
    doc.fontSize(8).fillColor('#8B6914').font('Helvetica-Bold')
       .text('FIKRI', 30, 55, { width: 80, align: 'center' })
       .text('ORGANIZER', 30, 65, { width: 80, align: 'center' });

    // Header text
    doc.fontSize(22).fillColor('#FFD700').font('Helvetica-Bold')
       .text('FIKRI ORGANIZER', 130, 35, { align: 'center', width: W - 290 });
    doc.fontSize(9).fillColor('#FFE88A').font('Helvetica')
       .text('Legalitas : AHU-0007394-AH.01.14 Tahun 2019', 130, 62, { align: 'center', width: W - 290 });

    // Right gold decoration
    doc.rect(W-110, 25, 95, 90).fillColor('#C9A84C').fill();

    // Title
    doc.fontSize(24).fillColor('#8B6914').font('Helvetica-Bold')
       .text('SERTIFIKAT', 0, 140, { align: 'center', width: W });
    doc.fontSize(18).fillColor('#8B6914').font('Helvetica-Bold')
       .text('PENGABDIAN MASYARAKAT', 0, 170, { align: 'center', width: W });

    // Divider
    doc.moveTo(100, 200).lineTo(W-100, 200).lineWidth(2).strokeColor('#C9A84C').stroke();

    // Nomor
    doc.fontSize(10).fillColor('#333').font('Helvetica')
       .text(`Nomor : ${peserta.nomor_sertifikat}`, 0, 210, { align: 'center', width: W });

    // DIBERIKAN KEPADA
    doc.fontSize(11).fillColor('#555').font('Helvetica')
       .text('DIBERIKAN KEPADA :', 150, 235);

    const labelX = 150, valX = 320, lineH = 22;
    let y = 255;
    const fields = [
      ['Nama Lengkap', peserta.nama_lengkap],
      ['Profesi', peserta.profesi],
      ['Alamat Penyuluhan', peserta.alamat_penyuluhan],
    ];
    fields.forEach(([label, val]) => {
      doc.fontSize(11).fillColor('#333').font('Helvetica-Bold').text(label, labelX, y);
      doc.fontSize(11).fillColor('#333').font('Helvetica')
         .text(`: ${val}`, valX, y, { width: W - valX - 80 });
      y += lineH;
    });

    // Main text
    y += 15;
    doc.fontSize(11).fillColor('#333').font('Helvetica')
       .text('Atas Partisipasinya Sebagai Penyuluh Kesehatan Dalam Kegiatan', 0, y, { align: 'center', width: W });
    y += 18;
    doc.fontSize(12).fillColor('#8B6914').font('Helvetica-Bold')
       .text(peserta.judul_materi, 0, y, { align: 'center', width: W });
    y += 20;
    
    const tglSubmit = new Date(peserta.tanggal_submit);
    const tglStr = tglSubmit.toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric' });
    doc.fontSize(11).fillColor('#333').font('Helvetica')
       .text(`Pada Tanggal ${tglStr}`, 0, y, { align: 'center', width: W });

    // Signature
    y += 40;
    doc.fontSize(10).fillColor('#333').font('Helvetica-Bold')
       .text('Mengetahui,', W - 250, y);
    doc.fontSize(10).fillColor('#333').font('Helvetica')
       .text('Ketua Penanggung Jawab', W - 250, y + 15);
    doc.fontSize(11).fillColor('#333').font('Helvetica-Bold')
       .text('Solekhul Hadi, Amd.Kep', W - 270, y + 70);

    // Bottom gold bar
    doc.rect(15, H-55, W-30, 40).fillColor('#C9A84C').fill();
    doc.fontSize(9).fillColor('#8B6914').font('Helvetica-Bold')
       .text('Fikri Organizer — Lembaga Pengabdian Masyarakat Profesional', 0, H-42, { align: 'center', width: W });

    doc.end();
  } catch (err) {
    console.error(err);
    res.status(500).send('Gagal generate sertifikat');
  }
});

// Download daftar hadir PDF
app.get('/admin/download/daftar-hadir/:id', async (req, res) => {
  if (!req.session.adminLoggedIn) return res.status(401).send('Unauthorized');
  
  const data = readData();
  const peserta = data.find(p => p.id === req.params.id);
  if (!peserta) return res.status(404).send('Data tidak ditemukan');

  try {
    const PDFDocument = require('pdfkit');
    const doc = new PDFDocument({ size: 'A4', margin: 50 });

    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `attachment; filename="DaftarHadir-${peserta.nama_lengkap.replace(/\s+/g,'-')}.pdf"`);
    doc.pipe(res);

    const W = 595.28;

    // Title
    doc.fontSize(13).font('Helvetica-Bold').fillColor('#000')
       .text('DAFTAR HADIR PESERTA PENYULUHAN', 0, 50, { align: 'center', width: W });
    doc.fontSize(11).font('Helvetica').fillColor('#333')
       .text(peserta.judul_materi, 0, 70, { align: 'center', width: W });

    doc.moveTo(50, 95).lineTo(W-50, 95).lineWidth(1).strokeColor('#000').stroke();

    // Table header
    let y = 110;
    const col1 = 50, col2 = 100, col3 = 480;
    
    doc.rect(col1, y, col2-col1, 25).fillColor('#C9A84C').fill();
    doc.rect(col2, y, col3-col2, 25).fillColor('#C9A84C').fill();
    doc.rect(col1, y, col3-col1, 25).lineWidth(1).strokeColor('#333').stroke();
    
    doc.fontSize(11).font('Helvetica-Bold').fillColor('#000')
       .text('No', col1+5, y+7, { width: 40 })
       .text('NAMA', col2+5, y+7);

    y += 25;
    
    // Rows
    peserta.nama_peserta.forEach((nama, i) => {
      const bgColor = i % 2 === 0 ? '#FFFEF0' : '#FFFFFF';
      doc.rect(col1, y, col2-col1, 22).fillColor(bgColor).fill();
      doc.rect(col2, y, col3-col2, 22).fillColor(bgColor).fill();
      doc.rect(col1, y, col3-col1, 22).lineWidth(0.5).strokeColor('#999').stroke();
      
      doc.fontSize(10).font('Helvetica').fillColor('#000')
         .text(String(i+1), col1+5, y+6, { width: 35 })
         .text(nama, col2+5, y+6, { width: col3-col2-10 });
      y += 22;

      if (y > 750) {
        doc.addPage();
        y = 50;
      }
    });

    doc.end();
  } catch (err) {
    console.error(err);
    res.status(500).send('Gagal generate daftar hadir');
  }
});

// Download dokumentasi (ZIP)
app.get('/admin/download/dokumentasi/:id', async (req, res) => {
  if (!req.session.adminLoggedIn) return res.status(401).send('Unauthorized');
  
  const data = readData();
  const peserta = data.find(p => p.id === req.params.id);
  if (!peserta) return res.status(404).send('Data tidak ditemukan');

  const archiver = require('archiver');
  
  res.setHeader('Content-Type', 'application/zip');
  res.setHeader('Content-Disposition', `attachment; filename="Dokumentasi-${peserta.nama_lengkap.replace(/\s+/g,'-')}.zip"`);

  try {
    const archive = archiver('zip', { zlib: { level: 9 } });
    archive.pipe(res);
    
    peserta.foto_dokumentasi.forEach(foto => {
      const fotoPath = path.join(UPLOADS_DIR, foto);
      if (fs.existsSync(fotoPath)) {
        archive.file(fotoPath, { name: foto });
      }
    });
    
    archive.finalize();
  } catch {
    // archiver not available, send simple response
    res.status(200).send('Foto dokumentasi tersimpan di server. Install archiver untuk download ZIP.');
  }
});

app.listen(PORT, () => {
  console.log(`\n✅ Server berjalan di http://localhost:${PORT}`);
  console.log(`📋 Form Input: http://localhost:${PORT}`);
  console.log(`🔐 Admin Login: http://localhost:${PORT}/admin`);
  console.log(`   Username: admin | Password: fikri2024\n`);
});
