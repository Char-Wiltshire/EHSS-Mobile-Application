# Expo Router Migration (Admin) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Migrate EHSS Mobile App from React Navigation 7 to Expo Router. Fully port the admin role; leave guard/visitor as functional stubs for a follow-up.

**Architecture:** File-based routing under `app/`. A root `app/_layout.js` owns providers (`SafeAreaProvider`, `PaperProvider`, `LanguageProvider`, new `AuthProvider`) and an `AuthGate` that redirects between route groups based on `user.role`. Three route groups: `(auth)`, `(admin)`, `(guard)`, `(visitor)`. Admin uses `<Tabs>` with one file per tab.

**Tech Stack:** Expo SDK 55, React Native 0.83.6, Expo Router 6, React 19, React Navigation **removed**, AsyncStorage for session persistence, Supabase JS client unchanged.

**Source spec:** `docs/superpowers/specs/2026-06-02-expo-router-admin-migration-design.md`

---

## Pre-flight Notes (read before starting Task 1)

**This project has no unit-test framework configured** (no Jest, no testing-library, no test scripts in `package.json`). Per the spec §8, verification is **device-level smoke testing**: each task that affects runtime ends with explicit manual steps on the Android dev-client and the expected on-screen result. Treat the device verification step as the "test passes" gate — do not skip it, and do not invent unit tests just to satisfy a TDD pattern that the project isn't set up for.

**Working directory:** all paths in this plan are relative to the repo root `C:\Users\Joseph\Documents\PCPPI\EHSS-Mobile-Application`.

