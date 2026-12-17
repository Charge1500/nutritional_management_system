import { Routes, Route, Navigate } from 'react-router-dom';
import { Login } from '../pages/Login/Login';
import { DashboardLayout } from '../layouts/DashboardLayout';
import { ProtectedRoute } from './ProtectedRoute';
import { ROLES } from '../data/roles';
import { NutritionistHome } from '../pages/Nutritionist/NutritionistHome';
import { DietDetails } from '../pages/Nutritionist/DietDetails';
import { NutritionistFood } from '../pages/Nutritionist/NutritionistFood';
import { FoodDetails } from '../pages/Nutritionist/FoodDetails';
import { FoodForm } from '../pages/Nutritionist/FoodForm';
import { NutritionistMenu } from '../pages/Nutritionist/NutritionistMenu';
import { MenuDetails } from '../pages/Nutritionist/MenuDetails';
import { PatientHome } from '../pages/Patient/PatientHome';
import { ReportsHome } from '../pages/Reports/ReportsHome';
import { ReportMenusByDiet } from '../pages/Reports/ReportMenusByDiet';
import { ReportValidatedMenus } from '../pages/Reports/ReportValidatedMenus';
import { RegistroConsumo } from '../pages/Patient/RegistroConsumo';
import { NutritionGroups } from '../pages/Head/Group/NutritionistGroup';
import { GroupDetails } from '../pages/Head/Group/GroupDetails';
import { GroupForm } from '../pages/Head/Group/GroupForm';
import { Diets } from '../pages/Head/Diets';
import { DietForm } from '../pages/Head/DietForm';
import { NutritionistBossHome } from '../pages/Head/NutritionistBossHome';
import { SolicitarRevalorizacion } from '../pages/Patient/SolicitarRevalorizacion';
import { MisValoraciones } from '../pages/Patient/MisValoraciones';
import { MisMenus } from '../pages/Patient/MisMenus';
import { ReportPerformanceByCaloricLevel } from '../pages/Reports/ReportPerformanceByCaloricLevel';
import { ReportCaloricCorrelation } from '../pages/Reports/ReportCaloricCorrelation';
import { ReportTop10Rejection } from '../pages/Reports/ReportTop10Rejection';
import { ReportRevaluationVsRoom } from '../pages/Reports/ReportRevaluationVsRoom';
import { ReportMostUsedFoods } from '../pages/Reports/ReportMostUsedFoods';
import { ReportDietComparison } from '../pages/Reports/ReportDietComparison';
import { NutritionalInfoForm } from '../pages/Nutritionist/ NutritionalForm';
import { MenusAutomaticForm } from '../pages/Nutritionist/MenusAutomaticForm';
import MenusManualForm from '../pages/Head/MenusManualForm';
import { MenuEdit } from '../pages/Nutritionist/MenuEdit';
import { AdminHome } from '../pages/Admin/AdminHome';
import { AdminUsers } from '../pages/Admin/AdminUsers';
import { AdminUserForm } from '../pages/Admin/AdminUserForm';
import { AdminDuplicateFoods } from '../pages/Admin/AdminDuplicateFoods';
import { AdminPendingAccounts } from '../pages/Admin/AdminPendingAccounts';

/// <summary>
/// Placeholder temporal para rutas aún no implementadas por el equipo.
/// Se reemplaza por la página real cuando algún integrante la termina.
/// </summary>
/// <param name="title">Título visible en la pantalla.</param>
import NutritionistRequests from '../pages/Solicitudes/NutritionistRequests';
import { AdminRequests } from '../pages/Admin/AdminRequests';
import { NutritionistValorations } from '../pages/Valoraciones/NutritionistValorations ';
import NutritionistAssignments from '../pages/Assignment/NutritionistAssignments';
import NutritionistValoracionForm from '../pages/Valoraciones/NutritionistValoracionForm';
import AttendRevaluation from '../pages/Valoraciones/AttendRevaluation ';
import AssignmentDetails from '../pages/Assignment/AssignmentDetails';
import { NutritionistPatientConsumption } from '../pages/Consumos/NutritionistPatientConsumption';


