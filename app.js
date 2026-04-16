require('dotenv').config()

const express = require('express')
const multer = require('multer')
const cors = require('cors')
const AWS = require('aws-sdk')
const path = require('path')
const mysql = require('mysql2')

const app = express()

app.use(cors())
app.use(express.json())
app.use(express.static(__dirname))

// 🔥 S3 CONFIG
const s3 = new AWS.S3({
  accessKeyId: process.env.AWS_ACCESS_KEY,
  secretAccessKey: process.env.AWS_SECRET_KEY,
  region: "ap-southeast-1"
})

// 🔥 RDS CONNECTION
const db = mysql.createConnection({
  host: "ecoreport-db.cfi8ug2qczt6.ap-southeast-1.rds.amazonaws.com",
  user: "admin",
  password: "Manutd_31",
  database: "ecoreport"
})

// 🔥 TEST CONNECTION
db.connect(err => {
  if (err) {
    console.log("DB ERROR:", err)
  } else {
    console.log("DB Connected!")
  }
})

// 🔥 MULTER
const upload = multer({ storage: multer.memoryStorage() })

// 🔥 HOME
app.get('/', (req, res) => {
  res.sendFile(path.join(__dirname, 'index.html'))
})

// 🔥 UPLOAD + SAVE TO RDS
app.post('/report', upload.single('image'), (req, res) => {
  const file = req.file

  if (!file) return res.send("File tidak ada")

  const params = {
    Bucket: process.env.S3_BUCKET,
    Key: Date.now() + "-" + file.originalname,
    Body: file.buffer,
    ContentType: file.mimetype
  }

  s3.upload(params, (err, data) => {
    if (err) {
      console.log(err)
      return res.send("Upload gagal")
    }

    // 🔥 SIMPAN KE RDS
    db.query(
      "INSERT INTO reports (image, status) VALUES (?, ?)",
      [data.Location, "pending"],
      (err, result) => {
        if (err) {
          console.log(err)
          return res.send("DB error")
        }

        res.send("Upload + simpan ke RDS berhasil!")
      }
    )
  })
})

// 🔥 GET DATA FROM RDS
app.get('/reports', (req, res) => {
  db.query("SELECT * FROM reports", (err, results) => {
    if (err) {
      console.log(err)
      return res.send("DB error")
    }

    res.json(results)
  })
})

// 🔥 UPDATE STATUS
app.put('/report/:id', (req, res) => {
  const { status } = req.body
  const id = req.params.id

  db.query(
    "UPDATE reports SET status=? WHERE id=?",
    [status, id],
    (err) => {
      if (err) {
        console.log(err)
        return res.send("Update error")
      }

      res.send("Status diupdate")
    }
  )
})

// 🔥 DELETE
app.delete('/report/:id', (req, res) => {
  const id = req.params.id

  db.query(
    "DELETE FROM reports WHERE id=?",
    [id],
    (err) => {
      if (err) {
        console.log(err)
        return res.send("Delete error")
      }

      res.send("Data dihapus")
    }
  )
})

// 🔥 START SERVER
app.listen(3000, () => {
  console.log("Server jalan di http://localhost:3000")
})