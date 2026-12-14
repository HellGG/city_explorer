import { Router } from 'express'
import bcrypt from 'bcryptjs'
import jwt from 'jsonwebtoken'
import { pool } from '../db.js'

const router = Router()

router.post('/inregistrare', async (req, res, next) => {
  const { email, parola } = req.body

  if (typeof email !== 'string' || !email.includes('@')) {
    return res.status(400).json({ eroare: 'Emailul trebuie să conțină @.' })
  }
  if (typeof parola !== 'string' || parola.length < 8) {
    return res.status(400).json({ eroare: 'Parola trebuie să aibă cel puțin 8 caractere.' })
  }

  try {
    const parolaHash = await bcrypt.hash(parola, 10)
    const [rezultat] = await pool.query(
      'INSERT INTO utilizatori (email, parola_hash) VALUES (?, ?)',
      [email.trim().toLowerCase(), parolaHash],
    )
    return res.status(201).json({
      id: String(rezultat.insertId),
      email: email.trim().toLowerCase(),
    })
  } catch (error) {
    if (error.code === 'ER_DUP_ENTRY') {
      return res.status(409).json({ eroare: 'Există deja un cont cu acest email.' })
    }
    return next(error)
  }
})

router.post('/autentificare', async (req, res) => {
  const { email, parola } = req.body
  if (typeof email !== 'string' || typeof parola !== 'string') {
    return res.status(401).json({ eroare: 'Email sau parolă greșite.' })
  }

  const [randuri] = await pool.query(
    'SELECT id, email, parola_hash FROM utilizatori WHERE email = ?',
    [email.trim().toLowerCase()],
  )
  const utilizator = randuri[0]
  const corecta = utilizator
    ? await bcrypt.compare(parola, utilizator.parola_hash)
    : false

  if (!utilizator || !corecta) {
    return res.status(401).json({ eroare: 'Email sau parolă greșite.' })
  }

  const token = jwt.sign(
    { sub: String(utilizator.id), email: utilizator.email },
    process.env.JWT_SECRET,
    { expiresIn: '2h' },
  )
  return res.json({ token, email: utilizator.email })
})

export default router
