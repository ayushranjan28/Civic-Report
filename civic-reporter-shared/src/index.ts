// User Types
export type UserRole = 'CITIZEN' | 'STAFF' | 'ADMIN';

export interface UserDTO {
  id: string;
  email: string;
  name: string;
  role: UserRole;
  createdAt: string;
  updatedAt: string;
}

export interface CreateUserDTO {
  email: string;
  password: string;
  name: string;
  role: UserRole;
}

export interface LoginDTO {
  email: string;
  password: string;
}

export interface AuthResponseDTO {
  user: UserDTO;
  token: string;
}

// Report Types
export type ReportStatus = 'SUBMITTED' | 'ACKNOWLEDGED' | 'IN_PROGRESS' | 'RESOLVED' | 'REJECTED';

export type ReportCategory = 
  | 'INFRASTRUCTURE' 
  | 'SANITATION' 
  | 'TRAFFIC' 
  | 'ENVIRONMENT' 
  | 'SAFETY' 
  | 'UTILITIES' 
  | 'OTHER';

export interface ReportDTO {
  id: string;
  citizenId: string;
  title: string;
  description: string;
  category: ReportCategory;
  status: ReportStatus;
  latitude: number;
  longitude: number;
  address?: string;
  mediaUrl?: string;
  mediaType?: 'IMAGE' | 'VIDEO';
  createdAt: string;
  updatedAt: string;
}

export interface CreateReportDTO {
  title: string;
  description: string;
  category: ReportCategory;
  latitude: number;
  longitude: number;
  address?: string;
  mediaFile?: File;
}

export interface UpdateReportStatusDTO {
  status: ReportStatus;
  notes?: string;
}

// Department Types
export interface DepartmentDTO {
  id: string;
  name: string;
  categories: ReportCategory[];
  description?: string;
  contactEmail?: string;
  contactPhone?: string;
  createdAt: string;
  updatedAt: string;
}

export interface CreateDepartmentDTO {
  name: string;
  categories: ReportCategory[];
  description?: string;
  contactEmail?: string;
  contactPhone?: string;
}

// Task Assignment Types
export type TaskPriority = 'LOW' | 'MEDIUM' | 'HIGH' | 'URGENT';

export interface TaskAssignmentDTO {
  id: string;
  reportId: string;
  departmentId: string;
  assigneeId?: string;
  priority: TaskPriority;
  notes?: string;
  status: 'PENDING' | 'IN_PROGRESS' | 'COMPLETED' | 'CANCELLED';
  createdAt: string;
  updatedAt: string;
}

export interface CreateTaskAssignmentDTO {
  reportId: string;
  departmentId: string;
  assigneeId?: string;
  priority: TaskPriority;
  notes?: string;
}

// API Response Types
export interface ApiResponse<T> {
  success: boolean;
  data?: T;
  message?: string;
  error?: string;
}

export interface PaginatedResponse<T> {
  data: T[];
  pagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
}

// Location Types
export interface LocationDTO {
  latitude: number;
  longitude: number;
  address?: string;
  city?: string;
  state?: string;
  country?: string;
}

// Notification Types
export interface NotificationDTO {
  id: string;
  userId: string;
  title: string;
  message: string;
  type: 'REPORT_UPDATE' | 'TASK_ASSIGNED' | 'SYSTEM' | 'GENERAL';
  isRead: boolean;
  createdAt: string;
}

// Statistics Types
export interface DashboardStatsDTO {
  totalReports: number;
  pendingReports: number;
  resolvedReports: number;
  reportsByCategory: Record<ReportCategory, number>;
  reportsByStatus: Record<ReportStatus, number>;
  recentReports: ReportDTO[];
}

// Error Types
export interface ApiError {
  code: string;
  message: string;
  details?: Record<string, any>;
}

// Utility Types
export type Timestamp = string; // ISO 8601 format
export type ID = string; // UUID format


