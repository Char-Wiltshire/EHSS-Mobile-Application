# Expo Router Migration — Admin Folder First

**Status:** Approved (design)
**Date:** 2026-06-02
**Author:** Joseph Pendon (with Claude)
**Scope:** Migrate the EHSS Mobile App from React Navigation 7 to Expo Router. Fully port the admin role's screens in the same change; leave guard/visitor as functional stubs for follow-up specs.

---

## 1. Problem & Goals

### Problem
The app currently uses React Navigation 7 with three role-based navigators (`AdminNavigator`, `GuardNavigator`, `VisitorNavigator`) wired together by a custom auth gate in `src/navigation/AppNavigator.js`. Screen navigation relies on prop-drilling (`navigation`, `user`, `onLogout`), and the auth state is held in a top-level `useState` that is lost on every cold start. This pattern works but is no longer idiomatic for Expo SDK 55+; the modern convention is Expo Router (file-based routing with `_layout.js` files).

### Goals
1. Adopt Expo Router as the project's single routing layer.
2. Fully port the admin role (7 tabs) to the new structure with no functional regressions.
3. Replace prop-drilled auth state with an `AuthContext` consumed via `useAuth()`.
4. Keep the build green for guard and visitor users by providing minimal stub layouts (real ports follow in separate specs).

### Non-goals
- Migrating guard or visitor screens (separate spec per role).
- Switching from the custom `app_users`-table login to Supabase Auth.
- Adding new screens (e.g. Approval Detail).
- Reorganising `src/components`, `src/data`, `src/hooks` — they stay put.
- Introducing TypeScript or a linter.

### Constraints
- Expo Router cannot be partially adopted. Once installed, the **entire** auth gate + all three role navigators move into `app/` simultaneously. Stubs are how we keep guard/visitor working during the transition.
- The project uses `expo-dev-client` (not Expo Go). All changes must remain compatible with a dev-client build. Expo Go is already incompatible with this app and stays that way.
- The `android/` directory is committed. `npx expo prebuild --clean` will regenerate it; the PR will include the native diff.

---

## 2. Architecture Overview

### Before
```
App.js
  └─ SafeAreaProvider > PaperProvider > LanguageProvider > AppNavigator
      └─ NavigationContainer
          ├─ AuthStack (Login, Register, GuestLogin)        ← when !user
          └─ <AdminNavigator | GuardNavigator | VisitorNavigator>  ← when user
              └─ createBottomTabNavigator(...)
```
- `user` state held in `AppNavigator` via `useState`; passed down as prop along with `onLogout`.
- No session persistence — every cold start returns to Login.

### After
```
app/_layout.js  (root layout)
  └─ SafeAreaProvider > PaperProvider > LanguageProvider > AuthProvider
      └─ AuthGate
          └─ <Stack screenOptions={{ headerShown: false }} />
              ├─ (auth)/        ← rendered when !user
              ├─ (admin)/       ← rendered when user.role === 'admin'
              ├─ (guard)/       ← stub; real screens land in follow-up spec
              └─ (visitor)/     ← stub; real screens land in follow-up spec
```
- `user` state held in `AuthContext`, persisted to AsyncStorage under key `ehss_session`.
- Every screen reads `user` and `logout` via `useAuth()` — no prop drilling.
- `AuthGate` is the only place that decides which group the user belongs in. It runs `router.replace(...)` whenever `user` changes or the current segment doesn't match the user's role.

---

## 3. File Structure

