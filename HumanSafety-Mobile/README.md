
# 🛡️ HumanSafety Mobile

**Personal Safety & Emergency Response Application for Android and iOS**

HumanSafety Mobile is a cross-platform mobile application built using React Native, Expo, and TypeScript. It provides emergency SOS, family safety, location sharing, trusted contacts, and organization-based emergency management.

## 🚀 Tech Stack

- React Native 0.88
- Expo SDK 58
- React 19.3
- TypeScript 6
- Expo Router
- Expo SecureStore
- Existing HumanSafety Next.js Backend
- REST API (`/api/v1`)

## 👥 User Experiences

### 👨‍👩‍👧 Individual / Family

- 🆘 Hold-to-send Emergency SOS
- 📍 Foreground location sharing
- 👥 Trusted contacts and email invitations
- 🛡️ Protection mode
- 📳 Volume-button and shake SOS
- 🚨 Optional crash and fall detection
- 👤 Profile and photo management
- 🔔 Incoming emergency alerts

### 🏢 Organization Staff

- Organization workspace selection
- Server-verified memberships
- Organization dashboard
- Incoming emergency alerts
- Authorized emergency management
- Backend-controlled access permissions

## 🔐 Security & Privacy

- Single phone and password authentication.
- Access tokens stored in memory only.
- Rotating refresh tokens stored using Expo SecureStore.
- Single-flight token refresh.
- Backend-controlled authorization.
- Idempotency keys for SOS and help requests.
- Memory-only query cache.
- Cache cleared on logout and workspace switching.
- HTTPS communication.
- No address-book access.
- No analytics SDK.
- No background location tracking.

## 📁 Project Structure

```text
HumanSafety-Mobile/
├── docs/
│   └── API_AUDIT.md
├── src/
│   ├── app/
│   │   ├── (auth)/
│   │   ├── (user)/
│   │   └── (organization)/
│   ├── api/
│   ├── components/
│   │   └── ui/
│   ├── features/
│   ├── safety/
│   ├── localization/
│   └── theme/
├── tests/
├── assets/
├── .env.example
├── app.json
├── eas.json
└── package.json
```

## ⚙️ Installation

```bash
git clone YOUR_REPOSITORY_URL
cd HumanSafety-Mobile
npm install
```

## 🔧 Environment Configuration

Copy the example environment file:

```bash
cp .env.example .env
```

Configure your backend URL:

```env
EXPO_PUBLIC_API_BASE_URL=https://your-backend-domain.com
```

Use your actual HTTPS backend origin.

## ▶️ Run Application

```bash
npm run verify
npx expo start
```

Expo Go supports core application screens. Native SOS triggers and push/location capabilities require a development build.

## 📱 Android Build

```bash
npx eas build -p android --profile preview
```

## 🍎 iOS Build

```bash
npx eas build -p ios --profile preview
```

Both builds require an Expo account and the appropriate platform credentials and configuration.

## 📧 Email Configuration

Trusted-contact invitations and SOS email updates require backend Resend configuration.

```env
EMAIL_PROVIDER=resend
RESEND_API_KEY=your_resend_api_key
RESEND_FROM_EMAIL=your_verified_sender_email
NEXT_PUBLIC_APP_URL=https://your-public-app-domain.com
```

Recipients must accept their trusted-contact invitation before SOS details can be emailed to them.

## 🧪 Available Scripts

| Command | Description |
|---|---|
| `npm run verify` | Typecheck, lint and tests |
| `npm run typecheck` | TypeScript validation |
| `npm run lint` | Code quality checks |
| `npm run test` | Automated tests |
| `npm run doctor` | Expo diagnostics |
| `npm run assets` | Regenerate assets |
| `npm run bundle:android` | Android JS bundle |
| `npm run bundle:ios` | iOS JS bundle |
| `npm run routes:snapshot` | Backend route snapshot |

## 🌐 Localization

- 🇬🇧 English – Complete
- 🇮🇳 Hindi – Core journeys

## 🛡️ Safety & Reliability

- Cancellable SOS countdown.
- Offline SOS outbox.
- Idempotent safety-critical requests.
- Unknown request outcomes displayed as `Not Confirmed`.
- Retries reuse the original idempotency key.
- Foreground-only location sharing.
- Optional device-based safety detection.

## ⚠️ Important Development Rules

1. Read `docs/API_AUDIT.md` before implementing API integrations.
2. Use only existing backend-supported endpoints.
3. Never create unsupported API functionality.
4. Never trust frontend role permissions.
5. Never simulate successful SOS delivery.
6. Never expose server-side credentials in mobile code.
7. Never implement background location tracking.
8. Test safety-critical functionality on physical devices.

## 🧪 Real Device Testing

The following require external or physical-device testing:

- FCM push notification delivery.
- SMS delivery.
- Volume-button SOS.
- Shake SOS.
- Crash and fall detection.
- Foreground location.
- TalkBack and VoiceOver.
- Android and iOS signing.
- TestFlight and Google Play internal testing.
- Hindi translation review.
- Staging backend integration.

## 🎯 Project Goal

Deliver a secure, accessible, reliable and professional mobile safety application for individuals, families and organization staff.

**One App. Two Experiences. One Trusted Backend.**

---

**HumanSafety Mobile** | Android + iOS | React Native + Expo
