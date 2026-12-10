// Apertura de emergencia: actividades de evaluación que se muestran desbloqueadas a TODO el grupo,
// aunque el alumno no haya terminado el material. No cambia su avance ni marca nada como hecho.
// Para volver a bloquearlas, borra la entrada (o deja la lista vacía).
export const OPEN_ASSESSMENTS = {
  // 2026-11-09: Profe autorizó abrir la evaluación 1.2 de ASIN y MSII al 310.
  // 2026-12-03: Profe pidió dar chance de entregar lo de R.A. pasados: se abre también la 2.1.
  // 2026-12-10: Profe pidió abrir TODAS las actividades del 310 para que entreguen lo pendiente (incl. ASIN 2.2, 2.3 y MSII 2.2).
  '310': ['ASIN-RA-1.2', 'MSII-RA-1.2', 'ASIN-RA-2.1', 'MSII-RA-2.1', 'ASIN-RA-2.2', 'ASIN-RA-2.3', 'MSII-RA-2.2'],
  // 2026-11-09: Profe autorizó abrir la evaluación 1.2 y 2.1 de MTCS al 511.
  '511': ['MTCS-RA-1.2', 'MTCS-RA-2.1'],
}

export function assessmentForcedOpen(activityCode = '', group = '') {
  return Boolean(OPEN_ASSESSMENTS[String(group)]?.includes(activityCode))
}
