# EHSS Mobile Application — Developer Onboarding

Welcome to the **EHSS (Environment, Health, Safety & Security) Mobile Application**. This guide gets a new developer from a clean machine to a running app on an Android device or emulator.

---

## 1. Project Overview

A React Native / Expo mobile app for managing plant access at PCPPI. It supports three user roles, each with its own navigation stack:

| Role        | Capabilities                                                       |
| ----------- | ------------------------------------------------------------------ |
| **Admin**   | Dashboard, approvals, batches, people directory, entry logs, announcements |
| **Guard**   | QR scanning, manual search, entry logs                             |
| **Visitor** | Personal QR code, calendar, inbox, my programs                     |

**Backend:** Supabase (PostgreSQL + Realtime).
**Build/Distribution:** Expo Application Services (EAS).
**Native package id:** `com.mikeynikey.ehssapp`
**EAS owner:** `pcppi`
**EAS project id:** `3a7fa710-4de5-4b24-ad47-f0d11097898f`

---

## 2. Required Software & Versions

Install **exactly these versions** where pinned. Mismatched versions (especially JDK and Gradle) cause cryptic native build failures.

### Core toolchain

| Tool          | Required version             | Why this version                                    |
| ------------- | ---------------------------- | --------------------------------------------------- |
| **JDK**       | **Temurin / Eclipse Adoptium 17.0.18 (LTS)** | Required by Gradle 9 + Android Gradle Plugin. Newer JDKs (21+) break AGP; older JDKs (11, 8) won't compile. |
| **Node.js**   | **20.x LTS** (≥ 20.19.4)     | Expo SDK 55 minimum. Node 22 also works; do NOT use Node 18. |
| **npm**       | 10.x (bundled with Node 20)  | Lockfile is `package-lock.json` (npm), not yarn/pnpm. |
| **Git**       | Any recent (≥ 2.40)          | —                                                   |
| **Gradle**    | **9.0.0** (provided via `gradlew` wrapper — do not install manually) | Pinned in `android/gradle/wrapper/gradle-wrapper.properties`. |
| **Android Studio** | Koala (2024.1.2) or newer | Provides SDK Manager, AVD Manager, platform-tools. |
| **Android SDK Platform** | API 35 (compileSdk) + API 26 minimum (minSdk) | minSdk is set to 26 in `android/gradle.properties` and `app.json`. |
| **Android NDK** | Whatever React Native 0.83 specifies (installed automatically by AGP) | Don't override. |

### Optional / role-specific

| Tool                    | When you need it                                |
| ----------------------- | ----------------------------------------------- |
| **EAS CLI** (`eas-cli`) | Cloud builds & submissions. `npm i -g eas-cli`. |
| **Expo CLI**            | Bundled with the project — invoke via `npx expo`. Do **not** install global `expo-cli` (deprecated). |
| **Watchman**            | Optional on Windows; recommended on macOS.      |
| **Xcode 15+**           | Only for iOS builds (macOS host required).      |

---

## 3. Installing the Toolchain

### 3.1 Install JDK 17.0.18

1. Download Temurin 17.0.18 LTS for your OS from <https://adoptium.net/temurin/releases/?version=17>.
   - Windows: pick `OpenJDK 17.0.18+x` → `.msi` installer (x64).
2. During install, enable:
   - ✅ Set `JAVA_HOME` environment variable
   - ✅ Add to `PATH`
3. Verify:
   ```powershell
   java -version
   # Expected: openjdk version "17.0.18" ...
   ```
   If `java -version` shows a different version, fix `JAVA_HOME` and `PATH` (Windows: System Properties → Environment Variables) before continuing.

### 3.2 Install Node.js 20 LTS

- Download from <https://nodejs.org/> (LTS channel) **or** use `nvm-windows` / `nvm`.
- Verify:
  ```powershell
  node -v   # v20.x.x
  npm -v    # 10.x.x
  ```

### 3.3 Install Android Studio + SDK

1. Install Android Studio from <https://developer.android.com/studio>.
2. Open **SDK Manager** (`More Actions → SDK Manager`) and install:
   - **SDK Platforms:** Android 15 (API 35), Android 14 (API 34), Android 8.0 (API 26).
   - **SDK Tools:**
     - Android SDK Build-Tools (latest)
     - Android SDK Platform-Tools
     - Android SDK Command-line Tools (latest)
     - Android Emulator
     - Android Emulator hypervisor driver (Intel/AMD) or rely on WHPX/Hyper-V on Windows.
