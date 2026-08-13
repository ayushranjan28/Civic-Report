# Civic Reporter Shared Types

Shared TypeScript types and utilities for the Civic Reporter application - a Smart India Hackathon project.

## Overview

This package contains common TypeScript types, interfaces, and utilities that are shared across all components of the Civic Reporter system:
- API types and DTOs
- Database entity types
- Request/response interfaces
- Common utility types
- Error handling types

## Installation

```bash
npm install civic-reporter-shared
```

## Usage

```typescript
import { 
  UserDTO, 
  ReportDTO, 
  ReportStatus, 
  ApiResponse,
  CreateReportDTO 
} from 'civic-reporter-shared';

// Use the types in your application
const user: UserDTO = {
  id: '123',
  email: 'user@example.com',
  name: 'John Doe',
  role: 'CITIZEN',
  createdAt: '2024-01-01T00:00:00Z',
  updatedAt: '2024-01-01T00:00:00Z'
};

const report: CreateReportDTO = {
  title: 'Pothole on Main Street',
  description: 'Large pothole causing traffic issues',
  category: 'INFRASTRUCTURE',
  latitude: 40.7128,
  longitude: -74.0060,
  address: '123 Main St, New York, NY'
};
```

## Available Types

### User Types
- `UserRole` - User role enumeration
- `UserDTO` - User data transfer object
- `CreateUserDTO` - User creation request
- `LoginDTO` - Login request
- `AuthResponseDTO` - Authentication response

### Report Types
- `ReportStatus` - Report status enumeration
- `ReportCategory` - Report category enumeration
- `ReportDTO` - Report data transfer object
- `CreateReportDTO` - Report creation request
- `UpdateReportStatusDTO` - Report status update request

### Department Types
- `DepartmentDTO` - Department data transfer object
- `CreateDepartmentDTO` - Department creation request

### Task Assignment Types
- `TaskPriority` - Task priority enumeration
- `TaskAssignmentDTO` - Task assignment data transfer object
- `CreateTaskAssignmentDTO` - Task assignment creation request

### API Response Types
- `ApiResponse<T>` - Generic API response wrapper
- `PaginatedResponse<T>` - Paginated API response
- `ApiError` - API error structure

### Other Types
- `LocationDTO` - Location data
- `NotificationDTO` - Notification data
- `DashboardStatsDTO` - Dashboard statistics
- `Timestamp` - ISO 8601 timestamp type
- `ID` - UUID identifier type

## Development

### Building

```bash
npm run build
```

### Development Mode

```bash
npm run dev
```

### Testing

```bash
npm test
```

## TypeScript Configuration

This package is built with TypeScript and includes:
- Strict type checking
- ES modules support
- Declaration files (.d.ts)
- Source maps for debugging

## Versioning

This package follows semantic versioning (semver):
- **Major**: Breaking changes to types
- **Minor**: New types or non-breaking additions
- **Patch**: Bug fixes and documentation updates

## Contributing

When adding new types:
1. Follow the existing naming conventions
2. Add comprehensive JSDoc comments
3. Include proper TypeScript generics where applicable
4. Update this README with new types
5. Add tests for complex types

## License

MIT License - Smart India Hackathon Team
