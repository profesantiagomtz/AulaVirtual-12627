import { Suspense, lazy, useEffect, useMemo, useRef, useState } from 'react'
import { Navigate, Route, Routes, useNavigate } from 'react-router-dom'
import {
  ArrowLeft, Award, BookOpen, CalendarCheck, CalendarDays, ChartLine, CheckCircle2, ChevronRight, ClipboardCheck, Download, Eye, FileText, GraduationCap, KeyRound,
  CirclePause, LayoutDashboard, Lock, LogOut, Menu, Palette, Plus, Radio, RotateCcw, Search, Settings, Sparkles, Trash2, TrendingUp, Unlock, Upload, Users, X
} from 'lucide-react'
import { courses } from './data/academic'
import * as demo from './data/demo'
import { fetchAllRows, isSupabaseReady, supabase } from './lib/supabase'
import { compareStudents, surnameFirst } from './lib/names'
import { uploadSubmissionFile } from './lib/upload'
import { withStateSteps } from './lib/material-state'
import { useActivityDetail, useStudentTracking } from './lib/tracking'
import { NavSignal, ProgressStrip, studentSignals, useSectionVisits } from './components/StudentSignals'
import { FRESH_LOGIN_KEY, PendingReminder, pendingItems, usePendingReminder } from './components/PendingReminder'
import { CourseChips, RaCourseMap, Schedule, StudentGrades, TeacherGrades, WeekPlan, assessmentState, itemBelongsToCourse, progressCodeFor } from './components/CoursePlan'

import { assessmentForcedOpen } from './data/open-assessments'
import { LATE_MAX_SCORE, maxScoreFor, submissionIsLate } from './data/late-policy'
import { practiceDelivery, practiceEvidenceList, practiceSlots } from './data/practice-evidence'
import { SantaFlyby, SeasonalFall, TurkeyRun } from './components/SeasonalScenes'
import { activityHiddenFromStudent, activityMaterialClosed, applyClosedMaterials } from './data/hidden-materials'
import { Ico } from './components/AulaIcon.jsx'

// Los contenidos de cada materia se descargan solo cuando el alumno los abre.
const AsinActivity = lazy(() => import('./components/AsinActivity'))
const EdoaMaterial = lazy(() => import('./components/EdoaMaterial'))
const EdoaAdvancedMaterial = lazy(() => import('./components/EdoaAdvancedMaterial'))
const MtcsActivity = lazy(() => import('./components/MtcsActivity'))
const MtcsMaterialView = lazy(() => import('./components/MtcsActivity').then(module => ({ default: module.MtcsMaterialView })))
const IntegratedCourseMaterial = lazy(() => import('./components/IntegratedCourseMaterial'))
const msiiDocx = () => import('./lib/msii-docx')
const LiveNow = lazy(() => import('./components/Tracking').then(module => ({ default: module.LiveNow })))
const ProgressTracker = lazy(() => import('./components/Tracking').then(module => ({ default: module.ProgressTracker })))
const Attendance = lazy(() => import('./components/Tracking').then(module => ({ default: module.Attendance })))

function LazyView({ children }) {
  return <Suspense fallback={<div className="loading-state">Cargando contenido…</div>}>{children}</Suspense>
}

const navItems = [
  { id: 'inicio', label: 'Resumen', icon: LayoutDashboard },
  { id: 'modulos', label: 'Mis módulos', icon: GraduationCap },
  { id: 'materiales', label: 'Material', icon: BookOpen },
  { id: 'evaluaciones', label: 'Tareas', icon: ClipboardCheck },
  { id: 'notas', label: 'Notas', icon: Award },
  { id: 'envivo', label: 'En vivo', icon: Radio },
  { id: 'avance', label: 'Avance', icon: ChartLine },
  { id: 'asistencia', label: 'Asistencia', icon: CalendarCheck },
  { id: 'cronograma', label: 'Cronograma', icon: CalendarDays },
  { id: 'alumnos', label: 'Alumnos', icon: Users },
]

const studentNavItems = [
  { id: 'inicio', label: 'Inicio', icon: LayoutDashboard },
  { id: 'materiales', label: 'Material', icon: BookOpen },
  { id: 'evaluaciones', label: 'Tareas', icon: ClipboardCheck },
  { id: 'notas', label: 'Notas', icon: Award },
  { id: 'cronograma', label: 'Cronograma', icon: CalendarDays },
]

const studentThemes = [
  { id: 'clasico', name: 'Cuaderno', description: 'Cuadrícula, tinta azul y marcatextos', icon: 'notebook', colors: ['#172a63', '#ffe14d', '#f7f9fc'] },
  { id: 'rosa', name: 'Rosa pastel', description: 'Rosa suave, crema y ciruela', icon: 'blossom', colors: ['#7f315e', '#f5b8cf', '#fff5f8'] },
  { id: 'lila', name: 'Lila', description: 'Lavanda y violeta tranquilo', icon: 'sparkle-soft', colors: ['#543a78', '#dcbcf2', '#f8f4ff'] },
  { id: 'oscuro', name: 'Modo oscuro', description: 'Cómodo para trabajar de noche', icon: 'moon', colors: ['#131a2a', '#5ad7ff', '#0c111d'] },
  { id: 'halloween', name: 'Halloween', description: 'Morado, negro y naranja', icon: 'pumpkin', colors: ['#2a143e', '#ff9b2f', '#fff7ee'] },
  { id: 'muertos', name: 'Día de Muertos', description: 'Cempasúchil, morado y turquesa', icon: 'marigold', colors: ['#48206b', '#f39b28', '#fff8ef'] },
  { id: 'gracias', name: 'Acción de Gracias', description: 'Calabaza, nogal y hojas… ¡y corre el pavito!', icon: 'turkey', colors: ['#5a2e17', '#e8a531', '#fdf6ec'] },
  { id: 'navidad', name: 'Navidad', description: 'Pino, rojo y nieve… ¡y pasa Santa!', icon: 'santa', colors: ['#14472f', '#c3262f', '#f8faf6'] },
]

const themeSurprises = {
  clasico: { character: 'pencil-art', message: '¡Vas muy bien! Sigue avanzando.' },
  rosa: { character: 'butterfly-pink', message: '¡Un poquito de brillo para tu estudio!' },
  lila: { character: 'sparkle-soft', message: '¡Tu esfuerzo también brilla!' },
  oscuro: { character: 'rocket', message: '¡Misión en progreso!' },
  halloween: { character: 'ghost', message: '¡BOO!… ahora sigue estudiando.' },
  muertos: { character: 'sugarskull', message: '¡Esta calaverita vino a bailar!' },
  gracias: { character: 'turkey', message: '¡Gracias por tu esfuerzo de hoy!' },
  navidad: { character: 'santa', message: '¡Ho ho ho! Vas muy bien.' },
}

const lowercaseNameWords = new Set(['de', 'del', 'la', 'las', 'los', 'y'])
// Botón «Atrás» del celular o del navegador: cierra el material o la actividad abierta en lugar de salir de la
// plataforma (antes el alumno salía, perdía lo que estaba haciendo y al volver «empezaba de cero»).
function useBackToClose(open, close) {
  const closeRef = useRef(close)
  closeRef.current = close
  useEffect(() => {
    if (!open) return undefined
    // Si quedó una entrada nuestra de una vez anterior, se reutiliza para no llenar el historial.
    if (window.history.state?.aulaBack) window.history.replaceState({ aulaBack: 1 }, '')
    else window.history.pushState({ aulaBack: 1 }, '')
    const onPop = () => closeRef.current?.()
    window.addEventListener('popstate', onPop)
    return () => window.removeEventListener('popstate', onPop)
  }, [open])
}

// Dónde estaba el alumno (sección, material o actividad). Si el celular recarga la página al volver de otra app
// (Excel, Word, cámara), se regresa al mismo lugar. Dura solo mientras la pestaña esté abierta.
function placeKey(session) { return `aula-lugar:${session?.id || session?.email || 'anon'}` }
function readPlace(session) { try { return JSON.parse(sessionStorage.getItem(placeKey(session)) || '{}') || {} } catch { return {} } }
function savePlace(session, changes) { try { sessionStorage.setItem(placeKey(session), JSON.stringify({ ...readPlace(session), ...changes })) } catch { /* sin almacenamiento */ } }

