// «Saltar por ahora»: en estos grupos y módulos el alumno puede saltar una actividad que se le dificulta
// y seguir con las demás. El tema y el R.A. NO se dan por terminados hasta que resuelva también las saltadas
// (siguen contando como pendientes en su avance y en el panel docente).
// Para quitarlo, borra la entrada del grupo (o el módulo de la lista).
export const SKIP_ACTIVITIES = {
  // 2026-12-11: Profe pidió dar chance al 310 de saltar las actividades difíciles sin cerrar el tema.
  '310': ['ASIN', 'MSII'],
}

export function canSkipActivities(code = '', group = '') {
  const modules = SKIP_ACTIVITIES[String(group)] || []
  return modules.some(module => String(code).startsWith(`${module}-`))
}
