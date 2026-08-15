# Civic Reporter Mobile App

Mobile application for the Civic Reporter system - a Smart India Hackathon project.

## Overview

This is the mobile application built with React Native and Expo that provides:
- Citizen report submission interface
- Photo and video capture for reports
- GPS location tracking
- Real-time notifications
- Report status tracking
- User authentication

## Tech Stack

- **Framework**: React Native with Expo
- **Language**: JavaScript/TypeScript
- **Navigation**: Expo Router (if implemented)
- **State Management**: React Hooks/Context
- **Maps**: React Native Maps
- **Camera**: Expo Image Picker
- **Location**: Expo Location
- **Notifications**: Expo Notifications
- **Backend Integration**: Firebase + Custom API

## Prerequisites

- Node.js 18+
- npm or yarn
- Expo CLI (`npm install -g @expo/cli`)
- Android Studio (for Android development)
- Xcode (for iOS development, macOS only)
- Civic Reporter API running (see civic-reporter-api repository)

## Installation

1. Clone the repository:
```bash
git clone <repository-url>
cd civic-reporter-mobile
```

2. Install dependencies:
```bash
npm install
```

3. Set up environment variables:
Create a `.env` file with:
```
EXPO_PUBLIC_API_URL=http://localhost:4000
EXPO_PUBLIC_FIREBASE_API_KEY=your_firebase_api_key
EXPO_PUBLIC_FIREBASE_AUTH_DOMAIN=your_firebase_auth_domain
EXPO_PUBLIC_FIREBASE_PROJECT_ID=your_firebase_project_id
```

4. Start the development server:
```bash
npm start
```

## Development

### Available Scripts

- `npm start` - Start Expo development server
- `npm run android` - Run on Android device/emulator
- `npm run ios` - Run on iOS device/simulator
- `npm run web` - Run in web browser
- `npm run build:android` - Build Android APK
- `npm run build:ios` - Build iOS app
- `npm test` - Run tests

### Project Structure

```
civic-reporter-mobile/
├── App.js                 # Main app component
├── api.js                 # API integration
├── firebase.js            # Firebase configuration
├── app.json              # Expo configuration
├── android/              # Android-specific files
│   └── app/              # Android app source
└── google-services.json  # Firebase Android config
```

## Features

### Core Functionality
- **Report Submission**: Create new civic reports with photos/videos
- **Location Services**: Automatic GPS location capture
- **Media Capture**: Camera integration for photos and videos
- **User Authentication**: Login/signup with Firebase
- **Push Notifications**: Real-time updates on report status
- **Report History**: View submitted reports and their status

### Technical Features
- Cross-platform (iOS and Android)
- Offline capability for draft reports
- Real-time synchronization
- Secure authentication
- Optimized for mobile performance

## API Integration

The mobile app communicates with:
- **Civic Reporter API**: For report CRUD operations
- **Firebase**: For authentication and push notifications
- **Device APIs**: Camera, location, notifications

## Building for Production

### Android
```bash
npm run build:android
```

### iOS
```bash
npm run build:ios
```

## Testing

```bash
npm test
```

## Deployment

### Android
1. Build the APK using `npm run build:android`
2. Upload to Google Play Store or distribute directly

### iOS
1. Build the app using `npm run build:ios`
2. Upload to App Store Connect

## Configuration

### Firebase Setup
1. Create a Firebase project
2. Enable Authentication and Cloud Messaging
3. Download `google-services.json` for Android
4. Configure iOS settings in Firebase console

### API Configuration
Update the API URL in your environment variables to point to your deployed API server.

## License

MIT License - Smart India Hackathon Team