3. Set environment variables:
   - `ANDROID_HOME` → e.g. `C:\Users\<you>\AppData\Local\Android\Sdk`
   - Add to `PATH`:
     - `%ANDROID_HOME%\platform-tools`
     - `%ANDROID_HOME%\emulator`
     - `%ANDROID_HOME%\cmdline-tools\latest\bin`
4. Verify:
   ```powershell
   adb --version
   ```

### 3.4 Create an Android Virtual Device (or pair a phone)

- **Emulator:** Android Studio → Device Manager → Create Device → Pixel 6 (API 34, x86_64 image with Google APIs). Allocate ≥ 4 GB RAM.
- **Physical device:** Enable **Developer options** + **USB debugging**, plug in via USB, accept the RSA prompt, confirm with `adb devices`.

> The camera-heavy screens (`ScanScreen`, `FaceCaptureModal`) work best on a **real device**. Emulator camera is fine for layout work but face detection performance is unrealistic.

---

## 4. Cloning & Bootstrapping the Repo

```powershell
git clone <repo-url> EHSS-Mobile-Application
cd EHSS-Mobile-Application

# Install JS dependencies (uses package-lock.json)
npm install
```

### 4.1 Local Android config

Create `android/local.properties` (gitignored) pointing at your SDK:

```properties
sdk.dir=C\:\\Users\\<your-user>\\AppData\\Local\\Android\\Sdk
```

(macOS/Linux: `sdk.dir=/Users/<you>/Library/Android/sdk`.)

### 4.2 Backend config (Supabase)

Supabase credentials live in `src/data/config.js`. They are **currently committed** and point at the shared dev project:

```js
SUPABASE_URL:      'https://ajnhmolpinmrsvhhgsmi.supabase.co',
SUPABASE_ANON_KEY: 'sb_publishable_...',
DEMO_MODE: false,   // set to true to use mock data with no network
```

- Flip `DEMO_MODE: true` if you want to develop offline against `src/data/mockApi.js` + `mockData.js`.
- Do **not** commit a different production URL/key here — those belong in EAS secrets.

---

## 5. Running the App

### 5.1 Development build on Android (recommended)

The project uses `expo-dev-client` (not Expo Go) because of the native modules — Vision Camera, face detector, reanimated worklets, etc. **Expo Go will not run this app.**

```powershell
# First time on a new device: build & install the dev client APK
npx expo run:android

# Subsequent runs (dev client already installed): just start the bundler
npx expo start --dev-client
```

Then press **a** in the Metro terminal to launch on the Android device, or scan the QR code from inside the installed dev client app.

### 5.2 iOS (macOS only)

```bash
npx expo run:ios
```

### 5.3 Web (limited — many native modules unsupported)

```powershell
npm run web
```

### 5.4 Cloud builds (EAS)

```powershell
npm i -g eas-cli
eas login                     # use the pcppi-owned account
eas build --profile development --platform android   # internal APK with dev client
eas build --profile preview     --platform android   # internal APK, no dev client
eas build --profile production  --platform android
```

Profiles are defined in `eas.json`.

---

## 6. Project Structure

```
EHSS-Mobile-Application/
├── app/                            # Expo Router routes (file-based)
│   ├── _layout.js                  # Root layout: providers + AuthGate (redirect by role)
│   ├── index.js                    # Splash redirect to /(auth)/login or the user's role group
│   ├── (auth)/
│   │   ├── _layout.js              # Stack
│   │   ├── login.js
│   │   ├── register.js
│   │   └── guest-login.js
│   ├── (admin)/
│   │   ├── _layout.js              # Tabs (Dashboard, Approvals, Batches, People, Logs, Announcements, Account)
│   │   ├── dashboard.js
│   │   ├── approvals.js
│   │   ├── batches.js
│   │   ├── people.js
│   │   ├── logs.js
│   │   ├── announcements.js
│   │   ├── submissions.js          # Hidden from tab bar (href: null); reachable via router.push
│   │   └── account.js              # Re-exports src/components/AccountTab
│   ├── (guard)/                    # Stub layout — real screens land in a follow-up spec
│   │   ├── _layout.js
│   │   ├── index.js                # Coming Soon
│   │   └── account.js              # Re-exports AccountTab
│   └── (visitor)/                  # Stub layout — real screens land in a follow-up spec
│       ├── _layout.js
│       ├── index.js                # Coming Soon
│       └── account.js              # Re-exports AccountTab
├── app.json                        # Expo config (scheme: "ehssapp", expo-router plugin, permissions)
├── eas.json                        # EAS build profiles
├── babel.config.js                 # babel-preset-expo + reanimated plugin
├── metro.config.js                 # Metro defaults
├── package.json                    # main: "expo-router/entry"
├── android/                        # Generated by `expo prebuild` from app.json (gitignored)
├── assets/                         # Icons, splash, fonts
└── src/
    ├── auth/
    │   └── AuthContext.js          # { user, loading, login, setSession, logout } + persisted session
    ├── components/
    │   ├── AccountTab.js              # Shared account screen body (reads useAuth)
    │   ├── DemoBanner.js
    │   ├── FaceCaptureModal.js
    │   ├── i18n.js                    # Translation strings
    │   ├── LanguageContext.js         # Persists language in AsyncStorage
    │   ├── LanguageSelector.js
    │   └── theme.js                   # Color / spacing / radius tokens
    ├── data/
    │   ├── config.js                  # Supabase URL/key, DEMO_MODE switch
    │   ├── supabase.js                # Singleton supabase-js client
    │   ├── api.js                     # Public API surface
    │   ├── mockApi.js                 # When DEMO_MODE = true
    │   └── mockData.js
    ├── hooks/
    │   ├── useAutoRefresh.js
    │   └── useSupabaseRealtime.js
    └── screens/
        ├── guard/                  # Legacy code, kept as source for follow-up guard migration
        └── visitor/                # Legacy code, kept as source for follow-up visitor migration
```