### New / moved
```
app/
├── _layout.js                          NEW  Providers + AuthGate + root <Stack>
├── index.js                            NEW  Splash redirect → /(auth)/login or /(role)
├── (auth)/
│   ├── _layout.js                      NEW  <Stack headerShown:false>
│   ├── login.js                        MOVED from src/screens/shared/LoginScreen.js
│   ├── register.js                     MOVED from src/screens/shared/RegisterScreen.js
│   └── guest-login.js                  MOVED from src/screens/shared/GuestLoginScreen.js
├── (admin)/
│   ├── _layout.js                      NEW  <Tabs> (replaces AdminNavigator)
│   ├── dashboard.js                    MOVED from src/screens/admin/DashboardScreen.js
│   ├── approvals.js                    MOVED from src/screens/admin/ApprovalsScreen.js
│   ├── batches.js                      MOVED from src/screens/admin/BatchesScreen.js
│   ├── people.js                       MOVED from src/screens/admin/PeopleScreen.js
│   ├── logs.js                         MOVED from src/screens/admin/EntryLogsScreen.js
│   ├── announcements.js                MOVED from src/screens/admin/AnnouncementsScreen.js
│   ├── submissions.js                  MOVED from src/screens/admin/SubmissionsScreen.js (href: null, off-tab)
│   └── account.js                      NEW  one-line re-export of <AccountTab />
├── (guard)/
│   ├── _layout.js                      NEW  stub tabs
│   ├── index.js                        NEW  "Coming Soon" screen
│   └── account.js                      NEW  one-line re-export of <AccountTab />
└── (visitor)/
    ├── _layout.js                      NEW  stub tabs
    ├── index.js                        NEW  "Coming Soon" screen
    └── account.js                      NEW  one-line re-export of <AccountTab />

src/auth/
└── AuthContext.js                      NEW  { user, loading, login, logout } provider + useAuth hook

src/components/
└── AccountTab.js                       NEW  Extracted body of AccountScreen for reuse across roles
```

### Unchanged
```
src/components/   theme, i18n, LanguageContext, LanguageSelector, FaceCaptureModal, DemoBanner
src/data/         api, supabase, config, mockApi, mockData
src/hooks/        useAutoRefresh, useSupabaseRealtime
assets/           all icon/splash assets
```

### Deleted
```
App.js
index.js
src/navigation/AppNavigator.js
src/navigation/AdminNavigator.js
src/navigation/GuardNavigator.js
src/navigation/VisitorNavigator.js
src/navigation/                         (empty after deletions)
src/screens/admin/                      (all files moved into app/(admin)/)
src/screens/shared/LoginScreen.js
src/screens/shared/RegisterScreen.js
src/screens/shared/GuestLoginScreen.js
src/screens/shared/AccountScreen.js     (content moved to src/components/AccountTab.js)
```

### Kept on disk (until follow-up spec)
```
src/screens/guard/                      Source of truth for guard follow-up port
src/screens/visitor/                    Source of truth for visitor follow-up port
```

---

## 4. Component Designs

### 4.1 `src/auth/AuthContext.js`

```js
import { createContext, useContext, useEffect, useState } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { api } from '../data/api';

const AuthContext = createContext(null);
const SESSION_KEY = 'ehss_session';

export function AuthProvider({ children }) {
  const [user, setUser]       = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    (async () => {
      const raw = await AsyncStorage.getItem(SESSION_KEY);
      if (raw) setUser(JSON.parse(raw));
      setLoading(false);
    })();
  }, []);

  const login = async (email, password) => {
    const res = await api.login(email, password);
    if (res.error) return res;
    // Today's screens read `user.token` from `route.params`. Preserve that by
    // folding the token into the user object before persisting.
    const merged = { ...res.user, token: res.token };
    await AsyncStorage.setItem(SESSION_KEY, JSON.stringify(merged));
    setUser(merged);
    return res;
  };

  const logout = async () => {
    await AsyncStorage.removeItem(SESSION_KEY);
    setUser(null);
  };

  return (
    <AuthContext.Provider value={{ user, loading, login, logout }}>
      {children}
    </AuthContext.Provider>
  );
}

export const useAuth = () => useContext(AuthContext);
```

**Behaviour change vs. today:** session persists across cold launches. If a future requirement says "always show login," remove the AsyncStorage read in the mount effect — no other code changes needed.

### 4.2 `app/_layout.js`

