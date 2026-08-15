# Civic Reporter API

Backend API service for the Civic Reporter application - a Smart India Hackathon project.

## Overview

This is the backend API service that handles:
- User authentication and authorization
- Report management and CRUD operations
- Department management
- Task assignments
- File uploads and media handling
- Real-time notifications via Socket.IO

## Tech Stack

- **Runtime**: Node.js with TypeScript
- **Framework**: Express.js
- **Database**: PostgreSQL with Prisma ORM
- **Authentication**: JWT tokens
- **File Uploads**: Multer
- **Real-time**: Socket.IO
- **Validation**: Express Validator

## Prerequisites

- Node.js 18+ 
- PostgreSQL database
- npm or yarn

## Installation

1. Clone the repository:
```bash
git clone <repository-url>
cd civic-reporter-api
```

2. Install dependencies:
```bash
npm install
```

3. Set up environment variables:
```bash
cp .env.example .env
```

4. Configure your `.env` file with:
   - `DATABASE_URL`: PostgreSQL connection string
   - `JWT_SECRET`: Secret key for JWT tokens
   - Other required environment variables

5. Set up the database:
```bash
npx prisma migrate dev
npx prisma generate
```

6. Seed demo data (optional):
```bash
npm run seed:demo
npm run seed:admin
```

## Development

Start the development server:
```bash
npm run dev
```

The API will be available at `http://localhost:4000`

## API Endpoints

### Authentication
- `POST /auth/register` - User registration
- `POST /auth/login` - User login
- `POST /auth/logout` - User logout

### Reports
- `GET /reports` - Get all reports
- `POST /reports` - Create new report
- `GET /reports/:id` - Get specific report
- `PATCH /reports/:id/status` - Update report status

### Departments
- `GET /departments` - Get all departments
- `POST /departments` - Create new department

### Assignments
- `POST /assignments` - Create task assignment
- `GET /assignments` - Get assignments

## Database Schema

The API uses Prisma ORM with the following main models:
- User (id, email, passwordHash, name, role)
- Department (id, name, categories)
- Report (id, citizenId, title, description, category, status, lat/lng, mediaUrl)
- TaskAssignment (id, reportId, departmentId, assigneeId, priority, notes)

## Building for Production

```bash
npm run build
npm start
```

## Testing

```bash
npm test
```

## License

MIT License - Smart India Hackathon Team
