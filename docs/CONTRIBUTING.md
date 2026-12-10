
# 🤝 Contributing to HumanSafety

Thank you for contributing to **HumanSafety**! We welcome improvements that make the platform more secure, reliable, accessible, and privacy-focused.

> [!IMPORTANT]
> HumanSafety is NOT an emergency-dispatch service. Never introduce features, UI messages, or behavior that promise guaranteed rescue, dispatch, or emergency response.

## 1. 🚀 Local Setup

### 🌐 Backend & Website

```bash
cd HumanSafety-Next
npm ci
cp .env.example .env.local
npm run doctor
npm run create-first-admin
npm run dev
```

Configure MongoDB and required environment variables using `docs/DEPLOYMENT.md`.

### 📱 Mobile Application

```bash
cd HumanSafety-Mobile
npm ci
cp .env.example .env
```

Configure `EXPO_PUBLIC_API_BASE_URL`, then run:

```bash
npx expo run:android
```

## 2. 🧪 Run Checks

**Backend & Website**

```bash
cd HumanSafety-Next
npm run typecheck
npm run lint
npm test
npm run build
```

**Mobile Application**

```bash
cd HumanSafety-Mobile
npm run verify
```

**API Documentation**

```bash
cd HumanSafety-Next
npm run docs:api
```

## 3. 🔒 Contribution Guidelines

- Follow existing TypeScript and project conventions.
- Read `docs/API_AUDIT.md` before changing API integrations.
- Never implement unsupported backend endpoints.
- Enforce authorization on the server.
- Respect user consent and privacy.
- Use idempotency for safety-critical requests.
- Never expose secrets or sensitive user data.
- Add tests for new functionality.
- Keep changes focused and well documented.

## 4. 📋 Pull Request Process

1. Create a feature branch.
2. Implement and test your changes.
3. Run the relevant verification commands.
4. Provide a clear description of changes.
5. Submit a pull request for review.

## 5. 🛡️ Safety & Privacy

All contributions must preserve:

- Explicit consent requirements.
- Foreground-only location sharing.
- Secure authentication and authorization.
- Accurate SOS delivery states.
- Data minimization.
- Accessibility and user safety.

**Thank you for helping make HumanSafety better! ❤️**