```js
import { Stack, useRouter, useSegments } from 'expo-router';
import { useEffect } from 'react';
import { StatusBar } from 'react-native';
import { Provider as PaperProvider } from 'react-native-paper';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { LanguageProvider } from '../src/components/LanguageContext';
import { AuthProvider, useAuth } from '../src/auth/AuthContext';

function AuthGate() {
  const { user, loading } = useAuth();
  const segments = useSegments();
  const router   = useRouter();

  useEffect(() => {
    if (loading) return;
    const group = segments[0]; // '(auth)' | '(admin)' | '(guard)' | '(visitor)' | undefined

    if (!user && group !== '(auth)') {
      router.replace('/(auth)/login');
      return;
    }
    if (user) {
      const expected = `(${user.role})`;
      if (group !== expected) router.replace(`/(${user.role})`);
    }
  }, [user, loading, segments]);

  return <Stack screenOptions={{ headerShown: false }} />;
}

export default function RootLayout() {
  return (
    <SafeAreaProvider>
      <PaperProvider>
        <LanguageProvider>
          <AuthProvider>
            <StatusBar barStyle="dark-content" backgroundColor="#000000" translucent={false} />
            <AuthGate />
          </AuthProvider>
        </LanguageProvider>
      </PaperProvider>
    </SafeAreaProvider>
  );
}
```

### 4.3 `app/index.js`

```js
import { Redirect } from 'expo-router';
import { useAuth } from '../src/auth/AuthContext';

export default function Index() {
  const { user, loading } = useAuth();
  if (loading) return null;
  if (!user)   return <Redirect href="/(auth)/login" />;
  return <Redirect href={`/(${user.role})`} />;
}
```

### 4.4 `app/(admin)/_layout.js`

```js
import { Tabs } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { theme } from '../../src/components/theme';

const icon = (name) => ({ color, size, focused }) => (
  <Ionicons name={focused ? name : `${name}-outline`} size={size} color={color} />
);

export default function AdminLayout() {
  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor:   theme.colors.primary,
        tabBarInactiveTintColor: theme.colors.textMuted,
        // tabBarStyle copied from current AdminNavigator.js
      }}
    >
      <Tabs.Screen name="dashboard"     options={{ title: 'Dashboard',     tabBarIcon: icon('grid') }} />
      <Tabs.Screen name="approvals"     options={{ title: 'Approvals',     tabBarIcon: icon('checkmark-circle') }} />
      <Tabs.Screen name="batches"       options={{ title: 'Batches',       tabBarIcon: icon('people') }} />
      <Tabs.Screen name="people"        options={{ title: 'People',        tabBarIcon: icon('person') }} />
      <Tabs.Screen name="logs"          options={{ title: 'Logs',          tabBarIcon: icon('list') }} />
      <Tabs.Screen name="announcements" options={{ title: 'Announcements', tabBarIcon: icon('megaphone') }} />
      <Tabs.Screen name="account"       options={{ title: 'Account',       tabBarIcon: icon('settings') }} />
      <Tabs.Screen name="submissions"   options={{ href: null }} />
    </Tabs>
  );
}
```

`submissions` is reachable via `router.push('/(admin)/submissions')` but does not appear in the tab bar (matches current behaviour — `SubmissionsScreen` is not a tab today).

### 4.5 Guard / visitor stubs

`app/(guard)/_layout.js` (and identical `(visitor)/_layout.js`):
```js
import { Tabs } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { theme } from '../../src/components/theme';

export default function GuardLayout() {
  return (
    <Tabs screenOptions={{ headerShown: false, tabBarActiveTintColor: theme.colors.primary }}>
      <Tabs.Screen
        name="index"
        options={{ title: 'Home',    tabBarIcon: ({ color, size }) => <Ionicons name="home-outline" size={size} color={color} /> }}
      />
      <Tabs.Screen
        name="account"
        options={{ title: 'Account', tabBarIcon: ({ color, size }) => <Ionicons name="settings-outline" size={size} color={color} /> }}
      />
    </Tabs>
  );
}
```

`app/(guard)/index.js`:
```js
import { View, Text, StyleSheet } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

export default function ComingSoon() {
  return (
    <SafeAreaView style={styles.container}>
      <Text style={styles.title}>Guard experience</Text>
      <Text style={styles.subtitle}>This area is being migrated — check back soon.</Text>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24 },
  title:     { fontSize: 22, fontWeight: '600', marginBottom: 8 },
  subtitle:  { fontSize: 14, color: '#666', textAlign: 'center' },
});
```