function formatPersonName(name = '') {
  return name.trim().toLocaleLowerCase('es-MX').split(/\s+/).map((word, index) => {
    if (index > 0 && lowercaseNameWords.has(word.replace(/[,.;:]$/u, ''))) return word
    return word.replace(/(^|[-'’])(\p{L})/gu, (_, separator, letter) => `${separator}${letter.toLocaleUpperCase('es-MX')}`)
  }).join(' ')
}

function materialCodeForActivity(activityCode = '') {
  if (activityCode === 'EDOA-RA-1.1' || activityCode === 'EDOA-1.1.1') return 'EDOA-RA-1.1'
  if (activityCode === 'EDOA-RA-1.2') return 'EDOA-RA-1.2'
  if (activityCode === 'EDOA-RA-1.3') return 'EDOA-RA-1.3'
  return activityCode
}

function assessmentRequiresProgress(activityCode = '') {
  return activityCode.startsWith('MTCS-RA-') || activityCode.startsWith('EDOA-') || ['ASIN-RA-1.2', 'MSII-RA-1.2', 'ASIN-RA-2.1', 'MSII-RA-2.1', 'ASIN-RA-2.2', 'MSII-RA-2.2', 'ASIN-RA-2.3'].includes(activityCode)
}

function assessmentIsLocked(assessment, learningProgress = []) {
  // En la vista del alumno del docente todo se muestra desbloqueado para poder revisarlo.
  if (assessment.previewUnlocked) return false
  if (assessmentForcedOpen(assessment.activityCode, assessment.group)) return false
  if (assessment.activityCode === 'EDOA-UNIT-1') return !['EDOA-RA-1.1', 'EDOA-RA-1.2', 'EDOA-RA-1.3'].every(code => learningProgress.some(progress => progress.material_code === code && progress.completed_at))
  return assessmentRequiresProgress(assessment.activityCode) && !learningProgress.some(progress => progress.material_code === materialCodeForActivity(assessment.activityCode) && progress.completed_at)
}

function learningSequence(item) {
  const match = `${item.activityCode || ''} ${item.title || ''}`.match(/(?:R\.A\.|RA|PROPÓSITO|PROPOSITO|P)[\s.-]*(\d+)\.(\d+)/i)
  return match ? Number(match[1]) * 100 + Number(match[2]) : Number.MAX_SAFE_INTEGER
}

const integratedMaterials = [
    { id: 'integrated-asin-ra12', title: 'ASIN · Material didáctico R.A. 1.2', description: 'Plan de seguridad en cómputo', unit: 'R.A. 1.2', type: 'Interactivo', url: 'courseware://ASIN-RA-1.2', published: true, group: '310', date: 'Integrado', system: true },
    { id: 'integrated-msii-ra12', title: 'MSII · Material didáctico R.A. 1.2', description: 'Gestión de recursos del sistema operativo', unit: 'R.A. 1.2', type: 'Interactivo', url: 'courseware://MSII-RA-1.2', published: true, group: '310', date: 'Integrado', system: true },
    { id: 'integrated-asin-ra21', title: 'ASIN · Material didáctico R.A. 2.1', description: 'Instala y configura herramientas de seguridad', unit: 'R.A. 2.1', type: 'Interactivo', url: 'courseware://ASIN-RA-2.1', published: true, group: '310', date: 'Integrado', system: true },
    { id: 'integrated-msii-ra21', title: 'MSII · Material didáctico R.A. 2.1', description: 'Opera el sistema operativo con comandos', unit: 'R.A. 2.1', type: 'Interactivo', url: 'courseware://MSII-RA-2.1', published: true, group: '310', date: 'Integrado', system: true },
    { id: 'integrated-asin-ra22', title: 'ASIN · Material didáctico R.A. 2.2', description: 'Da seguimiento a las herramientas de seguridad', unit: 'R.A. 2.2', type: 'Interactivo', url: 'courseware://ASIN-RA-2.2', published: true, group: '310', date: 'Integrado', system: true },
    { id: 'integrated-asin-ra23', title: 'ASIN · Material didáctico R.A. 2.3', description: 'Controla parámetros de seguridad', unit: 'R.A. 2.3', type: 'Interactivo', url: 'courseware://ASIN-RA-2.3', published: true, group: '310', date: 'Integrado', system: true },
    { id: 'integrated-msii-ra22', title: 'MSII · Material didáctico R.A. 2.2', description: 'Opera el sistema operativo multiusuario', unit: 'R.A. 2.2', type: 'Interactivo', url: 'courseware://MSII-RA-2.2', published: true, group: '310', date: 'Integrado', system: true },
]

// Sin Supabase, la sesión de demostración se comporta como vista previa: nada se guarda.
function demoSession(session) {
  return session && !isSupabaseReady ? { id: `demo-${session.role}`, ...session, preview: true } : session
}

function App() {
  const [session, setSession] = useState(() => JSON.parse(localStorage.getItem('aula-session') || 'null'))
  useEffect(() => {
    if (!session || !isSupabaseReady) return
    let active = true
    supabase.auth.getUser().then(async ({ data }) => {
      if (!data.user) return
      const { data: profile } = await supabase.from('profiles').select('full_name, role, groups(code, semester)').eq('id', data.user.id).single()
      if (!active || !profile) return
      const current = JSON.parse(localStorage.getItem('aula-session') || 'null')
      const synced = { ...current, name: profile.full_name || current?.name, role: profile.role, group: profile.groups?.code || 'Sin asignar', semester: profile.groups?.semester || null }
      localStorage.setItem('aula-session', JSON.stringify(synced))
      setSession(previous => JSON.stringify(previous) === JSON.stringify(synced) ? previous : synced)
    })
    return () => { active = false }
  }, [session?.id, session?.group])
  const [recovery, setRecovery] = useState(() => sessionStorage.getItem('aula-recovery') === '1')
  function logout() { localStorage.removeItem('aula-session'); setSession(null) }
  if (recovery) return <SetPassword title="Crea tu nueva contraseña" text="Escribe una contraseña nueva para tu cuenta." onDone={async () => {
    sessionStorage.removeItem('aula-recovery')
    sessionStorage.setItem('aula-auth-notice', 'Listo. Ya puedes entrar con tu nueva contraseña.')
    await supabase?.auth.signOut(); logout(); setRecovery(false)
  }} />
  if (session?.mustChangePassword) return <SetPassword title="Crea tu contraseña" text="Por seguridad, cambia la contraseña temporal que te dio tu profe por una propia antes de continuar." onCancel={async () => { await supabase?.auth.signOut(); logout() }} onDone={() => {
    const updated = { ...session, mustChangePassword: false }
    localStorage.setItem('aula-session', JSON.stringify(updated)); setSession(updated)
  }} />
  return <Routes>
    <Route path="/acceso" element={session ? <Navigate to="/panel" /> : <Login onLogin={setSession} />} />
    <Route path="/panel/*" element={session ? <Dashboard session={demoSession(session)} onLogout={logout} /> : <Navigate to="/acceso" />} />
    <Route path="*" element={<Navigate to={session ? '/panel' : '/acceso'} />} />
  </Routes>
}

function SetPassword({ title, text, onDone, onCancel }) {
  const [password, setPassword] = useState('')
  const [confirm, setConfirm] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  async function submit(e) {
    e.preventDefault()
    setError('')
    if (password.length < 6) { setError('Usa al menos 6 caracteres.'); return }
    if (password !== confirm) { setError('Las contraseñas no coinciden.'); return }
    setBusy(true)
    try {
      if (isSupabaseReady) {
        const { error: updateError } = await supabase.auth.updateUser({ password })
        if (updateError) throw updateError
        await supabase.rpc('password_changed')
      }
      await onDone()
    } catch (err) { setError(err.message || 'No fue posible guardar la contraseña') }
    finally { setBusy(false) }
  }
  return <main className="login-page set-password-page">
    <section className="login-panel">
      <form className="login-card" onSubmit={submit}>
        <div className="mobile-brand"><GraduationCap size={25} /> <span>Aula Virtual</span></div>
        <span className="eyebrow">Seguridad de tu cuenta</span>
        <h2>{title}</h2>
        <p className="muted">{text}</p>
        <label>Nueva contraseña<input type="password" value={password} onChange={e => setPassword(e.target.value)} placeholder="Mínimo 6 caracteres" autoComplete="new-password" required /></label>
        <label>Repite la contraseña<input type="password" value={confirm} onChange={e => setConfirm(e.target.value)} placeholder="Escríbela otra vez" autoComplete="new-password" required /></label>
        {error && <div className="form-error">{error}</div>}
        <button className="primary full" disabled={busy}>{busy ? 'Guardando…' : 'Guardar contraseña'} <ChevronRight size={18} /></button>
        {onCancel && <button type="button" className="auth-link" onClick={onCancel}>Cerrar sesión</button>}
      </form>
    </section>
  </main>
}

function ResetPasswordModal({ student, onClose }) {
  const [password, setPassword] = useState('')
  const [result, setResult] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  async function submit(e) {
    e.preventDefault()
    setError('')
    if (!isSupabaseReady) { setError('Modo demostración: no se cambian contraseñas.'); return }
    setBusy(true)
    const { data, error: resetError } = await supabase.rpc('reset_student_password', { p_student_id: student.id, p_password: password.trim() || null })
    setBusy(false)
    if (resetError) { setError(/function|schema cache/i.test(resetError.message) ? 'Falta ejecutar supabase/password_reset.sql en Supabase.' : resetError.message); return }
    setResult(data)
  }
  return <Modal title="Restablecer contraseña" onClose={onClose}>{result
    ? <div className="reset-result"><p>Nueva contraseña temporal de <b>{student.name}</b>:</p><div className="temp-password"><code>{result}</code><button type="button" className="secondary small" onClick={() => navigator.clipboard?.writeText(result)}>Copiar</button></div><p className="muted">Dásela al alumno. Al entrar con ella, el aula le pedirá crear una propia.</p><div className="modal-actions"><button type="button" className="primary" onClick={onClose}>Listo</button></div></div>
    : <form onSubmit={submit}><p>Se asignará una contraseña temporal a <b>{student.name}</b> ({student.email}) y se le pedirá cambiarla al entrar. La anterior dejará de funcionar.</p><label>Contraseña temporal (opcional)<input value={password} onChange={e => setPassword(e.target.value)} placeholder="Vacío = se genera una" /></label>{error && <div className="form-error">{error}</div>}<ModalActions onClose={onClose} label={busy ? 'Restableciendo…' : 'Restablecer'} disabled={busy} /></form>}
  </Modal>
}

const plainName = value => String(value || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/\s+/g, ' ').trim()
function likelyDuplicate(student, others) {
  const name = plainName(student.name)
  const firstTwo = name.split(' ').slice(0, 2).join(' ')
  return others.find(item => plainName(item.name) === name) || others.find(item => item.group === student.group && plainName(item.name).startsWith(firstTwo)) || null
}

function DeleteStudentModal({ student, students, onClose, onDone }) {
  const others = useMemo(() => students.filter(item => item.id !== student.id).sort(compareStudents), [students, student.id])
  const suggested = useMemo(() => likelyDuplicate(student, others), [student, others])
  const [summary, setSummary] = useState(null)
  const [targetId, setTargetId] = useState(suggested?.id || '')
  const [confirm, setConfirm] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [result, setResult] = useState(null)
  useEffect(() => {
    if (!isSupabaseReady) { setSummary({}); return }
    supabase.rpc('student_account_summary', { p_student: student.id }).then(({ data, error: summaryError }) => {
      if (summaryError) setError(/function|schema cache/i.test(summaryError.message) ? 'Falta ejecutar supabase/eliminar_alumno.sql en Supabase.' : summaryError.message)
      else setSummary(data || {})
    })
  }, [student.id])
  const target = others.find(item => item.id === targetId) || null
  const matches = confirm.trim().toLowerCase() === String(student.email || '').trim().toLowerCase()
  const n = key => Number(summary?.[key] || 0)
  const work = summary ? [
    [n('entregadas'), 'entregas enviadas'], [n('en_proceso'), 'entregas en proceso'], [n('calificadas'), 'con calificación'], [n('avance'), 'materiales con avance'],
    [n('practicas_edoa'), 'prácticas EDOA'], [n('asistencias'), 'registros de asistencia'], [n('notas'), 'notas privadas'], [n('archivos'), 'archivos subidos'],
  ] : []
  const hasWork = work.some(([value]) => value > 0)
  async function submit(e) {
    e.preventDefault()
    setError('')
    if (!isSupabaseReady) { setError('Modo demostración: no se eliminan cuentas.'); return }
    if (!matches) { setError('Escribe el correo exacto de la cuenta para confirmar.'); return }
    setBusy(true)
    try {
      let moved = null
      if (target) {
        const { data, error: moveError } = await supabase.rpc('transfer_student_work', { p_from: student.id, p_to: target.id })
        if (moveError) throw moveError
        moved = data
      }
      const { data: files, error: deleteError } = await supabase.rpc('delete_student_account', { p_student: student.id, p_confirm_email: confirm.trim(), p_transferred_to: target?.id || null })
      if (deleteError) throw deleteError
      let filesLeft = 0
      for (let i = 0; i < (files || []).length; i += 100) {
        const chunk = files.slice(i, i + 100)
        const { error: removeError } = await supabase.storage.from('submissions').remove(chunk)
        if (removeError) filesLeft += chunk.length
      }
      setResult({ moved, files: (files || []).length - filesLeft, filesLeft })
      onDone?.()
    } catch (err) { setError(err.message || 'No se pudo eliminar la cuenta') }
    finally { setBusy(false) }
  }
  if (result) return <Modal title="Cuenta eliminada" onClose={onClose}><div className="delete-account">
    <p>Se eliminó la cuenta <b>{student.email}</b> de {student.name}. Ya no puede entrar con ella.</p>
    {result.moved && <p>Se pasó a <b>{target.email}</b>: {result.moved.entregas} entregas, {result.moved.avance} materiales con avance, {result.moved.practicas_edoa} prácticas EDOA y {result.moved.asistencias} asistencias.</p>}
    <p className="muted">Archivos borrados del almacenamiento: {result.files}.{result.filesLeft ? ` ${result.filesLeft} no se pudieron borrar (no afectan a nadie).` : ''}</p>
    <div className="modal-actions"><button type="button" className="primary" onClick={onClose}>Listo</button></div>
  </div></Modal>
  return <Modal title="Eliminar cuenta de alumno" onClose={onClose}><form className="delete-account" onSubmit={submit}>
    <p>Vas a eliminar la cuenta de <b>{student.name}</b> ({student.email}), grupo {student.group}. <b>No se puede deshacer.</b></p>
    {!summary && !error && <p className="muted">Revisando qué tiene esta cuenta…</p>}
    {summary && <div className={`delete-summary ${hasWork ? 'has-work' : ''}`}>
      <strong>{hasWork ? 'Esta cuenta tiene trabajo guardado:' : 'Esta cuenta no tiene trabajo guardado.'}</strong>
      {hasWork && <ul>{work.filter(([value]) => value > 0).map(([value, label]) => <li key={label}><b>{value}</b> {label}</li>)}</ul>}
      {summary.ultimo_acceso && <small>Último acceso: {new Date(summary.ultimo_acceso).toLocaleString('es-MX', { dateStyle: 'medium', timeStyle: 'short' })}</small>}
    </div>}
    <label>Antes de borrar, pasar su trabajo a otra cuenta
      <select value={targetId} onChange={e => setTargetId(e.target.value)}>
        <option value="">No pasar nada (se borra todo)</option>
        {others.map(item => <option key={item.id} value={item.id}>{item.name} · {item.group} · {item.email}{item.id === suggested?.id ? '  (posible duplicada)' : ''}</option>)}
      </select>
    </label>
    <p className="muted delete-help">{target
      ? <>Lo que <b>{target.name}</b> todavía no tenga (entregas, avance, prácticas, asistencia y notas) se pasa a <b>{target.email}</b>. Si ya tiene la misma actividad, se conserva la suya. Sus archivos se conservan.</>
      : <>Se borran la cuenta de acceso, sus entregas, avance, asistencia, notas privadas y archivos.</>}</p>
    <label>Para confirmar, escribe el correo de la cuenta que se elimina
      <input value={confirm} onChange={e => setConfirm(e.target.value)} placeholder="Correo de la cuenta" autoComplete="off" spellCheck="false" />
    </label>
    {error && <div className="form-error">{error}</div>}
    <div className="modal-actions"><button type="button" className="secondary" onClick={onClose}>Cancelar</button><button className="primary danger" disabled={busy || !matches || !summary}><Trash2 size={16} />{busy ? 'Eliminando…' : 'Eliminar cuenta'}</button></div>
  </form></Modal>
}

function Login({ onLogin }) {
  const navigate = useNavigate()
  const [mode, setMode] = useState('student')
  const [authMode, setAuthMode] = useState('login')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [fullName, setFullName] = useState('')
  const [enrollment, setEnrollment] = useState('')
  const [studentGroup, setStudentGroup] = useState('')
  const [error, setError] = useState('')
  const [notice, setNotice] = useState(() => { const value = sessionStorage.getItem('aula-auth-notice') || ''; sessionStorage.removeItem('aula-auth-notice'); return value })
  const [busy, setBusy] = useState(false)

  async function sendResetLink(e) {
    e.preventDefault()
    setError(''); setNotice('')
    if (!isSupabaseReady) { setNotice('Modo demostración: no se envían correos.'); return }
    setBusy(true)
    const { error: resetError } = await supabase.auth.resetPasswordForEmail(email.trim().toLowerCase(), { redirectTo: window.location.origin + window.location.pathname })
    setBusy(false)
    if (resetError) { setError(resetError.message); return }
    setNotice('Te enviamos un enlace a tu correo. Ábrelo desde este mismo dispositivo para crear tu nueva contraseña.')
    setAuthMode('login')
  }

  async function submit(e) {
    e.preventDefault()
    if (authMode === 'forgot') return sendResetLink(e)
    setError(''); setNotice('')
    const institutionalEmail = email.toLowerCase()
    const allowedStudentDomains = ['@tam.conalep.edu.mx', '@conaleptamaulipas.edu.mx']
    if (mode === 'student' && !allowedStudentDomains.some(domain => institutionalEmail.endsWith(domain))) {
      setError('Usa tu correo institucional autorizado')
      return
    }
    setBusy(true)
    try {
      if (isSupabaseReady) {
        const result = authMode === 'register'
          ? await supabase.auth.signUp({ email, password, options: { data: { full_name: fullName, enrollment_number: enrollment, group_code: studentGroup, role: 'student' } } })
          : await supabase.auth.signInWithPassword({ email, password })
        const { data, error: authError } = result
        if (authError) throw authError
        if (authMode === 'register' && !data.session) {
          setError('Cuenta creada. Ya puedes iniciar sesión con los datos que registraste.')
          setAuthMode('login'); setBusy(false); return
        }
        const { data: profile, error: profileError } = await supabase
          .from('profiles')
          .select('full_name, role, group_id, groups(code, semester)')
          .eq('id', data.user.id)
          .single()
        if (profileError) throw profileError
        // Se consulta aparte para que el acceso siga funcionando aunque aún no exista la columna.
        const { data: passwordState } = await supabase.from('profiles').select('must_change_password').eq('id', data.user.id).maybeSingle()
        const session = {
          id: data.user.id,
          email: data.user.email,
          role: profile.role,
          name: profile.full_name || data.user.user_metadata?.full_name || 'Usuario',
          group: profile.groups?.code || 'Sin asignar',
          semester: profile.groups?.semester || null,
          mustChangePassword: Boolean(passwordState?.must_change_password),
        }
        localStorage.setItem('aula-session', JSON.stringify(session)); sessionStorage.setItem(FRESH_LOGIN_KEY, '1'); onLogin(session)
      } else {
        const session = mode === 'teacher'
          ? { email: email || 'docente@institucional.edu.mx', role: 'teacher', name: 'Profr. Santiago' }
          : { email, role: 'student', name: fullName || 'Alumno', group: '310', semester: 3 }
        localStorage.setItem('aula-session', JSON.stringify(session)); sessionStorage.setItem(FRESH_LOGIN_KEY, '1'); onLogin(session)
      }
      navigate('/panel')
    } catch (err) { setError(err.message || 'No fue posible iniciar sesión') }
    finally { setBusy(false) }
  }

  return <main className="login-page">
    <section className="brand-panel">
      <div className="brand-mark"><GraduationCap size={29} /><span>Aula Virtual</span></div>
      <div className="brand-copy">
        <h1><span className="marcatextos">Aprende, practica y avanza.</span></h1>
        <p>Materiales, evaluaciones y seguimiento académico en un solo lugar.</p>
      </div>
      <div className="brand-foot"><span>Ciclo escolar 2026–2027</span><span className="author-signature">Recurso educativo de<br /><strong>Ing. Santiago Martínez González</strong></span></div>
    </section>
    <section className="login-panel">
      <form className="login-card" onSubmit={submit}>
        <div className="mobile-brand"><GraduationCap size={25} /> <span>Aula Virtual</span></div>
        <div className="mobile-author-signature">Recurso educativo de <strong>Ing. Santiago Martínez González</strong></div>
        {authMode === 'forgot' ? <>
          <h2>Restablecer contraseña</h2>
          {mode === 'teacher' ? <>
            <p className="muted">Escribe tu correo y te enviaremos un enlace para crear una nueva contraseña.</p>
            <label>Correo<input type="email" value={email} onChange={e => setEmail(e.target.value)} placeholder="Tu correo de docente" required /></label>
            {error && <div className="form-error">{error}</div>}
            <button className="primary full" disabled={busy}>{busy ? 'Enviando…' : 'Enviar enlace'} <ChevronRight size={18} /></button>
          </> : <div className="forgot-help">
            <KeyRound size={22} />
            <p><b>Pídele a tu profe que restablezca tu contraseña.</b> Tu profe la cambia desde su panel y te da una contraseña temporal al momento.</p>
            <p>Entra con esa contraseña temporal y el aula te pedirá crear una propia. No necesitas abrir tu correo.</p>
          </div>}
          <button type="button" className="auth-link" onClick={() => { setAuthMode('login'); setError('') }}>Volver a iniciar sesión</button>
        </> : <>
        <h2>{authMode === 'register' ? 'Crea tu cuenta' : 'Ingresa a tu aula'}</h2>
        <p className="muted">{authMode === 'register' ? 'Selecciona tu grupo y utiliza tus datos institucionales.' : 'Selecciona tu perfil y escribe tus datos.'}</p>
        <div className="role-switch" aria-label="Tipo de usuario">
          <button type="button" className={mode === 'student' ? 'active' : ''} onClick={() => setMode('student')}>Alumno</button>
          <button type="button" className={mode === 'teacher' ? 'active' : ''} onClick={() => { setMode('teacher'); setAuthMode('login') }}>Docente</button>
        </div>
        {authMode === 'register' && <><label>Nombre completo<input value={fullName} onChange={e => setFullName(e.target.value)} placeholder="Como aparece en tu expediente" required /></label><label>Matrícula<input value={enrollment} onChange={e => setEnrollment(e.target.value)} placeholder="Tu matrícula institucional" required /></label><label>Grupo<select value={studentGroup} onChange={e => setStudentGroup(e.target.value)} required><option value="">Selecciona tu grupo</option><option value="310">310</option><option value="311">311</option><option value="511">511</option></select></label></>}
        <label>Correo institucional
          <input type="email" value={email} onChange={e => setEmail(e.target.value)} placeholder="correo institucional" required />
        </label>
        <label>Contraseña
          <input type="password" value={password} onChange={e => setPassword(e.target.value)} placeholder="Tu contraseña" required={isSupabaseReady} />
        </label>
        {notice && <div className="form-notice">{notice}</div>}
        {error && <div className="form-error">{error}</div>}
        <button className="primary full" disabled={busy}>{busy ? 'Procesando…' : authMode === 'register' ? 'Crear cuenta' : 'Ingresar al aula'} <ChevronRight size={18} /></button>
        {mode === 'student' && <button type="button" className="auth-link" onClick={() => { setAuthMode(authMode === 'login' ? 'register' : 'login'); setError('') }}>{authMode === 'login' ? '¿Eres alumno nuevo? Crea tu cuenta' : 'Ya tengo cuenta. Iniciar sesión'}</button>}
        {authMode === 'login' && <button type="button" className="auth-link forgot-link" onClick={() => { setAuthMode('forgot'); setError(''); setNotice('') }}>¿Olvidaste tu contraseña?</button>}
        </>}
        {!isSupabaseReady && <p className="demo-note"><CheckCircle2 size={15} /> Modo demostración activo. Puedes ingresar con cualquier contraseña.</p>}
      </form>
    </section>
  </main>
}

function Dashboard({ session, onLogout }) {
  const isTeacher = ['teacher', 'admin'].includes(session.role)
  const profileLabel = session.role === 'admin' ? 'Administrador' : isTeacher ? 'Docente' : `Grupo ${session.group}`
  const assignedCourses = isTeacher ? courses : courses.filter(course => course.group === session.group)
  const [view, setView] = useState(() => (!['teacher', 'admin'].includes(session.role) && readPlace(session).view) || 'inicio')
  useEffect(() => { if (!isTeacher) savePlace(session, { view }) }, [view])
  const [mobileMenu, setMobileMenu] = useState(false)
  const [modal, setModal] = useState(null)
  const [toast, setToast] = useState('')
  const [groupList, setGroupList] = useState([])
  const [studentList, setStudentList] = useState([])
  const [materialList, setMaterialList] = useState([])
  const [assessmentList, setAssessmentList] = useState([])
  const [learningProgress, setLearningProgress] = useState([])
  const [teacherNotes, setTeacherNotes] = useState([])
  const [edoaPractices, setEdoaPractices] = useState([])
  const [selectedAssessment, setSelectedAssessment] = useState(null)
  const [selectedStudent, setSelectedStudent] = useState(null)
  const [studentCourseFilter, setStudentCourseFilter] = useState('Todos')
  const [materialRequest, setMaterialRequest] = useState(null)
  const themeStorageKey = `aula-virtual-theme:${session.id || session.email}`
  const [studentTheme, setStudentTheme] = useState(() => localStorage.getItem(themeStorageKey) || 'clasico')
  const [themeSurprise, setThemeSurprise] = useState(null)
  // «Modo tranquilo»: el alumno puede apagar animaciones y mensajitos sorpresa (se guarda en su navegador).
  const calmStorageKey = `aula-virtual-calma:${session.id || session.email}`
  const [calmMode, setCalmMode] = useState(() => { try { return localStorage.getItem(calmStorageKey) === '1' } catch { return false } })
  const [studentPreview, setStudentPreview] = useState(false)
  const [previewGroup, setPreviewGroup] = useState('511')
  const [loading, setLoading] = useState(true)
  const [dataError, setDataError] = useState('')

  useEffect(() => {
    const activeTheme = isTeacher && !studentPreview ? 'clasico' : studentTheme
    document.documentElement.dataset.aulaTheme = activeTheme
    return () => { document.documentElement.dataset.aulaTheme = 'clasico' }
  }, [isTeacher, studentPreview, studentTheme])

  useEffect(() => {
    const root = document.documentElement
    if (calmMode) root.dataset.aulaCalma = '1'; else delete root.dataset.aulaCalma
    return () => { delete root.dataset.aulaCalma }
  }, [calmMode])

  function toggleCalmMode() {
    const next = !calmMode
    setCalmMode(next)
    setThemeSurprise(null)
    try { localStorage.setItem(calmStorageKey, next ? '1' : '0') } catch { /* sin almacenamiento: dura esta sesión */ }
  }

  useEffect(() => {
    if ((isTeacher && !studentPreview) || view === 'evaluaciones' || calmMode) return undefined
    let nextTimer
    let hideTimer
    const schedule = () => {
      nextTimer = window.setTimeout(() => {
        setThemeSurprise(studentTheme)
        hideTimer = window.setTimeout(() => setThemeSurprise(null), 5200)
        schedule()
      }, 45000 + Math.random() * 45000)
    }
    schedule()
    return () => { window.clearTimeout(nextTimer); window.clearTimeout(hideTimer); setThemeSurprise(null) }
  }, [isTeacher, studentPreview, studentTheme, view, calmMode])

  function chooseTheme(themeId) {
    setStudentTheme(themeId)
    localStorage.setItem(themeStorageKey, themeId)
    setModal(null)
    if (!calmMode) {
      window.setTimeout(() => setThemeSurprise(themeId), 900)
      window.setTimeout(() => setThemeSurprise(null), 6100)
    }
    setToast(`Tema ${studentThemes.find(item => item.id === themeId)?.name || ''} aplicado`)
    setTimeout(() => setToast(''), 2600)
  }

  // Pasos que el panel cuenta desde el estado guardado del material (pantalla completa). La columna state pesa,
  // así que solo se baja en la carga completa; el refresco automático reutiliza esta cuenta.
  const stateSteps = useRef(new Map())
  const refreshing = useRef(false)
  async function loadData(options = {}) {
    if (!isSupabaseReady) { if (!options.silent) loadDemoData(); return }
    const silent = Boolean(options.silent)
    if (silent && refreshing.current) return
    refreshing.current = true
    if (!silent) { setLoading(true); setDataError('') }
    try {
      const { data: authState, error: authError } = await supabase.auth.getSession()
      if (authError) throw authError
      if (!authState.session) throw new Error('Tu sesión no terminó de cargar. Cierra sesión e ingresa nuevamente.')
      const materialsQuery = supabase.from('materials').select('id, title, description, unit, resource_type, resource_url, published, created_at, groups(code)').order('created_at', { ascending: false })
      const [groupResult, studentResult, materialResult, assessmentResult, progressResult, notesResult, edoaPracticeResult] = await Promise.all([
        supabase.from('groups').select('id, code, semester, career').eq('active', true).order('code'),
        isTeacher ? fetchAllRows(() => supabase.from('profiles').select('id, full_name, email, enrollment_number, group_id, groups(code)').eq('role', 'student').order('full_name').order('id')) : Promise.resolve({ data: [] }),
        isTeacher ? materialsQuery : materialsQuery.eq('published', true),
        supabase.from('assessments').select('id, title, instructions, activity_code, status, due_at, group_id, groups(code), submissions(id, student_id, score, started_at, submitted_at, answers, file_path, original_filename, assessment_assignments(variant), profiles!submissions_student_id_fkey(full_name, email, enrollment_number))').order('created_at', { ascending: false }),
        fetchAllRows(() => supabase.from('learning_progress').select(`student_id, material_code, completed_steps, completed_at, updated_at${isTeacher && !silent ? ', state' : ''}`).order('id')),
        isTeacher ? supabase.from('teacher_student_notes').select('id, student_id, course_code, note, updated_at') : Promise.resolve({ data: [] }),
        isTeacher ? supabase.from('edoa_practice_submissions').select('id, student_id, practice_code, file_path, original_filename, submitted_at') : Promise.resolve({ data: [] }),
      ])
      const firstError = [groupResult, studentResult, materialResult, assessmentResult, progressResult, notesResult].find(result => result.error)?.error
      if (firstError) throw firstError
      const directory = (studentResult.data || []).map(student => ({ ...student, group_code: student.groups?.code || 'Sin asignar', active: true }))
      setGroupList((groupResult.data || []).map(group => ({ ...group, students: directory.filter(student => student.group_code === group.code).length })))
      setStudentList(directory.map(student => ({ id: student.id, name: formatPersonName(student.full_name), email: student.email, enrollment: student.enrollment_number, group: student.group_code })).sort(compareStudents))
      const databaseMaterials = (materialResult.data || []).map(material => ({ id: material.id, title: material.title, description: material.description, unit: material.unit || 'Sin unidad', type: material.resource_type === 'file' ? 'Archivo' : material.resource_type, url: material.resource_url, published: material.published, group: material.groups?.code || 'Todos', date: new Date(material.created_at).toLocaleDateString('es-MX', { day: '2-digit', month: 'short' }) }))
      setMaterialList(applyClosedMaterials([...integratedMaterials, ...databaseMaterials.filter(material => !integratedMaterials.some(integrated => integrated.url === material.url))], isTeacher))
      setAssessmentList((assessmentResult.data || []).map(assessment => {
        const submissions = assessment.submissions || []
        const scored = submissions.filter(item => item.score !== null)
        return { id: assessment.id, title: assessment.title, instructions: assessment.instructions, activityCode: assessment.activity_code, group: assessment.groups?.code || '—', groupId: assessment.group_id, due: assessment.due_at ? new Date(assessment.due_at).toLocaleDateString('es-MX', { day: '2-digit', month: 'short' }) : 'Sin fecha límite', dueAt: assessment.due_at, overdue: Boolean(assessment.due_at && new Date(assessment.due_at) < new Date() && assessment.status === 'published'), submissions: submissions.filter(item => item.submitted_at).length, drafts: submissions.filter(item => !item.submitted_at).length, submissionDetails: submissions.map(item => ({ ...item, assignment: item.assessment_assignments?.variant || null, student: item.profiles ? { name: formatPersonName(item.profiles.full_name), email: item.profiles.email, enrollment: item.profiles.enrollment_number } : null })).sort((a, b) => compareStudents(a.student, b.student)), total: directory.filter(student => student.group_code === assessment.groups?.code).length, average: scored.length ? Math.round(scored.reduce((sum, item) => sum + Number(item.score), 0) / scored.length) : null, status: assessment.status === 'published' ? 'Activa' : assessment.status === 'closed' ? 'Cerrada' : 'Borrador' }
      }).sort((a, b) => a.group.localeCompare(b.group, 'es', { numeric: true }) || learningSequence(a) - learningSequence(b) || a.title.localeCompare(b.title, 'es')))
      if (isTeacher && !silent) stateSteps.current = new Map((progressResult.data || []).map(row => [`${row.student_id}|${row.material_code}`, withStateSteps([row])[0].completed_steps?.length || 0]))
      setLearningProgress(isTeacher && silent ? (progressResult.data || []).map(row => {
        const fromState = stateSteps.current.get(`${row.student_id}|${row.material_code}`) || 0
        const steps = Array.isArray(row.completed_steps) ? row.completed_steps : []
        return fromState > steps.length ? { ...row, completed_steps: Array.from({ length: fromState }, (_, index) => `paso-${index + 1}`) } : row
      }) : withStateSteps(progressResult.data))
      if (silent) setLastRefresh(new Date())
      setTeacherNotes(notesResult.data || [])
      // Si la tabla de prácticas de EDOA no existe, no se bloquea el resto del panel.
      setEdoaPractices(edoaPracticeResult.error ? [] : edoaPracticeResult.data || [])
    } catch (err) { if (!silent) setDataError(err.message || 'No fue posible cargar la información') }
    finally { refreshing.current = false; if (!silent) { setLoading(false); setLastRefresh(new Date()) } }
  }

  function loadDemoData() {
    setGroupList(demo.groups.map(group => ({ id: group.id, code: group.name, semester: group.semester, career: group.career, students: group.students })))
    setStudentList(demo.students.map(student => ({ id: student.id, name: student.name, email: student.email, enrollment: student.enrollment || null, group: student.group })).sort(compareStudents))
    setLearningProgress(demo.demoLearningProgress())
    setMaterialList(applyClosedMaterials([...integratedMaterials, ...demo.materials.map(material => ({ ...material, description: '', published: true }))], isTeacher))
    setAssessmentList(demo.assessments.map(assessment => ({ ...assessment, groupId: assessment.group, drafts: 0, submissionDetails: [] })))
    setLoading(false)
  }

  useEffect(() => { loadData() }, [session.id, session.group, session.role])
  // Panel docente casi en tiempo real: se actualiza solo cada 45 s, al volver a la pestaña y, si Supabase avisa
  // (supabase/realtime_panel.sql), unos segundos después de cada entrega o avance. Sin parpadeos ni «Cargando…».
  const [lastRefresh, setLastRefresh] = useState(null)
  useEffect(() => {
    if (!isTeacher || !isSupabaseReady) return undefined
    let timer = null
    const soon = (delay = 4000) => { clearTimeout(timer); timer = setTimeout(() => { if (document.visibilityState === 'visible') loadData({ silent: true }) }, delay) }
    const interval = setInterval(() => { if (document.visibilityState === 'visible') loadData({ silent: true }) }, 45000)
    const onVisible = () => { if (document.visibilityState === 'visible') soon(500) }
    document.addEventListener('visibilitychange', onVisible)
    const channel = supabase.channel(`panel-docente-${session.id}`)
    for (const table of ['submissions', 'learning_progress', 'edoa_practice_submissions']) channel.on('postgres_changes', { event: '*', schema: 'public', table }, () => soon())
    channel.subscribe()
    return () => { clearInterval(interval); clearTimeout(timer); document.removeEventListener('visibilitychange', onVisible); supabase.removeChannel(channel) }
  }, [isTeacher, session.id])
  // Alumno: su lista de tareas, el recordatorio y las insignias se refrescan solos para no marcar «por entregar»
  // algo que ya entregó (en otra pestaña, otro equipo o con la sesión abierta desde días antes).
  useEffect(() => {
    if (isTeacher || session.preview || !isSupabaseReady) return undefined
    const refresh = () => { if (document.visibilityState === 'visible') loadData({ silent: true }) }
    const interval = setInterval(refresh, 120000)
    document.addEventListener('visibilitychange', refresh)
    return () => { clearInterval(interval); document.removeEventListener('visibilitychange', refresh) }
  }, [isTeacher, session.id, session.preview])

  function demoBlocked() {
    if (isSupabaseReady) return false
    saved('Modo demostración: los cambios no se guardan')
    return true
  }

  function saved(message) { setModal(null); setToast(message); setTimeout(() => setToast(''), 2600) }
  async function toggleMaterial(item) {
    if (demoBlocked()) return
    const { error } = await supabase.from('materials').update({ published: !item.published }).eq('id', item.id)
    if (error) { setDataError(error.message); return }
    await loadData(); saved(item.published ? 'Material bloqueado para los alumnos' : 'Material publicado para los alumnos')
  }
  async function toggleAssessment(item) {
    if (demoBlocked()) return
    const nextStatus = item.status === 'Activa' ? 'draft' : 'published'
    const { error } = await supabase.from('assessments').update({ status: nextStatus }).eq('id', item.id)
    if (error) { setDataError(error.message); return }
    await loadData(); saved(nextStatus === 'published' ? 'Actividad publicada para los alumnos' : 'Actividad bloqueada para los alumnos')
  }
  useStudentTracking(session, isTeacher ? null : studentNavItems.find(item => item.id === view)?.label)
  const signalCourses = isTeacher ? [] : assignedCourses
  // Al alumno no se le muestran las actividades de los R.A. cuyo material ya se cerró o está abierto solo en apuntes (sus notas siguen en «Mis notas»).
  const studentAssessments = isTeacher ? assessmentList : assessmentList.filter(item => !activityHiddenFromStudent(item.activityCode, item.group))
  const baseSignals = studentSignals({ session, courses: signalCourses, materials: materialList, assessments: studentAssessments, learningProgress, isLocked: assessmentIsLocked })
  const visits = useSectionVisits(session, isTeacher ? null : view, baseSignals.gradedIds)
  const signals = isTeacher ? null : studentSignals({ session, courses: signalCourses, materials: materialList, assessments: studentAssessments, learningProgress, isLocked: assessmentIsLocked, visits })
  const reminderItems = isTeacher || loading ? [] : pendingItems({ session, courses: assignedCourses, materials: materialList, assessments: studentAssessments, learningProgress, isLocked: assessmentIsLocked, signals })
  const [reminderOpen, closeReminder] = usePendingReminder(session, !isTeacher && !loading && !dataError && dataIsFromToday(lastRefresh), reminderItems.length)
  function goFromReminder(target) {
    closeReminder()
    setMobileMenu(false)
    setSelectedAssessment(target.assessment || null)
    if (target.material) { setStudentCourseFilter('Todos'); setMaterialRequest({ id: target.material.id, at: Date.now() }) }
    setView(target.view)
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }
  const pageTitle = studentPreview ? 'Vista del alumno' : view === 'configuracion' ? 'Configuración' : isTeacher && view === 'modulos' ? 'Módulos' : (isTeacher ? navItems : studentNavItems).find(i => i.id === view)?.label || 'Inicio'
  const previewGroupData = groupList.find(group => group.code === previewGroup)
  const previewSession = { id: `preview-${previewGroup}`, email: 'vista.previa@tam.conalep.edu.mx', role: 'student', name: `Estudiante de prueba ${previewGroup}`, group: previewGroup, semester: previewGroupData?.semester || null, preview: true }

  return <div className="app-shell">
    {(!isTeacher || studentPreview) && <ThemeAtmosphere theme={studentTheme} />}
    {(!isTeacher || studentPreview) && !calmMode && <SeasonalFall theme={studentTheme} />}
    {(!isTeacher || studentPreview) && !calmMode && studentTheme === 'navidad' && <SantaFlyby />}
    {(!isTeacher || studentPreview) && !calmMode && studentTheme === 'gracias' && <TurkeyRun />}
    {themeSurprise && <ThemeSurprise theme={themeSurprise} />}
    <aside className={`sidebar ${mobileMenu ? 'open' : ''}`}>
      <div className="side-brand"><div className="side-brand-symbol"><GraduationCap size={25} /></div><span>Aula <b>Virtual</b><small>{isTeacher ? 'Gestión docente' : 'Espacio del alumno'}</small></span><button className="icon-btn close-menu" onClick={() => setMobileMenu(false)}><X /></button></div>
      <span className="side-section-label">{isTeacher ? 'Gestión académica' : 'Mi aprendizaje'}</span>
      <nav>{(isTeacher ? navItems : studentNavItems).map(({ id, label, icon: Icon }) =>
        <button key={id} className={view === id ? 'active' : ''} aria-current={view === id ? 'page' : undefined} onClick={() => { if (!isTeacher && id === 'materiales') setStudentCourseFilter('Todos'); setSelectedAssessment(null); setSelectedStudent(null); setView(id); setMobileMenu(false) }}><Icon size={19} /><span>{isTeacher && id === 'modulos' ? 'Módulos' : label}</span>{signals && view !== id && <NavSignal signal={signals.nav[id]} />}{view === id && <i />}</button>
      )}</nav>
      <div className="side-bottom">
        {isTeacher && <button className={view === 'configuracion' ? 'active' : ''} onClick={() => { setView('configuracion'); setMobileMenu(false) }}><Settings size={19} />Configuración</button>}
        <div className="profile-mini"><div className="avatar">{session.name.slice(0, 2).toUpperCase()}</div><div><strong>{session.name}</strong><small>{profileLabel}</small></div><button className="logout" onClick={onLogout} title="Cerrar sesión"><LogOut size={18} /></button></div>
        <div className="sidebar-signature"><span>Recurso educativo de</span><strong>Ing. Santiago Martínez González</strong></div>
      </div>
    </aside>
    <div className="main-area">
      <header className="topbar">
        <button className="icon-btn menu-btn" onClick={() => setMobileMenu(true)}><Menu /></button>
        <div><span className="breadcrumb">{isTeacher ? 'Panel docente' : `Grupo ${session.group}`}{isTeacher && !studentPreview && lastRefresh && <small className="live-refresh" title="El panel se actualiza solo cada 45 segundos y al volver a esta pestaña"> · al día {lastRefresh.toLocaleTimeString('es-MX', { hour: '2-digit', minute: '2-digit' })}</small>}</span><h2>{pageTitle}</h2></div>
        <div className="top-actions">{isTeacher && studentPreview && <select className="preview-group-select" aria-label="Grupo para vista previa" value={previewGroup} onChange={event => setPreviewGroup(event.target.value)}>{groupList.map(group => <option key={group.id} value={group.code}>Grupo {group.code}</option>)}</select>}{(!isTeacher || studentPreview) && <button className="theme-button secondary" onClick={() => setModal('theme')} aria-label="Personalizar mi aula" title="Personalizar mi aula"><Palette size={17} /><span>Mi tema</span></button>}{(!isTeacher || studentPreview) && <button className={`calm-button ${calmMode ? 'primary' : 'secondary'}`} onClick={toggleCalmMode} aria-pressed={calmMode} aria-label={calmMode ? 'Volver a poner las animaciones' : 'Quitar las animaciones'} title={calmMode ? 'Volver a poner las animaciones' : 'Quitar las animaciones (Santa, pavito, hojas, nieve y mensajitos)'}>{calmMode ? <Sparkles size={17} /> : <CirclePause size={17} />}<span>{calmMode ? 'Poner animaciones' : 'Quitar animaciones'}</span></button>}{isTeacher && <button className={studentPreview ? 'primary' : 'secondary'} onClick={() => setStudentPreview(current => !current)}>{studentPreview ? <ArrowLeft size={17} /> : <Eye size={17} />}<span>{studentPreview ? 'Volver al panel docente' : 'Vista del alumno'}</span></button>}{isTeacher && !studentPreview && view === 'inicio' && <button className="primary" aria-label="Publicar material" title="Publicar material" onClick={() => setModal('material')}><Plus size={18} /><span>Publicar material</span></button>}</div>
      </header>
      <main className="content">
        {dataError && <div className="form-error data-error">{dataError} <button className="text-btn" onClick={loadData}>Reintentar</button></div>}
        {loading ? <div className="loading-state">Cargando información real…</div> : studentPreview ? <StudentPreview session={previewSession} courses={courses.filter(course => course.group === previewGroup)} materials={materialList.filter(item => item.group === previewGroup && item.studentVisible)} assessments={assessmentList.filter(item => item.group === previewGroup && item.status === 'Activa' && !activityHiddenFromStudent(item.activityCode, item.group)).map(item => ({ ...item, submissionDetails: [], previewUnlocked: true }))} /> : <>
        {view === 'inicio' && (isTeacher ? <TeacherHome session={session} setView={setView} groups={groupList} students={studentList} materials={materialList} assessments={assessmentList} learningProgress={learningProgress} teacherNotes={teacherNotes} onRefresh={loadData} onOpenAssessment={assessment => { setSelectedAssessment(assessment); setView('evaluaciones') }} /> : <StudentHome session={session} courses={assignedCourses} materials={materialList} assessments={studentAssessments} learningProgress={learningProgress} setView={setView} onOpenCourse={code => { setStudentCourseFilter(code); setView('materiales') }} onOpenAssessment={assessment => { setSelectedAssessment(assessment); setView('evaluaciones') }} />)}
        {view === 'modulos' && (isTeacher ? <TeacherModules session={session} courses={assignedCourses} students={studentList} materials={materialList} assessments={assessmentList} learningProgress={learningProgress} teacherNotes={teacherNotes} onRefresh={loadData} setView={setView} /> : <Modules courses={assignedCourses} session={session} setView={setView} />)}
        {view === 'materiales' && signals && <ProgressStrip signals={signals} setView={id => { setSelectedAssessment(null); setView(id); window.scrollTo({ top: 0, behavior: 'smooth' }) }} />}
        {view === 'materiales' && <Materials items={materialList} groups={groupList} courses={assignedCourses} session={session} isTeacher={isTeacher} assessments={isTeacher ? assessmentList : studentAssessments.filter(item => item.status === 'Activa')} students={studentList} learningProgress={learningProgress} onOpenAssessment={assessment => { setSelectedAssessment(assessment); setView('evaluaciones') }} initialCourse={studentCourseFilter} materialRequest={isTeacher ? null : materialRequest} onMaterialRequestHandled={() => setMaterialRequest(null)} onAdd={() => setModal('material')} onToggle={toggleMaterial} onProgressUpdate={progress => setLearningProgress(current => [...current.filter(item => item.material_code !== progress.material_code), progress])} />}
        {view === 'evaluaciones' && <Assessments items={studentAssessments} session={session} isTeacher={isTeacher} learningProgress={learningProgress} setView={setView} onAdd={() => setModal('assessment')} onRefresh={loadData} onToggle={toggleAssessment} initialSelected={selectedAssessment} onClearSelected={() => { setSelectedAssessment(null); if (!isTeacher) loadData({ silent: true }) }} />}
        {view === 'notas' && (isTeacher ? <TeacherGrades courses={assignedCourses} students={studentList} assessments={assessmentList} /> : <StudentGrades courses={assignedCourses} assessments={assessmentList} session={session} />)}
        {view === 'cronograma' && <Schedule courses={assignedCourses} session={session} isTeacher={isTeacher} />}
        {view === 'envivo' && isTeacher && <LazyView><LiveNow students={studentList} groups={groupList} /></LazyView>}
        {view === 'avance' && isTeacher && <LazyView><ProgressTracker courses={assignedCourses} students={studentList} materials={materialList} assessments={assessmentList} learningProgress={learningProgress} onOpenStudent={student => { setSelectedStudent(student); setView('alumnos'); window.scrollTo({ top: 0 }) }} /></LazyView>}
        {view === 'asistencia' && isTeacher && <LazyView><Attendance courses={assignedCourses} students={studentList} /></LazyView>}
        {view === 'alumnos' && isTeacher && <Students students={studentList} groups={groupList} assessments={assessmentList} learningProgress={learningProgress} edoaPractices={edoaPractices} onRefresh={loadData} initialSelected={selectedStudent} onClearSelected={() => setSelectedStudent(null)} />}
        {view === 'configuracion' && isTeacher && <SettingsPage session={session} groups={groupList} />}
        </>}
      </main>
    </div>
    {!isTeacher && <nav className="student-mobile-nav" aria-label="Navegación del alumno">{studentNavItems.map(({ id, label, icon: Icon }) => <button key={id} className={view === id ? 'active' : ''} onClick={() => { if (id === 'materiales') setStudentCourseFilter('Todos'); setSelectedAssessment(null); setView(id); setMobileMenu(false); window.scrollTo({ top: 0, behavior: 'smooth' }) }}><span className="mobile-nav-icon"><Icon size={20} />{view !== id && <NavSignal signal={signals?.nav[id]} />}</span><span>{label}</span></button>)}</nav>}
    {mobileMenu && <div className="overlay mobile" onClick={() => setMobileMenu(false)} />}
    {reminderOpen && reminderItems.length > 0 && <PendingReminder session={session} items={reminderItems} onGo={goFromReminder} onClose={closeReminder} />}
    {modal === 'material' && <MaterialModal groups={groupList} onClose={() => setModal(null)} onSave={async (item) => {
      if (demoBlocked()) return
      const { data: authData } = await supabase.auth.getUser()
      const extension = item.file.name.split('.').pop()
      const path = `${authData.user.id}/${crypto.randomUUID()}.${extension}`
      const { error: uploadError } = await supabase.storage.from('materials').upload(path, item.file)
      if (uploadError) throw uploadError
      const { error } = await supabase.from('materials').insert({ teacher_id: authData.user.id, group_id: item.groupId || null, title: item.title, description: item.description, unit: item.unit, resource_type: 'file', resource_url: path })
      if (error) throw error
      await loadData(); saved('Material publicado correctamente')
    }} />}
    {modal === 'assessment' && <AssessmentModal groups={groupList} onClose={() => setModal(null)} onSave={async (item) => {
      if (demoBlocked()) return
      const { data: authData } = await supabase.auth.getUser()
      const { error } = await supabase.from('assessments').insert({ teacher_id: authData.user.id, group_id: item.groupId, title: item.title, instructions: item.instructions, activity_code: item.activityCode, status: 'published', due_at: item.dueAt })
      if (error) throw error
      await loadData(); saved('Evaluación creada correctamente')
    }} />}
    {modal === 'theme' && <ThemeModal selected={studentTheme} onSelect={chooseTheme} calm={calmMode} onToggleCalm={toggleCalmMode} onClose={() => setModal(null)} />}
    {toast && <div className="toast"><CheckCircle2 size={19} />{toast}</div>}
  </div>
}

function TeacherHome({ session, setView, groups, students, materials, assessments, learningProgress, teacherNotes, onRefresh, onOpenAssessment }) {
  const [moduleFilter, setModuleFilter] = useState('Todos')
  const [selectedCourse, setSelectedCourse] = useState(null)
  const activeAssessments = assessments.filter(item => item.status === 'Activa')
  const submitted = assessments.reduce((sum, item) => sum + item.submissions, 0)
  const drafts = assessments.reduce((sum, item) => sum + item.drafts, 0)
  const today = new Intl.DateTimeFormat('es-MX', { weekday: 'long', day: 'numeric', month: 'long' }).format(new Date()).replace(/^./, letter => letter.toLocaleUpperCase('es-MX'))
  const recent = assessments.flatMap(assessment => assessment.submissionDetails.map(submission => ({ ...submission, assessment: assessment.title, group: assessment.group, date: submission.submitted_at || submission.started_at }))).sort((a, b) => new Date(b.date) - new Date(a.date)).slice(0, 5)
  const metrics = buildModuleMetrics(courses, students, materials, assessments)
  const filteredMetrics = moduleFilter === 'Todos' ? metrics : metrics.filter(item => item.code === moduleFilter)
  const pendingDeliveries = activeAssessments.reduce((sum, item) => sum + Math.max(0, item.total - item.submissions), 0)
  const ungraded = assessments.reduce((sum, item) => sum + item.submissionDetails.filter(submission => submission.submitted_at && submission.score === null).length, 0)
  const blockedMaterials = materials.filter(item => !item.studentVisible).length
  const workQueue = activeAssessments.map(item => ({
    ...item,
    ungraded: item.submissionDetails.filter(submission => submission.submitted_at && submission.score === null).length,
    pending: Math.max(0, item.total - item.submissions),
  })).sort((a, b) => b.ungraded - a.ungraded || Number(b.overdue) - Number(a.overdue) || b.drafts - a.drafts || learningSequence(a) - learningSequence(b))
  if (selectedCourse) return <ModuleStudentTracker session={session} course={selectedCourse} students={students.filter(student => student.group === selectedCourse.group)} assessments={assessments} learningProgress={learningProgress} teacherNotes={teacherNotes} onRefresh={onRefresh} onBack={() => setSelectedCourse(null)} />
  return <>
    <section className="teacher-command-hero command-center"><div><span className="eyebrow">{today}</span><h1>{greeting()}, profe</h1><p>Este es el trabajo que requiere su atención. Los indicadores se actualizan automáticamente.</p><div className="command-context"><span><b>{students.length}</b> alumnos</span><span><b>{groups.length}</b> grupos</span><span><b>{materials.filter(item => item.studentVisible).length}</b> materiales visibles</span></div></div><div className="command-actions"><button onClick={() => setView('alumnos')}><Users size={17} />Directorio</button><button onClick={() => setView('materiales')}><BookOpen size={17} />Gestionar materiales</button><button onClick={() => setView('evaluaciones')}><ClipboardCheck size={17} />Revisar evaluaciones</button></div></section>
    <section className="teacher-action-grid">
      <button className={ungraded ? 'urgent' : 'clear'} onClick={() => setView('evaluaciones')}><span><FileText size={20} /></span><div><small>Por calificar</small><strong>{ungraded}</strong><p>{ungraded ? 'Entregas que esperan su revisión' : 'No hay entregas pendientes'}</p></div><ChevronRight size={19} /></button>
      <button className={drafts ? 'warning' : 'clear'} onClick={() => setView('evaluaciones')}><span><TrendingUp size={20} /></span><div><small>En proceso</small><strong>{drafts}</strong><p>{drafts ? 'Alumnos con avances guardados' : 'No hay borradores activos'}</p></div><ChevronRight size={19} /></button>
      <button onClick={() => setView('evaluaciones')}><span><ClipboardCheck size={20} /></span><div><small>Faltan por entregar</small><strong>{pendingDeliveries}</strong><p>En evaluaciones actualmente activas</p></div><ChevronRight size={19} /></button>
      <button className={blockedMaterials ? 'info' : 'clear'} onClick={() => setView('materiales')}><span><Lock size={20} /></span><div><small>Preparados</small><strong>{blockedMaterials}</strong><p>Materiales ocultos hasta que decida publicarlos</p></div><ChevronRight size={19} /></button>
    </section>
    <section className="dashboard-work-grid">
      <div className="panel work-queue"><PanelTitle title="Bandeja de trabajo" action="Ver evaluaciones" onClick={() => setView('evaluaciones')} /><p className="section-intro">Prioridad calculada con entregas sin calificar, fechas y avances guardados.</p>{workQueue.length ? <div className="work-queue-list">{workQueue.slice(0, 6).map(item => <button key={item.id} onClick={() => onOpenAssessment(item)}><div className="queue-code">{item.activityCode?.split('-')[0] || 'ACT'}<small>Gpo. {item.group}</small></div><div><strong>{item.title}</strong><span>{item.ungraded ? `${item.ungraded} por calificar` : item.drafts ? `${item.drafts} avances guardados` : `${item.submissions}/${item.total} entregas`}</span></div><div className="queue-status"><b className={item.ungraded ? 'needs-review' : item.overdue ? 'late' : ''}>{item.ungraded ? 'Por revisar' : item.overdue ? 'Fecha vencida' : 'Activa'}</b><small>{item.due}</small></div><ChevronRight size={17} /></button>)}</div> : <EmptyState text="No hay evaluaciones activas." />}</div>
      <div className="panel chart-panel"><PanelTitle title="Ritmo de entrega" /><p className="section-intro">Porcentaje entregado por módulo respecto a lo asignado.</p><ModuleBarChart metrics={metrics} field="completion" suffix="%" /><div className="chart-summary"><span><b>{activeAssessments.length}</b> evaluaciones activas</span><span><b>{submitted}</b> entregas recibidas</span></div></div>
    </section>
    <section className="dashboard-toolbar"><div><strong>Panorama por módulo</strong><span>Las gráficas se calculan con alumnos, actividades y calificaciones reales.</span></div><select value={moduleFilter} onChange={event => setModuleFilter(event.target.value)}><option value="Todos">Todos los módulos</option>{metrics.map(item => <option key={item.key} value={item.code}>{item.code} · Grupo {item.group}</option>)}</select></section>
    <section className="module-insight-grid">{filteredMetrics.map(metric => <ModuleInsight key={metric.key} metric={metric} onOpen={() => setSelectedCourse(metric)} onMaterials={() => setView('materiales')} onAssessments={() => setView('evaluaciones')} />)}</section>
    <section className="two-cols teacher-lower-grid">
      <div className="panel"><PanelTitle title="Actividad reciente" action="Ver alumnos" onClick={() => setView('alumnos')} />{recent.length ? <div className="recent-list">{recent.map(item => <Activity key={item.id} initials={(item.student?.name || 'Alumno').split(' ').slice(0, 2).map(part => part[0]).join('')} title={item.student?.name || 'Alumno'} meta={`${item.submitted_at ? 'Entregó' : 'Guardó avance'} · ${item.assessment} · Grupo ${item.group}`} color={item.submitted_at ? 'green' : 'blue'} />)}</div> : <EmptyState text="Todavía no hay actividad de alumnos registrada." />}</div>
      <div className="panel"><PanelTitle title="Avance por grupo" /><div className="group-progress">{groups.map(group => { const activeStudents = new Set(assessments.filter(item => item.group === group.code).flatMap(item => item.submissionDetails.map(submission => submission.student_id))).size; const progress = group.students ? Math.round(activeStudents / group.students * 100) : 0; return <div className="progress-row" key={group.id}><div><strong>Grupo {group.code}</strong><span>{group.students} {group.students === 1 ? 'alumno' : 'alumnos'} · {group.semester}º semestre</span></div><div className="progress-meta"><b>{activeStudents ? `${activeStudents} con actividad` : 'Sin actividad'}</b><div className="bar"><i style={{ width: `${progress}%` }} /></div></div></div> })}</div></div>
    </section>
  </>
}

function ModuleStudentTracker({ session, course, students, assessments, learningProgress, teacherNotes, onRefresh, onBack }) {
  const [selectedStudent, setSelectedStudent] = useState(null)
  const [note, setNote] = useState('')
  const [saving, setSaving] = useState(false)
  const [message, setMessage] = useState('')
  const moduleAssessments = assessments.filter(item => itemBelongsToCourse(item, course, courses.filter(candidate => candidate.group === course.group)))
  const studentProgress = student => learningProgress.filter(item => item.student_id === student.id && item.material_code.startsWith(`${course.code}-`))
  const studentSubmissions = student => moduleAssessments.flatMap(assessment => assessment.submissionDetails.filter(submission => submission.student_id === student.id).map(submission => ({ ...submission, assessment })))
  const summaryFor = student => {
    const progress = studentProgress(student)
    const submissions = studentSubmissions(student)
    return { progress, submissions, completed: progress.filter(item => item.completed_at).length, steps: progress.reduce((sum, item) => sum + (item.completed_steps?.length || 0), 0), delivered: submissions.filter(item => item.submitted_at).length, drafts: submissions.filter(item => !item.submitted_at).length }
  }
  function openStudent(student) {
    setSelectedStudent(student)
    setNote(teacherNotes.find(item => item.student_id === student.id && item.course_code === course.code)?.note || '')
    setMessage('')
  }
  async function saveNote() {
    if (!isSupabaseReady) { setMessage('Modo demostración: la nota no se guarda.'); return }
    setSaving(true); setMessage('')
    const { error } = await supabase.from('teacher_student_notes').upsert({ teacher_id: session.id, student_id: selectedStudent.id, course_code: course.code, note: note.trim(), updated_at: new Date().toISOString() }, { onConflict: 'teacher_id,student_id,course_code' })
    if (error) setMessage(error.message || 'No fue posible guardar la nota.')
    else { setMessage('Nota privada guardada.'); await onRefresh?.() }
    setSaving(false)
  }
  if (selectedStudent) {
    const summary = summaryFor(selectedStudent)
    return <section className="module-student-detail"><button className="text-btn back-action" onClick={() => setSelectedStudent(null)}><ArrowLeft size={16} /> Volver a alumnos de {course.code}</button><div className="student-detail-hero"><div className="avatar large">{selectedStudent.name.split(' ').slice(0, 2).map(part => part[0]).join('')}</div><div><span className="eyebrow">{course.code} · Grupo {course.group}</span><h1>{selectedStudent.name}</h1><p>{selectedStudent.enrollment || 'Matrícula pendiente'} · {selectedStudent.email}</p></div><div className="live-badge"><i /> Estatus en tiempo real</div></div><div className="student-detail-stats"><div><strong>{summary.steps}</strong><span>Pasos completados</span></div><div><strong>{summary.completed}</strong><span>R.A. terminados</span></div><div><strong>{summary.delivered}</strong><span>Evaluaciones entregadas</span></div><div><strong>{summary.drafts}</strong><span>Avances guardados</span></div></div><div className="student-detail-grid"><section className="panel"><PanelTitle title="Progreso por resultado de aprendizaje" />{summary.progress.length ? <div className="progress-detail-list">{summary.progress.map(progress => <article key={progress.material_code}><div><b>{progress.material_code.replace(`${course.code}-`, '').replaceAll('-', ' ')}</b><span>{progress.completed_at ? 'Contenido completo' : 'En proceso'}</span></div><strong>{progress.completed_steps?.length || 0} pasos</strong><div className="completed-step-list">{(progress.completed_steps || []).map(step => <span key={step}><CheckCircle2 size={12} />{step.replace('tema-', 'Tema ').replace('practica-final', 'Práctica final').replaceAll('-', ' ')}</span>)}</div><small>Última actividad: {progress.updated_at ? new Date(progress.updated_at).toLocaleString('es-MX', { dateStyle: 'medium', timeStyle: 'short' }) : 'Sin registro'}</small></article>)}</div> : <EmptyState text="Este alumno todavía no ha comenzado los contenidos del módulo." />}</section><section className="panel"><PanelTitle title="Evaluaciones y evidencias" />{moduleAssessments.length ? <div className="student-evidence-list">{moduleAssessments.map(assessment => { const submission = assessment.submissionDetails.find(item => item.student_id === selectedStudent.id); const answered = submission?.answers && typeof submission.answers === 'object' ? Object.keys(submission.answers).length : 0; return <article key={assessment.id}><div><b>{assessment.title}</b><span>{submission?.submitted_at ? 'Entregada' : submission ? 'Avance guardado' : 'Sin iniciar'}{submission && ` · ${answered} respuestas registradas`}{submission?.original_filename && ` · ${submission.original_filename}`}{practiceEvidenceList(submission?.answers).length > 0 && ` · ${practiceEvidenceList(submission.answers).length} evidencia(s) de práctica`}</span>{submission?.started_at && <small>Inicio: {new Date(submission.started_at).toLocaleString('es-MX', { dateStyle: 'short', timeStyle: 'short' })}</small>}</div><strong>{submission?.score !== null && submission?.score !== undefined ? `${submission.score}/60` : '—'}</strong></article> })}</div> : <EmptyState text="No hay evaluaciones en este módulo." />}</section><section className="panel private-note-panel"><div className="private-note-heading"><div><span className="eyebrow">Sólo para el docente</span><h3>Nota privada</h3></div><Lock size={19} /></div><p>Registre acuerdos, observaciones o seguimiento personal. El alumno no puede ver esta información.</p><textarea rows="7" value={note} onChange={event => setNote(event.target.value)} placeholder="Escriba aquí una observación privada sobre este alumno…" /><button className="primary" onClick={saveNote} disabled={saving}>{saving ? 'Guardando…' : 'Guardar nota privada'}</button>{message && <small className={message.startsWith('Nota') ? 'correct-feedback' : 'wrong-feedback'}>{message}</small>}</section></div></section>
  }
  return <section className="module-roster-page"><button className="text-btn back-action" onClick={onBack}><ArrowLeft size={16} /> Volver al centro de control</button><div className="module-roster-hero"><div className="module-code large">{course.code}</div><div><span className="eyebrow">Seguimiento del módulo</span><h1>{course.name}</h1><p>Grupo {course.group} · {students.length} {students.length === 1 ? 'alumno' : 'alumnos'} · Información actualizada al ingresar</p></div></div><div className="panel"><div className="roster-heading"><div><h2>Alumnos del módulo</h2><p>Seleccione un alumno para consultar su expediente académico en tiempo real.</p></div><span>{students.length} inscritos</span></div><div className="module-student-list">{students.map(student => { const summary = summaryFor(student); const hasNote = teacherNotes.some(item => item.student_id === student.id && item.course_code === course.code && item.note); return <button key={student.id} onClick={() => openStudent(student)}><div className="avatar">{student.name.split(' ').slice(0, 2).map(part => part[0]).join('')}</div><div><strong>{student.name}</strong><span>{student.enrollment || 'Matrícula pendiente'}</span></div><div className="student-live-summary"><span><b>{summary.steps}</b> pasos</span><span><b>{summary.delivered}</b> entregas</span><span className={summary.drafts ? 'has-draft' : ''}><b>{summary.drafts}</b> avances</span>{hasNote && <span className="has-note"><Lock size={12} /> Nota privada</span>}</div><ChevronRight size={18} /></button>})}</div></div></section>
}

function greeting(date = new Date()) {
  const hour = date.getHours()
  return hour >= 5 && hour < 12 ? 'Buenos días' : hour >= 12 && hour < 19 ? 'Buenas tardes' : 'Buenas noches'
}

function buildModuleMetrics(courseList, students, materials, assessments) {
  return courseList.map(course => {
    const sameGroupCourses = courseList.filter(item => item.group === course.group)
    const moduleStudents = students.filter(student => student.group === course.group)
    const moduleMaterials = materials.filter(item => itemBelongsToCourse(item, course, sameGroupCourses))
    const moduleAssessments = assessments.filter(item => itemBelongsToCourse(item, course, sameGroupCourses))
    const possible = moduleStudents.length * moduleAssessments.length
    const delivered = moduleAssessments.reduce((sum, item) => sum + item.submissions, 0)
    const scores = moduleAssessments.flatMap(item => item.submissionDetails).filter(item => item.score !== null).map(item => Number(item.score))
    return { ...course, key: `${course.code}-${course.group}`, students: moduleStudents.length, materials: moduleMaterials.length, publishedMaterials: moduleMaterials.filter(item => item.studentVisible).length, assessments: moduleAssessments.length, activeAssessments: moduleAssessments.filter(item => item.status === 'Activa').length, delivered, possible, completion: possible ? Math.min(100, Math.round(delivered / possible * 100)) : 0, average: scores.length ? Math.round(scores.reduce((sum, value) => sum + value, 0) / scores.length) : 0, hasScores: scores.length > 0 }
  })
}

function ModuleInsight({ metric, onOpen, onMaterials, onAssessments }) {
  return <article className="module-insight"><button className="module-insight-open" onClick={onOpen}><header><div className="module-code">{metric.code}</div><div><strong>{metric.name}</strong><span>Grupo {metric.group} · {metric.students} {metric.students === 1 ? 'alumno' : 'alumnos'}</span></div><div className="completion-donut" style={{ '--progress': `${metric.completion * 3.6}deg` }}><i>{metric.completion}%</i></div></header><span className="open-module-label">Abrir seguimiento de alumnos <ChevronRight size={15} /></span></button><div className="module-metric-row"><div><b>{metric.publishedMaterials}/{metric.materials}</b><span>Materiales visibles</span></div><div><b>{metric.activeAssessments}/{metric.assessments}</b><span>Evaluaciones activas</span></div><div><b>{Math.min(metric.delivered, metric.possible)}/{metric.possible || 0}</b><span>Entregas</span></div><div><b>{metric.hasScores ? `${metric.average}/60` : '—'}</b><span>Promedio</span></div></div><footer><button onClick={onMaterials}>Administrar materiales</button><button onClick={onAssessments}>Ver evaluaciones</button></footer></article>
}

function ModuleBarChart({ metrics, field, suffix }) {
  const max = field === 'average' ? 60 : 100
  return <div className="module-bar-chart">{metrics.map(metric => <div className="chart-row" key={metric.key}><span><b>{metric.code}</b><small>Gpo. {metric.group}</small></span><div><i style={{ width: `${Math.min(100, metric[field] / max * 100)}%` }} /></div><strong>{field === 'average' && !metric.hasScores ? '—' : `${metric[field]}${suffix}`}</strong></div>)}</div>
}

function StudentHome({ session, courses, materials, assessments, learningProgress = [], setView, onOpenCourse, onOpenAssessment }) {
  const assignedAssessments = assessments.filter(item => item.status === 'Activa' && courses.some(course => course.group === item.group)).map(item => ({ ...item, locked: assessmentIsLocked(item, learningProgress) })).sort((a, b) => (a.dueAt || '9').localeCompare(b.dueAt || '9') || learningSequence(a) - learningSequence(b))
  const withState = assignedAssessments.map(item => ({ ...item, state: assessmentState(item, session) }))
  const toDeliver = withState.filter(item => ['pending', 'late', 'draft', 'locked'].includes(item.state.key))
  const delivered = withState.filter(item => ['sent', 'graded'].includes(item.state.key))
  const interactive = materials.filter(item => item.published && progressCodeFor(item) && courses.some(course => course.group === item.group))
  const finishedMaterials = interactive.filter(item => learningProgress.some(progress => progress.material_code === progressCodeFor(item) && progress.completed_at))
  const materialProgress = interactive.length ? Math.round(finishedMaterials.length / interactive.length * 100) : 0
  const nextAssessment = toDeliver.find(item => !item.locked)
  return <>
    <section className="student-journey-hero"><div className="student-journey-copy"><span className="eyebrow">Grupo {session.group} · {session.semester}º semestre</span><h1>Hola, {session.name}. ¿Qué sigue?</h1><p>Entra a <b>Material</b>, abre el R.A. en curso de cada materia, complétalo en orden y entrega su actividad en <b>Tareas</b>.</p><div className="student-hero-actions"><button className="primary" onClick={() => setView('materiales')}>Continuar donde me quedé<ChevronRight size={17} /></button>{nextAssessment && <button className="secondary" onClick={() => onOpenAssessment ? onOpenAssessment(nextAssessment) : setView('evaluaciones')}>Entregar {nextAssessment.activityCode || 'tarea'}</button>}</div></div><div className="student-journey-summary"><span>Avance del material</span><strong>{materialProgress}%</strong><small>{finishedMaterials.length} de {interactive.length} materiales terminados</small><div><i style={{ width: `${Math.max(4, materialProgress)}%` }} /></div><em>Tu avance se guarda conforme completas cada contenido.</em></div></section>
    <section className="stat-grid student-stats"><Stat icon={ClipboardCheck} value={toDeliver.length} label={toDeliver.length === 1 ? 'Tarea por entregar' : 'Tareas por entregar'} note={(available => `${available} ${available === 1 ? 'disponible' : 'disponibles'} ahora`)(toDeliver.filter(item => !item.locked).length)} color="gold" /><Stat icon={CheckCircle2} value={delivered.length} label={delivered.length === 1 ? 'Tarea entregada' : 'Tareas entregadas'} note={`${delivered.filter(item => item.state.key === 'graded').length} calificadas`} color="green" /><Stat icon={BookOpen} value={`${materialProgress}%`} label="Material terminado" note={`${courses.length} ${courses.length === 1 ? 'módulo' : 'módulos'}`} color="blue" /></section>
    <WeekPlan courses={courses} onOpenCourse={onOpenCourse} />
    <section className="panel to-deliver"><PanelTitle title="Por entregar" action={withState.length ? 'Ver todas' : null} onClick={() => setView('evaluaciones')} />{toDeliver.length ? <ul className="to-deliver-list">{toDeliver.slice(0, 5).map(item => <li key={item.id}><div className={`ra-item-icon task ${item.locked ? 'locked' : ''}`}>{item.locked ? <Lock size={17} /> : <ClipboardCheck size={17} />}</div><div><strong>{item.title}</strong><small>Entrega {item.due}{item.locked ? ' · Termina primero el material' : ''}</small></div><span className={`ra-badge ${item.locked ? 'muted' : item.state.key === 'late' ? 'bad' : 'warn'}`}>{item.state.label}</span><button className={item.locked ? 'secondary small' : 'primary small'} onClick={() => item.locked ? setView('materiales') : onOpenAssessment ? onOpenAssessment(item) : setView('evaluaciones')}>{item.locked ? 'Material' : 'Entregar'}<ChevronRight size={15} /></button></li>)}</ul> : <EmptyState text={withState.length ? '¡Vas al día! No tienes tareas pendientes.' : 'Por ahora no tienes tareas asignadas.'} />}</section>
  </>
}

function StudentPreview({ session, courses, materials, assessments }) {
  const [previewView, setPreviewView] = useState('inicio')
  const [previewProgress, setPreviewProgress] = useState([])
  const [previewCourse, setPreviewCourse] = useState('Todos')
  const [previewSelected, setPreviewSelected] = useState(null)
  useEffect(() => { setPreviewView('inicio'); setPreviewProgress([]) }, [session.group])
  const openAssessment = assessment => { setPreviewSelected(assessment); setPreviewView('evaluaciones') }
  const signals = studentSignals({ session, courses, materials, assessments, learningProgress: previewProgress, isLocked: assessmentIsLocked, visits: { notas: Date.now(), cronograma: Date.now() } })
  return <div className="student-preview-shell">
    <div className="preview-banner"><div><span className="eyebrow">Vista previa · Grupo {session.group}</span><strong>Así verá el alumno únicamente el contenido publicado.</strong><small>Las actividades de evaluación aparecen desbloqueadas para que pueda revisarlas; nada de lo que haga aquí se guarda ni se entrega.</small></div><div className="preview-avatar">AD</div></div>
    <nav className="preview-nav">{studentNavItems.map(({ id, label, icon: Icon }) => <button key={id} className={previewView === id ? 'active' : ''} onClick={() => { if (id === 'materiales') setPreviewCourse('Todos'); setPreviewSelected(null); setPreviewView(id) }}><Icon size={17} />{label}{previewView !== id && <NavSignal signal={signals.nav[id]} />}</button>)}</nav>
    {previewView === 'materiales' && <ProgressStrip signals={signals} setView={setPreviewView} />}
    {previewView === 'inicio' && <StudentHome session={session} courses={courses} materials={materials} assessments={assessments} learningProgress={previewProgress} setView={setPreviewView} onOpenCourse={code => { setPreviewCourse(code); setPreviewView('materiales') }} onOpenAssessment={openAssessment} />}
    {previewView === 'materiales' && <Materials items={materials} groups={[]} courses={courses} session={session} isTeacher={false} assessments={assessments} learningProgress={previewProgress} onOpenAssessment={openAssessment} initialCourse={previewCourse} onProgressUpdate={progress => setPreviewProgress(current => [...current.filter(item => item.material_code !== progress.material_code), progress])} />}
    {previewView === 'evaluaciones' && <Assessments items={assessments} session={session} isTeacher={false} learningProgress={previewProgress} setView={setPreviewView} initialSelected={previewSelected} onClearSelected={() => setPreviewSelected(null)} />}
    {previewView === 'notas' && <StudentGrades courses={courses} assessments={assessments} session={session} />}
    {previewView === 'cronograma' && <Schedule courses={courses} session={session} />}
  </div>
}

function Modules({ courses, session, setView }) {
  return <section className="panel page-panel"><div className="list-toolbar"><div><span className="eyebrow">Grupo {session.group} · {session.semester}º semestre</span><h1>Mis módulos</h1><p>Materias que cursas durante el periodo actual.</p></div></div><div className="module-grid">{courses.map(course => <article className="module-card" key={course.code}><div className="module-card-head"><div className="module-code large">{course.code}</div><span>{course.hoursPerWeek} h/semana</span></div><h3>{course.name}</h3><p>Grupo {course.group} · {course.semester}º semestre</p>{course.outcomes?.length ? <small>{course.outcomes.length} resultados de aprendizaje</small> : <small>Programa académico asignado</small>}<div className="module-actions"><button className="secondary" onClick={() => setView('materiales')}>Ver materiales</button><button className="text-btn" onClick={() => setView('evaluaciones')}>Evaluaciones <ChevronRight size={15} /></button></div></article>)}</div></section>
}

function TeacherModules({ session, courses, students, materials, assessments, learningProgress, teacherNotes, onRefresh, setView }) {
  const [selectedCourse, setSelectedCourse] = useState(null)
  const metrics = buildModuleMetrics(courses, students, materials, assessments)
  if (selectedCourse) return <ModuleStudentTracker session={session} course={selectedCourse} students={students.filter(student => student.group === selectedCourse.group)} assessments={assessments} learningProgress={learningProgress} teacherNotes={teacherNotes} onRefresh={onRefresh} onBack={() => setSelectedCourse(null)} />
  return <section className="teacher-modules-page"><div className="list-toolbar"><div><span className="eyebrow">Control académico</span><h1>Módulos asignados</h1><p>Abra cualquier módulo para consultar alumnos, progreso, evidencias y notas privadas.</p></div></div><div className="module-insight-grid expanded">{metrics.map(metric => <ModuleInsight key={metric.key} metric={metric} onOpen={() => setSelectedCourse(metric)} onMaterials={() => setView('materiales')} onAssessments={() => setView('evaluaciones')} />)}</div><div className="panel module-comparison"><PanelTitle title="Comparación general" /><div className="comparison-grid"><div><h3>Porcentaje de entregas</h3><ModuleBarChart metrics={metrics} field="completion" suffix="%" /></div><div><h3>Promedio registrado</h3><ModuleBarChart metrics={metrics} field="average" suffix="/60" /></div></div></div></section>
}

function Materials({ items, groups, courses, session, isTeacher, assessments = [], students = [], learningProgress = [], onOpenAssessment, initialCourse = 'Todos', materialRequest = null, onMaterialRequestHandled, onAdd, onToggle, onProgressUpdate }) {
  const [courseFilter, setCourseFilter] = useState(initialCourse)
  const [selectedMaterial, setSelectedMaterial] = useState(null)
  useBackToClose(Boolean(selectedMaterial), () => setSelectedMaterial(null))
  // Material que el alumno tenía abierto antes de que el celular recargara la página.
  const restoredMaterial = useRef(false)
  useEffect(() => {
    if (isTeacher || session.preview || restoredMaterial.current || !items.length) return
    restoredMaterial.current = true
    const saved = readPlace(session).material
    const material = saved && items.find(item => item.id === saved && /^(courseware|edoa|mtcs):\/\//.test(item.url || ''))
    if (material && material.published !== false) setSelectedMaterial(material)
  }, [items])
  useEffect(() => { if (!isTeacher && !session.preview && restoredMaterial.current) savePlace(session, { material: selectedMaterial?.id || null }) }, [selectedMaterial])
  // Al salir de «Material» con el menú ya no se reabre solo.
  useEffect(() => () => { if (!isTeacher && !session.preview) savePlace(session, { material: null }) }, [])
  // El recordatorio de pendientes puede pedir que se abra un material directamente.
  useEffect(() => { const material = materialRequest && items.find(item => item.id === materialRequest.id); if (material) { openMaterial(material); onMaterialRequestHandled?.() } }, [materialRequest?.at])
  useEffect(() => { setCourseFilter(initialCourse) }, [initialCourse])
  useActivityDetail(selectedMaterial?.title)
  const shownCourses = courseFilter === 'Todos' ? courses : courses.filter(course => course.code === courseFilter)
  const visibleItems = isTeacher ? items : items.filter(item => item.published)
  const visibleAssessments = assessments.map(item => ({ ...item, locked: !isTeacher && assessmentIsLocked(item, learningProgress), materialClosed: activityMaterialClosed(item.activityCode, item.group) }))
  async function openMaterial(material) {
    if (material.url?.startsWith('mtcs://')) { setSelectedMaterial(material); return }
    if (material.url?.startsWith('edoa://')) { setSelectedMaterial(material); return }
    if (material.url?.startsWith('courseware://')) { setSelectedMaterial(material); return }
    if (material.type !== 'Archivo') return window.open(material.url, '_blank', 'noopener,noreferrer')
    const preview = window.open('about:blank', '_blank')
    const { data, error } = await supabase.storage.from('materials').createSignedUrl(material.url, 300)
    if (error) { preview?.close(); return }
    if (preview) preview.location.href = data.signedUrl
    else window.location.href = data.signedUrl
  }
  if (selectedMaterial?.url === 'edoa://EDOA-RA-1.1' || selectedMaterial?.url === 'edoa://EDOA-WORD-U1') return <LazyView><EdoaMaterial code="EDOA-RA-1.1" session={session} onProgressUpdate={onProgressUpdate} onBack={() => setSelectedMaterial(null)} /></LazyView>
  if (selectedMaterial?.url?.startsWith('edoa://')) return <LazyView><EdoaAdvancedMaterial code={selectedMaterial.url.replace('edoa://', '')} session={session} onProgressUpdate={onProgressUpdate} onBack={() => setSelectedMaterial(null)} /></LazyView>
  if (selectedMaterial?.url?.startsWith('courseware://')) return <LazyView><IntegratedCourseMaterial code={selectedMaterial.url.replace('courseware://', '')} session={session} assessment={assessments.find(item => item.activityCode === selectedMaterial.url.replace('courseware://', ''))} onProgressUpdate={onProgressUpdate} onBack={() => setSelectedMaterial(null)} /></LazyView>
  if (selectedMaterial) return <LazyView><MtcsMaterialView code={selectedMaterial.url.replace('mtcs://', '')} session={session} onProgressUpdate={onProgressUpdate} onBack={() => setSelectedMaterial(null)} /></LazyView>
  return <section className="panel page-panel"><div className="list-toolbar"><div><span className="eyebrow">{isTeacher ? 'Material didáctico' : `Grupo ${session.group}`}</span><h1>Material</h1><p>{isTeacher ? 'Organizado por resultado de aprendizaje, con horas, ponderación y fechas del programa.' : 'Cada materia está dividida por R.A. Abre el que está en curso, completa el material en orden y al final entrega su actividad.'}</p></div>{isTeacher && <button className="primary" onClick={onAdd}><Upload size={18} />Publicar material</button>}</div>
    <CourseChips courses={courses} value={courseFilter} onChange={setCourseFilter} allLabel="Todas" showGroup={isTeacher} />
    {!isTeacher && <div className="student-page-guide"><span><b>1</b> Abre el R.A. en curso</span><ChevronRight size={16} /><span><b>2</b> Completa el material</span><ChevronRight size={16} /><span><b>3</b> Entrega la actividad</span></div>}
    <div className="learning-module-sections">{shownCourses.map(course => <section key={`${course.code}-${course.group}`}><header><div className="module-code">{course.code}</div><div><h2>{course.name}</h2><p>Grupo {course.group} · {course.hoursPerWeek} horas por semana</p></div></header><RaCourseMap course={course} sameGroupCourses={courses.filter(candidate => candidate.group === course.group)} materials={visibleItems} assessments={visibleAssessments} learningProgress={learningProgress} session={session} isTeacher={isTeacher} students={students} onOpenMaterial={openMaterial} onOpenAssessment={onOpenAssessment} onToggleMaterial={onToggle} /></section>)}</div>
  </section>
}

function Assessments({ items, session, isTeacher, learningProgress = [], setView, onAdd, onRefresh, onToggle, initialSelected, onClearSelected }) {
  const [selected, setSelected] = useState(() => {
    if (initialSelected || isTeacher || session.preview) return initialSelected || null
    const saved = readPlace(session).assessment
    return (saved && items.find(item => item.id === saved)) || null
  })
  useActivityDetail(isTeacher ? null : selected?.title)
  function clearSelected() { setSelected(null); onClearSelected?.() }
  useBackToClose(Boolean(selected), clearSelected)
  useEffect(() => { if (!isTeacher && !session.preview) savePlace(session, { assessment: selected?.id || null }) }, [selected?.id])
  useEffect(() => () => { if (!isTeacher && !session.preview) savePlace(session, { assessment: null }) }, [])
  if (selected && isTeacher) return <AssessmentResults assessment={selected} onBack={clearSelected} onRefresh={onRefresh} />
  if (selected) {
    if (selected.activityCode === 'ASIN-RA-1.1') return <LazyView><AsinActivity assessment={selected} session={session} onBack={clearSelected} /></LazyView>
    if (selected.activityCode === 'MSII-RA-1.1') return <MsiiActivity assessment={selected} session={session} onBack={clearSelected} />
    if (selected.activityCode?.startsWith('MTCS-')) return <LazyView><MtcsActivity assessment={selected} session={session} onBack={clearSelected} /></LazyView>
    return <GenericActivity assessment={selected} session={session} onBack={clearSelected} />
  }
  const visibleItems = items.map(item => ({ ...item, locked: !isTeacher && assessmentIsLocked(item, learningProgress), materialClosed: activityMaterialClosed(item.activityCode, item.group) }))
  return <section className="panel page-panel"><div className="list-toolbar"><div>{!isTeacher && <span className="eyebrow">Grupo {session.group}</span>}<h1>Tareas</h1><p>{isTeacher ? 'Actividades de evaluación y resultados de tus grupos.' : 'Aquí están las actividades de evaluación de cada R.A. Si alguna está bloqueada, primero termina su material.'}</p></div>{isTeacher && <button className="primary" onClick={onAdd}><Plus size={18} />Nueva evaluación</button>}</div>{!isTeacher && <div className="student-page-guide"><span><b>1</b> Termina el material</span><ChevronRight size={16} /><span><b>2</b> Abre tu actividad</span><ChevronRight size={16} /><span><b>3</b> Revisa y entrega</span></div>}{isTeacher ? <AssessmentTable items={visibleItems} onOpen={setSelected} onToggle={onToggle} /> : <StudentAssessmentCards items={visibleItems} onOpen={setSelected} onLearn={() => setView?.('materiales')} />}</section>
}

function StudentAssessmentCards({ items, onOpen, onLearn }) {
  if (!items.length) return <EmptyState text="Todavía no hay evaluaciones registradas." />
  return <div className="student-assessment-cards">{items.map(item => <article className={item.locked ? 'locked' : item.overdue ? 'overdue-card' : ''} key={item.id}><div className="assessment-card-icon">{item.locked ? <Lock size={21} /> : <ClipboardCheck size={21} />}</div><div className="assessment-card-main"><div><span className="eyebrow">{item.activityCode || 'Actividad'} · Grupo {item.group}</span><h2>{item.title}</h2><p>{item.locked ? (item.materialClosed ? 'El material de este R.A. ya se cerró. Si te falta esta entrega, pide a tu profesor que te la abra.' : 'Aún no está disponible. Termina primero el material de este R.A.') : item.instructions || 'Actividad disponible para realizar.'}</p></div><div className="assessment-card-meta"><span><b>Entrega</b>{item.due}</span><span><b>Estado</b><i className={`tag ${item.status === 'Activa' && !item.locked && !item.overdue ? 'active' : item.overdue && !item.locked ? 'overdue' : ''}`}>{item.locked ? 'Bloqueada' : item.overdue ? 'Fecha vencida' : item.status}</i></span></div></div><button className={item.locked || item.status !== 'Activa' ? 'secondary' : 'primary'} disabled={item.locked && item.materialClosed} onClick={() => item.locked ? onLearn?.() : onOpen(item)}>{item.locked ? (item.materialClosed ? 'Material cerrado' : 'Ir al material') : item.status !== 'Activa' ? 'Ver actividad' : item.overdue ? 'Continuar entrega pendiente' : 'Comenzar entrega'}<ChevronRight size={16} /></button></article>)}</div>
}

function AssessmentTable({ items, student, onOpen, onToggle }) { if (!items.length) return <EmptyState text="Todavía no hay evaluaciones registradas." />; return <div className={`table-wrap ${student ? 'student-assessment-table' : ''}`}><table><thead><tr><th>Evaluación</th><th>Grupo</th><th>Entrega</th>{!student && <th>Actividad</th>}<th>{student ? 'Estado' : 'Publicación'}</th><th /></tr></thead><tbody>{items.map(a => <tr key={a.id} className={a.locked ? 'locked-assessment' : ''}><td data-label="Evaluación"><div className="title-cell"><div className="mini-icon">{a.locked ? <Lock size={17} /> : <ClipboardCheck size={17} />}</div><strong>{a.title}</strong></div></td><td data-label="Grupo">{a.group}</td><td data-label="Entrega">{a.due}</td>{!student && <td data-label="Actividad"><span><strong>{a.submissions}</strong> entregas · {a.drafts} avances</span></td>}<td data-label="Estado"><span className={`tag ${a.status === 'Activa' && !a.locked ? 'active' : ''}`}>{a.locked ? 'Bloqueada' : a.status}</span></td><td className="assessment-open"><div className="table-actions"><button className="text-btn" disabled={a.locked} onClick={() => !a.locked && onOpen?.(a)}>{a.locked ? 'Completa los materiales' : student ? 'Abrir actividad' : 'Resultados'} {!a.locked && <ChevronRight size={15} />}</button>{!student && onToggle && <button className="lock-btn" onClick={() => onToggle(a)}>{a.status === 'Activa' ? <Lock size={15} /> : <Unlock size={15} />}{a.status === 'Activa' ? 'Bloquear' : 'Publicar'}</button>}</div></td></tr>)}</tbody></table></div> }

const spreadsheetDelivery = {
  extensions: ['xlsx', 'xlsm', 'pdf'],
  accept: '.xlsx,.xlsm,.pdf,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,application/vnd.ms-excel.sheet.macroEnabled.12,application/pdf',
  label: 'libro de Excel (.xlsx o .xlsm) o PDF',
  short: 'XLSX, XLSM o PDF',
}
const presentationDelivery = {
  extensions: ['pptx', 'pdf'],
  accept: '.pptx,.pdf,application/vnd.openxmlformats-officedocument.presentationml.presentation,application/pdf',
  label: 'presentación de PowerPoint (.pptx) o PDF',
  short: 'PPTX o PDF',
}
const documentDelivery = {
  extensions: ['docx', 'pdf'],
  accept: '.docx,.pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document,application/pdf',
  label: 'documento de Word (.docx) o PDF',
  short: 'DOCX o PDF',
}

function GenericActivity({ assessment, session, onBack }) {
  // En EDOA la Unidad 2 se entrega como presentación y la Unidad 3 como libro de trabajo.
  const delivery = assessment.activityCode?.startsWith('EDOA-RA-3.') ? spreadsheetDelivery : assessment.activityCode?.startsWith('EDOA-RA-2.') ? presentationDelivery : documentDelivery
  const slots = useMemo(() => practiceSlots(assessment.activityCode), [assessment.activityCode])
  const [file, setFile] = useState(null)
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState('')
  const [stored, setStored] = useState(null)
  const [loading, setLoading] = useState(Boolean(slots.length) && !session.preview && isSupabaseReady)
  const [uploading, setUploading] = useState('')
  const [slotMessage, setSlotMessage] = useState({})
  const practicas = stored?.answers?.practicas || {}
  const delivered = Boolean(stored?.submitted_at)
  const uploadedCount = slots.filter(slot => practicas[slot.id]?.path).length
  const allPractices = slots.length > 0 && uploadedCount === slots.length
  const fetchStored = async () => {
    const { data, error } = await supabase.from('submissions').select('answers, file_path, original_filename, submitted_at').eq('assessment_id', assessment.id).eq('student_id', session.id).maybeSingle()
    if (error) throw error
    return data
  }

  useEffect(() => {
    if (session.preview || !isSupabaseReady) return undefined
    let active = true
    fetchStored().then(data => { if (active) setStored(data) }).catch(() => {}).finally(() => { if (active) setLoading(false) })
    return () => { active = false }
  }, [assessment.id, session.id, session.preview])

  async function uploadPractice(slot, chosen) {
    if (!chosen) return
    const note = text => setSlotMessage(current => ({ ...current, [slot.id]: text }))
    if (session.preview) { note('Vista previa: aquí el alumno sube la evidencia de esta práctica.'); return }
    if (delivered) { note('Ya entregaste esta actividad. Si necesitas cambiar algo, pide a tu profesor que limpie tu entrega.'); return }
    const extension = chosen.name.split('.').pop().toLowerCase()
    if (!practiceDelivery.extensions.includes(extension)) { note(`Formato no permitido. Sube ${practiceDelivery.short}.`); return }
    if (chosen.size > 20 * 1024 * 1024) { note('El archivo supera el límite de 20 MB.'); return }
    setUploading(slot.id); note('')
    try {
      const path = `${session.id}/${assessment.id}/practica-${slot.number}-${Date.now()}.${extension}`
      await uploadSubmissionFile(path, chosen)
      // Se leen las respuestas actuales para no borrar otra práctica subida desde otro equipo.
      const current = await fetchStored()
      if (current?.submitted_at) throw new Error('Esta actividad ya fue entregada. Si necesitas cambiar algo, pide a tu profesor que limpie tu entrega.')
      const entry = { path, filename: chosen.name, practice: slot.label, size: chosen.size, uploaded_at: new Date().toISOString() }
      const answers = { ...(current?.answers || {}), practicas: { ...(current?.answers?.practicas || {}), [slot.id]: entry } }
      const { error } = await supabase.from('submissions').upsert({ assessment_id: assessment.id, student_id: session.id, answers }, { onConflict: 'assessment_id,student_id' })
      if (error) throw error
      setStored({ ...(current || {}), answers })
      note(`¡${slot.label} guardada!`)
    } catch (error) { note(error.message || 'No fue posible subir la evidencia.') }
    finally { setUploading('') }
  }

  async function submit(event) {
    event.preventDefault()
    if (session.preview) { setMessage('Vista previa: así entregará el alumno su archivo. Aquí no se sube nada.'); return }
    if (!file && !uploadedCount) return
    // Entregas atoradas: el alumno puede entregar con las prácticas que lleva; el profesor califica lo recibido.
    if (!file && !allPractices && !window.confirm(`Llevas ${uploadedCount} de ${slots.length} prácticas. Si entregas ahora, tu profesor calificará solo lo que subiste y ya no podrás agregar más. ¿Entregar así?`)) return
    setBusy(true); setMessage('')
    try {
      // Antes de subir nada se confirma que no exista ya una entrega (otra pestaña, otro equipo o red lenta al abrir).
      const already = await fetchStored()
      if (already?.submitted_at) { setStored(already); setFile(null); setMessage('¡Esta actividad ya estaba entregada! Tu profesor ya la tiene. Si necesitas cambiar el archivo, pídele que limpie tu entrega.'); return }
      let finalFile = {}
      if (file) {
        const extension = file.name.split('.').pop().toLowerCase()
        if (!delivery.extensions.includes(extension)) throw new Error(`Entrega un ${delivery.label}.`)
        if (file.size > 20 * 1024 * 1024) throw new Error('El archivo supera el límite de 20 MB.')
        const path = `${session.id}/${assessment.id}/entrega-${Date.now()}.${extension}`
        await uploadSubmissionFile(path, file)
        finalFile = { file_path: path, original_filename: file.name }
      }
      const current = slots.length ? already : null
      const submittedAt = new Date().toISOString()
      const { error } = await supabase.from('submissions').upsert({ assessment_id: assessment.id, student_id: session.id, answers: current?.answers || {}, ...finalFile, submitted_at: submittedAt }, { onConflict: 'assessment_id,student_id' })
      if (error) throw error
      setStored({ ...(current || {}), ...finalFile, submitted_at: submittedAt })
      setMessage('¡Tu actividad fue entregada correctamente!')
    } catch (error) { setMessage(error.message || 'No fue posible entregar la actividad.') }
    finally { setBusy(false) }
  }

  const finalStep = slots.length ? 3 : 2
  return <section className="panel page-panel activity-workspace"><button className="text-btn back-action" onClick={onBack}><ArrowLeft size={16} /> Volver a evaluaciones</button><div className="activity-hero"><div><span className="eyebrow">{assessment.activityCode || 'Actividad de evaluación'}</span><h1>{assessment.title}</h1><p>{assessment.instructions || (slots.length ? 'Sube la evidencia de cada práctica y después entrega tu actividad.' : 'Sigue las indicaciones y entrega tu evidencia en un solo archivo.')}</p></div><div className="activity-deadline"><span>FECHA LÍMITE</span><strong>{assessment.due}</strong></div></div><section className="generic-delivery">
    <div className="delivery-guide"><span>1</span><div><h3>Prepara tu evidencia</h3><p>Revisa que cada archivo esté completo, abra correctamente y tenga un nombre fácil de identificar.</p></div></div>
    {slots.length > 0 && <div className="delivery-guide"><span>2</span><div><h3>Sube la evidencia de cada práctica</h3><p>Cada práctica tiene su propio espacio. Se guarda al elegir el archivo y puedes reemplazarlo mientras no entregues. Formatos: {practiceDelivery.short} · máximo 20 MB.</p>
      {loading ? <p className="upload-status">Cargando tus evidencias…</p> : <div className="practice-evidence-list">{slots.map(slot => { const saved = practicas[slot.id]; return <div className={`practice-evidence ${saved?.path ? 'done' : ''}`} key={slot.id}><label className="final-file-upload">{saved?.path ? <CheckCircle2 size={22} /> : <Upload size={22} />}<span><strong>{slot.label}</strong><small>{uploading === slot.id ? 'Subiendo…' : saved?.path ? `${saved.filename} · ${formatDateTime(saved.uploaded_at)}` : 'Sin archivo todavía'}</small></span><input type="file" accept={practiceDelivery.accept} disabled={Boolean(uploading) || delivered || session.preview} onChange={event => { uploadPractice(slot, event.target.files?.[0]); event.target.value = '' }} /></label>{slotMessage[slot.id] && <small className={slotMessage[slot.id].startsWith('¡') ? 'correct-feedback' : 'wrong-feedback'}>{slotMessage[slot.id]}</small>}</div> })}<small className="practice-evidence-count">{uploadedCount} de {slots.length} prácticas con evidencia</small></div>}
    </div></div>}
    <div className="delivery-guide"><span>{finalStep}</span><div><h3>{slots.length ? 'Entrega tu actividad' : 'Entrega un solo archivo'}</h3><p>{slots.length ? `Si tu actividad pide un documento final, súbelo aquí (${delivery.label}). Cuando tengas todo, pulsa «Entregar actividad». Después de entregar ya no se pueden cambiar los archivos.` : `Formatos permitidos: ${delivery.label}. Tamaño máximo: 20 MB.`}</p></div></div>
    {delivered ? <div className="submission-success">Actividad entregada{stored?.original_filename ? ` · ${stored.original_filename}` : ''}. Si necesitas cambiar algo, pide a tu profesor que limpie tu entrega.</div> : <form onSubmit={submit}><label className="final-file-upload"><Upload size={23} /><span><strong>{file?.name || (slots.length ? 'Documento final (opcional si ya subiste todas tus prácticas)' : 'Selecciona tu documento terminado')}</strong><small>{delivery.short} · máximo 20 MB</small></span><input type="file" accept={delivery.accept} disabled={busy || session.preview} onChange={event => setFile(event.target.files?.[0] || null)} /></label><button className="primary" disabled={(!file && !uploadedCount && !session.preview) || busy || Boolean(uploading)}>{busy ? 'Entregando…' : session.preview ? 'Entrega deshabilitada en vista previa' : 'Entregar actividad'}</button></form>}
    {message && <div className={message.startsWith('¡') ? 'submission-success' : 'form-error'}>{message}</div>}</section></section>
}

function AssessmentResults({ assessment, onBack, onRefresh }) {
  const [rows, setRows] = useState(assessment.submissionDetails)
  const [scores, setScores] = useState(() => Object.fromEntries(assessment.submissionDetails.map(item => [item.id, item.score ?? ''])))
  const [busy, setBusy] = useState('')
  const [message, setMessage] = useState('')
  const [resetTarget, setResetTarget] = useState(null)
  const [reopenTarget, setReopenTarget] = useState(null)

  async function saveScore(submission) {
    const score = Number(scores[submission.id])
    const max = maxScoreFor(assessment, submission)
    if (!Number.isFinite(score) || score < 0 || score > max) { setMessage(max < 60 ? `Entrega fuera de fecha: lo más que puede valer es ${LATE_MAX_SCORE} de 60 puntos (un 6), y solo si la evidencia está correcta.` : 'La calificación debe estar entre 0 y 60 puntos.'); return }
    setBusy(submission.id); setMessage('')
    const { error } = await supabase.from('submissions').update({ score }).eq('id', submission.id)
    if (error) setMessage(error.message || 'No fue posible guardar la calificación.')
    else {
      setRows(current => current.map(item => item.id === submission.id ? { ...item, score } : item))
      setMessage('Calificación guardada correctamente.')
      await onRefresh?.()
    }
    setBusy('')
  }

  async function downloadSubmission(submission) {
    if (!submission.file_path) return
    const { data, error } = await supabase.storage.from('submissions').createSignedUrl(submission.file_path, 300)
    if (error) setMessage(error.message || 'No fue posible abrir el archivo.')
    else window.open(data.signedUrl, '_blank', 'noopener,noreferrer')
  }

  async function downloadPractice(practice) {
    if (!practice?.path) return
    const { data, error } = await supabase.storage.from('submissions').createSignedUrl(practice.path, 300)
    if (error) setMessage(error.message || 'No fue posible abrir la práctica.')
    else window.open(data.signedUrl, '_blank', 'noopener,noreferrer')
  }

  const checksumStudents = new Map()
  rows.forEach(submission => Object.values(submission.answers?.packet_tracer || {}).forEach(practice => {
    if (!practice.checksum) return
    if (!checksumStudents.has(practice.checksum)) checksumStudents.set(practice.checksum, new Set())
    checksumStudents.get(practice.checksum).add(submission.student_id)
  }))
  const duplicatedChecksums = new Set([...checksumStudents.entries()].filter(([, students]) => students.size > 1).map(([checksum]) => checksum))

  return <section className="panel page-panel results-page">
    <button className="text-btn back-action" onClick={onBack}><ArrowLeft size={16} /> Volver a evaluaciones</button>
    <div className="results-head"><div><span className="eyebrow">Grupo {assessment.group}</span><h1>{assessment.title}</h1><p>{assessment.submissions} entregas y {assessment.drafts} avances guardados.</p></div><div className="result-total"><strong>{rows.length}</strong><span>{rows.length === 1 ? 'alumno con actividad' : 'alumnos con actividad'}</span></div></div>
    {message && <div className={message.includes('correctamente') ? 'submission-success' : 'form-error'}>{message}</div>}
    {rows.length ? <div className="submission-list">{rows.map(submission => <article className="submission-card" key={submission.id}>
      <header><div className="student-cell"><div className="avatar small">{(submission.student?.name || 'A').split(' ').slice(0, 2).map(part => part[0]).join('')}</div><div><strong>{submission.student?.name || 'Alumno'}</strong><span>{submission.student?.enrollment || submission.student?.email || 'Sin matrícula'}</span></div></div><div className="submission-status"><span className={`tag ${submission.submitted_at ? 'active' : ''}`}>{submission.submitted_at ? 'Entregada' : 'En proceso'}</span><button className="lock-btn" onClick={() => setReopenTarget(submission)} title="Reabrir para que el alumno corrija y vuelva a subir (puedes quitar solo los archivos equivocados)"><Unlock size={15} />Reabrir entrega</button><button className="lock-btn danger-btn" onClick={() => setResetTarget(submission)} title="Borrar toda la entrega para que el alumno empiece de cero"><RotateCcw size={15} />Limpiar todo</button></div></header>
      <div className="submission-meta"><span>Inicio: {formatDateTime(submission.started_at)}</span>{submission.submitted_at && <span>Entrega: {formatDateTime(submission.submitted_at)}{submissionIsLate(assessment, submission) ? ' · fuera de fecha' : ''}</span>}</div>
      {Object.values(submission.answers?.packet_tracer || {}).some(practice => duplicatedChecksums.has(practice.checksum)) && <div className="duplicate-warning">Revisión sugerida: uno o más archivos de Packet Tracer coinciden exactamente con la entrega de otro alumno.</div>}
      <div className="submission-actions">{submission.file_path && <button className="secondary" onClick={() => downloadSubmission(submission)}><Download size={16} /> {submission.original_filename || 'Descargar archivo'}</button>}{Object.values(submission.answers?.packet_tracer || {}).map(practice => <button className="secondary packet-download" key={practice.path} onClick={() => downloadPractice(practice)}><Download size={16} /> {practice.practice || practice.filename}</button>)}{practiceEvidenceList(submission.answers).map(practice => <button className="secondary packet-download" key={practice.path} title={practice.filename} onClick={() => downloadPractice(practice)}><Download size={16} /> {practice.practice || practice.filename}</button>)}{submission.answers && Object.keys(submission.answers).length > 0 && <details><summary><Eye size={16} /> Ver respuestas capturadas</summary><AnswerPreview answers={submission.answers} /></details>}</div>
      {submission.submitted_at && <div className="score-box"><label>{submissionIsLate(assessment, submission) ? <>Calificación de la actividad <b className="late-cap">Fuera de fecha · máximo {LATE_MAX_SCORE} de 60 (vale 6)</b></> : 'Calificación de la actividad (máximo 60 puntos)'}<input type="number" min="0" max={maxScoreFor(assessment, submission)} step="1" value={scores[submission.id]} onChange={e => setScores(current => ({ ...current, [submission.id]: e.target.value }))} /></label><button className="primary" disabled={busy === submission.id} onClick={() => saveScore(submission)}>{busy === submission.id ? 'Guardando…' : 'Guardar calificación'}</button></div>}
    </article>)}</div> : <EmptyState text="Ningún alumno ha iniciado esta actividad todavía." />}
    {reopenTarget && <ReopenSubmissionModal submission={reopenTarget} assessment={assessment} onClose={() => setReopenTarget(null)} onDone={async updated => {
      setRows(current => current.map(item => item.id === updated.id ? { ...item, ...updated } : item))
      setScores(current => ({ ...current, [updated.id]: '' }))
      await onRefresh?.()
    }} />}
    {resetTarget && <ResetSubmissionModal submission={resetTarget} assessment={assessment} onClose={() => setResetTarget(null)} onDone={async () => {
      setRows(current => current.filter(item => item.id !== resetTarget.id))
      await onRefresh?.()
    }} />}
  </section>
}

// Archivos que el alumno subió en una entrega: archivo final, evidencias de práctica y prácticas de Packet Tracer.
function submissionFiles(submission) {
  const files = []
  if (submission?.file_path) files.push({ key: 'final', kind: 'Archivo final', name: submission.original_filename || 'Archivo final', path: submission.file_path })
  practiceEvidenceList(submission?.answers).forEach(item => files.push({ key: `practicas.${item.id}`, kind: item.practice || 'Evidencia de práctica', name: item.filename || 'Archivo', path: item.path }))
  Object.entries(submission?.answers?.packet_tracer || {}).forEach(([id, item]) => files.push({ key: `packet_tracer.${id}`, kind: item.practice || 'Práctica Packet Tracer', name: item.filename || 'Archivo .pkt', path: item.path }))
  return files
}

// Reabre una entrega para que el alumno corrija: quita solo los archivos marcados y le deja volver a subir.
// Lo demás (respuestas, otras evidencias, avance del material) se conserva. Sirve para evaluaciones, prácticas y ejercicios.
function ReopenSubmissionModal({ submission, assessment, onClose, onDone }) {
  const files = submissionFiles(submission)
  const [chosen, setChosen] = useState(() => new Set())
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [result, setResult] = useState(null)
  const name = submission.student?.name || 'el alumno'
  const toggle = key => setChosen(current => { const next = new Set(current); next.has(key) ? next.delete(key) : next.add(key); return next })
  async function confirmReopen(e) {
    e.preventDefault()
    setError('')
    if (!isSupabaseReady) { setError('Modo demostración: no se cambian entregas.'); return }
    setBusy(true)
    try {
      const { data: current, error: readError } = await supabase.from('submissions').select('id, answers, file_path, original_filename').eq('id', submission.id).maybeSingle()
      if (readError) throw readError
      if (!current) throw new Error('La entrega ya no existe (quizá ya se limpió).')
      const answers = { ...(current.answers || {}) }
      const removed = []
      for (const group of ['practicas', 'packet_tracer']) {
        if (!answers[group]) continue
        const kept = { ...answers[group] }
        Object.keys(kept).forEach(id => { if (chosen.has(`${group}.${id}`)) { if (kept[id]?.path) removed.push(kept[id].path); delete kept[id] } })
        answers[group] = kept
      }
      const update = { answers, submitted_at: null, score: null }
      if (chosen.has('final') && current.file_path) { removed.push(current.file_path); update.file_path = null; update.original_filename = null }
      const { data: saved, error: saveError } = await supabase.from('submissions').update(update).eq('id', submission.id).select('id')
      if (saveError) throw saveError
      if (!saved?.length) throw new Error('Supabase no permitió reabrir la entrega. Revisa que tu cuenta sea de docente.')
      let filesLeft = 0
      if (removed.length) { const { error: removeError } = await supabase.storage.from('submissions').remove(removed); if (removeError) filesLeft = removed.length }
      setResult({ removed: removed.length - filesLeft, filesLeft })
      await onDone?.({ ...submission, ...update })
    } catch (err) { setError(err.message || 'No se pudo reabrir la entrega') }
    finally { setBusy(false) }
  }
  if (result) return <Modal title="Entrega reabierta" onClose={onClose}><div className="delete-account">
    <p>Listo: <b>{name}</b> ya puede corregir y volver a entregar <b>{assessment.title}</b>.</p>
    <p className="muted">{result.removed ? `Archivos quitados: ${result.removed}.` : 'No se quitó ningún archivo.'}{result.filesLeft ? ` ${result.filesLeft} no se pudieron borrar del almacenamiento (no afectan al alumno).` : ''} Lo demás que había subido se conserva.</p>
    <div className="modal-actions"><button type="button" className="primary" onClick={onClose}>Listo</button></div>
  </div></Modal>
  return <Modal title="Reabrir entrega" onClose={onClose}><form className="delete-account" onSubmit={confirmReopen}>
    <p>La actividad <b>{assessment.title}</b> de <b>{name}</b> vuelve a quedar abierta para que corrija y la entregue otra vez.</p>
    {files.length ? <div className="reopen-files">
      <strong>Marca los archivos equivocados que quieres quitar:</strong>
      {files.map(file => <label className="reset-check" key={file.key}><input type="checkbox" checked={chosen.has(file.key)} onChange={() => toggle(file.key)} /> <span><b>{file.kind}</b> · {file.name}</span></label>)}
      <small>Lo que no marques se conserva y el alumno no tiene que volver a subirlo.</small>
    </div> : <p className="muted">Esta entrega no tiene archivos; solo se reabre para que vuelva a contestar y entregar.</p>}
    <p className="muted delete-help">{submission.score !== null && submission.score !== undefined ? `Se quita la calificación (${submission.score}/60) para calificar la nueva entrega. ` : ''}No se toca su avance del material ni sus otras actividades.</p>
    {error && <div className="form-error">{error}</div>}
    <div className="modal-actions"><button type="button" className="secondary" onClick={onClose}>Cancelar</button><button className="primary" disabled={busy}><Unlock size={16} />{busy ? 'Reabriendo…' : chosen.size ? `Quitar ${chosen.size} y reabrir` : 'Reabrir entrega'}</button></div>
  </form></Modal>
}

// Borra la entrega de un alumno para que vuelva a hacer y subir la actividad. No toca su avance del material.
function ResetSubmissionModal({ submission, assessment, onClose, onDone }) {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [result, setResult] = useState(null)
  const [sure, setSure] = useState(false)
  const name = submission.student?.name || 'el alumno'
  const files = (submission.file_path ? 1 : 0) + Object.keys(submission.answers?.packet_tracer || {}).length + practiceEvidenceList(submission.answers).length
  async function confirmReset(e) {
    e.preventDefault()
    setError('')
    if (!isSupabaseReady) { setError('Modo demostración: no se borran entregas.'); return }
    setBusy(true)
    try {
      const { data: paths, error: resetError } = await supabase.rpc('reset_submission', { p_submission: submission.id })
      if (resetError) throw resetError
      let filesLeft = 0
      for (let i = 0; i < (paths || []).length; i += 100) {
        const chunk = paths.slice(i, i + 100)
        const { error: removeError } = await supabase.storage.from('submissions').remove(chunk)
        if (removeError) filesLeft += chunk.length
      }
      setResult({ files: (paths || []).length - filesLeft, filesLeft })
      await onDone?.()
    } catch (err) {
      setError(/reset_submission/.test(err.message || '') ? 'Falta correr el archivo limpiar_entrega.sql en Supabase.' : (err.message || 'No se pudo limpiar la entrega'))
    } finally { setBusy(false) }
  }
  if (result) return <Modal title="Entrega limpiada" onClose={onClose}><div className="delete-account">
    <p>Listo: <b>{name}</b> ya puede volver a hacer y subir <b>{assessment.title}</b>.</p>
    <p className="muted">Archivos borrados: {result.files}.{result.filesLeft ? ` ${result.filesLeft} no se pudieron borrar (no afectan al alumno).` : ''} Su avance del material y sus demás entregas siguen igual.</p>
    <div className="modal-actions"><button type="button" className="primary" onClick={onClose}>Listo</button></div>
  </div></Modal>
  return <Modal title="Limpiar toda la entrega" onClose={onClose}><form className="delete-account" onSubmit={confirmReset}>
    <p>Vas a borrar la entrega de <b>{name}</b> en <b>{assessment.title}</b> (grupo {assessment.group}).</p>
    <div className="delete-summary has-work">
      <strong>Se borra:</strong>
      <ul>
        <li>{submission.submitted_at ? `Entrega del ${formatDateTime(submission.submitted_at)}` : 'Su avance guardado de la actividad'}</li>
        {files > 0 && <li>{files === 1 ? '1 archivo subido' : `${files} archivos subidos`}</li>}
        {submission.score !== null && submission.score !== undefined && <li>Calificación: {submission.score}/60</li>}
      </ul>
      <small>No se toca: su avance del material, sus otras entregas ni sus datos asignados.</small>
    </div>
    <p className="muted delete-help">Después, la actividad le aparece otra vez para hacerla y subirla.</p>
    <label className="reset-check"><input type="checkbox" checked={sure} onChange={e => setSure(e.target.checked)} /> Entiendo que esto no se puede deshacer</label>
    {error && <div className="form-error">{error}</div>}
    <div className="modal-actions"><button type="button" className="secondary" onClick={onClose}>Cancelar</button><button className="primary danger" disabled={busy || !sure}><RotateCcw size={16} />{busy ? 'Limpiando…' : 'Limpiar entrega'}</button></div>
  </form></Modal>
}

// El recordatorio diario solo se abre con datos bajados hoy (si la sesión quedó abierta desde otro día, espera el refresco).
function dataIsFromToday(refreshedAt) {
  if (!isSupabaseReady) return true
  return Boolean(refreshedAt) && refreshedAt.toDateString() === new Date().toDateString()
}

function formatDateTime(value) {
  return value ? new Intl.DateTimeFormat('es-MX', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' }).format(new Date(value)) : '—'
}

function AnswerPreview({ answers }) {
  const risks = answers.risks || []
  const equipment = answers.equipment || {}
  const questions = [...(answers.questionnaires?.users || []), ...(answers.questionnaires?.administrators || [])]
  const responses = answers.responses || {}
  const packetTracer = Object.values(answers.packet_tracer || {})
  const practiceFiles = practiceEvidenceList(answers)
  if (answers.quiz?.version === 2) return <div className="answer-preview"><section><h4>Revisión automática · {answers.quiz.auto}/{answers.quiz.autoMax} pts</h4>{answers.assigned_case?.lines?.length > 0 && <article><strong>{answers.assigned_case.title || 'Datos asignados'}</strong><p>{answers.assigned_case.lines.join(' · ')}</p></article>}<div className="mtcs-answer-list">{answers.quiz.items.map((item, index) => <article key={item.key}><strong>{item.ok ? '✓' : '✗'} {index + 1}. {item.label}</strong><p>Respondió: {item.given || '—'}{!item.ok && ` · Correcta: ${item.expected}`}</p></article>)}{responses.first && <article><strong>Respuesta escrita (la califica usted)</strong><p>{responses.first}</p></article>}</div></section></div>
  const hasContent = risks.some(item => item.risk || item.description) || Object.values(equipment).some(Boolean) || questions.some(item => item.text) || Object.values(responses).some(Boolean) || packetTracer.length > 0 || practiceFiles.length > 0
  if (!hasContent) return <div className="answer-preview empty">El alumno inició la actividad, pero todavía no ha capturado respuestas.</div>
  return <div className="answer-preview">
    {risks.some(item => item.risk || item.description) && <section><h4>Matrices de riesgo</h4>{risks.map((risk, index) => (risk.risk || risk.description) && <article key={index}><strong>{index + 1}. {risk.risk || 'Riesgo sin nombre'}</strong><p>{risk.description || 'Sin descripción'}</p><small>Probabilidad: {risk.probability || '—'} · Impacto: {risk.impact || '—'} · Medidas: {risk.measures || '—'}</small></article>)}</section>}
    {Object.values(equipment).some(Boolean) && <section><h4>Ficha técnica</h4><div className="answer-grid">{Object.entries(equipment).filter(([, value]) => value).map(([key, value]) => <div key={key}><span>{equipmentLabels[key] || key}</span><strong>{value}</strong></div>)}</div></section>}
    {questions.some(item => item.text) && <section><h4>Cuestionarios</h4><ol>{questions.filter(item => item.text).map((item, index) => <li key={index}>{item.text} <small>{item.type}</small></li>)}</ol></section>}
    {packetTracer.length > 0 && <section><h4>Prácticas de Packet Tracer</h4>{packetTracer.map(practice => <article key={practice.path}><strong>{practice.practice}</strong><p>{practice.filename}</p><small>Datos asignados: {practice.assigned_code || '—'} · Entregada: {formatDateTime(practice.uploaded_at)}</small></article>)}</section>}
    {practiceFiles.length > 0 && <section><h4>Evidencias por práctica</h4>{practiceFiles.map(practice => <article key={practice.path}><strong>{practice.practice}</strong><p>{practice.filename}</p><small>Subida: {formatDateTime(practice.uploaded_at)}</small></article>)}</section>}
    {Object.values(responses).some(Boolean) && <section><h4>Actividad MTCS</h4>{answers.assigned_case?.lines?.length > 0 && <article><strong>{answers.assigned_case.title || 'Caso asignado'}</strong><p>{answers.assigned_case.lines.join(' · ')}</p></article>}<div className="mtcs-answer-list">{Object.entries(responses).map(([key, value], index) => value && <article key={key}><strong>{index + 1}. Respuesta</strong><p>{value}</p></article>)}</div></section>}
  </div>
}

const equipmentLabels = { stationNumber: 'Número de PC', brandModel: 'Marca y modelo', operatingSystem: 'Sistema operativo', processor: 'Procesador', ram: 'Memoria RAM', storage: 'Almacenamiento', antivirus: 'Antivirus', network: 'Conectividad', observations: 'Observaciones' }

// Datos de ejemplo para que el docente vea la actividad sin generar asignaciones reales.
const previewMsiiAssignment = { id: 'vista-previa', variant: { equipment: 'Equipo 01', compare_os: 'Linux', decimal_number: '45', ascii_character: 'A', capacity: '500 GB' } }

function MsiiActivity({ assessment, session, onBack }) {
  const [assignment, setAssignment] = useState(null)
  const [equipmentNumber, setEquipmentNumber] = useState('')
  const [status, setStatus] = useState('loading')
  const [message, setMessage] = useState('')
  const [file, setFile] = useState(null)

  useEffect(() => {
    let active = true
    async function loadAssignment() {
      if (session.preview) { setAssignment(previewMsiiAssignment); setEquipmentNumber('1'); setStatus('ready'); return }
      try {
        const { data, error } = await supabase.rpc('get_or_create_msii_assignment', { p_assessment_id: assessment.id })
        if (error) throw error
        if (active) {
          const current = Array.isArray(data) ? data[0] : data
          setAssignment(current)
          setEquipmentNumber(String(current?.variant?.equipment || '').replace(/\D/g, ''))
          setStatus('ready')
        }
      } catch (error) {
        if (active) { setMessage(error.message || 'No fue posible preparar tu actividad'); setStatus('error') }
      }
    }
    loadAssignment()
    return () => { active = false }
  }, [assessment.id])

  async function downloadActivity() {
    try {
      setStatus('working'); setMessage('')
      if (!equipmentNumber || Number(equipmentNumber) < 1) throw new Error('Escribe el número de la PC que estás utilizando.')
      const equipment = `Equipo ${String(Number(equipmentNumber)).padStart(2, '0')}`
      let updatedAssignment = { ...assignment, variant: { ...assignment.variant, equipment } }
      if (!session.preview) {
        const { data, error } = await supabase.rpc('set_current_equipment', { p_assessment_id: assessment.id, p_equipment: equipment })
        if (error) throw error
        updatedAssignment = Array.isArray(data) ? data[0] : data
      }
      setAssignment(updatedAssignment)
      const { buildMsiiDocument, downloadBlob } = await msiiDocx()
      const blob = await buildMsiiDocument(updatedAssignment, session)
      const surname = session.name.trim().split(/\s+/).at(-1) || 'Alumno'
      downloadBlob(blob, `MSII_310_${surname}_RA_1.1.docx`)
      setStatus('ready')
    } catch (error) { setMessage(error.message); setStatus('error') }
  }

  async function submitActivity(event) {
    event.preventDefault()
    if (session.preview) { setMessage('Vista previa: así entregará el alumno su DOCX. Aquí no se sube nada.'); return }
    if (!file) return
    try {
      setStatus('working'); setMessage('')
      const { readAssignmentId } = await msiiDocx()
      const token = await readAssignmentId(file)
      if (!token) throw new Error('No fue posible reconocer este archivo. Descarga nuevamente la actividad y trabaja en ese documento.')
      if (token !== assignment.id) throw new Error('No es posible entregar este archivo. Descarga nuevamente tu actividad.')
      const { data: authData } = await supabase.auth.getUser()
      const path = `${authData.user.id}/${assessment.id}/${assignment.id}.docx`
      await uploadSubmissionFile(path, file, 'application/vnd.openxmlformats-officedocument.wordprocessingml.document')
      const { error } = await supabase.rpc('submit_msii_document', {
        p_assessment_id: assessment.id,
        p_assignment_id: assignment.id,
        p_file_path: path,
        p_original_filename: file.name,
        p_document_token: token,
      })
      if (error) throw error
      setMessage('Actividad entregada correctamente.')
      setStatus('submitted')
    } catch (error) { setMessage(error.message || 'No fue posible entregar la actividad'); setStatus('error') }
  }

  return <section className="panel page-panel activity-workspace">
    <button className="text-btn back-action" onClick={onBack}><ArrowLeft size={16} /> Volver a evaluaciones</button>
    <div className="activity-hero"><div><span className="eyebrow">MSII · R.A. 1.1</span><h1>{assessment.title}</h1><p>{assessment.instructions || 'Descarga tu formato, complétalo y entrega el mismo archivo DOCX.'}</p></div></div>
    {status === 'loading' ? <div className="loading-state">Preparando tus datos individuales…</div> : assignment && <>
      <div className="assigned-grid">
        <label className="assigned-value equipment-input"><span>Número de PC que estás utilizando</span><input type="number" min="1" inputMode="numeric" value={equipmentNumber} onChange={event => setEquipmentNumber(event.target.value)} required /></label>
        <AssignedValue label="Sistema para comparar" value={assignment.variant.compare_os} />
        <AssignedValue label="Número decimal" value={assignment.variant.decimal_number} />
        <AssignedValue label="Carácter ASCII" value={assignment.variant.ascii_character} />
        <AssignedValue label="Capacidad" value={assignment.variant.capacity} />
      </div>
      <div className="activity-steps">
        <article><span>1</span><div><h3>Descarga tu archivo</h3><p>Descarga el formato preparado para esta actividad.</p><button className="primary" onClick={downloadActivity} disabled={status === 'working'}><Download size={17} /> Descargar actividad DOCX</button></div></article>
        <article><span>2</span><div><h3>Completa la actividad</h3><p>Trabaja en el mismo documento. No cambies los datos asignados ni lo conviertas a otro formato.</p></div></article>
        <article><span>3</span><div><h3>Entrega el mismo archivo</h3><form onSubmit={submitActivity}><input type="file" accept=".docx,application/vnd.openxmlformats-officedocument.wordprocessingml.document" onChange={e => setFile(e.target.files[0] || null)} required /><button className="primary" disabled={status === 'working' || status === 'submitted'}><Upload size={17} /> {status === 'submitted' ? 'Entregado' : 'Subir actividad'}</button></form></div></article>
      </div>
    </>}
    {message && <div className={status === 'submitted' ? 'submission-success' : 'form-error'}>{message}</div>}
  </section>
}

function AssignedValue({ label, value }) { return <div className="assigned-value"><span>{label}</span><strong>{value}</strong></div> }

function Students({ students, groups, assessments, learningProgress = [], edoaPractices = [], onRefresh, initialSelected, onClearSelected }) {
  const [query, setQuery] = useState('')
  const [group, setGroup] = useState('Todos')
  const [selectedStudent, setSelectedStudentState] = useState(initialSelected || null)
  useEffect(() => { if (initialSelected) setSelectedStudentState(initialSelected) }, [initialSelected])
  function setSelectedStudent(student) { setSelectedStudentState(student); if (!student) onClearSelected?.() }
  const [resetStudent, setResetStudent] = useState(null)
  const [deleteStudent, setDeleteStudent] = useState(null)
  const rows = useMemo(() => students.filter(s => (group === 'Todos' || s.group === group) && `${s.name} ${s.email}`.toLowerCase().includes(query.toLowerCase())), [students, query, group])
  function progressFor(student) {
    const submissions = assessments.filter(item => item.group === student.group).flatMap(item => item.submissionDetails).filter(item => item.student?.email === student.email)
    const delivered = submissions.filter(item => item.submitted_at)
    const scores = delivered.filter(item => item.score !== null).map(item => Number(item.score))
    const steps = learningProgress.filter(item => item.student_id === student.id).reduce((sum, item) => sum + (item.completed_steps?.length || 0), 0)
    const packetPractices = submissions.reduce((sum, item) => sum + Object.keys(item.answers?.packet_tracer || {}).length, 0)
    const parts = []
    if (steps) parts.push(`${steps} paso${steps === 1 ? '' : 's'}`)
    if (packetPractices) parts.push(`${packetPractices} práctica${packetPractices === 1 ? '' : 's'}`)
    if (delivered.length) parts.push(`${delivered.length} evaluación${delivered.length === 1 ? '' : 'es'}`)
    return { label: parts.join(' · ') || (submissions.length ? 'En proceso' : '—'), average: scores.length ? `${Math.round(scores.reduce((sum, value) => sum + value, 0) / scores.length)} / 60` : '—' }
  }
  if (selectedStudent) return <StudentRecord student={selectedStudent} assessments={assessments.filter(item => item.group === selectedStudent.group)} learningProgress={learningProgress.filter(item => item.student_id === selectedStudent.id)} edoaPractices={edoaPractices.filter(item => item.student_id === selectedStudent.id)} onBack={() => setSelectedStudent(null)} onRefresh={onRefresh} />
  return <section className="panel page-panel"><div className="list-toolbar"><div><h1>Alumnos registrados</h1><p>Cuentas reales creadas en Aula Virtual, organizadas por grupo.</p></div></div><div className="filters"><div className="search"><Search size={18} /><input value={query} onChange={e => setQuery(e.target.value)} placeholder="Buscar alumno…" /></div><select value={group} onChange={e => setGroup(e.target.value)}><option>Todos</option>{groups.map(item => <option key={item.id}>{item.code}</option>)}</select></div><div className="table-wrap"><table><thead><tr><th>Alumno</th><th>Grupo</th><th>Matrícula</th><th>Cuenta</th><th>Progreso</th><th>Promedio</th><th /></tr></thead><tbody>{rows.map(student => { const progress = progressFor(student); return <tr key={student.id}><td data-label="Alumno"><div className="student-cell"><div className="avatar small">{student.name.split(' ').slice(0,2).map(part => part[0]).join('')}</div><div><strong>{surnameFirst(student.name)}</strong><span>{student.email}</span></div></div></td><td data-label="Grupo">{student.group}</td><td data-label="Matrícula">{student.enrollment || 'Sin matrícula'}</td><td data-label="Cuenta"><span className="tag active">Registrada</span></td><td data-label="Progreso">{progress.label}</td><td data-label="Promedio">{progress.average}</td><td><div className="table-actions"><button className="lock-btn" onClick={() => setResetStudent(student)} title="Restablecer contraseña"><KeyRound size={15} />Contraseña</button><button className="lock-btn danger-btn" onClick={() => setDeleteStudent(student)} title="Eliminar cuenta"><Trash2 size={15} />Eliminar</button><button className="text-btn" onClick={() => setSelectedStudent(student)}>Ver expediente <ChevronRight size={15} /></button></div></td></tr> })}</tbody></table></div><p className="muted reset-help">¿Un alumno olvidó su contraseña? Toca <b>Contraseña</b> en su renglón: se le asigna una temporal al instante y la ves aquí para dársela. ¿Cuenta duplicada? Toca <b>Eliminar</b>: puedes pasar su trabajo a la cuenta buena antes de borrarla.</p>{resetStudent && <ResetPasswordModal student={resetStudent} onClose={() => setResetStudent(null)} />}{deleteStudent && <DeleteStudentModal student={deleteStudent} students={students} onClose={() => setDeleteStudent(null)} onDone={onRefresh} />}</section>
}

function evidenceReview(assessment, submission) {
  if (!submission) return { suggested: 0, checks: [{ label: 'El alumno todavía no inicia la actividad', ok: false }] }
  const answers = submission.answers || {}
  const responses = Object.values(answers.responses || {}).filter(value => String(value).trim().length >= 12)
  const risks = (answers.risks || []).filter(item => item.risk && item.description && item.probability && item.impact)
  const equipment = Object.values(answers.equipment || {}).filter(Boolean)
  const questions = [...(answers.questionnaires?.users || []), ...(answers.questionnaires?.administrators || [])].filter(item => item.text)
  const packetFiles = Object.values(answers.packet_tracer || {})
  const practiceFiles = practiceEvidenceList(answers)
  const practiceTotal = practiceSlots(assessment.activityCode).length
  if (assessment.activityCode === 'ASIN-RA-1.1') {
    const completeRisks = (answers.risks || []).filter(item => item.risk && item.description && item.probability && item.impact && item.actionNeeded && item.measures)
    const equipmentFields = Object.values(answers.equipment || {}).filter(value => String(value || '').trim())
    const userQuestions = (answers.questionnaires?.users || []).filter(item => item.text && item.type)
    const adminQuestions = (answers.questionnaires?.administrators || []).filter(item => item.text && item.type)
    const suggested = Math.min(60, (submission.submitted_at ? 5 : 0) + completeRisks.length * 8 + Math.round(equipmentFields.length / 9 * 11) + userQuestions.length * 2 + adminQuestions.length * 2)
    return { suggested, checks: [
      { label: `${completeRisks.length} de 3 matrices de riesgo completas`, ok: completeRisks.length === 3 },
      { label: `${equipmentFields.length} de 9 datos de la ficha técnica`, ok: equipmentFields.length === 9 },
      { label: `${userQuestions.length} de 5 preguntas para usuarios`, ok: userQuestions.length === 5 },
      { label: `${adminQuestions.length} de 5 preguntas para administradores`, ok: adminQuestions.length === 5 },
      { label: submission.submitted_at ? 'Actividad entregada formalmente' : 'La actividad permanece en proceso', ok: Boolean(submission.submitted_at) },
    ] }
  }
  if (answers.quiz?.version === 2) return { suggested: Math.min(60, answers.quiz.auto + (submission.file_path ? answers.quiz.teacherMax : 0)), checks: [
    { label: `Revisión automática: ${answers.quiz.auto} de ${answers.quiz.autoMax} puntos`, ok: answers.quiz.auto >= answers.quiz.autoMax * 0.6 },
    { label: submission.file_path ? 'Foto del cuaderno recibida (revísela: hasta 10 pts)' : 'Sin foto del cuaderno', ok: Boolean(submission.file_path) },
    { label: submission.submitted_at ? 'Actividad entregada formalmente' : 'La actividad permanece en proceso', ok: Boolean(submission.submitted_at) },
  ] }
  if (assessment.activityCode === 'MSII-RA-1.1') return { suggested: submission.submitted_at && submission.file_path ? 10 : 0, checks: [
    { label: submission.submitted_at ? 'Documento entregado formalmente' : 'La actividad permanece en proceso', ok: Boolean(submission.submitted_at) },
    { label: submission.file_path ? `Documento recibido: ${submission.original_filename || 'archivo DOCX'}` : 'No contiene documento DOCX', ok: Boolean(submission.file_path) },
  ] }
  const hasStructured = responses.length || risks.length || equipment.length || questions.length
  let suggested = submission.submitted_at ? 10 : 4
  if (submission.file_path) suggested += 20
  if (responses.length) suggested += Math.min(30, responses.length * 4)
  if (risks.length) suggested += Math.min(15, risks.length * 5)
  if (equipment.length) suggested += Math.min(10, equipment.length)
  if (questions.length) suggested += Math.min(15, questions.length)
  if (packetFiles.length && !submission.file_path) suggested += Math.min(20, packetFiles.length * 7)
  if (!hasStructured && submission.file_path) suggested = submission.submitted_at ? 40 : 25
  if (practiceTotal && !hasStructured) suggested = Math.round((submission.submitted_at ? 10 : 4) + (submission.file_path ? 20 : 0) + Math.min(practiceFiles.length, practiceTotal) / practiceTotal * (submission.file_path ? 30 : 50))
  return { suggested: Math.min(60, suggested), checks: [
    { label: submission.submitted_at ? 'Actividad entregada formalmente' : 'La actividad permanece en proceso', ok: Boolean(submission.submitted_at) },
    { label: submission.file_path ? `Archivo adjunto: ${submission.original_filename || 'evidencia'}` : 'No contiene archivo final', ok: Boolean(submission.file_path) },
    ...(practiceTotal ? [{ label: `${practiceFiles.length} de ${practiceTotal} prácticas con evidencia`, ok: practiceFiles.length >= practiceTotal }] : [{ label: hasStructured ? 'Contiene respuestas o evidencias capturadas' : 'Sin respuestas capturadas en la plataforma', ok: Boolean(hasStructured) }]),
    ...(assessment.activityCode?.startsWith('MTCS-') ? [{ label: packetFiles.length ? `${packetFiles.length} práctica(s) de Packet Tracer registrada(s)` : 'Sin prácticas de Packet Tracer asociadas', ok: packetFiles.length > 0 }] : []),
  ] }
}

function StudentRecord({ student, assessments, learningProgress = [], edoaPractices = [], onBack, onRefresh }) {
  const [reopenTarget, setReopenTarget] = useState(null)
  const [resetTarget, setResetTarget] = useState(null)
  const [scores, setScores] = useState({})
  const [documentAnalyses, setDocumentAnalyses] = useState({})
  const [busy, setBusy] = useState('')
  const [message, setMessage] = useState('')
  const records = assessments.map(assessment => ({ assessment, submission: assessment.submissionDetails.find(item => item.student_id === student.id || item.student?.email === student.email) }))
  const delivered = records.filter(item => item.submission?.submitted_at)
  const scored = delivered.filter(item => item.submission.score !== null)
  const average = scored.length ? Math.round(scored.reduce((sum, item) => sum + Number(item.submission.score), 0) / scored.length) : null
  const learningSteps = learningProgress.reduce((sum, item) => sum + (item.completed_steps?.length || 0), 0)
  const completedResults = learningProgress.filter(item => item.completed_at).length
  const packetPractices = [
    ...records.flatMap(record => Object.values(record.submission?.answers?.packet_tracer || {}).map(practice => ({ ...practice, activityCode: record.assessment.activityCode, assessmentTitle: record.assessment.title }))),
    ...records.flatMap(record => practiceEvidenceList(record.submission?.answers).map(practice => ({ ...practice, activityCode: record.assessment.activityCode, assessmentTitle: record.assessment.title }))),
    // Prácticas que el alumno sube desde el material de EDOA (tabla aparte).
    ...edoaPractices.map(item => ({ practice: item.practice_code.replaceAll('-', ' '), filename: item.original_filename, path: item.file_path, activityCode: 'EDOA', uploaded_at: item.submitted_at })),
  ]

  async function saveScore(record) {
    const value = Number(scores[record.submission.id] ?? record.submission.score)
    const max = maxScoreFor(record.assessment, record.submission)
    if (!Number.isFinite(value) || value < 0 || value > max) { setMessage(max < 60 ? `Entrega fuera de fecha: lo más que puede valer es ${LATE_MAX_SCORE} de 60 puntos (un 6), y solo si la evidencia está correcta.` : 'La calificación debe estar entre 0 y 60 puntos.'); return }
    setBusy(record.submission.id); setMessage('')
    const { error } = await supabase.from('submissions').update({ score: value }).eq('id', record.submission.id)
    if (error) setMessage(error.message || 'No fue posible guardar la calificación.')
    else { record.submission.score = value; setMessage('Calificación guardada correctamente.'); await onRefresh?.() }
    setBusy('')
  }

  async function download(path) {
    const { data, error } = await supabase.storage.from('submissions').createSignedUrl(path, 300)
    if (error) setMessage(error.message || 'No fue posible abrir el archivo.')
    else window.open(data.signedUrl, '_blank', 'noopener,noreferrer')
  }

  async function analyzeDocument(record) {
    const submission = record.submission
    if (!submission?.file_path) return
    setBusy(`analysis-${submission.id}`); setMessage('')
    try {
      const { data, error } = await supabase.storage.from('submissions').createSignedUrl(submission.file_path, 300)
      if (error) throw error
      const response = await fetch(data.signedUrl)
      if (!response.ok) throw new Error('No fue posible descargar el documento para analizarlo.')
      const { analyzeMsiiDocument } = await msiiDocx()
      const analysis = await analyzeMsiiDocument(await response.blob(), submission.assignment || {})
      setDocumentAnalyses(current => ({ ...current, [submission.id]: analysis }))
    } catch (error) { setMessage(error.message || 'No fue posible analizar el documento.') }
    finally { setBusy('') }
  }

  return <section className="student-record-page"><button className="text-btn back-action" onClick={onBack}><ArrowLeft size={16} /> Volver al directorio</button><div className="student-record-hero"><div className="record-avatar">{student.name.split(' ').slice(0, 2).map(part => part[0]).join('')}</div><div><span className="eyebrow">Expediente individual · Grupo {student.group}</span><h1>{student.name}</h1><p>{student.enrollment || 'Sin matrícula'} · {student.email}</p></div><div className="record-average"><strong>{average === null ? '—' : `${average}/60`}</strong><span>Promedio</span></div></div><div className="record-summary learning-summary"><div><b>{learningSteps}</b><span>Pasos de aprendizaje</span></div><div><b>{completedResults}</b><span>R.A. completados</span></div><div><b>{packetPractices.length}</b><span>Prácticas subidas</span></div><div><b>{delivered.length}</b><span>Evaluaciones entregadas</span></div><div><b>{scored.length}</b><span>Calificadas</span></div></div>{message && <div className={message.includes('correctamente') ? 'submission-success' : 'form-error'}>{message}</div>}<section className="learning-monitor panel"><div className="learning-monitor-heading"><div><span className="eyebrow">Seguimiento del aprendizaje</span><h2>Avance en contenidos y prácticas</h2><p>Se actualiza cuando el alumno completa un tema, ejercicio o sube una práctica.</p></div><span className="live-badge"><i /> En tiempo real</span></div><div className="learning-monitor-grid"><div><h3>Contenidos recorridos</h3>{learningProgress.length ? <div className="learning-progress-cards">{learningProgress.map(progress => <article key={progress.material_code}><header><b>{progress.material_code.replaceAll('-', ' ')}</b><span className={`tag ${progress.completed_at ? 'active' : ''}`}>{progress.completed_at ? 'Completo' : 'En proceso'}</span></header><strong>{progress.completed_steps?.length || 0} pasos registrados</strong><div>{(progress.completed_steps || []).map(step => <span key={step}><CheckCircle2 size={13} /> {step.replace('tema-', 'Tema ').replace('pt-', 'Práctica ').replace('practica-', 'Práctica ').replaceAll('-', ' ')}</span>)}</div><small>Último movimiento: {progress.updated_at ? new Date(progress.updated_at).toLocaleString('es-MX', { dateStyle: 'medium', timeStyle: 'short' }) : 'Sin fecha'}</small></article>)}</div> : <EmptyState text="Todavía no hay temas o ejercicios completados." />}</div><div><h3>Prácticas subidas</h3>{packetPractices.length ? <div className="packet-monitor-list">{packetPractices.map((practice, index) => <article key={practice.path || `${practice.activityCode}-${index}`}><div><b>{practice.practice || `Práctica ${index + 1}`}</b><span>{practice.filename || 'Archivo .pkt'} · {practice.activityCode}</span><small>Subida: {practice.uploaded_at ? new Date(practice.uploaded_at).toLocaleString('es-MX', { dateStyle: 'medium', timeStyle: 'short' }) : 'Fecha no disponible'}</small></div><button className="secondary" onClick={() => download(practice.path)}><Download size={16} /> Descargar</button></article>)}</div> : <EmptyState text="Todavía no ha subido prácticas." />}</div></div></section><div className="student-evaluation-heading"><span className="eyebrow">Evaluación</span><h2>Actividades de evaluación</h2><p>Este apartado se mantiene separado del avance cotidiano.</p></div><div className="student-evaluation-list">{records.map(record => { const review = evidenceReview(record.assessment, record.submission); const docAnalysis = record.submission ? documentAnalyses[record.submission.id] : null; const suggested = docAnalysis?.suggested ?? review.suggested; return <article key={record.assessment.id}><header><div><span className="eyebrow">{record.assessment.activityCode || 'Actividad'}</span><h2>{record.assessment.title}</h2><small>Entrega: {record.assessment.due}</small></div><div className="submission-status"><span className={`tag ${record.submission?.submitted_at ? 'active' : ''}`}>{record.submission?.submitted_at ? 'Entregada' : record.submission ? 'En proceso' : 'No iniciada'}</span>{record.submission && <><button className="lock-btn" onClick={() => setReopenTarget(record)} title="Reabrir para que corrija y vuelva a subir"><Unlock size={15} />Reabrir entrega</button><button className="lock-btn danger-btn" onClick={() => setResetTarget(record)} title="Borrar toda la entrega para que empiece de cero"><RotateCcw size={15} />Limpiar todo</button></>}</div></header><div className="individual-review-grid"><section><h3>Evidencias</h3>{review.checks.map(check => <div className={check.ok ? 'review-check ok' : 'review-check'} key={check.label}>{check.ok ? <CheckCircle2 size={16} /> : <X size={16} />}<span>{check.label}</span></div>)}{record.submission?.file_path && <button className="secondary" onClick={() => download(record.submission.file_path)}><Download size={16} /> Descargar archivo final</button>}{record.assessment.activityCode === 'MSII-RA-1.1' && record.submission?.file_path && <button className="secondary analyze-doc" disabled={busy === `analysis-${record.submission.id}`} onClick={() => analyzeDocument(record)}><Search size={16} /> {busy === `analysis-${record.submission.id}` ? 'Analizando…' : 'Analizar contenido DOCX'}</button>}{Object.values(record.submission?.answers?.packet_tracer || {}).map(practice => <button className="secondary" key={practice.path} onClick={() => download(practice.path)}><Download size={16} /> {practice.practice}</button>)}{practiceEvidenceList(record.submission?.answers).map(practice => <button className="secondary" key={practice.path} title={practice.filename} onClick={() => download(practice.path)}><Download size={16} /> {practice.practice}</button>)}</section><section><h3>Apoyo para evaluar</h3><div className="suggested-score"><span>{docAnalysis ? 'Referencia después de analizar el DOCX' : 'Completitud documental estimada'}</span><strong>{suggested}/60</strong><small>Es una referencia. Revise la calidad y el contenido antes de calificar.</small></div>{docAnalysis && <div className="doc-analysis"><div><b>{docAnalysis.completedFields}/{docAnalysis.initialPlaceholders}</b><span>Campos respondidos</span></div><div><b>{docAnalysis.completionPercent}%</b><span>Formato completado</span></div><div><b>{docAnalysis.wordCount}</b><span>Palabras detectadas</span></div><div><b>{docAnalysis.matchingValues}/{docAnalysis.expectedValues}</b><span>Datos asignados presentes</span></div>{docAnalysis.remainingPlaceholders > 0 && <p>Quedaron {docAnalysis.remainingPlaceholders} espacios con “Escribe aquí”. Conviene revisarlos antes de asignar la calificación.</p>}</div>}{record.submission?.answers && Object.keys(record.submission.answers).length > 0 && <details className="individual-answers"><summary><Eye size={16} /> Revisar respuestas</summary><AnswerPreview answers={record.submission.answers} /></details>}</section></div>{record.submission?.submitted_at && <footer><label>Calificación final{submissionIsLate(record.assessment, record.submission) && <b className="late-cap">Fuera de fecha · máximo {LATE_MAX_SCORE} de 60 (vale 6)</b>}<input type="number" min="0" max={maxScoreFor(record.assessment, record.submission)} value={scores[record.submission.id] ?? record.submission.score ?? ''} onChange={event => setScores(current => ({ ...current, [record.submission.id]: event.target.value }))} /></label><button className="secondary" onClick={() => setScores(current => ({ ...current, [record.submission.id]: Math.min(suggested, maxScoreFor(record.assessment, record.submission)) }))}>Usar referencia</button><button className="primary" disabled={busy === record.submission.id} onClick={() => saveScore(record)}>{busy === record.submission.id ? 'Guardando…' : 'Guardar calificación'}</button></footer>}</article> })}</div>{reopenTarget && <ReopenSubmissionModal submission={{ ...reopenTarget.submission, student: { name: student.name } }} assessment={reopenTarget.assessment} onClose={() => setReopenTarget(null)} onDone={async () => { await onRefresh?.() }} />}{resetTarget && <ResetSubmissionModal submission={{ ...resetTarget.submission, student: { name: student.name } }} assessment={resetTarget.assessment} onClose={() => setResetTarget(null)} onDone={async () => { await onRefresh?.() }} />}</section>
}

function SettingsPage({ session, groups }) {
  return <section className="panel page-panel settings-page"><div className="list-toolbar"><div><h1>Configuración</h1><p>Información general de la cuenta y del periodo activo.</p></div></div><div className="settings-grid"><article><span>Cuenta administradora</span><strong>{session.name}</strong><small>{session.email}</small></article><article><span>Periodo escolar</span><strong>Agosto 2026 – Enero 2027</strong><small>Periodo activo</small></article><article><span>Grupos habilitados</span><strong>{groups.map(group => group.code).join(', ')}</strong><small>{groups.length} grupos activos</small></article><article><span>Acceso</span><strong>Administrador</strong><small>Permisos de seguimiento y publicación</small></article></div><div className="info-note">Los cambios de cuenta, grupos y seguridad se administran de forma protegida para evitar modificaciones accidentales.</div></section>
}

function MaterialModal({ groups, onClose, onSave }) {
  const [data, setData] = useState({ title: '', description: '', groupId: groups[0]?.id || '', unit: 'Unidad 1', file: null })
  const [error, setError] = useState(''); const [busy, setBusy] = useState(false)
  async function submit(event) { event.preventDefault(); setBusy(true); setError(''); try { await onSave(data) } catch (err) { setError(err.message || 'No fue posible publicar el material') } finally { setBusy(false) } }
  return <Modal title="Publicar material" onClose={onClose}><form onSubmit={submit}><label>Título<input required value={data.title} onChange={e => setData({...data,title:e.target.value})} placeholder="Nombre del recurso" /></label><label>Descripción<textarea value={data.description} onChange={e => setData({...data,description:e.target.value})} placeholder="Descripción breve" rows="3" /></label><div className="form-row"><label>Grupo<select required value={data.groupId} onChange={e => setData({...data,groupId:e.target.value})}>{groups.map(group=><option key={group.id} value={group.id}>{group.code}</option>)}</select></label><label>Unidad<input value={data.unit} onChange={e => setData({...data,unit:e.target.value})} /></label></div><label className="upload-zone"><Upload /><strong>{data.file?.name || 'Selecciona un archivo'}</strong><span>PDF, documento o presentación · máximo 20 MB</span><input type="file" accept=".pdf,.docx,.pptx" required onChange={e => setData({...data,file:e.target.files[0]})} /></label>{error && <div className="form-error">{error}</div>}<ModalActions onClose={onClose} label={busy ? 'Publicando…' : 'Publicar'} disabled={busy} /></form></Modal>
}

function AssessmentModal({ groups, onClose, onSave }) {
  const [data, setData] = useState({ title: '', groupId: groups[0]?.id || '', dueAt: '', instructions: '', activityCode: 'ASIN-RA-1.1' })
  const [error, setError] = useState(''); const [busy, setBusy] = useState(false)
  async function submit(event) { event.preventDefault(); setBusy(true); setError(''); try { await onSave(data) } catch (err) { setError(err.message || 'No fue posible crear la evaluación') } finally { setBusy(false) } }
  return <Modal title="Nueva evaluación" onClose={onClose}><form onSubmit={submit}><label>Tipo de actividad<select required value={data.activityCode} onChange={e => setData({...data,activityCode:e.target.value})}><option value="ASIN-RA-1.1">ASIN · Actividad en plataforma</option><option value="MSII-RA-1.1">MSII · Documento DOCX</option><option value="ASIN-RA-1.2">ASIN 1.2 · Entrega de archivo</option><option value="MSII-RA-1.2">MSII 1.2 · Entrega de archivo</option><option value="ASIN-RA-2.1">ASIN 2.1 · Entrega de archivo</option><option value="MSII-RA-2.1">MSII 2.1 · Entrega de archivo</option><option value="ASIN-RA-2.2">ASIN 2.2 · Entrega de archivo</option><option value="ASIN-RA-2.3">ASIN 2.3 · Entrega de archivo</option><option value="MSII-RA-2.2">MSII 2.2 · Entrega de archivo</option></select></label><label>Título<input required value={data.title} onChange={e => setData({...data,title:e.target.value})} placeholder="Nombre de la evaluación" /></label><div className="form-row"><label>Grupo<select required value={data.groupId} onChange={e => setData({...data,groupId:e.target.value})}>{groups.map(group=><option key={group.id} value={group.id}>{group.code}</option>)}</select></label><label>Fecha límite<input type="datetime-local" required value={data.dueAt} onChange={e => setData({...data,dueAt:e.target.value})} /></label></div><label>Instrucciones<textarea value={data.instructions} onChange={e => setData({...data,instructions:e.target.value})} placeholder="Indicaciones para los alumnos" rows="4" /></label><div className="info-note compact">Solo se muestran tipos de actividad que ya cuentan con un espacio de trabajo funcional para el alumno.</div>{error && <div className="form-error">{error}</div>}<ModalActions onClose={onClose} label={busy ? 'Creando…' : 'Crear evaluación'} disabled={busy} /></form></Modal>
}

function ThemeModal({ selected, onSelect, calm, onToggleCalm, onClose }) {
  return <Modal title="Personaliza tu aula" onClose={onClose}><p className="theme-intro">Elige el estilo que más te guste. Solo cambiarán los colores de tu pantalla; tu avance y tus trabajos permanecerán iguales.</p><div className="theme-grid">{studentThemes.map(theme => <button type="button" key={theme.id} className={`theme-option ${selected === theme.id ? 'selected' : ''}`} onClick={() => onSelect(theme.id)}><span className="theme-emoji"><Ico name={theme.icon} /></span><span className="theme-copy"><strong>{theme.name}</strong><small>{theme.description}</small></span><span className="theme-swatches" aria-hidden="true">{theme.colors.map(color => <i key={color} style={{ background: color }} />)}</span>{selected === theme.id && <CheckCircle2 size={19} />}</button>)}</div><label className="calm-toggle"><span className="calm-copy"><strong>Animaciones y mensajitos</strong><small>{calm ? 'Apagados: tu pantalla se queda quieta, sin sorpresas.' : 'Encendidos: decoraciones que se mueven y mensajes que aparecen de repente.'}</small></span><input type="checkbox" role="switch" checked={!calm} onChange={onToggleCalm} aria-label="Animaciones y mensajitos" /><i aria-hidden="true" /></label><div className="theme-note"><Palette size={17} /><span>Podrás cambiar de tema cuando quieras desde el botón <b>Mi tema</b>.</span></div></Modal>
}

function ThemeSurprise({ theme }) {
  const surprise = themeSurprises[theme] || themeSurprises.clasico
  return <div className={`theme-surprise theme-surprise-${theme}`} role="status" aria-live="polite"><span className="surprise-spark spark-one"><Ico name="sparkle" /></span><span className="surprise-spark spark-two"><Ico name="sparkle" /></span><div className="surprise-character" aria-hidden="true"><Ico name={surprise.character} /></div><div><strong>{surprise.message}</strong><small>Aula Virtual</small></div></div>
}

function ThemeAtmosphere({ theme }) {
  const decorations = {
    clasico: ['bookblue', 'sparkle', 'gradcap-art', 'star-gold', 'pencil-art', 'openbook', 'sparkle', 'star-gold'],
    rosa: ['blossom', 'butterfly-pink', 'heart-pink', 'tulip', 'sparkle', 'blossom', 'butterfly-pink', 'heart-pink'],
    lila: ['sparkle', 'crescent', 'sparkle-soft', 'heart-violet', 'sparkle', 'cloud-soft', 'sparkle-soft', 'sparkle'],
    oscuro: ['sparkle', 'planet', 'star-gold', 'rocket', 'sparkle', 'moon', 'star-gold', 'sparkle'],
    halloween: ['bat', 'ghost', 'pumpkin', 'web', 'bat', 'candy', 'ghost', 'pumpkin'],
    muertos: ['marigold', 'butterfly', 'sugarskull', 'candle', 'marigold', 'butterfly', 'marigold', 'sugarskull'],
    gracias: ['turkey', 'leaf', 'corn', 'pie', 'maple', 'sunflower', 'leaf', 'apple'],
    navidad: ['xmastree', 'star-gold', 'gift', 'snowman', 'bellgold', 'reindeer', 'xmastree', 'cookie'],
  }
  const artworkUrls = {
    clasico: new URL('theme-assets/aula-clasica-fiesta.png', document.baseURI).href,
    rosa: new URL('theme-assets/rosa-fiesta.png', document.baseURI).href,
    lila: new URL('theme-assets/lila-fiesta.png', document.baseURI).href,
    oscuro: new URL('theme-assets/oscuro-fiesta.png', document.baseURI).href,
    halloween: new URL('theme-assets/halloween-fiesta.png', document.baseURI).href,
    muertos: new URL('theme-assets/dia-muertos-fiesta.png', document.baseURI).href,
    navidad: new URL('theme-assets/navidad-fiesta.png', document.baseURI).href,
    gracias: new URL('theme-assets/gracias-fiesta.png', document.baseURI).href,
  }
  const artworkUrl = artworkUrls[theme]
  const atmosphereStyle = artworkUrl ? { '--theme-art': `url(${artworkUrl})` } : undefined
  return <div className={`theme-atmosphere atmosphere-${theme}`} style={atmosphereStyle} aria-hidden="true">{(decorations[theme] || []).map((item, index) => <span key={`${item}-${index}`} className={`atmosphere-item atmosphere-item-${index + 1}`}><Ico name={item} /></span>)}{theme === 'muertos' && <div className="muertos-altar"><span><Ico name="candle" /></span><div><Ico name="marigold" /><Ico name="sugarskull" /><Ico name="marigold" /></div><b>✦ RECUERDA CON ALEGRÍA ✦</b><div><Ico name="candle" /><Ico name="bread" /><Ico name="candle" /></div></div>}{theme === 'halloween' && <div className="halloween-moon"><span><Ico name="moon" /></span><i><Ico name="bat" /></i></div>}</div>
}

function Modal({ title, onClose, children }) { return <div className="modal-backdrop" onMouseDown={e => e.target === e.currentTarget && onClose()}><div className="modal"><header><div><span className="eyebrow">Aula Virtual</span><h2>{title}</h2></div><button className="icon-btn" onClick={onClose} aria-label="Cerrar ventana"><X /></button></header>{children}</div></div> }
function ModalActions({ onClose, label, disabled }) { return <div className="modal-actions"><button type="button" className="secondary" onClick={onClose}>Cancelar</button><button className="primary" disabled={disabled}>{label}</button></div> }
function EmptyState({ text }) { return <div className="empty-state">{text}</div> }
function Stat({ icon: Icon, value, label, note, color }) { return <div className="stat-card"><div className={`stat-icon ${color}`}><Icon size={21} /></div><div><strong>{value}</strong><span>{label}</span><small>{note}</small></div></div> }
function PanelTitle({ title, action, onClick }) { return <div className="panel-title"><h3>{title}</h3>{action && <button className="text-btn" onClick={onClick}>{action}<ChevronRight size={16} /></button>}</div> }
function Activity({ initials, title, meta, color }) { return <div className="activity"><div className={`activity-avatar ${color}`}>{initials}</div><div><strong>{title}</strong><span>{meta}</span></div></div> }

export default App
