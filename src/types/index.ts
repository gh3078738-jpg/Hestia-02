/**
 * Shared API types.
 *
 * The backend always returns stable English codes. Portuguese labels live in
 * `src/lib/format.ts`, which keeps the contract between the two layers clear.
 */

export type Role = 'SUPER_ADMIN' | 'ADMIN' | 'PORTER' | 'RESIDENT';
export type UserStatus = 'ACTIVE' | 'INACTIVE';
export type UnitStatus = 'ACTIVE' | 'INACTIVE';
export type Occupancy = 'OCCUPIED' | 'AVAILABLE' | 'INACTIVE';
export type ResidentRelation = 'OWNER' | 'TENANT' | 'DEPENDENT';
export type ReservationStatus = 'CONFIRMED' | 'PENDING' | 'CANCELLED';
export type VisitorStatus = 'IN_PROGRESS' | 'CLOSED';
export type VisitorKind = 'VISITOR' | 'SERVICE_PROVIDER';
export type PackageStatus = 'WAITING' | 'PICKED_UP';
export type MaintenanceStatus = 'OPEN' | 'IN_PROGRESS' | 'DONE';
export type NoticeStatus = 'DRAFT' | 'PUBLISHED';
export type NotificationAudience = 'ALL' | 'RESIDENTS' | 'PORTERS' | 'ADMINS' | 'USER';

export interface Page<T> {
  items: T[];
  total: number;
  page: number;
  page_size: number;
}

export interface MessageResponse {
  message: string;
}

export interface ResidentUnitSummary {
  id: string;
  number: string;
  block_name: string;
  relation: string;
  is_primary: boolean;
}

export interface SessionUser {
  id: string;
  name: string;
  email: string;
  role: Role;
  status: UserStatus;
  must_change_password: boolean;
  units: ResidentUnitSummary[];
}

export interface LoginResponse {
  user: SessionUser;
  csrf_token: string;
}

export interface CsrfResponse {
  csrf_token: string;
}

export interface UserOut {
  id: string;
  name: string;
  email: string;
  role: Role;
  status: UserStatus;
  created_at: string;
  last_login_at: string | null;
}

export interface Resident {
  id: string;
  user_id: string;
  name: string;
  email: string;
  cpf: string | null;
  phone: string | null;
  status: UserStatus;
  units: ResidentUnitSummary[];
  created_at: string;
}

export interface ResidentUnit {
  id: string;
  unit_id: string;
  unit_number: string;
  block_name: string;
  relation: string;
  is_primary: boolean;
  moved_in_at: string;
  moved_out_at: string | null;
}

export interface Employee {
  id: string;
  user_id: string | null;
  name: string;
  email: string | null;
  position: string | null;
  phone: string | null;
  status: UserStatus;
  created_at: string;
}

export interface Block {
  id: string;
  name: string;
  address: string | null;
  description: string | null;
  status: UnitStatus;
  units_count: number;
  created_at: string;
}

export interface Unit {
  id: string;
  number: string;
  block_id: string;
  block_name: string;
  status: UnitStatus;
  residents_count: number;
  occupancy: Occupancy;
  created_at: string;
}

export interface Space {
  id: string;
  name: string;
  description: string | null;
  capacity: number | null;
  location: string | null;
  status: UnitStatus;
  created_at: string;
}

export interface Reservation {
  id: string;
  space_id: string;
  space_name: string;
  unit_id: string;
  unit_label: string;
  resident_user_id: string;
  resident_name: string;
  date: string;
  start: string;
  end: string;
  status: ReservationStatus;
  notes: string | null;
  created_at: string;
}

export interface Visitor {
  id: string;
  name: string;
  kind: VisitorKind;
  unit_id: string | null;
  unit_label: string | null;
  entry_at: string;
  exit_at: string | null;
  status: VisitorStatus;
}

export interface Package {
  id: string;
  description: string;
  unit_id: string;
  unit_label: string;
  recipient: string | null;
  received_at: string;
  picked_up_at: string | null;
  status: PackageStatus;
}

export interface Maintenance {
  id: string;
  title: string;
  description: string;
  unit_id: string | null;
  unit_label: string | null;
  unit_block_id: string | null;
  location: string | null;
  status: MaintenanceStatus;
  opened_at: string;
  closed_at: string | null;
}

export interface Vehicle {
  id: string;
  plate: string;
  brand: string | null;
  model: string | null;
  color: string | null;
  unit_id: string;
  unit_label: string;
  created_at: string;
}

export interface Notice {
  id: string;
  title: string;
  body: string;
  category: string;
  status: NoticeStatus;
  published_at: string | null;
  author_id: string;
  author_name: string;
  created_at: string;
}

export interface NotificationItem {
  id: string;
  title: string;
  body: string;
  audience: NotificationAudience;
  recipient_id: string | null;
  created_by_name: string;
  created_at: string;
  read_at: string | null;
  dismissed_at: string | null;
}

export interface Dashboard {
  role: Role;
  generated_at: string;
  metrics: Record<string, number>;
  upcoming_reservations: Reservation[];
  open_maintenance: Maintenance[];
  waiting_packages: Package[];
  recent_notices: Notice[];
  unread_notifications: number;
}

export interface AuditLog {
  id: string;
  actor_id: string | null;
  actor_name: string | null;
  action: string;
  entity: string;
  entity_id: string | null;
  details: Record<string, unknown> | null;
  ip_address: string | null;
  created_at: string;
}

/** Error envelope returned by FastAPI for every failure. */
export interface ApiErrorBody {
  error: {
    code: string;
    message: string;
    fields?: string[];
  };
}