### 4.6 Shared `AccountTab`

Today's `src/screens/shared/AccountScreen.js` body becomes `src/components/AccountTab.js`. Each role's `account.js` is a one-liner:

```js
// app/(admin)/account.js  (identical in (guard)/ and (visitor)/)
export { default } from '../../src/components/AccountTab';
```

`AccountTab` reads `user` and `logout` from `useAuth()` instead of taking them as props.

---

## 5. Per-Screen Migration Recipe

Four mechanical swaps applied to every moved screen. JSX, styles, data-fetching hooks, and business logic are **not** touched.

| Old (React Navigation)                              | New (Expo Router)                                                                  |
| --------------------------------------------------- | ---------------------------------------------------------------------------------- |
| `navigation.navigate('Approvals')`                  | `router.push('/(admin)/approvals')`                                                |
| `navigation.navigate('Logs', { filter: 'today' })`  | `router.push({ pathname: '/(admin)/logs', params: { filter: 'today' } })`          |
| `navigation.goBack()`                               | `router.back()`                                                                    |
| `props.route.params.filter`                         | `useLocalSearchParams().filter`                                                    |
| `route.params?.user`                                | `useAuth().user`                                                                   |
| `route.params?.token`                               | `useAuth().user.token`                                                             |
| `props.user`, `props.onLogout`                      | `const { user, logout } = useAuth();`                                              |

Imports change accordingly:
```js
// remove:
import { useNavigation } from '@react-navigation/native';

// add (as needed):
import { useRouter, useLocalSearchParams, Link } from 'expo-router';
import { useAuth } from '../../src/auth/AuthContext';
```

Component signatures simplify: `function DashboardScreen({ navigation, user, onLogout })` becomes `function Dashboard()`.

**Default export name** is preserved as a plain `default` — Expo Router treats the file path as the route, so the function's name doesn't matter (but stays human-readable for stack traces).

---

## 6. Configuration Changes

### 6.1 `package.json`

```diff
   "main": "index.js",                       // REMOVE
+  "main": "expo-router/entry",              // ADD
   "dependencies": {
+    "expo-router": "~6.0.0",
+    "expo-linking": "~8.0.8",
+    "expo-constants": "~18.0.9",
     ...
   }
```

