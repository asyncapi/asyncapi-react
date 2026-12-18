#!/usr/bin/env bash
set -euo pipefail

# Use in CI only.
# Poll npm until the target @asyncapi/react-component version is available, then install it.

PACKAGE_NAME="@asyncapi/react-component"
TARGET_VERSION="${VERSION:-}"
TARGET_VERSION="${TARGET_VERSION#v}"
POLL_INTERVAL_SECONDS="${POLL_INTERVAL_SECONDS:-15}"
MAX_ATTEMPTS="${MAX_ATTEMPTS:-60}"

if [[ -z "$TARGET_VERSION" ]]; then
  echo "Error: VERSION environment variable must be set (for example, v3.3.0 or 3.3.0)." >&2
  exit 1
fi

if ! [[ "$POLL_INTERVAL_SECONDS" =~ ^[0-9]+$ ]] || ! [[ "$MAX_ATTEMPTS" =~ ^[1-9][0-9]*$ ]]; then
  echo "Error: POLL_INTERVAL_SECONDS must be >= 0 and MAX_ATTEMPTS must be >= 1." >&2
  exit 1
fi

echo "Polling npm registry for ${PACKAGE_NAME}@${TARGET_VERSION}..."
attempt=1
published_version=""
while (( attempt <= MAX_ATTEMPTS )); do
  published_version="$(npm view --prefer-online "${PACKAGE_NAME}@${TARGET_VERSION}" version 2>/dev/null || true)"
  published_version="${published_version%$'\r'}"
  if [[ "$published_version" == "$TARGET_VERSION" ]]; then
    echo "Confirmed ${PACKAGE_NAME}@${TARGET_VERSION} is available on npm (attempt ${attempt}/${MAX_ATTEMPTS})."
    break
  fi

  if (( attempt < MAX_ATTEMPTS )); then
    echo "Waiting for ${PACKAGE_NAME}@${TARGET_VERSION} on npm (attempt ${attempt}/${MAX_ATTEMPTS}); retrying in ${POLL_INTERVAL_SECONDS}s..."
    sleep "$POLL_INTERVAL_SECONDS"
  fi
  attempt=$((attempt + 1))
done

if [[ "$published_version" != "$TARGET_VERSION" ]]; then
  echo "Error: Timed out waiting for ${PACKAGE_NAME}@${TARGET_VERSION} on npm after ${MAX_ATTEMPTS} attempts." >&2
  exit 1
fi

echo "Log all versions of the package on npm registry"
npm show --prefer-online "$PACKAGE_NAME" versions || true
echo "Log latest version of the package on npm registry"
npm show --prefer-online "$PACKAGE_NAME" dist-tags.latest || true
echo "We need to uninstall old version first to make sure package.json will get updated latest version number"
npm uninstall "$PACKAGE_NAME"
echo "Starting installation of ${PACKAGE_NAME}@${TARGET_VERSION} in $PWD"
npm install --prefer-online "${PACKAGE_NAME}@${TARGET_VERSION}" --save --loglevel verbose