/// <summary>
/// Árbol de rutas de la aplicación con tres niveles de protección:
/// 1) rutas públicas (login, raíz → login);
/// 2) ProtectedRoute sin allowedRoles exige sesión;
/// 3) ProtectedRoute con allowedRoles exige rol específico.
/// El DashboardLayout (navbar + sidebar) envuelve todas las rutas privadas.
/// Cualquier URL desconocida redirige a /login, que a su vez reenvía al
/// dashboard si hay sesión activa.
/// </summary>
export function AppRoutes() {
  return (
    <Routes>
      {/* Rutas públicas */}
      <Route path="/login" element={<Login />} />
      <Route path="/" element={<Navigate to="/login" replace />} />

      {/* 1er nivel: exige sesión. 2do nivel: layout con navbar y sidebar. 3er nivel: exige el rol */}
      <Route element={<ProtectedRoute />}>
        <Route element={<DashboardLayout />}>

          {/*Rutas exclusivas para Pacientes*/}
          <Route element={<ProtectedRoute allowedRoles={[ROLES.PACIENTE]} />}>
            <Route path="/paciente" element={<PatientHome />} />
            <Route path="/paciente/menus" element={<MisMenus />} />
            <Route path="/paciente/consumo" element={<RegistroConsumo />} />
            <Route path="/paciente/revaloracion" element={<SolicitarRevalorizacion />} />
            <Route path="/paciente/valoraciones" element={<MisValoraciones />} />
          </Route>

          {/*Rutas exclusivas para Nutricionistas y Jefe de Nutrición*/}
          <Route element={<ProtectedRoute allowedRoles={[ROLES.NUTRICIONISTA, ROLES.JEFE]} />}>
            <Route path="/nutricionista/grupos/:id" element={<GroupDetails />} />
            <Route path="/nutricionista" element={<NutritionistHome />} />
            <Route path="/nutricionista/alimentos" element={<NutritionistFood />} />
            <Route path="/nutricionista/alimentos/nuevo" element={<FoodForm />} />
            <Route path="/nutricionista/alimentos/:id/editar" element={<FoodForm />} />
            <Route path="/nutricionista/menus/nuevo" element={<MenusAutomaticForm />} />
            <Route
              path="/nutricionista/alimentos/:id/ficha"
              element={<NutritionalInfoForm />}
            />
            <Route path="/nutricionista/menus/:id/editar" element={<MenuEdit />} />
            <Route path="/nutricionista/valoraciones" element={<NutritionistValorations />} />
            <Route path="/nutricionista/valoraciones/nuevo" element={<NutritionistValoracionForm />} />
            <Route path="/nutricionista/solicitudes" element={<NutritionistRequests />} />
            <Route
              path="/nutricionista/solicitudes/:idSolicitud/atender"
              element={<AttendRevaluation />}
            />
            <Route path="/nutricionista/alimentos/:id" element={<FoodDetails />} />
            <Route path="/nutricionista/asignaciones" element={<NutritionistAssignments />} />
            <Route path="/nutricionista/asignaciones/:id" element={<AssignmentDetails/>}/>
               
               <Route path="/nutricionista/consumos" element={<NutritionistPatientConsumption/>}/>
          </Route>



          {/* Rutas exclusivas para Jefe de Nutrición */}
          <Route element={<ProtectedRoute allowedRoles={[ROLES.JEFE]} />}>
            <Route path="/jefe" element={<NutritionistBossHome />} />

            {/* Creación manual de menús */}
            <Route path="/jefe/menus/nuevo/manual" element={<MenusManualForm />} />
            <Route
              path="/jefe/menus"
              element={<Navigate to="/nutricionista/menus" replace />}
            />

            <Route path="/jefe/dietas/nueva" element={<DietForm />} />

            <Route path="/jefe/grupos" element={<NutritionGroups />} />
            <Route path="/jefe/grupos/nuevo" element={<GroupForm />} />
          </Route>

          {/* Catálogos de consulta para administración; las acciones de edición
              permanecen limitadas por rol en sus pantallas y en la API. */}
          <Route element={<ProtectedRoute allowedRoles={[ROLES.NUTRICIONISTA, ROLES.JEFE, ROLES.ADMIN]} />}>
            <Route path="/nutricionista/menus" element={<NutritionistMenu />} />
            <Route path="/nutricionista/menus/:id" element={<MenuDetails />} />
            <Route path="/nutricionista/dietas/:id" element={<DietDetails />} />
            <Route path="/jefe/dietas" element={<Diets />} />
          </Route>

          {/*Rutas exclusivas para Admin*/}
          <Route element={<ProtectedRoute allowedRoles={[ROLES.ADMIN]} />}>
            <Route path="/admin" element={<AdminHome />} />
            <Route path="/admin/usuarios" element={<AdminUsers />} />
            <Route path="/admin/usuarios/nuevo" element={<AdminUserForm />} />
            <Route path="/admin/usuarios/:id/editar" element={<AdminUserForm />} />
            <Route path="/admin/usuarios/pendientes" element={<AdminPendingAccounts />} />
            <Route path="/admin/alimentos" element={<AdminDuplicateFoods />} />
            <Route path="/admin/solicitudes" element={<AdminRequests />} />
          </Route>

          {/* Ruta compartida por varios roles */}
          <Route element={<ProtectedRoute allowedRoles={[ROLES.NUTRICIONISTA, ROLES.JEFE, ROLES.ADMIN]} />}>
            <Route path="/reportes" element={<ReportsHome />} />
            <Route path="/reportes/menus-por-dieta" element={<ReportMenusByDiet />} />
            <Route path="/reportes/menus-validados" element={<ReportValidatedMenus />} />
            <Route path="/reportes/desempeno-calorico" element={<ReportPerformanceByCaloricLevel />} />
            <Route path="/reportes/correlacion-calorica" element={<ReportCaloricCorrelation />} />
            <Route path="/reportes/top-rechazo" element={<ReportTop10Rejection />} />
            <Route path="/reportes/revalorizacion-vs-sala" element={<ReportRevaluationVsRoom />} />
            <Route path="/reportes/alimentos-mas-utilizados" element={<ReportMostUsedFoods />} />
            <Route path="/reportes/comparacion-dietas" element={<ReportDietComparison />} />
          </Route>

        </Route>
      </Route>

      {/* Cualquier URL desconocida vuelve al login (que reenvía al dashboard si hay sesión) */}
      <Route path="*" element={<Navigate to="/login" replace />} />
    </Routes>
  );
}
export default AppRoutes;