Install command (lets Expo's resolver pick exact SDK-55-compatible versions):
```powershell
npx expo install expo-router expo-linking expo-constants
```

### 6.2 `app.json`

```diff
   "expo": {
     "name": "ehss-app",
     "slug": "ehss-app",
+    "scheme": "ehssapp",
     ...
     "plugins": [
+      "expo-router",
       ["expo-build-properties", { "android": { "minSdkVersion": 26 } }],
       "expo-camera",
       ["react-native-vision-camera", { "cameraPermissionText": "..." }]
     ]
   }
```

### 6.3 Native rebuild

```powershell
npx expo prebuild --clean --platform android
npx expo run:android
```

The PR will include the regenerated `android/` directory.

---

## 7. Rollout Sequence

1. **Deps + config**: `npx expo install` the three new packages; edit `package.json` `main`; edit `app.json` (`scheme` + plugin).
2. **AuthContext**: create `src/auth/AuthContext.js`.
3. **Root + index**: create `app/_layout.js` and `app/index.js`.
4. **Auth group**: create `app/(auth)/_layout.js`; move the 3 auth screens; apply migration recipe (chiefly: `LoginScreen` switches from `onLogin` prop to `useAuth().login`).
5. **Admin group**: create `app/(admin)/_layout.js`; move all 7 admin screens (+ submissions); apply migration recipe.
6. **Stubs**: create `app/(guard)/` and `app/(visitor)/` with stub layout + index.
7. **Shared account**: extract `AccountTab` to `src/components/`; add three one-line re-export `account.js` files.
8. **Delete**: `App.js`, `index.js`, `src/navigation/`, moved files in `src/screens/admin/` and `src/screens/shared/`.
9. **Rebuild**: `npx expo prebuild --clean --platform android` + `npx expo run:android`.
10. **Verify** against the checklist in §8.

Each step is independently committable.

---

## 8. Verification Checklist

UI checks must be exercised on a real Android device (or emulator where camera isn't required). Code-level "it builds" is necessary but not sufficient.

- [ ] Cold launch, no session → lands on `/(auth)/login`.
- [ ] Login as admin → lands on Dashboard tab.
- [ ] All 7 admin tabs switch correctly and render their content.
- [ ] Dashboard → Approvals navigation works.
- [ ] Dashboard → Logs with `filter: 'today'` param: destination reads the param via `useLocalSearchParams`.
- [ ] Navigating to `/(admin)/submissions` works; tab bar does not show a "Submissions" tab.
- [ ] Logout from Account → returns to `/(auth)/login`; `ehss_session` removed from AsyncStorage.
- [ ] Cold launch *with* persisted session → skips login, lands in role group.
- [ ] Login as guard → "Coming Soon" stub; Account tab works; logout works.
- [ ] Login as visitor → same as guard.
- [ ] `/register` and `/guest-login` reachable from login screen; back navigation returns to login.
- [ ] FaceCaptureModal still mounts with camera permission prompt.
- [ ] Language switcher still persists across navigation (no provider regression).
- [ ] No console warning about deprecated `react-native` `SafeAreaView`.
- [ ] No console warning about duplicate `SafeAreaProvider`.
- [ ] No console warning about `NavigationContainer` (should be gone entirely).

---

## 9. Error Handling

- **AsyncStorage read failure on cold start (`AuthProvider`):** swallow the error, leave `user` as `null`, set `loading` to `false`. User sees login screen — degraded but functional.
- **`api.login` returning `{ error }`:** unchanged behaviour — `AuthContext.login` returns the error object to the caller (`LoginScreen` already handles this).
- **Race during logout:** `AuthGate` only acts when `loading === false`; setting `user` to `null` triggers the gate's effect on the next render, which fires a single `router.replace`. No double-navigation expected.
- **Unknown role on a persisted session** (e.g. schema change in the future): the gate would call `router.replace('/(unknown)')` which doesn't resolve. **Mitigation:** in `AuthGate`, validate `user.role` is one of `['admin', 'guard', 'visitor']` before computing the target; if not, call `logout()` to clear the bad session.

---

## 10. Risks & Open Questions

| Risk                                                                      | Mitigation                                                                                |
| ------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------- |
| `expo prebuild --clean` overwrites local Android customisations           | Inspect `android/` diff before committing. Project's current `android/` was generated by Expo with no manual edits identified, so risk is low. |
| Vision Camera + Reanimated worklets break under the new entry point       | Verified at step 9 by mounting `FaceCaptureModal`. If it breaks, the `react-native-reanimated/plugin` must remain last in `babel.config.js` (already true). |
| `expo-router@~6` not actually the SDK-55 version                          | `npx expo install` selects the matching version automatically; do not pin manually.       |
| Deep-link scheme `ehssapp` collides with another app on a tester's device | Cosmetic only; rename in `app.json` if reported.                                          |

**Open questions:** none — all design choices were resolved in brainstorming.

---

## 11. Out of Scope (Follow-up Specs)

- Guard role port: replace `app/(guard)/` stubs with real `ScanScreen`, `SearchScreen`, `GuardLogsScreen`.
- Visitor role port: replace `app/(visitor)/` stubs with real `MyQRScreen`, `CalendarScreen`, `InboxScreen`, `MyProgramsScreen`.
- Nested stacks per tab (current design is "flat tabs" per Section 3 decision).
- Switching auth to Supabase Auth.

---

## 12. Approval Trail

- 2026-06-02 — Approach chosen: Expo Router migration (vs. cleanup or shared layout component).
- 2026-06-02 — Scope chosen: Infra + full admin migration in one PR.
- 2026-06-02 — Route shape chosen: Flat tabs (Option A).
- 2026-06-02 — Sections 1–4 of design approved.
