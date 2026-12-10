import { Route, Routes } from 'react-router-dom';

import { RedirectIfAuthenticated, RequireAuth, RequireRole, RequireStaff } from '@/app/guards';
import { AppShell } from '@/components/layout/app-shell';
import { AdminsPage } from '@/features/admins/admins-page';
import { AuditPage } from '@/features/audit/audit-page';
import { AccountPage } from '@/features/auth/account-page';
import { LoginPage } from '@/features/auth/login-page';
import { DashboardPage } from '@/features/dashboard/dashboard-page';
import { EmployeesPage } from '@/features/employees/employees-page';
import { NotFoundPage } from '@/features/errors/not-found-page';
import { MaintenancePage } from '@/features/maintenance/maintenance-page';
import { NoticesPage } from '@/features/notices/notices-page';
import { NotificationsPage } from '@/features/notifications/notifications-page';
import { PackagesPage } from '@/features/packages/packages-page';
import { ReservationsPage } from '@/features/reservations/reservations-page';
import { ResidentsPage } from '@/features/residents/residents-page';
import { BlocksPage } from '@/features/structure/blocks-page';
import { SpacesPage } from '@/features/structure/spaces-page';
import { UnitsPage } from '@/features/structure/units-page';
import { VehiclesPage } from '@/features/vehicles/vehicles-page';
import { VisitorsPage } from '@/features/visitors/visitors-page';

/**
 * Application routes.
 *
 * The `AppShell` is a layout route: `RequireAuth` protects it once, and every
 * child renders inside the shared sidebar/top bar. Role guards are repeated at
 * the route level for clarity, but the API enforces the same permissions.
 */
export function App() {
  return (
    <Routes>
      <Route
        path="/login"
        element={
          <RedirectIfAuthenticated>
            <LoginPage />
          </RedirectIfAuthenticated>
        }
      />

      <Route
        element={
          <RequireAuth>
            <AppShell />
          </RequireAuth>
        }
      >
        <Route index element={<DashboardPage />} />

        <Route
          path="moradores"
          element={
            <RequireRole roles={['SUPER_ADMIN', 'ADMIN']}>
              <ResidentsPage />
            </RequireRole>
          }
        />
        <Route
          path="funcionarios"
          element={
            <RequireStaff>
              <EmployeesPage />
            </RequireStaff>
          }
        />
        <Route
          path="estrutura/blocos"
          element={
            <RequireStaff>
              <BlocksPage />
            </RequireStaff>
          }
        />
        <Route
          path="estrutura/unidades"
          element={
            <RequireStaff>
              <UnitsPage />
            </RequireStaff>
          }
        />
        <Route path="estrutura/espacos" element={<SpacesPage />} />

        <Route path="reservas" element={<ReservationsPage />} />
        <Route
          path="visitantes"
          element={
            <RequireStaff>
              <VisitorsPage />
            </RequireStaff>
          }
        />
        <Route path="encomendas" element={<PackagesPage />} />
        <Route
          path="manutencao"
          element={
            <RequireStaff>
              <MaintenancePage />
            </RequireStaff>
          }
        />
        <Route path="veiculos" element={<VehiclesPage />} />

        <Route path="avisos" element={<NoticesPage />} />
        <Route path="notificacoes" element={<NotificationsPage />} />

        <Route
          path="administradores"
          element={
            <RequireRole roles={['SUPER_ADMIN']}>
              <AdminsPage />
            </RequireRole>
          }
        />
        <Route
          path="auditoria"
          element={
            <RequireRole roles={['SUPER_ADMIN']}>
              <AuditPage />
            </RequireRole>
          }
        />

        <Route path="conta" element={<AccountPage />} />
        <Route path="*" element={<NotFoundPage />} />
      </Route>
    </Routes>
  );
}
