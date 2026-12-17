# Maintenance guide

Nutrition App is a personal app running on one iPhone (iPhone 17 Pro Max). Day-to-day work is
mostly keeping dependencies patched when Dependabot reports vulnerabilities. This guide is the
whole process.

## Handling a Dependabot alert or PR

1. Read the alert: which package, which manifest (`apps/mobile/package-lock.json` or
   `apps/backend/requirements-dev.lock`), and the first patched version.
2. Prefer the Dependabot PR if it exists. If not, update the package yourself:
   - Mobile: `cd apps/mobile && npm install <package>@<patched-version>` for a direct dependency,
     or `npm update <package>` for a transitive one. If the patched version is outside the
     parent's semver range, add an entry under `overrides` in `apps/mobile/package.json`.
   - Backend (parked): update the pin in `apps/backend/requirements-dev.lock`.
3. Check the fix is complete: `cd apps/mobile && npm audit` and `npm ls <package> --all`. A
   Dependabot PR can bump only the root copy and leave a nested vulnerable one (glob/minimatch did
   this); if so, fix it on your own branch and close the Dependabot PR as superseded.
4. Let CI run. Merge when it is green. Close duplicate PRs.
5. If the change touches Expo, React Native or a native module, also run the
   **iOS native build** workflow from the Actions tab, then reinstall on the phone (below).

Major-version upgrades (Expo SDK, React Native, TypeScript, Jest, Zod) are not routine. Do them on
purpose, one at a time, and test them on the phone.

## Existing security patches

- `deepmerge` is installed from `apps/mobile/vendor/security/deepmerge/patched.tgz`, a
  prototype-pollution fix applied to the upstream 4.3.1 release (`security.patch` and
  `provenance.json` alongside it). Drop it once an upstream release includes the fix.
- `minimatch` 11.0.10 is pinned at the root, and the `minimatch@10.2.6` override moves Expo
  fingerprint's `^10.2.6` request onto it. Remove the override once that caller asks for a patched
  version itself.
- Don't add `expo-modules-core` as a dependency (Expo Doctor rejects it). The native OCR and camera
  wrappers import `requireOptionalNativeModule` from `expo`, which re-exports it.
- `glob` 14.0.6 is pinned at the root; Expo's callers request `^14.0.3`, which it satisfies.
- Jest is on 30. `@react-native/jest-preset` (even its latest release) still asks for Jest 29's
  `babel-jest`, `jest-environment-node` and `@jest/create-cache-key-function`; the
  `@react-native/jest-preset` override moves those onto the Jest 30 versions installed at the root.
  Remove it once the preset depends on Jest 30 itself.
- `glob@^10.0.0` (from `test-exclude`) and `glob@^13.0.0` (from Jest 30) are overridden onto the
  patched root `glob` 14.0.6, which keeps the same API. The tree then has one `glob` and one
  `minimatch`.
- `css-what` is overridden to 8.1.0 for `react-native-svg` → `css-select` 5 (which asks for `^6.1.0`).
  The app doesn't use `SvgCss`. Remove the override once `css-select` accepts a patched version.

## CI

`.github/workflows/ci.yml` runs on every PR and push to `main`:

- **Mobile**: `npm ci`, Expo config validation, `tsc`, and Jest. `expo install --check` runs too, but
  failures only warn, because Expo ships patch releases independently.
- **Backend (parked)**: Ruff and the ordinary pytest suite (no PostgreSQL), so the parked backend does
  not rot.

`.github/workflows/ios-native.yml` is manual (**Actions → iOS native build → Run workflow**) and
builds the app for the iOS simulator on macOS. GitHub's macOS runners are sometimes unavailable; a
run that is cancelled without starting tested nothing. The same check on a Mac, from a fresh clone
of the branch in `apps/mobile`:

```bash
export EXPO_PUBLIC_NUTRITION_DATA_AUTHORITY=local EXPO_PUBLIC_NUTRITION_DEPLOYMENT_MODE=test
npm ci && npx expo-doctor && npm exec -- expo prebuild --clean --platform ios
xcodebuild -workspace ios/NutritionApp.xcworkspace -scheme NutritionApp -configuration Debug \
  -sdk iphonesimulator -destination 'generic/platform=iOS Simulator' CODE_SIGNING_ALLOWED=NO build
```

## Running checks locally

```bash
cd apps/mobile
npm ci
npm run typecheck
npm test
```

```bash
./scripts/run-backend-baseline.sh
```

`iosBuildWorkarounds.test.ts` runs the generated Podfile with Ruby. It is skipped locally when Ruby
isn't installed (typical on Windows) and always runs in CI. Local Jest runs use half the CPU cores
(`jest.maxWorkers` in `package.json`) so slow UI suites don't time out; CI runs `--runInBand`.
`.gitattributes` keeps text files LF on every OS.

## Installing on the iPhone

The usual route is the owner's **Refresh Nutrition App** launcher on the Mac. It runs a private
`refresh.sh` (kept outside this repo because it holds the device and signing team IDs) that builds
the **latest published GitHub release**, not `main`, in a throwaway checkout and installs it on the
phone. So a fix reaches the phone only after it is released. Before building, it requires:

- Node matching `.nvmrc`;
- `expo install --check` to pass, except that patch-only differences (e.g. 58.1.3 vs 58.1.4) are
  logged as warnings;
- Expo Doctor's other checks to pass (for example, no `expo-modules-core` as a direct dependency).

Its log is `~/Library/Logs/NutritionApp-refresh.log`.

To build by hand instead (needs a Mac with Xcode), from `apps/mobile`:

```bash
export EXPO_PUBLIC_NUTRITION_DATA_AUTHORITY=local
export EXPO_PUBLIC_NUTRITION_DEPLOYMENT_MODE=development
npx expo prebuild --clean --platform ios
npx expo run:ios --configuration Release --device
```

A Release build bundles the JavaScript, so it needs no Metro server after installing. To iterate on
JS/TS against an installed development build, run `npx expo start --dev-client --host lan` instead.
Reinstalling over the existing app keeps its on-device SQLite data. Uninstalling the app deletes it.

## Releasing a version

Versions follow semver: patch for fixes, security updates and small performance work; minor for new
features; major for breaking data or platform changes. The version is set in these places, which must
agree:

- `VERSION`
- `apps/mobile/package.json` and `apps/mobile/package-lock.json` (`npm version <x.y.z> --no-git-tag-version`)
- `apps/mobile/app.json` (`expo.version`)
- `apps/backend/pyproject.toml` and `apps/backend/app/main.py` (parked, kept in step)
- "Current version" in the README

Before releasing, `npx expo-doctor` should pass in `apps/mobile`, or the phone refresh will refuse the
release. Merge the bump PR, then tag and publish from `main`:
`gh release create vX.Y.Z --target main --title "Nutrition App X.Y.Z" --notes "..."`.

## Parked components

These are kept in the repo for possible future use but are not part of the current app:

- `apps/backend`: FastAPI/PostgreSQL remote runtime (see [docs/backend](backend/)).
- `docker/`, `docker-compose*.yml`: backend and control-plane infrastructure.
- Android and app-store publishing were never used.

The app runs entirely on-device (`EXPO_PUBLIC_NUTRITION_DATA_AUTHORITY=local`) and never talks to the
backend.