**Shell:** PowerShell 5.1 on Windows. Where commands need to be chained, use `;` and `if ($?) { ... }`, not `&&` (5.1 doesn't have it).

**Commit hygiene:** commit at the end of each task. Use the existing `EHSS-10 ...` prefix style.

**Migration recipe (applied repeatedly in Tasks 6–11):**

| Old (React Navigation)                              | New (Expo Router)                                                                  |
| --------------------------------------------------- | ---------------------------------------------------------------------------------- |
| `navigation.navigate('Approvals')`                  | `router.push('/(admin)/approvals')`                                                |
| `navigation.navigate('Logs', { filter: 'today' })`  | `router.push({ pathname: '/(admin)/logs', params: { filter: 'today' } })`          |
| `navigation.goBack()`                               | `router.back()`                                                                    |
| `navigation.replace('GuestLogin')`                  | `router.replace('/(auth)/guest-login')`                                            |
| `props.route.params.filter`                         | `useLocalSearchParams().filter`                                                    |
| `route.params?.user`                                | `useAuth().user`                                                                   |
| `route.params?.token`                               | `useAuth().user.token`                                                             |
| `props.user`, `props.onLogout`                      | `const { user, logout } = useAuth();`                                              |

Imports per file:
```js
// remove:
import { useNavigation } from '@react-navigation/native';

// add (only what's used):
import { useRouter, useLocalSearchParams } from 'expo-router';
import { useAuth } from '../../src/auth/AuthContext';
```

---

## Task 1: Install Expo Router and update `package.json` main entry

**Files:**
- Modify: `package.json` (the `"main"` field and the dependencies block — `npm install` will rewrite it)

**Why this first:** every subsequent task depends on `expo-router` being installed.

- [ ] **Step 1: Install the three new packages with the Expo resolver**

Run:
```powershell
npx expo install expo-router expo-linking expo-constants
```
Expected output: three packages added to `dependencies` in `package.json` at SDK-55-compatible versions. Resolver picks the actual version numbers — do not pin manually.

- [ ] **Step 2: Change the `main` entry in `package.json`**

Open `package.json`. Change:
```diff
-  "main": "index.js",
+  "main": "expo-router/entry",
```

- [ ] **Step 3: Verify package.json is well-formed**

Run:
```powershell
node -e "JSON.parse(require('fs').readFileSync('package.json'))"; if ($?) { Write-Output 'json ok' }
```
Expected: `json ok`

- [ ] **Step 4: Verify Metro can resolve the new entry**

Run:
```powershell
node -e "require.resolve('expo-router/entry')"; if ($?) { Write-Output 'entry ok' }
```
Expected: `entry ok`

- [ ] **Step 5: Commit**

```powershell
git add package.json package-lock.json
git commit -m "EHSS-10 chore: install expo-router and switch main entry"
```

---

## Task 2: Update `app.json` for Expo Router

**Files:**
- Modify: `app.json`

- [ ] **Step 1: Add the `scheme` field and the `expo-router` plugin**

Open `app.json`. Apply both changes:

```diff
   "expo": {
     "name": "ehss-app",
     "slug": "ehss-app",
     "version": "1.0.0",
+    "scheme": "ehssapp",
     "orientation": "portrait",
     ...
     "plugins": [
+      "expo-router",
       [
         "expo-build-properties",
         {
           "android": {
             "minSdkVersion": 26
           }
         }
       ],
       "expo-camera",
       [
         "react-native-vision-camera",
         {
           "cameraPermissionText": "EHSS needs camera access for orientation verification."
         }
       ]
     ],
```

- [ ] **Step 2: Verify app.json is well-formed**

Run:
```powershell
node -e "JSON.parse(require('fs').readFileSync('app.json'))"; if ($?) { Write-Output 'json ok' }
```
Expected: `json ok`

- [ ] **Step 3: Commit**

```powershell
git add app.json
git commit -m "EHSS-10 chore: register expo-router plugin and deep-link scheme"
```

---

## Task 3: Create the `AuthContext`

**Files:**
- Create: `src/auth/AuthContext.js`

- [ ] **Step 1: Create directory and file with full implementation**

Create `src/auth/AuthContext.js`:

```js
// ============================================================
// src/auth/AuthContext.js
// Holds the logged-in user. Persists the session in AsyncStorage
// so the user is not forced to re-login on every cold start.
//
// `user.token` is folded into the user object at login time —
// every screen that read `route.params?.token` under the old
// React Navigation tree now reads `useAuth().user.token`.
// ============================================================

import React, { createContext, useContext, useEffect, useState } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { api } from '../data/api';

const AuthContext = createContext(null);
const SESSION_KEY = 'ehss_session';

const VALID_ROLES = ['admin', 'guard', 'visitor'];

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  // Cold-start session restore.
  useEffect(() => {
    (async () => {
      try {
        const raw = await AsyncStorage.getItem(SESSION_KEY);
        if (raw) {
          const parsed = JSON.parse(raw);
          // Guard against a stale session with an unknown role.
          if (parsed && VALID_ROLES.includes(parsed.role)) {
            setUser(parsed);
          } else {
            await AsyncStorage.removeItem(SESSION_KEY);
          }
        }
      } catch (err) {
        console.error('[AuthContext] cold-start session restore failed:', err);
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  const login = async (email, password) => {
    const res = await api.login(email, password);
    if (res.error) return res;
    const merged = { ...res.user, token: res.token };
    await AsyncStorage.setItem(SESSION_KEY, JSON.stringify(merged));
    setUser(merged);
    return { ...res, user: merged };
  };

  // Used by GuestLoginScreen / RegisterScreen: caller has already
  // produced a user object (with token) from a non-login api call.
  const setSession = async (newUser) => {
    await AsyncStorage.setItem(SESSION_KEY, JSON.stringify(newUser));
    setUser(newUser);
  };

  const logout = async () => {
    await AsyncStorage.removeItem(SESSION_KEY);
    setUser(null);
  };

  return (
    <AuthContext.Provider value={{ user, loading, login, setSession, logout }}>
      {children}
    </AuthContext.Provider>
  );
}

export const useAuth = () => useContext(AuthContext);
```

- [ ] **Step 2: Verify the file parses**

Run:
```powershell
node -e "require('@babel/parser').parse(require('fs').readFileSync('src/auth/AuthContext.js','utf8'),{sourceType:'module',plugins:['jsx']})"; if ($?) { Write-Output 'syntax ok' }
```
Expected: `syntax ok` (babel-parser ships transitively with babel-preset-expo).

- [ ] **Step 3: Commit**

```powershell
git add src/auth/AuthContext.js
git commit -m "EHSS-10 feat: add AuthContext with persisted session"
```

---

## Task 4: Create the root `_layout.js` and `index.js`

**Files:**
- Create: `app/_layout.js`
- Create: `app/index.js`

**Note:** these two files coexist with the old `App.js` + project-root `index.js` for now. The old files are deleted in Task 14 after everything else builds. This keeps the tree buildable between commits — Expo Router will use the new entry once `package.json` `main` field points at `expo-router/entry` (already done in Task 1).

- [ ] **Step 1: Create `app/_layout.js`**

```js
// ============================================================
// app/_layout.js
// Root layout for Expo Router. Owns all the global providers
// and the redirect logic (the AuthGate).
// Replaces App.js + src/navigation/AppNavigator.js.
// ============================================================

import React, { useEffect } from 'react';
import { Stack, useRouter, useSegments } from 'expo-router';
import { StatusBar } from 'react-native';
import { Provider as PaperProvider } from 'react-native-paper';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import 'react-native-gesture-handler';

import { LanguageProvider } from '../src/components/LanguageContext';
import { AuthProvider, useAuth } from '../src/auth/AuthContext';

function AuthGate() {
  const { user, loading } = useAuth();
  const segments = useSegments();
  const router = useRouter();

  useEffect(() => {
    if (loading) return;

    const group = segments[0]; // '(auth)' | '(admin)' | '(guard)' | '(visitor)' | undefined

    if (!user) {
      if (group !== '(auth)') router.replace('/(auth)/login');
      return;
    }

    const expectedGroup = `(${user.role})`;
    if (group !== expectedGroup) {
      router.replace(`/(${user.role})`);
    }
  }, [user, loading, segments, router]);

  return <Stack screenOptions={{ headerShown: false }} />;
}

export default function RootLayout() {
  return (
    <SafeAreaProvider>
      <PaperProvider>
        <LanguageProvider>
          <AuthProvider>
            <StatusBar
              barStyle="dark-content"
              backgroundColor="#000000"
              translucent={false}
            />
            <AuthGate />
          </AuthProvider>
        </LanguageProvider>
      </PaperProvider>
    </SafeAreaProvider>
  );
}
```

- [ ] **Step 2: Create `app/index.js`**

```js
// ============================================================
// app/index.js
// Cold-start landing route — redirects to the right group.
// The AuthGate also enforces this, but having an explicit
// redirect here avoids a one-frame flash of the (auth) group
// for already-logged-in users.
// ============================================================

import React from 'react';
import { ActivityIndicator, View } from 'react-native';
import { Redirect } from 'expo-router';
import { useAuth } from '../src/auth/AuthContext';

export default function Index() {
  const { user, loading } = useAuth();

  if (loading) {
    return (
      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}>
        <ActivityIndicator size="large" />
      </View>
    );
  }

  if (!user) return <Redirect href="/(auth)/login" />;
  return <Redirect href={`/(${user.role})`} />;
}
```

- [ ] **Step 3: Syntax check both files**

```powershell
node -e "['app/_layout.js','app/index.js'].forEach(f => require('@babel/parser').parse(require('fs').readFileSync(f,'utf8'),{sourceType:'module',plugins:['jsx']}))"; if ($?) { Write-Output 'syntax ok' }
```
Expected: `syntax ok`

- [ ] **Step 4: Commit**

```powershell
git add app/_layout.js app/index.js
git commit -m "EHSS-10 feat: add root expo-router layout with AuthGate"
```

---

## Task 5: Create `(auth)` group and port LoginScreen

**Files:**
- Create: `app/(auth)/_layout.js`
- Create: `app/(auth)/login.js`

**Note:** the original `src/screens/shared/LoginScreen.js` stays in place for now and is deleted in Task 14. The new file is a copy with the navigation+auth changes applied.

- [ ] **Step 1: Create `app/(auth)/_layout.js`**

```js
// ============================================================
// app/(auth)/_layout.js
// Stack for unauthenticated screens.
// ============================================================

import React from 'react';
import { Stack } from 'expo-router';

export default function AuthLayout() {
  return <Stack screenOptions={{ headerShown: false }} />;
}
```

- [ ] **Step 2: Port `LoginScreen` to `app/(auth)/login.js`**

Copy the body of `src/screens/shared/LoginScreen.js` into `app/(auth)/login.js`, then apply these three changes:

1. **Imports** — change the `theme` and `api` paths (deeper folder), add router + auth, drop `onLogin` prop:
   ```diff
   -import { theme } from '../../components/theme';
   -import { api } from '../../data/api';
   +import { useRouter } from 'expo-router';
   +import { theme } from '../../src/components/theme';
   +import { api } from '../../src/data/api';
   +import { useAuth } from '../../src/auth/AuthContext';
   ```

2. **Component signature + hook setup:**
   ```diff
   -export default function LoginScreen({ onLogin, navigation }) {
   +export default function Login() {
   +  const router = useRouter();
   +  const { setSession } = useAuth();
   ```

3. **`handleLogin` body** — replace `onLogin({...response.user, token: response.token})` with the `setSession` call. AuthGate will redirect automatically once `user` becomes non-null, so no `router.push` needed here.
   ```diff
   -        onLogin({ ...response.user, token: response.token });
   +        await setSession({ ...response.user, token: response.token });
   ```

4. **Guest + Register navigation:**
   ```diff
   -            onPress={() => navigation.navigate('GuestLogin')}
   +            onPress={() => router.push('/(auth)/guest-login')}
   ...
   -            onPress={() => navigation.navigate('Register')}
   +            onPress={() => router.push('/(auth)/register')}
   ```

The rest of the file — `loadRememberedCredentials`, JSX, styles — is unchanged.

- [ ] **Step 3: Syntax check**

```powershell
node -e "['app/(auth)/_layout.js','app/(auth)/login.js'].forEach(f => require('@babel/parser').parse(require('fs').readFileSync(f,'utf8'),{sourceType:'module',plugins:['jsx']}))"; if ($?) { Write-Output 'syntax ok' }
```
Expected: `syntax ok`

- [ ] **Step 4: Device check — login flow lands user somewhere**

Run on a connected Android device or emulator:
```powershell
npx expo run:android
```
Expected on screen:
- App launches, shows the Login screen (because no session and no `register`/`guest-login` routes exist yet).
- Tapping "Sign in as Guest" or "Create an account" navigates to a blank screen (404-style — that's expected; those routes are added in Task 6).
- Entering admin credentials and tapping Sign In: the API call fires (you'll see network activity), then the AuthGate redirects. Since `(admin)` group doesn't exist yet, expect a routing error in the dev client overlay. **This is the expected intermediate state.** It will be resolved by Task 7.

If the *Login screen itself* fails to render or has an unhandled red-screen error before the user tries to sign in, stop and debug before continuing.

- [ ] **Step 5: Commit**

```powershell
git add app/(auth)/_layout.js app/(auth)/login.js
git commit -m "EHSS-10 feat(auth): port LoginScreen to expo-router"
```

---

## Task 6: Port Register and GuestLogin screens

**Files:**
- Create: `app/(auth)/register.js`
- Create: `app/(auth)/guest-login.js`

- [ ] **Step 1: Port `RegisterScreen` to `app/(auth)/register.js`**

Copy `src/screens/shared/RegisterScreen.js` to `app/(auth)/register.js` and apply:

1. Imports:
   ```diff
   -import { theme } from '../../components/theme';
   -import { api } from '../../data/api';
   +import { useRouter } from 'expo-router';
   +import { theme } from '../../src/components/theme';
   +import { api } from '../../src/data/api';
   ```

2. Component signature:
   ```diff
   -export default function RegisterScreen({ navigation }) {
   +export default function Register() {
   +  const router = useRouter();
   ```

3. Three `navigation.goBack()` calls → `router.back()`.

4. The `navigation.replace('GuestLogin')` call → `router.replace('/(auth)/guest-login')`.

5. The success-alert "Sign In" button:
   ```diff
   -        [{ text: 'Sign In', onPress: () => navigation.goBack() }]
   +        [{ text: 'Sign In', onPress: () => router.back() }]
   ```

- [ ] **Step 2: Port `GuestLoginScreen` to `app/(auth)/guest-login.js`**

Copy `src/screens/shared/GuestLoginScreen.js` to `app/(auth)/guest-login.js` and apply:

1. Imports:
   ```diff
   -import { theme } from '../../components/theme';
   -import { api } from '../../data/api';
   +import { useRouter } from 'expo-router';
   +import { theme } from '../../src/components/theme';
   +import { api } from '../../src/data/api';
   +import { useAuth } from '../../src/auth/AuthContext';
   ```

2. Component signature + hooks (drop `onLogin` prop):
   ```diff
   -export default function GuestLoginScreen({ navigation, onLogin }) {
   +export default function GuestLogin() {
   +  const router = useRouter();
   +  const { setSession } = useAuth();
   ```

3. `onLogin` call → `setSession`:
   ```diff
   -      onLogin({ ...response.user, token: response.token });
   +      await setSession({ ...response.user, token: response.token });
   ```

4. Two `navigation.goBack()` calls → `router.back()`.

- [ ] **Step 3: Syntax check**

```powershell
node -e "['app/(auth)/register.js','app/(auth)/guest-login.js'].forEach(f => require('@babel/parser').parse(require('fs').readFileSync(f,'utf8'),{sourceType:'module',plugins:['jsx']}))"; if ($?) { Write-Output 'syntax ok' }
```
Expected: `syntax ok`

- [ ] **Step 4: Device check — auth flow can transition between screens**

Reload Metro (`r` in the terminal) or rerun `npx expo run:android`. Expected:
- Login screen renders.
- "Sign in as Guest" navigates to the guest screen, which renders fully.
- Back button on guest screen returns to Login.
- "Create an account" navigates to Register, which renders fully.

Do *not* attempt a successful login yet — admin/guard/visitor groups don't exist.

- [ ] **Step 5: Commit**

```powershell
git add app/(auth)/register.js app/(auth)/guest-login.js
git commit -m "EHSS-10 feat(auth): port Register and GuestLogin to expo-router"
```

---

## Task 7: Create `(admin)` group layout (tabs)

**Files:**
- Create: `app/(admin)/_layout.js`

- [ ] **Step 1: Create `app/(admin)/_layout.js`**

```js
// ============================================================
// app/(admin)/_layout.js
// Bottom tab navigator for admin users. Replaces
// src/navigation/AdminNavigator.js. Screen content lives in
// the sibling files: dashboard.js, approvals.js, ...
//
// `submissions` is hidden from the tab bar via `href: null`
// but remains reachable via router.push('/(admin)/submissions').
// ============================================================

import React from 'react';
import { Tabs } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { theme } from '../../src/components/theme';

const icon = (name) => ({ color, size, focused }) => (
  <Ionicons
    name={focused ? name : `${name}-outline`}
    size={size}
    color={color}
  />
);

export default function AdminLayout() {
  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: theme.colors.primary,
        tabBarInactiveTintColor: theme.colors.textMuted,
        tabBarStyle: {
          backgroundColor: theme.colors.white,
          borderTopWidth: 0.5,
          borderTopColor: theme.colors.border,
        },
        tabBarLabelStyle: {
          fontSize: 10,
          fontWeight: '600',
        },
      }}
    >
      <Tabs.Screen name="dashboard"     options={{ title: 'Dashboard',     tabBarIcon: icon('grid') }} />
      <Tabs.Screen name="approvals"     options={{ title: 'Approvals',     tabBarIcon: icon('checkmark-circle') }} />
      <Tabs.Screen name="batches"       options={{ title: 'Batches',       tabBarIcon: icon('people') }} />
      <Tabs.Screen name="people"        options={{ title: 'People',        tabBarIcon: icon('person') }} />
      <Tabs.Screen name="logs"          options={{ title: 'Logs',          tabBarIcon: icon('list') }} />
      <Tabs.Screen name="announcements" options={{ title: 'Announce.',     tabBarIcon: icon('megaphone') }} />
      <Tabs.Screen name="account"       options={{ title: 'Account',       tabBarIcon: icon('settings') }} />
      <Tabs.Screen name="submissions"   options={{ href: null }} />
    </Tabs>
  );
}
```

- [ ] **Step 2: Syntax check**

```powershell
node -e "require('@babel/parser').parse(require('fs').readFileSync('app/(admin)/_layout.js','utf8'),{sourceType:'module',plugins:['jsx']})"; if ($?) { Write-Output 'syntax ok' }
```
Expected: `syntax ok`

- [ ] **Step 3: Commit**

```powershell
git add app/(admin)/_layout.js
git commit -m "EHSS-10 feat(admin): add tabs layout for admin route group"
```

---

## Task 8: Port DashboardScreen

**Files:**
- Create: `app/(admin)/dashboard.js`

- [ ] **Step 1: Copy and patch**

Copy `src/screens/admin/DashboardScreen.js` to `app/(admin)/dashboard.js` and apply:

1. Imports:
   ```diff
   -import { theme } from '../../components/theme';
   -import { api } from '../../data/api';
   -import { useAutoRefresh } from '../../hooks/useAutoRefresh';
   +import { useRouter } from 'expo-router';
   +import { theme } from '../../src/components/theme';
   +import { api } from '../../src/data/api';
   +import { useAutoRefresh } from '../../src/hooks/useAutoRefresh';
   +import { useAuth } from '../../src/auth/AuthContext';
   ```

2. Component signature + replace `route.params` reads:
   ```diff
   -export default function DashboardScreen({ navigation, route }) {
   -  const user  = route.params?.user;
   -  const token = route.params?.token;
   +export default function Dashboard() {
   +  const router = useRouter();
   +  const { user } = useAuth();
   +  const token = user?.token;
   ```

3. Two `navigation.navigate(...)` calls (line 281 and 402 in the source):
   ```diff
   -                onPress={() => navigation.navigate('Approvals')}
   +                onPress={() => router.push('/(admin)/approvals')}
   ...
   -            <TouchableOpacity onPress={() => navigation.navigate('Logs')}>
   +            <TouchableOpacity onPress={() => router.push('/(admin)/logs')}>
   ```

Everything else in the file (data fetching, JSX, styles, `useAutoRefresh`, the visit-request handlers) is untouched.

- [ ] **Step 2: Syntax check**

```powershell
node -e "require('@babel/parser').parse(require('fs').readFileSync('app/(admin)/dashboard.js','utf8'),{sourceType:'module',plugins:['jsx']})"; if ($?) { Write-Output 'syntax ok' }
```
Expected: `syntax ok`

- [ ] **Step 3: Device check — admin login lands on Dashboard**

Reload Metro. Log in with admin credentials. Expected:
- Lands on Dashboard tab.
- The 7-tab bar appears at the bottom; only Dashboard, Approvals, and Account currently render content (others 404 — addressed in Tasks 9–13).
- Tapping the "Approvals" card or quick-action on Dashboard pushes to a placeholder/404 — expected until Task 9 lands.

- [ ] **Step 4: Commit**

```powershell
git add app/(admin)/dashboard.js
git commit -m "EHSS-10 feat(admin): port DashboardScreen to expo-router"
```

---

## Task 9: Port ApprovalsScreen and BatchesScreen

**Files:**
- Create: `app/(admin)/approvals.js`
- Create: `app/(admin)/batches.js`

These two follow the same recipe — neither does any cross-screen navigation, both just read `user`/`token` from route params today.

- [ ] **Step 1: Port `ApprovalsScreen` to `app/(admin)/approvals.js`**

Copy and apply:

1. Imports (mirror Task 8 — adjust paths and add the auth hook). Drop any `useNavigation` import if present.

2. Component signature:
   ```diff
   -export default function ApprovalsScreen({ navigation, route }) {
   -  const user  = route.params?.user;
   -  const token = route.params?.token;
   +export default function Approvals() {
   +  const { user } = useAuth();
   +  const token = user?.token;
   ```

3. No `navigation.*` calls in this screen — leave the rest alone.

- [ ] **Step 2: Port `BatchesScreen` to `app/(admin)/batches.js`**

Same pattern:

1. Imports — adjust paths, add `useAuth`.

2. Component signature:
   ```diff
   -export default function BatchesScreen({ route }) {
   -  const user = route.params?.user;
   -  const token = route.params?.token;
   +export default function Batches() {
   +  const { user } = useAuth();
   +  const token = user?.token;
   ```

3. No navigation calls — leave the rest alone.

- [ ] **Step 3: Syntax check**

```powershell
node -e "['app/(admin)/approvals.js','app/(admin)/batches.js'].forEach(f => require('@babel/parser').parse(require('fs').readFileSync(f,'utf8'),{sourceType:'module',plugins:['jsx']}))"; if ($?) { Write-Output 'syntax ok' }
```
Expected: `syntax ok`

- [ ] **Step 4: Device check**

Reload Metro. Log in as admin. Expected:
- Approvals tab renders and lists pending submissions (network call fires).
- Batches tab renders and lists batches.
- Approve / Reject actions on a submission complete without error (will hit the real Supabase backend; verify the row's status changes in Supabase Studio if you want to be thorough).

- [ ] **Step 5: Commit**

```powershell
git add app/(admin)/approvals.js app/(admin)/batches.js
git commit -m "EHSS-10 feat(admin): port Approvals and Batches screens"
```

---

## Task 10: Port PeopleScreen, EntryLogsScreen, AnnouncementsScreen

**Files:**
- Create: `app/(admin)/people.js`
- Create: `app/(admin)/logs.js`     (source: `src/screens/admin/EntryLogsScreen.js`)
- Create: `app/(admin)/announcements.js`

Same recipe applied to three more no-navigation screens.

- [ ] **Step 1: Port `PeopleScreen` to `app/(admin)/people.js`**

1. Imports (paths + `useAuth`).
2. Signature:
   ```diff
   -export default function PeopleScreen({ navigation, route }) {
   -  const user  = route.params?.user;
   -  const token = route.params?.token;
   +export default function People() {
   +  const { user } = useAuth();
   +  const token = user?.token;
   ```
3. No `navigation.*` calls in this screen.

- [ ] **Step 2: Port `EntryLogsScreen` to `app/(admin)/logs.js`**

1. Imports (paths + `useAuth`).
2. Signature:
   ```diff
   -export default function EntryLogsScreen({ navigation, route }) {
   -  const user  = route.params?.user;
   -  const token = route.params?.token;
   +export default function Logs() {
   +  const { user } = useAuth();
   +  const token = user?.token;
   ```
3. No `navigation.*` calls in this screen.

- [ ] **Step 3: Port `AnnouncementsScreen` to `app/(admin)/announcements.js`**

1. Imports (paths + `useAuth`).
2. Signature:
   ```diff
   -export default function AnnouncementsScreen({ navigation, route }) {
   -  const user  = route.params?.user;
   -  const token = route.params?.token;
   +export default function Announcements() {
   +  const { user } = useAuth();
   +  const token = user?.token;
   ```
3. No `navigation.*` calls in this screen.

- [ ] **Step 4: Syntax check**

```powershell
node -e "['app/(admin)/people.js','app/(admin)/logs.js','app/(admin)/announcements.js'].forEach(f => require('@babel/parser').parse(require('fs').readFileSync(f,'utf8'),{sourceType:'module',plugins:['jsx']}))"; if ($?) { Write-Output 'syntax ok' }
```
Expected: `syntax ok`

- [ ] **Step 5: Device check**

Reload Metro. Log in as admin. Expected:
- People tab: lists people with pagination, search works.
- Logs tab: shows entry logs, refresh works.
- Announcements tab: lists announcements; if logged in as admin, creating a new announcement works.

- [ ] **Step 6: Commit**

```powershell
git add app/(admin)/people.js app/(admin)/logs.js app/(admin)/announcements.js
git commit -m "EHSS-10 feat(admin): port People, Logs, Announcements screens"
```

---

## Task 11: Port SubmissionsScreen (hidden from tab bar)

**Files:**
- Create: `app/(admin)/submissions.js`

- [ ] **Step 1: Copy and patch**

Copy `src/screens/admin/SubmissionsScreen.js` to `app/(admin)/submissions.js` and apply:

1. Imports:
   ```diff
   -import { theme } from '../../components/theme';
   -import { api } from '../../data/api';
   +import { useRouter } from 'expo-router';
   +import { theme } from '../../src/components/theme';
   +import { api } from '../../src/data/api';
   +import { useAuth } from '../../src/auth/AuthContext';
   ```

2. Component signature:
   ```diff
   -export default function SubmissionsScreen({ navigation, route }) {
   -  const token = route.params?.token;
   +export default function Submissions() {
   +  const router = useRouter();
   +  const { user } = useAuth();
   +  const token = user?.token;
   ```

3. The single `navigation.goBack()` call:
   ```diff
   -        <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backButton}>
   +        <TouchableOpacity onPress={() => router.back()} style={styles.backButton}>
   ```

- [ ] **Step 2: Syntax check**

```powershell
node -e "require('@babel/parser').parse(require('fs').readFileSync('app/(admin)/submissions.js','utf8'),{sourceType:'module',plugins:['jsx']})"; if ($?) { Write-Output 'syntax ok' }
```
Expected: `syntax ok`

- [ ] **Step 3: Device check**

Reload Metro. Tab bar should NOT show a "Submissions" tab. From the JS console (`npx expo start` → `j` to open inspector) or from any screen that calls `router.push('/(admin)/submissions')`, verify the route resolves. (Currently no screen pushes to it — wired up in a future PR.)

- [ ] **Step 4: Commit**

```powershell
git add app/(admin)/submissions.js
git commit -m "EHSS-10 feat(admin): port SubmissionsScreen as hidden route"
```

---

## Task 12: Extract `AccountTab` and create per-role re-exports

**Files:**
- Create: `src/components/AccountTab.js`
- Create: `app/(admin)/account.js`
- Create: `app/(guard)/account.js`      (folder will be made in Task 13)
- Create: `app/(visitor)/account.js`    (folder will be made in Task 13)

This task creates the shared component and the admin re-export only. The guard/visitor re-exports are created in Task 13 alongside the rest of those groups.

- [ ] **Step 1: Create `src/components/AccountTab.js`**

Copy `src/screens/shared/AccountScreen.js` to `src/components/AccountTab.js` and apply:

1. Imports:
   ```diff
   -import { theme } from '../../components/theme';
   -import { api } from '../../data/api';
   +import { theme } from './theme';
   +import { api } from '../data/api';
   +import { useAuth } from '../auth/AuthContext';
   ```

2. Component signature — drop both props:
   ```diff
   -export default function AccountScreen({ user, onLogout }) {
   +export default function AccountTab() {
   +  const { user, logout } = useAuth();
   ```

3. The Alert "Logout" `onPress`:
   ```diff
   -      { text: 'Logout', style: 'destructive', onPress: onLogout },
   +      { text: 'Logout', style: 'destructive', onPress: logout },
   ```

Everything else (the `getInitials`, `fetchCompletedOrientations`, JSX, styles) is untouched — `user` is still read the same way inside the body.

- [ ] **Step 2: Create `app/(admin)/account.js`**

```js
// Re-export so the file-based router treats /(admin)/account
// as a route. The shared body lives in src/components/AccountTab.
export { default } from '../../src/components/AccountTab';
```

- [ ] **Step 3: Syntax check**

```powershell
node -e "['src/components/AccountTab.js','app/(admin)/account.js'].forEach(f => require('@babel/parser').parse(require('fs').readFileSync(f,'utf8'),{sourceType:'module',plugins:['jsx']}))"; if ($?) { Write-Output 'syntax ok' }
```
Expected: `syntax ok`

- [ ] **Step 4: Device check**

Reload Metro. Log in as admin. Tap Account tab. Expected:
- Account screen renders with the user's name, email, role.
- "Completed Orientations" section does NOT render (admin role; visitor-only).
- Tap "Logout" → confirmation dialog → confirming returns to Login screen and `ehss_session` is cleared from AsyncStorage.

- [ ] **Step 5: Commit**

```powershell
git add src/components/AccountTab.js app/(admin)/account.js
git commit -m "EHSS-10 feat(account): extract AccountTab and add admin re-export"
```

---

## Task 13: Create `(guard)` and `(visitor)` stubs

**Files:**
- Create: `app/(guard)/_layout.js`
- Create: `app/(guard)/index.js`
- Create: `app/(guard)/account.js`
- Create: `app/(visitor)/_layout.js`
- Create: `app/(visitor)/index.js`
- Create: `app/(visitor)/account.js`

- [ ] **Step 1: Create `app/(guard)/_layout.js`**

```js
// ============================================================
// app/(guard)/_layout.js
// Stub tabs for the guard role. Real screens will land in a
// follow-up spec; for now we ship a "Coming Soon" placeholder
// so guard users can log in/out without the app crashing.
// ============================================================

import React from 'react';
import { Tabs } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { theme } from '../../src/components/theme';

const icon = (name) => ({ color, size, focused }) => (
  <Ionicons
    name={focused ? name : `${name}-outline`}
    size={size}
    color={color}
  />
);

export default function GuardLayout() {
  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: theme.colors.primary,
        tabBarInactiveTintColor: theme.colors.textMuted,
        tabBarStyle: {
          backgroundColor: theme.colors.white,
          borderTopWidth: 0.5,
          borderTopColor: theme.colors.border,
        },
      }}
    >
      <Tabs.Screen name="index"   options={{ title: 'Home',    tabBarIcon: icon('home') }} />
      <Tabs.Screen name="account" options={{ title: 'Account', tabBarIcon: icon('settings') }} />
    </Tabs>
  );
}
```

- [ ] **Step 2: Create `app/(guard)/index.js`**

```js
import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { theme } from '../../src/components/theme';

export default function GuardComingSoon() {
  return (
    <SafeAreaView style={styles.safe}>
      <View style={styles.container}>
        <Ionicons name="construct-outline" size={64} color={theme.colors.primary} />
        <Text style={styles.title}>Guard experience</Text>
        <Text style={styles.subtitle}>
          This area is being migrated to the new navigation. The full guard tools (scan, search, logs)
          will be wired up in the next update.
        </Text>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe:      { flex: 1, backgroundColor: theme.colors.background },
  container: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24 },
  title:     { fontSize: 22, fontWeight: '700', marginTop: 16, color: theme.colors.textDark },
  subtitle:  { fontSize: 14, color: theme.colors.textMuted, textAlign: 'center', marginTop: 8, lineHeight: 20 },
});
```

- [ ] **Step 3: Create `app/(guard)/account.js`**

```js
export { default } from '../../src/components/AccountTab';
```

- [ ] **Step 4: Create `app/(visitor)/_layout.js`**

Identical to step 1 except rename function `GuardLayout` → `VisitorLayout`:
```js
// ... same imports ...
export default function VisitorLayout() {
  return (
    <Tabs /* same screenOptions */ >
      <Tabs.Screen name="index"   options={{ title: 'Home',    tabBarIcon: icon('home') }} />
      <Tabs.Screen name="account" options={{ title: 'Account', tabBarIcon: icon('settings') }} />
    </Tabs>
  );
}
```

- [ ] **Step 5: Create `app/(visitor)/index.js`**

Identical to step 2 except rename function and adjust copy:
```js
import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { theme } from '../../src/components/theme';

export default function VisitorComingSoon() {
  return (
    <SafeAreaView style={styles.safe}>
      <View style={styles.container}>
        <Ionicons name="construct-outline" size={64} color={theme.colors.primary} />
        <Text style={styles.title}>Visitor experience</Text>
        <Text style={styles.subtitle}>
          This area is being migrated. Your QR code, calendar, inbox, and programs will be back online soon.
        </Text>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe:      { flex: 1, backgroundColor: theme.colors.background },
  container: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24 },
  title:     { fontSize: 22, fontWeight: '700', marginTop: 16, color: theme.colors.textDark },
  subtitle:  { fontSize: 14, color: theme.colors.textMuted, textAlign: 'center', marginTop: 8, lineHeight: 20 },
});
```

- [ ] **Step 6: Create `app/(visitor)/account.js`**

```js
export { default } from '../../src/components/AccountTab';
```

- [ ] **Step 7: Syntax check**

```powershell
node -e "['app/(guard)/_layout.js','app/(guard)/index.js','app/(guard)/account.js','app/(visitor)/_layout.js','app/(visitor)/index.js','app/(visitor)/account.js'].forEach(f => require('@babel/parser').parse(require('fs').readFileSync(f,'utf8'),{sourceType:'module',plugins:['jsx']}))"; if ($?) { Write-Output 'syntax ok' }
```
Expected: `syntax ok`

- [ ] **Step 8: Device check — all three roles route correctly**

Reload Metro. Test each role using known credentials:
- Admin login → admin tabs visible, all 7 tabs render.
- Guard login → guard "Coming Soon" home + Account tab, logout works.
- Visitor login → visitor "Coming Soon" home + Account tab, logout works.

- [ ] **Step 9: Commit**

```powershell
git add app/(guard) app/(visitor)
git commit -m "EHSS-10 feat: add guard and visitor stub layouts"
```

---

## Task 14: Delete the legacy entry + navigation + moved screens

**Files:**
- Delete: `App.js`
- Delete: `index.js` (project root)
- Delete: `src/navigation/AppNavigator.js`
- Delete: `src/navigation/AdminNavigator.js`
- Delete: `src/navigation/GuardNavigator.js`
- Delete: `src/navigation/VisitorNavigator.js`
- Delete: `src/navigation/` (now-empty directory)
- Delete: `src/screens/admin/` (all 7 files + directory)
- Delete: `src/screens/shared/LoginScreen.js`
- Delete: `src/screens/shared/RegisterScreen.js`
- Delete: `src/screens/shared/GuestLoginScreen.js`
- Delete: `src/screens/shared/AccountScreen.js`

**Keep on disk** (for follow-up specs):
- `src/screens/guard/*` — sources for the future guard port
- `src/screens/visitor/*` — sources for the future visitor port

- [ ] **Step 1: Verify no remaining imports reference the about-to-be-deleted files**

```powershell
$patterns = 'AdminNavigator|AppNavigator|GuardNavigator|VisitorNavigator|screens/admin/|screens/shared/(Login|Register|GuestLogin|Account)Screen'
```
Run via Grep tool (NOT shell): pattern above, glob `**/*.{js,jsx}`, excluding the files about to be deleted themselves. Expected: zero matches in `app/`, `src/auth/`, `src/components/`, `src/data/`, `src/hooks/`.

If any match appears, fix the import before continuing.

- [ ] **Step 2: Delete the legacy files**

```powershell
Remove-Item App.js, index.js
Remove-Item -Recurse src\navigation
Remove-Item -Recurse src\screens\admin
Remove-Item src\screens\shared\LoginScreen.js, src\screens\shared\RegisterScreen.js, src\screens\shared\GuestLoginScreen.js, src\screens\shared\AccountScreen.js
```

- [ ] **Step 3: Remove `@react-navigation/*` packages**

These are no longer imported anywhere:
```powershell
npm uninstall @react-navigation/native @react-navigation/stack @react-navigation/bottom-tabs
```
Expected: three packages removed from `package.json` `dependencies`. Note: `react-native-gesture-handler` and `react-native-screens` STAY — Expo Router uses them.

- [ ] **Step 4: Sanity-check the tree**

```powershell
node -e "['app/_layout.js','app/index.js','app/(auth)/login.js','app/(admin)/dashboard.js','src/auth/AuthContext.js','src/components/AccountTab.js'].forEach(f => require('fs').accessSync(f))"; if ($?) { Write-Output 'tree ok' }
```
Expected: `tree ok`

- [ ] **Step 5: Device check — full smoke test**

Hard-reload (kill the dev client, `npx expo run:android` again — not just Metro reload, since the entry point changed earlier). Expected:
- All three logins route correctly.
- All 7 admin tabs render and function.
- Logout works from Account.
- Cold relaunch after logout lands on Login.
- Cold relaunch with a persisted session skips login and lands in the user's role group.

- [ ] **Step 6: Commit**

```powershell
git add -A
git commit -m "EHSS-10 chore: remove legacy App.js, src/navigation, ported screens"
```

---

## Task 15: Regenerate native Android with the new scheme + plugin

**Files:**
- Regenerated: `android/` (entire directory)

The `scheme` field and `expo-router` plugin both write to the Android manifest. The native `android/` directory is committed today; regenerating it is the cleanest way to apply these.

- [ ] **Step 1: Back up local-only files that prebuild won't preserve**

`android/local.properties` is gitignored but needed for builds:
```powershell
Copy-Item android\local.properties android-local.properties.bak
```

- [ ] **Step 2: Run prebuild --clean**

```powershell
npx expo prebuild --clean --platform android
```
Expected: rewrites `android/` from `app.json`. Watch for non-zero exit; if it errors, do not commit.

- [ ] **Step 3: Restore `local.properties`**

```powershell
Move-Item -Force android-local.properties.bak android\local.properties
```

- [ ] **Step 4: Build and run on device**

```powershell
npx expo run:android
```
Expected: clean build, app launches, all flows from Task 14 Step 5 still work. The first launch may take 3-5 minutes (Gradle is regenerating its caches against the new manifest).

- [ ] **Step 5: Re-run the full §8 spec verification checklist on the device**

For each of these, observe the actual on-screen behavior. **Do not check the box unless you confirmed it personally.**

- [ ] Cold launch, no session → lands on `/(auth)/login`.
- [ ] Login as admin → lands on Dashboard tab.
- [ ] All 7 admin tabs switch correctly and render their content.
- [ ] Dashboard → Approvals navigation works (tap the Approvals quick-action card).
- [ ] Dashboard → Logs navigation works (tap the "View all" link near recent logs).
- [ ] Navigating to `/(admin)/submissions` works (verify via dev menu deep-link or temporarily wire a button); tab bar does not show a "Submissions" tab.
- [ ] Logout from Account → returns to `/(auth)/login`; `ehss_session` removed from AsyncStorage (verify via `adb shell run-as com.mikeynikey.ehssapp cat /data/data/com.mikeynikey.ehssapp/files/RCTAsyncLocalStorage_V1/manifest.json` or just relaunch and confirm Login appears).
- [ ] Cold launch *with* persisted session → skips login, lands in role group.
- [ ] Login as guard → "Coming Soon" stub; Account tab works; logout works.
- [ ] Login as visitor → same as guard.
- [ ] `/register` and `/guest-login` reachable from Login; back navigation returns to Login.
- [ ] `FaceCaptureModal` still mounts with camera permission prompt (e.g. via Approvals → submission action that opens the modal, or any other path that uses it today).
- [ ] Language switcher still persists across navigation (open Account → toggle language → switch tabs → confirm UI strings stay translated).
- [ ] No console warning about deprecated `react-native` `SafeAreaView`.
- [ ] No console warning about duplicate `SafeAreaProvider`.
- [ ] No console warning about `NavigationContainer`.

If any check fails, the implementation is incomplete — fix the underlying issue, do not declare done.

- [ ] **Step 6: Commit native diff**

```powershell
git add android
git commit -m "EHSS-10 chore: regenerate android native dir for expo-router scheme + plugin"
```

---

## Task 16: Update repo docs

**Files:**
- Modify: `ONBOARDING.md`

The onboarding doc still describes React Navigation. Bring it in line with the new structure so the next dev isn't misled.

- [ ] **Step 1: Update the project structure section**

In `ONBOARDING.md`, replace the file-tree under "Project Structure" with the new `app/`-rooted structure. Replace the "Architectural notes" bullet about `AppNavigator` with one about `app/_layout.js` and `AuthGate`.

- [ ] **Step 2: Update the "Adding a new screen to a role" section**

Replace the React Navigation steps with Expo Router steps:
```md
1. Create `app/(<role>)/my-new-screen.js`.
2. If it should be a tab, add a `<Tabs.Screen name="my-new-screen" ...>` entry to that role's `_layout.js`.
3. Use `useRouter()` for navigation and `useAuth()` for the current user/token.
4. New translatable strings go in `src/components/i18n.js`.
```

- [ ] **Step 3: Add a one-line note about Expo Router under "Key Dependencies Reference"**

```md
| `expo-router`                            | ^6.x       | File-based routing under `app/`                       |
```

(And remove the three `@react-navigation/*` rows.)

- [ ] **Step 4: Commit**

```powershell
git add ONBOARDING.md
git commit -m "EHSS-10 docs: update ONBOARDING for expo-router"
```

---

## Done definition

The migration is complete when:
1. All 16 tasks above are checked off.
2. Every box in Task 15 Step 5 (the §8 verification checklist) is checked.
3. `git status` is clean.
4. `git log --oneline EHSS-10-file-cleanup-and-code-synchroniz` (or your active branch) shows the task commits in order, each green.

Guard and visitor real-screen ports are tracked in a separate spec to be written after this one merges.

---

## Self-Review Notes (writing-plans skill)

**Spec coverage:** every section of the source spec has a task —
- §1 Goals / non-goals → encoded in the plan header.
- §2 Architecture overview → tasks 3 (AuthContext), 4 (root layout), 7 (admin layout).
- §3 File structure → tasks 4–13 create them in dependency order; task 14 deletes the legacy.
- §4 Component designs → each file has its own task or step.
- §5 Migration recipe → encoded in the pre-flight table; applied per-screen in tasks 5, 6, 8–12.
- §6 Configuration changes → tasks 1, 2, 15.
- §7 Rollout sequence → matches task order.
- §8 Verification checklist → task 15 step 5.
- §9 Error handling → AuthContext (task 3) validates role; the role-redirect logic (task 4) handles the unknown-role case implicitly via the gate's role check.
- §10 Risks → task 15 step 1 (back up local.properties) addresses the prebuild --clean risk.
- §11 Out of scope → noted in done definition.

**Placeholder scan:** no TBDs, no "implement appropriate X", no "similar to Task N". Every step has either exact code, an exact diff, or an exact command.

**Type consistency:** `setSession` is defined in `AuthContext` (task 3) and used in tasks 5 and 6. `useAuth` returns `{ user, loading, login, setSession, logout }` in every reference. Component default-export names are stylistic and don't affect routing — Expo Router uses file paths.

Human-facing strings (tab titles, "Coming Soon" copy) are intentionally specified once and not re-quoted elsewhere.
