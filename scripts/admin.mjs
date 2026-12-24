// Altas y bajas de entrenadores. Uso: ADMIN_SECRET=... API=https://... npm run admin -- <listar | alta "Nombre" 30 | codigo ID | pausar ID | activar ID | tope ID 50 | pago ID AAAA-MM-DD (o "libre")>
const { ADMIN_SECRET, API = 'http://localhost:8787' } = process.env
const [cmd, a, b] = process.argv.slice(2)
const pago = () => {
  if (b === 'libre') return null
  // Fin de ese día en Argentina.
  const t = /^\d{4}-\d{2}-\d{2}$/.test(b ?? '') ? Date.parse(`${b}T23:59:59-03:00`) : NaN
  if (Number.isNaN(t)) { console.error('La fecha va como AAAA-MM-DD, o "libre" para que no venza.'); process.exit(1) }
  return t
}
const cmds = {
  listar: ['GET', 'trainers'],
  alta: ['POST', 'trainers', { name: a, maxAthletes: Number(b ?? 30) }],
  codigo: ['POST', `trainers/${a}/code`],
  pausar: ['PATCH', `trainers/${a}`, { active: false }],
  activar: ['PATCH', `trainers/${a}`, { active: true }],
  pago: ['PATCH', `trainers/${a}`, cmd === 'pago' ? { paidUntil: pago() } : {}],
  tope: ['PATCH', `trainers/${a}`, { maxAthletes: Number(b) }],
}
if (!cmds[cmd] || !ADMIN_SECRET) {
  console.error('Falta ADMIN_SECRET o el comando: listar | alta "Nombre" 30 | codigo ID | pausar ID | activar ID | tope ID 50 | pago ID AAAA-MM-DD')
  process.exit(1)
}
const [method, path, body] = cmds[cmd]
const res = await fetch(`${API}/api/admin/${path}`, { method, headers: { 'x-admin-secret': ADMIN_SECRET }, ...(body ? { body: JSON.stringify(body) } : {}) })
const data = await res.json()
if (Array.isArray(data)) console.table(data.map((t) => ({ ...t, active: !!t.active, paidUntil: t.paidUntil ? new Date(t.paidUntil).toLocaleDateString('es-AR', { timeZone: 'America/Argentina/Buenos_Aires' }) : 'no vence' })))
else console.log(data)
if (!res.ok) process.exit(1)
