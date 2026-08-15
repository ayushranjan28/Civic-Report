# Civic Reporter

A comprehensive, AI-powered civic reporting system built for the Smart India Hackathon. It empowers citizens to report civic issues seamlessly while providing municipal authorities with deep geospatial intelligence and AI-driven insights to prioritize and resolve problems efficiently.

## 🏗️ Architecture & Structure

This project is organized as a **Monorepo** containing four specialized applications, ensuring tight integration and easy local development:

### 📁 [civic-reporter-api](./civic-reporter-api/)
**Backend API & AI Engine**
- **Technology**: Node.js, Express.js, TypeScript, PostgreSQL, Prisma
- **AI/ML**: Nebius AI for issue classification, Vision models for evidence analysis, and priority prediction engines.
- **Geospatial**: Clustering algorithms, heatmap generation, and hotspot detection.
- **Port**: 4000

### 📁 [civic-reporter-admin](./civic-reporter-admin/)
**Admin & Department Dashboard**
- **Technology**: Next.js 15, React 19, TypeScript, Tailwind CSS
- **Features**: Real-time incident map, AI analysis panel, dynamic priority sorting, and staff assignment interface.
- **Port**: 3000

### 📁 [civic-reporter-mobile](./civic-reporter-mobile/)
**Citizen Mobile Application**
- **Technology**: React Native, Expo, TypeScript, Firebase
- **Features**: Easy report submission, photo/video evidence capture, precise GPS location, push notifications.

### 📁 [civic-reporter-shared](./civic-reporter-shared/)
**Shared Types and Utilities**
- **Technology**: TypeScript
- **Purpose**: Single source of truth for interfaces, DTOs, API contracts, and utility types used across the monorepo.

## ✨ Key Features

1. **AI-Powered Analysis**: Automatic categorization of reports using NLP, and vision models to analyze uploaded image evidence.
2. **Smart Priority Engine**: Dynamically calculates issue severity based on AI analysis, past records, and critical infrastructure proximity.
3. **Geospatial Intelligence**: Detects incident hotspots in real-time, helping authorities deploy resources effectively.
4. **End-to-End Tracking**: Citizens can track their report's progress from submission to resolution with real-time push notifications.
5. **Real-time Dashboards**: WebSockets power live dashboard updates for administrators and department heads.

## 🚀 Quick Start

### Prerequisites
- Node.js 18+
- PostgreSQL database
- npm or yarn
- Expo CLI (for mobile development)

### 1. Clone the Repository
```bash
git clone https://github.com/ayushranjan28/Civic-report.git
cd Civic-report
```

### 2. Set Up Shared Types
```bash
cd civic-reporter-shared
npm install
npm run build
cd ..
```

### 3. Set Up the Backend API
```bash
cd civic-reporter-api
npm install
cp .env.example .env
# Configure your .env file with database URL, JWT secret, and Nebius AI API keys
npx prisma migrate dev
npx prisma generate
npm run dev
```
*(Leave this terminal running on port 4000)*

### 4. Set Up the Admin Dashboard
```bash
cd ../civic-reporter-admin
npm install
# Ensure .env.local points to http://localhost:4000
npm run dev
```
*(Access the dashboard at http://localhost:3000)*

### 5. Set Up the Mobile App
```bash
cd ../civic-reporter-mobile
npm install
# Start the Expo development server
npm start
```

## 🛠️ Technology Stack

- **Backend**: Node.js, Express.js, PostgreSQL, Prisma, Socket.IO
- **Frontend (Admin)**: Next.js 15, React 19, Tailwind CSS, Leaflet Maps
- **Mobile**: React Native, Expo, React Navigation, Firebase
- **AI/ML Integration**: Nebius AI API (Classification & Vision), Custom Prediction Models
- **Infrastructure**: Multer (file uploads), JWT (auth)

## 📝 Development Guidelines

- **Shared Contracts**: Always update `civic-reporter-shared` when changing API request/response structures. Run `npm run build` in the shared directory before starting the API or Admin apps.
- **Environment Variables**: Never commit real API keys or database credentials. Use `.env.example` to document required keys.
- **Testing**: Each service contains its own test suite. Run end-to-end tests in `civic-reporter-api` using the e2e test runners provided in the source.

## 🤝 Contributing

1. Create a feature branch (`git checkout -b feature/amazing-feature`)
2. Make your changes and ensure tests pass
3. Commit your changes (`git commit -m 'feat: Add amazing feature'`)
4. Push to the branch (`git push origin feature/amazing-feature`)
5. Open a Pull Request

## 📄 License
MIT License - Smart India Hackathon Team