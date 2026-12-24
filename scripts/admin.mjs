// Altas y bajas de entrenadores. Uso: ADMIN_SECRET=... API=https://... npm run admin -- <listar | alta "Nombre" 30 | codigo ID | pausar ID | activar ID | tope ID 50>
const { ADMIN_SECRET, API = 'http://localhost:8787' } = process.env
const [cmd, a, b] = process.argv.slice(2)
const cmds = {
  listar: ['GET', 'trainers'],
  alta: ['POST', 'trainers', { name: a, maxAthletes: Number(b ?? 30) }],
  codigo: ['POST', `trainers/${a}/code`],
  pausar: ['PATCH', `trainers/${a}`, { active: false }],
  activar: ['PATCH', `trainers/${a}`, { active: true }],
  tope: ['PATCH', `trainers/${a}`, { maxAthletes: Number(b) }],
}
if (!cmds[cmd] || !ADMIN_SECRET) {
  console.error('Falta ADMIN_SECRET o el comando: listar | alta "Nombre" 30 | codigo ID | pausar ID | activar ID | tope ID 50')
  process.exit(1)
}
const [method, path, body] = cmds[cmd]
const res = await fetch(`${API}/api/admin/${path}`, { method, headers: { 'x-admin-secret': ADMIN_SECRET }, ...(body ? { body: JSON.stringify(body) } : {}) })
const data = await res.json()
if (Array.isArray(data)) console.table(data)
else console.log(data)
if (!res.ok) process.exit(1)