### Architectural notes

- **File-based routing.** Routes live under `app/` using Expo Router conventions. `_layout.js` files declare navigators (`<Stack>`, `<Tabs>`); sibling files are route bodies. The directory grouping in parens (e.g. `(admin)`) is invisible in the URL but isolates each role's layout.
- **Auth gate.** `app/_layout.js` mounts `<AuthProvider>` and `<AuthGate>`. `AuthGate` reads `useAuth()` and `useSegments()`; when `user` is null it redirects to `/(auth)/login`, otherwise it ensures the current segment matches `(${user.role})`. Screens never receive `user` or `onLogout` as props — they read everything from `useAuth()`.
- **Persisted session.** `AuthContext` stores the merged `{ ...user, token }` object in AsyncStorage under `ehss_session`. Cold launches skip the login screen for already-signed-in users. `logout()` clears the key and returns the user to `/(auth)/login`.
- **Data layer rule.** Screens import `api` from `src/data/api.js` only. They never import `supabase` directly. This makes the `DEMO_MODE` swap clean.
- **i18n.** Wrap user-facing strings with `t('key')` from `src/components/i18n.js`. Language persists in AsyncStorage under `app_language`.
- **Camera.** `react-native-vision-camera` + face detector require a dev-client build (Expo Go is not supported). Permissions are declared in `app.json` (Android) and `NSCameraUsageDescription` (iOS).
- **Guard / visitor stubs.** `(guard)` and `(visitor)` currently render "Coming Soon" + Account. The real screens still live under `src/screens/guard/` and `src/screens/visitor/`; they'll be ported in follow-up specs.

---

## 7. Code Style & Tooling

- **Formatter:** Prettier 3.8.3, config in `.prettierrc.json`:
  - No semicolons (`semi: false`)
  - Double quotes (`singleQuote: false`)
  - 2-space indent
  - ES5 trailing commas
  - Tailwind class sorting plugin enabled
- **Format on save:** install the Prettier VS Code extension and add to your `.vscode/settings.json`:
  ```json
  {
    "editor.defaultFormatter": "esbenp.prettier-vscode",
    "editor.formatOnSave": true
  }
  ```
- **Linter:** none configured yet. Rely on Prettier + reviewer judgment.
- **TypeScript:** not used — codebase is plain JS with JSX.

---

## 8. Git Workflow

