import { useEffect, useState } from 'react'
import { getDestinatii, patchVizitat, postDestinatie, stergeDestinatie } from './api/destinatii.js'
import { citesteSesiune, scrieSesiune, stergeSesiune } from './sesiune.js'
import { getNevizitate, totalZile } from './utils/destinatii.js'
import FormularDestinatie from './components/FormularDestinatie.jsx'
import ListaDestinatii from './components/ListaDestinatii.jsx'
import Rezumat from './components/Rezumat.jsx'
import Cautare from './components/Cautare.jsx'
import PanouStatistici from './components/PanouStatistici.jsx'
import PaginaAutentificare from './components/PaginaAutentificare.jsx'
import BaraCont from './components/BaraCont.jsx'
import './App.css'

export default function App() {
  const [sesiune, setSesiune] = useState(citesteSesiune)
  const [destinatii, setDestinatii] = useState([])
  const [incarcare, setIncarcare] = useState(true)
  const [eroare, setEroare] = useState(null)
  const [eroareActiune, setEroareActiune] = useState(null)
  const [eroareOperatiune, setEroareOperatiune] = useState(null)
  const [seTrimite, setSeTrimite] = useState(false)
  const [cautare, setCautare] = useState('')
  const [pagina, setPagina] = useState(1)
  const [totalPagini, setTotalPagini] = useState(1)

  useEffect(() => {
    let active = true

    async function incarca() {
      setIncarcare(true)
      setEroare(null)
      try {
        const raspuns = await getDestinatii(pagina)
        if (!active) return
        setDestinatii(raspuns.data)
        setTotalPagini(raspuns.pages)
      } catch (error) {
        if (active) setEroare(error.message)
      } finally {
        if (active) setIncarcare(false)
      }
    }

    incarca()
    return () => {
      active = false
    }
  }, [pagina])

  function handleIntrare(token, email) {
    const nouaSesiune = { rol: 'utilizator', email, token }
    scrieSesiune(nouaSesiune)
    setSesiune(nouaSesiune)
  }

  function handleVizitator() {
    const nouaSesiune = { rol: 'vizitator' }
    scrieSesiune(nouaSesiune)
    setSesiune(nouaSesiune)
  }

  function handleIesire() {
    stergeSesiune()
    setSesiune(null)
    setEroareOperatiune(null)
  }

  function explica(error) {
    if (error.message.includes('401')) {
      return 'Serverul a refuzat operația: sesiunea nu este valabilă.'
    }
    return `Operația nu a reușit: ${error.message}`
  }

  async function handleToggle(id) {
    const destinatie = destinatii.find((element) => element.id === id)
    if (!destinatie) return
    setEroareActiune(null)
    setEroareOperatiune(null)
    try {
      const salvata = await patchVizitat(id, !destinatie.vizitat, sesiune.token)
      setDestinatii((lista) => lista.map((element) => element.id === id ? salvata : element))
    } catch (error) {
      setEroareOperatiune(explica(error))
    }
  }

  async function handleAdd(destinatie) {
    setSeTrimite(true)
    setEroareActiune(null)
    setEroareOperatiune(null)
    try {
      const salvata = await postDestinatie(destinatie, sesiune.token)
      setDestinatii((curente) => [...curente, salvata])
      return true
    } catch (error) {
      setEroareOperatiune(explica(error))
      return false
    } finally {
      setSeTrimite(false)
    }
  }

  async function handleSterge(id) {
    setEroareActiune(null)
    setEroareOperatiune(null)
    try {
      await stergeDestinatie(id, sesiune.token)
      setDestinatii((curente) => curente.filter((destinatie) => destinatie.id !== id))
    } catch (error) {
      setEroareOperatiune(explica(error))
    }
  }

  const autentificat = sesiune?.rol === 'utilizator'
  if (!sesiune) {
    return <PaginaAutentificare onIntrare={handleIntrare} onVizitator={handleVizitator} />
  }

  const nevizitate = getNevizitate(destinatii)
  const textCautat = cautare.trim().toLowerCase()
  const afisate = destinatii.filter(
    (destinatie) =>
      destinatie.oras.toLowerCase().includes(textCautat) ||
      destinatie.tara.toLowerCase().includes(textCautat),
  )

  return (
    <main>
      <h1>City Explorer</h1>
      <BaraCont sesiune={sesiune} onIesire={handleIesire} />
      {incarcare && <p className="stare">Se încarcă destinațiile...</p>}
      {eroare && <p className="stare eroare">A apărut o eroare: {eroare}</p>}
      {!incarcare && !eroare && (
        <>
          <Rezumat
            total={destinatii.length}
            nevizitate={nevizitate.length}
            zile={totalZile(nevizitate)}
          />
          {autentificat ? (
            <FormularDestinatie onAdd={handleAdd} seTrimite={seTrimite} />
          ) : (
            <p className="doar-citire">Mod vizitator: adăugarea și ștergerea sunt indisponibile.</p>
          )}
          {eroareOperatiune && <p className="stare eroare" role="alert">{eroareOperatiune}</p>}
          {eroareActiune && <p className="stare eroare" role="alert">Operația nu a reușit: {eroareActiune}</p>}
          <Cautare valoare={cautare} onChange={setCautare} />
          <PanouStatistici />
          {destinatii.length === 0 ? (
            <p className="gol">Nu există nicio destinație. Adaugă una folosind formularul.</p>
          ) : afisate.length === 0 ? (
            <p className="gol">Niciun rezultat pentru „{cautare.trim()}”.</p>
          ) : (
            <ListaDestinatii
              destinatii={afisate}
              onToggle={handleToggle}
              onSterge={handleSterge}
              autentificat={autentificat}
            />
          )}
          <nav className="paginare" aria-label="Paginarea destinațiilor">
            <button type="button" onClick={() => setPagina((curenta) => Math.max(1, curenta - 1))} disabled={pagina <= 1}>Înapoi</button>
            <span>pagina {pagina} din {totalPagini}</span>
            <button type="button" onClick={() => setPagina((curenta) => Math.min(totalPagini, curenta + 1))} disabled={pagina >= totalPagini}>Înainte</button>
          </nav>
        </>
      )}
    </main>
  )
}
