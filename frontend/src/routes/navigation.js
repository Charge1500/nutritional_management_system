import { ROLES } from '../data/roles';

// Enlaces del Sidebar por rol
export const NAV_LINKS_BY_ROLE = Object.freeze({
  [ROLES.PACIENTE]: [
    { name: 'Dashboard', path: '/paciente' },
    { name: 'Mis menús', path: '/paciente/menus' },
    { name: 'Registrar consumo', path: '/paciente/consumo' },
    { name: 'Solicitar revaloración', path: '/paciente/revaloracion' },
    { name: 'Mis valoraciones', path: '/paciente/valoraciones' },
  ],
  [ROLES.NUTRICIONISTA]: [
    { name: 'Dashboard', path: '/nutricionista' },
    { name: 'Menús', path: '/nutricionista/menus' },

    { name: 'Alimentos', path: '/nutricionista/alimentos' },
   
    { name: 'Reportes', path: '/reportes' },
    { name: 'Valoraciones', path: '/nutricionista/valoraciones' },
    { name: 'Solicitudes', path: '/nutricionista/solicitudes' },
   { name: 'Asignaciones', path: '/nutricionista/asignaciones' },
   { name: 'Consumos', path: '/nutricionista/consumos' },
  ],
  [ROLES.JEFE]: [
    { name: 'Dashboard', path: '/jefe' },

    //Funciones operativas de nutricionista(que el jefe también ejerce)
    { name: 'Menús', path: '/nutricionista/menus' },
  
  
    { name: 'Alimentos', path: '/nutricionista/alimentos' },
     { name: 'Dietas', path: '/jefe/dietas' },
    { name: 'Grupos', path: '/jefe/grupos' },
 
    { name: 'Valoraciones', path: '/nutricionista/valoraciones' },
    { name: 'Solicitudes', path: '/nutricionista/solicitudes' },
     { name: 'Asignaciones', path: '/nutricionista/asignaciones' },
        { name: 'Consumos', path: '/nutricionista/consumos' },

    //Funciones exclusivas de validación y gestión del Jefe

   
    { name: 'Reportes', path: '/reportes' },
  ],
  [ROLES.ADMIN]: [
    { name: 'Dashboard', path: '/admin' },
    { name: 'Usuarios', path: '/admin/usuarios' },
    { name: 'Activación de cuentas', path: '/admin/usuarios/pendientes' },
    { name: 'Duplicados de alimentos', path: '/admin/alimentos' },
    { name: 'Menús', path: '/nutricionista/menus' },
    { name: 'Dietas', path: '/jefe/dietas' },
    { name: 'Reportes', path: '/reportes' },
    { name: 'Solicitudes', path: '/admin/solicitudes' },
  ],
});