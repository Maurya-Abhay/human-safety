import { existsSync } from "node:fs";
import type { ExpoConfig } from "expo/config";

// Identifiers are owner decisions: override with APP_ID / APP_SCHEME at build time. Defaults are placeholders.
const APP_ID = process.env.APP_ID ?? "com.humansafety.app";
const SCHEME = process.env.APP_SCHEME ?? "humansafety";
const BRAND = "#2F7BF5";
const DARK_BG = "#080F20";
const LIGHT_BG = "#F4F7FC";
const googleMapsApiKey = process.env.GOOGLE_MAPS_API_KEY;
const iosGoogleMapsApiKey = process.env.IOS_GOOGLE_MAPS_API_KEY;
const buildProfile = process.env.EAS_BUILD_PROFILE;
const releaseBuild = buildProfile === "preview" || buildProfile === "production";
// Firebase file is supplied by the owner (never committed). Without it the app builds but cannot receive Android push.
const googleServicesFile = process.env.GOOGLE_SERVICES_JSON ?? "./google-services.json";

const config: ExpoConfig = {
  name: "HumanSafety",
  owner: "abhay233004",
  slug: "humansafety-app",
  scheme: SCHEME,
  version: "1.0.0",
  runtimeVersion: { policy: "appVersion" },
  updates: {
    url: "https://u.expo.dev/394de08b-bc17-4e7f-a109-6602e55a1a00",
  },
  orientation: "portrait",
  icon: "./assets/icon.png",
  userInterfaceStyle: "automatic",
  ios: {
    icon: { light: "./assets/icon-light.png", dark: "./assets/icon.png" },
    bundleIdentifier: APP_ID,
    supportsTablet: false,
    infoPlist: { ITSAppUsesNonExemptEncryption: false },
  },
  android: {
    package: APP_ID,
    adaptiveIcon: {
      backgroundColor: DARK_BG,
      foregroundImage: "./assets/android-icon-foreground.png",
      monochromeImage: "./assets/android-icon-monochrome.png",
    },
    predictiveBackGestureEnabled: true,
    // Vibration + sound for the SOS and crash countdowns; the foreground-service permissions are for the opt-in "protection mode".
    permissions: [
      "android.permission.POST_NOTIFICATIONS",
      "android.permission.VIBRATE",
      "android.permission.WAKE_LOCK",
      "android.permission.FOREGROUND_SERVICE",
      "android.permission.FOREGROUND_SERVICE_LOCATION",
    ],
    allowBackup: false,
    ...(existsSync(googleServicesFile) ? { googleServicesFile } : {}),
    // Nothing in the app needs these; keep the permission surface minimal. No microphone: detection uses motion only,
    // never audio. No "all the time" location: protection mode is a visible foreground service started by the person.
    blockedPermissions: [
      "android.permission.RECORD_AUDIO",
      "android.permission.READ_EXTERNAL_STORAGE",
      "android.permission.WRITE_EXTERNAL_STORAGE",
      "android.permission.SYSTEM_ALERT_WINDOW",
      "android.permission.ACCESS_BACKGROUND_LOCATION",
    ],
  },
  plugins: [
    ...(!releaseBuild ? ["expo-dev-client"] : []),
    "./plugins/withBackgroundVolumeListener.js",
    [
      "expo-build-properties",
      {
        android: {
          enableMinifyInReleaseBuilds: true,
          enableShrinkResourcesInReleaseBuilds: true,
          ...(buildProfile === "preview" ? { buildArchs: ["arm64-v8a"] } : {}),
        },
      },
    ],
    "expo-router",
    ["expo-secure-store", { faceIDPermission: false }],
    "expo-localization",
    ["expo-camera", { cameraPermission: "HumanSafety uses the camera only when you choose to scan a family invitation QR code. Nothing is recorded or saved.", microphonePermission: false, recordAudioAndroid: false }],
    ["expo-sensors", { motionPermission: "HumanSafety reads motion sensors on your phone to notice a possible crash or fall and to recognise your shake-for-SOS gesture. Motion data stays on the phone." }],
    ["expo-audio", { microphonePermission: false }],
    [
      "expo-splash-screen",
      {
        image: "./assets/splash-icon.png",
        imageWidth: 200,
        resizeMode: "contain",
        backgroundColor: LIGHT_BG,
        dark: { image: "./assets/splash-icon-dark.png", backgroundColor: DARK_BG },
      },
    ],
    [
      "expo-location",
      {
        locationWhenInUsePermission:
          "HumanSafety uses your location when you send an SOS or share it, and while protection mode (which you turn on yourself) is running.",
        // Foreground-only: do not declare "Always" or motion access that the app never uses.
        locationAlwaysAndWhenInUsePermission: false,
        locationAlwaysPermission: false,
        motionUsagePermission: false,
        // Protection mode (opt-in): a foreground service on Android, the "location" background mode on iOS.
        isIosBackgroundLocationEnabled: true,
        isAndroidBackgroundLocationEnabled: false,
        isAndroidForegroundServiceEnabled: true,
      },
    ],
    ["react-native-maps", { androidGoogleMapsApiKey: googleMapsApiKey, iosGoogleMapsApiKey }],
    ["expo-notifications", { icon: "./assets/notification-icon.png", color: BRAND }],
    [
      "expo-image-picker",
      { photosPermission: "HumanSafety needs access to photos you choose for your profile or an incident report.", cameraPermission: false, microphonePermission: false },
    ],
    "expo-document-picker",
    "@react-native-community/datetimepicker",
  ],
  experiments: { typedRoutes: true },
  extra: {
    apiBaseUrl: process.env.EXPO_PUBLIC_API_BASE_URL ?? "",
    eas: {
      projectId: "394de08b-bc17-4e7f-a109-6602e55a1a00",
    },
  },
};

export default config;
