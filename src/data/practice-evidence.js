// Prácticas de cada R.A. que piden evidencia propia (un espacio de entrega por práctica en la actividad de evaluación).
// Para agregar o quitar espacios, cambia el número de prácticas del R.A. (MTCS ya entrega sus prácticas de Packet Tracer aparte).
export const PRACTICE_EVIDENCE = {
  'ASIN-RA-1.2': 3, 'ASIN-RA-2.1': 3, 'ASIN-RA-2.2': 3, 'ASIN-RA-2.3': 2,
  'MSII-RA-1.2': 4, 'MSII-RA-2.1': 3, 'MSII-RA-2.2': 4,
  'EDOA-RA-1.2': 3, 'EDOA-RA-1.3': 1, 'EDOA-RA-2.1': 3, 'EDOA-RA-2.2': 3,
  'EDOA-RA-3.1': 3, 'EDOA-RA-3.2': 3, 'EDOA-RA-3.3': 2, 'EDOA-RA-3.4': 2,
  'EDOA-RA-4.1': 2, 'EDOA-RA-4.2': 2, 'EDOA-RA-4.3': 2,
}

export function practiceSlots(activityCode = '') {
  const total = PRACTICE_EVIDENCE[activityCode] || 0
  return Array.from({ length: total }, (_, index) => ({ id: `p${index + 1}`, number: index + 1, label: `Evidencia práctica ${index + 1}` }))
}

// Formatos que se aceptan como evidencia de práctica: capturas, fotos, PDF y archivos de Office.
export const practiceDelivery = {
  extensions: ['pdf', 'docx', 'xlsx', 'xlsm', 'pptx', 'png', 'jpg', 'jpeg', 'webp', 'heic', 'zip', 'txt'],
  accept: '.pdf,.docx,.xlsx,.xlsm,.pptx,.png,.jpg,.jpeg,.webp,.heic,.zip,.txt,image/*,application/pdf',
  short: 'PDF, Word, Excel, PowerPoint, imagen o ZIP',
}

// Lista ordenada de las evidencias por práctica guardadas en las respuestas de una entrega.
export function practiceEvidenceList(answers) {
  return Object.entries(answers?.practicas || {}).sort(([a], [b]) => a.localeCompare(b, 'es', { numeric: true })).map(([id, item]) => ({ id, ...item }))
}
