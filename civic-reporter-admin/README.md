# Civic Reporter Admin Dashboard

Admin dashboard for the Civic Reporter application - a Smart India Hackathon project.

## Overview

This is the admin dashboard built with Next.js that provides:
- Administrative interface for managing reports
- Department management
- User management
- Task assignment interface
- Real-time dashboard with analytics
- Report status tracking and updates

## Tech Stack

- **Framework**: Next.js 15 with App Router
- **Language**: TypeScript
- **Styling**: Tailwind CSS
- **Data Fetching**: SWR
- **UI Components**: Custom components with Tailwind

## Prerequisites

- Node.js 18+
- npm or yarn
- Civic Reporter API running (see civic-reporter-api repository)

## Installation

1. Clone the repository:
```bash
git clone <repository-url>
cd civic-reporter-admin
```

2. Install dependencies:
```bash
npm install
```

3. Set up environment variables:
Create a `.env.local` file with:
```
NEXT_PUBLIC_API_URL=http://localhost:4000
```

4. Start the development server:
```bash
npm run dev
```

The admin dashboard will be available at `http://localhost:3000`

## Features

### Dashboard Pages
- **Admin Dashboard**: Overview of all reports and statistics
- **Citizen Dashboard**: Citizen-specific report management
- **Department Dashboard**: Department-specific task management
- **Report Management**: Detailed report viewing and status updates
- **User Authentication**: Login and signup functionality

### Key Functionality
- Real-time report monitoring
- Report status updates
- Task assignment to departments
- User role management
- Analytics and reporting
- Responsive design for all screen sizes

## Development

### Available Scripts

- `npm run dev` - Start development server
- `npm run build` - Build for production
- `npm run start` - Start production server
- `npm run lint` - Run ESLint
- `npm test` - Run tests

### Project Structure

```
civic-reporter-admin/
├── app/                    # Next.js App Router pages
│   ├── admin-dashboard/    # Admin dashboard page
│   ├── citizen-dashboard/  # Citizen dashboard page
│   ├── department-dashboard/ # Department dashboard page
│   ├── login/             # Authentication pages
│   ├── signup/
│   └── report/            # Report management
├── types/                 # TypeScript type definitions
├── globals.css           # Global styles
└── layout.tsx           # Root layout component
```

## API Integration

The admin dashboard communicates with the Civic Reporter API for:
- User authentication
- Report CRUD operations
- Department management
- Task assignments
- Real-time updates via WebSocket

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
