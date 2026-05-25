import versionData from "@/version.json";

export const APP_VERSION = versionData.version;
export const BUILD_NUMBER = versionData.buildNumber;
export const LAST_DEPLOY = versionData.lastDeploy;

export function getVersionString() {
  return `v${APP_VERSION} (build #${BUILD_NUMBER})`;
}
