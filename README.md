# Civic Reporter - Multi-Repository System

A comprehensive civic reporting system built for the Smart India Hackathon, structured as a multi-repository system for better maintainability and scalability.

## 🏗️ Repository Structure

This project is organized into four separate repositories, each serving a specific purpose:

### 📁 [civic-reporter-api](./civic-reporter-api/)
**Backend API Service**
- **Technology**: Node.js, Express.js, TypeScript, PostgreSQL, Prisma
- **Purpose**: RESTful API for data management, authentication, and business logic
- **Port**: 4000
- **Features**: User management, report CRUD, department management, task assignments, real-time notifications

### 📁 [civic-reporter-admin](./civic-reporter-admin/)
**Admin Dashboard**
- **Technology**: Next.js 15, React 19, TypeScript, Tailwind CSS
- **Purpose**: Administrative interface for managing reports and users
- **Port**: 3000
- **Features**: Dashboard analytics, report management, user administration, task assignment interface

### 📁 [civic-reporter-mobile](./civic-reporter-mobile/)
**Mobile Application**
- **Technology**: React Native, Expo, TypeScript, Firebase
- **Purpose**: Mobile app for citizens to submit and track reports
- **Features**: Report submission, photo/video capture, GPS location, push notifications

### 📁 [civic-reporter-shared](./civic-reporter-shared/)
**Shared Types and Utilities**
- **Technology**: TypeScript
- **Purpose**: Common types, interfaces, and utilities shared across all repositories
- **Features**: Type definitions, DTOs, API response types, utility types

## 🚀 Quick Start

### Prerequisites
- Node.js 18+
- PostgreSQL database
- npm or yarn
- Expo CLI (for mobile development)

### 1. Clone All Repositories
```bash
git clone <api-repo-url> civic-reporter-api
git clone <admin-repo-url> civic-reporter-admin
git clone <mobile-repo-url> civic-reporter-mobile
git clone <shared-repo-url> civic-reporter-shared
```

### 2. Set Up Shared Types
```bash
cd civic-reporter-shared
npm install
npm run build
```

### 3. Set Up API
```bash
cd civic-reporter-api
npm install
cp .env.example .env
# Configure your .env file with database URL, JWT secret, and Nebius AI API keys
npx prisma migrate dev
npx prisma generate
npm run dev
```

### 4. Set Up Admin Dashboard
```bash
cd civic-reporter-admin
npm install
# Create .env.local with API URL
npm run dev
```

### 5. Set Up Mobile App
```bash
cd civic-reporter-mobile
npm install
# Configure Firebase and API settings
npm start
```

## 🔧 Development Workflow

### Individual Repository Development
Each repository can be developed independently:
- **API**: Focus on backend logic, database operations, and API endpoints
- **Admin**: Focus on UI/UX, dashboard features, and admin functionality
- **Mobile**: Focus on mobile-specific features and user experience
- **Shared**: Focus on type definitions and common utilities

### Cross-Repository Updates
When updating shared types:
1. Make changes in `civic-reporter-shared`
2. Build the shared package: `npm run build`
3. Update other repositories to use the new types
4. Test integration across all components

## 📊 System Architecture

```
┌─────────────────┐    ┌─────────────────┐    ┌─────────────────┐
│   Mobile App    │    │  Admin Dashboard│    │   External      │
│  (React Native) │    │    (Next.js)    │    │   Services      │
└─────────┬───────┘    └─────────┬───────┘    └─────────┬───────┘
          │                      │                      │
          │                      │                      │
          └──────────────────────┼──────────────────────┘
                                 │
                    ┌─────────────┴─────────────┐
                    │      API Service          │
                    │    (Node.js/Express)      │
                    └─────────────┬─────────────┘
                                 │
                    ┌─────────────┴─────────────┐
                    │     Database              │
                    │    (PostgreSQL)           │
                    └───────────────────────────┘
```

## 🔗 API Integration

### API Endpoints
- **Authentication**: `/auth/register`, `/auth/login`, `/auth/logout`
- **Reports**: `/reports` (GET, POST), `/reports/:id` (GET, PATCH)
- **Departments**: `/departments` (GET, POST)
- **Assignments**: `/assignments` (GET, POST)

### Real-time Communication
- WebSocket connections for real-time updates
- Push notifications for mobile app
- Live dashboard updates

## 🛠️ Technology Stack

### Backend
- **Runtime**: Node.js with TypeScript
- **Framework**: Express.js
- **Database**: PostgreSQL with Prisma ORM
- **Authentication**: JWT tokens
- **Real-time**: Socket.IO
- **File Upload**: Multer
- **AI/ML**: Nebius AI (Classification, Vision, Priority Engine), Geo-clustering & Predictions

### Frontend (Admin)
- **Framework**: Next.js 15 with App Router
- **UI Library**: React 19
- **Styling**: Tailwind CSS
- **Data Fetching**: SWR
- **Language**: TypeScript

### Mobile
- **Framework**: React Native with Expo
- **Language**: TypeScript/JavaScript
- **Maps**: React Native Maps
- **Camera**: Expo Image Picker
- **Notifications**: Expo Notifications
- **Backend**: Firebase + Custom API

### Shared
- **Language**: TypeScript
- **Build Tool**: TypeScript Compiler
- **Package Manager**: npm

## 📝 Development Guidelines

### Code Organization
- Each repository follows its own structure and conventions
- Shared types are maintained in the shared repository
- API contracts are defined in shared types
- Each repository has its own testing and build processes

### Version Control
- Each repository has its own Git history
- Use semantic versioning for releases
- Tag releases appropriately
- Maintain changelogs for each repository

### Testing
- Each repository has its own test suite
- API tests focus on endpoint functionality
- Frontend tests focus on component behavior
- Mobile tests focus on user interactions
- Integration tests verify cross-repository communication

## 🚀 Deployment

### Production Deployment
Each repository can be deployed independently:

1. **API**: Deploy to cloud services (AWS, GCP, Azure) or VPS
2. **Admin**: Deploy to Vercel, Netlify, or similar platforms
3. **Mobile**: Build and deploy to app stores
4. **Shared**: Publish to npm registry

### Environment Configuration
- Each repository has its own environment configuration
- Use environment variables for sensitive data
- Maintain separate configurations for development, staging, and production

## 🤝 Contributing

1. Fork the relevant repository
2. Create a feature branch
3. Make your changes
4. Add tests if applicable
5. Submit a pull request

## 📄 License

MIT License - Smart India Hackathon Team

## 🆘 Support

For issues and questions:
- Check individual repository READMEs for specific guidance
- Create issues in the relevant repository
- Contact the development team

---

**Note**: This multi-repository structure provides better separation of concerns, independent deployment capabilities, and easier maintenance compared to a monolithic approach. Each repository can be developed, tested, and deployed independently while maintaining integration through well-defined APIs and shared types.