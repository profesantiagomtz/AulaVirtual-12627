// Materiales cerrados: R.A. cuyo material didáctico YA NO ven los alumnos del grupo.
// El docente lo sigue viendo (marcado «Cerrado al alumno»); no se borra avance, entregas ni calificaciones.
// Para volver a mostrar un material, borra su código de la lista.
export const HIDDEN_MATERIALS = {
  // 2026-11-12/13: Profe pidió dejar visible solo el R.A. 2.1 de ASIN y MSII.
  // 2026-11-30: Profe pidió abrir completos ASIN 2.2, 2.3 y MSII 2.2.
  // 2026-12-03: Profe pidió volver a dar chance de entregar lo de R.A. pasados: todo visible.
  '310': [],
  // 2026-11-12/13: Profe pidió dejar visible solo el R.A. 2.1 de EDOA.
  // 2026-12-02: Profe pidió abrir del 2.2 al 3.4 para ir conforme al cronograma (revisados antes de abrir).
  // 2026-12-11: Profe pidió abrir todos los R.A. para entregar trabajos pasados: se abren 1.1 a 1.3 y 4.1 (ya en curso,
  // inició el 9-dic). 4.2 (inicia 15-dic) y 4.3 (inicia 18-dic) se abren al llegar su fecha.
  '311': ['EDOA-RA-4.2', 'EDOA-RA-4.3'],
  // 2026-11-12/13: Profe pidió dejar visible solo el R.A. 2.2 de MTCS.
  // 2026-11-30: Profe pidió abrir los R.A. que siguen según el cronograma: 3.1 (A.E. 4-dic) y 3.2 (A.E. 8-ene).
  // 2026-12-11: Profe pidió abrir todos los R.A. para entregar trabajos pasados: todo visible.
  '511': [],
}

// Materiales abiertos a medias: el alumno ve solo «Aprende» (apuntes y ejercicios) y «Diagnostica»
// (simuladores). Las prácticas («Construye») y la actividad de evaluación siguen ocultas.
// Para abrir el material completo, borra su código de la lista.
export const PARTIAL_MATERIALS = {
  // 2026-11-30: ASIN 2.2, 2.3 y MSII 2.2 del 310 ya se abrieron completos (con prácticas y evaluación).
}

export function materialPartialFor(code = '', group = '') {
  return Boolean(PARTIAL_MATERIALS[String(group)]?.includes(code))
}

// Código «MATERIA-RA-x.y» de un material: por su enlace integrado o, si es un archivo, por su título y unidad.
export function materialRaCode(material = {}) {
  const url = String(material.url || '')
  if (url === 'edoa://EDOA-WORD-U1') return 'EDOA-RA-1.1'
  const linked = url.match(/^(?:mtcs|edoa|courseware):\/\/([A-Z]{4}-RA-\d\.\d)/)
  if (linked) return linked[1]
  const course = String(material.title || '').match(/\b(ASIN|MSII|EDOA|MTCS)\b/)
  const ra = `${material.unit || ''} ${material.title || ''}`.match(/R\.?\s?A\.?\s*(\d)\.(\d)/i)
  return course && ra ? `${course[1]}-RA-${ra[1]}.${ra[2]}` : null
}

export function materialClosedFor(material = {}, group = material.group) {
  const code = materialRaCode(material)
  return Boolean(code && HIDDEN_MATERIALS[String(group)]?.includes(code))
}

// Una actividad cuyo material ya se cerró: el alumno no puede ir a terminarlo.
export function activityMaterialClosed(activityCode = '', group = '') {
  const hidden = HIDDEN_MATERIALS[String(group)] || []
  // La evaluación de la Unidad 1 de EDOA depende de terminar los materiales 1.1, 1.2 y 1.3.
  if (activityCode === 'EDOA-UNIT-1') return ['EDOA-RA-1.1', 'EDOA-RA-1.2', 'EDOA-RA-1.3'].some(code => hidden.includes(code))
  const code = String(activityCode).match(/^([A-Z]{4}-RA-\d\.\d)/)?.[1]
  return Boolean(code && hidden.includes(code))
}

// La actividad de evaluación no se muestra al alumno si su material está cerrado o abierto a medias.
export function activityHiddenFromStudent(activityCode = '', group = '') {
  const code = String(activityCode).match(/^([A-Z]{4}-RA-\d\.\d)/)?.[1]
  return activityMaterialClosed(activityCode, group) || Boolean(code && materialPartialFor(code, group))
}

// Al alumno se le entrega el material cerrado como no publicado; el docente conserva el estado real.
export function applyClosedMaterials(materials, isTeacher) {
  return materials.map(material => {
    const closed = materialClosedFor(material)
    const partial = !closed && materialPartialFor(materialRaCode(material), material.group)
    return { ...material, closed, partial, studentVisible: Boolean(material.published) && !closed, published: isTeacher ? material.published : Boolean(material.published) && !closed }
  })
}