- **Default branch:** `master`
- **Branch naming:** `EHSS-<ticket>-<short-slug>` (e.g. `EHSS-10-file-cleanup-and-code-synchroniz`)
- **Commits:** prefix with the ticket, e.g. `EHSS-10 docs: add onboarding guide`.
- **PRs:** open against `master` via Bitbucket (see PR #1 in history as reference).
- **Do not commit:**
  - `android/local.properties` (already gitignored)
  - `.env*.local`, keystores (`*.jks`, `*.p8`, `*.p12`, `*.key`)
  - `node_modules/`, `.expo/`, `dist/`

---

## 9. Common Tasks

### Reset a broken Android build

```powershell
cd android
.\gradlew clean
cd ..
# Optionally:
Remove-Item -Recurse -Force node_modules, .expo, android\build, android\app\build
npm install
npx expo run:android
```

### Update a single dependency

```powershell
npx expo install <package>   # use this — picks the version compatible with Expo SDK 55
```

Avoid bare `npm install <pkg>` for any React-Native-aware package; the Expo-aware command keeps versions aligned with SDK 55.

### Switching between real backend and mock data

Edit `src/data/config.js` → toggle `DEMO_MODE`. Restart the Metro bundler after the change.

### Adding a new screen to a role

1. Create the file at `app/(<role>)/<screen-name>.js`.
2. If it should appear as a tab, add a `<Tabs.Screen name="<screen-name>" options={{ title: '...', tabBarIcon: ... }} />` entry to that role's `_layout.js`.
3. Use `useRouter()` from `expo-router` for navigation (`router.push('/(admin)/foo')`, `router.back()`, etc.). Read params with `useLocalSearchParams()`. Read the current user/token via `useAuth()` from `src/auth/AuthContext`.
4. New translatable strings go in `src/components/i18n.js`.

---

## 10. Troubleshooting Cheat Sheet

| Symptom                                                                 | Likely cause / fix                                                                 |
| ----------------------------------------------------------------------- | ---------------------------------------------------------------------------------- |
| `Unsupported class file major version 65` during Gradle build            | Wrong JDK. Confirm `java -version` shows **17.0.18**, not 21+ or 11.               |
| `SDK location not found`                                                | Missing/incorrect `android/local.properties` or `ANDROID_HOME`.                    |
| `Could not find tools.jar` / strange JDK errors                         | `JAVA_HOME` points at a JRE instead of the JDK. Re-set it to the Temurin JDK root. |
| App opens then white-screens; Metro shows `Unable to resolve module ...` | Stale Metro cache. `npx expo start -c`.                                            |
| `Execution failed for task ':app:mergeReleaseResources'`                | Old build artifacts. `cd android && .\gradlew clean`.                              |
| Camera screen black on emulator                                         | Use a physical device. Emulator camera doesn't drive Vision Camera reliably.       |
| `Expo Go` shows "incompatible"                                           | Expected. This project requires the **dev client**, not Expo Go.                   |
| `supabase` calls hang or return network errors                          | Check `src/data/config.js` URL/key, and that the device has internet access.       |
| Reanimated worklet error on launch                                      | `babel.config.js` must list `'react-native-reanimated/plugin'` **last**. After editing, restart Metro with `-c`. |

---

## 11. Key Dependencies Reference

Pulled from `package.json` — if you upgrade any of these, test the camera + navigation flows end-to-end.

| Package                                  | Version    | Notes                                                  |
| ---------------------------------------- | ---------- | ------------------------------------------------------ |
| `expo`                                   | ^55.0.23   | SDK 55                                                 |
| `expo-router`                            | ~55.0.x    | File-based routing under `app/`. Pulls in `expo-linking` + `expo-constants`. |
| `react-native`                           | 0.83.6     | New architecture enabled (`newArchEnabled=true`)       |
| `react` / `react-dom`                    | 19.2.0     |                                                        |
| `@supabase/supabase-js`                  | ^2.106.1   | Backend client                                         |
| `react-native-paper`                     | ^5.15.0    | UI components                                          |
| `react-native-vision-camera`             | ^4.7.3     | Requires `expo-dev-client`                             |
| `react-native-vision-camera-face-detector` | ^1.10.2 | Worklet-based face detection                           |
| `react-native-reanimated`                | 4.2.1      | Plugin pinned in `babel.config.js`                     |
| `react-native-worklets` / `-core`        | 0.7.4 / ^1.6.2 | Required by Reanimated 4 + Vision Camera           |
| `@react-native-async-storage/async-storage` | ^2.2.0  | Persistence for language + Remember Me                 |
| `react-native-qrcode-svg`                | ^6.3.21    | Visitor `MyQRScreen`                                   |
| `expo-camera`                            | ~55.0.18   | Used alongside Vision Camera in some flows             |
| `expo-build-properties`                  | ~55.0.14   | Pins Android `minSdkVersion=26`                        |
| `prettier`                               | ^3.8.3     | Dev-only                                               |

---

## 12. Who to Ask

- **Repo / EAS access:** the `pcppi` Expo organization owner.
- **Supabase project (`ajnhmolpinmrsvhhgsmi`):** ask the backend lead before changing schema or RLS policies.
- **Tickets:** see Jira/Bitbucket — branch names follow `EHSS-<id>`.

---

_Last reviewed: 2026-06-03. If you hit a step that's out of date, update this file in the same PR as your fix — onboarding docs rot fast._
