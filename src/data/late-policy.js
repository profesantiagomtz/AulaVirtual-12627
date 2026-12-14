import { coursePlans } from './plan'

// Regla de Profe (2026-12-03, ampliada a todos los módulos el 2026-12-11): lo que se entrega fuera de fecha
// vale como máximo 6 (60 % de la actividad = 36 de 60 puntos), y solo si la evidencia está correcta.
export const LATE_MAX_SCORE = 36

// Actividades sin fecha límite en la plataforma: lo entregado hasta el 3-dic-2026 se respeta como a tiempo
// (Profe lo confirmó para el 310); después cuenta como tarde si ya pasó la fecha A.E. del cronograma.
const NO_DUE_GRACE = '2026-12-03T23:59:59-06:00'

function raOf(activityCode = '') {
  if (activityCode === 'EDOA-UNIT-1') return ['EDOA', '1.3']
  const match = String(activityCode).match(/^([A-Z]{4})-(?:RA-)?(\d\.\d)/)
  return match ? [match[1], match[2]] : null
}

// Fecha y hora a partir de la cual una entrega ya es tardía (null = no se puede saber).
export function lateCutoff(assessment = {}) {
  if (assessment.dueAt) return new Date(assessment.dueAt)
  const ra = raOf(assessment.activityCode)
  const ae = ra && coursePlans[ra[0]]?.ra.find(item => item.code === ra[1])?.ae
  if (!ae) return null
  const planned = new Date(`${ae}T23:59:59-06:00`)
  const grace = new Date(NO_DUE_GRACE)
  return planned > grace ? planned : grace
}

export function submissionIsLate(assessment, submission) {
  if (!submission?.submitted_at) return false
  const cutoff = lateCutoff(assessment)
  return Boolean(cutoff && new Date(submission.submitted_at) > cutoff)
}

export function maxScoreFor(assessment, submission) {
  return submissionIsLate(assessment, submission) ? LATE_MAX_SCORE : 60
}
