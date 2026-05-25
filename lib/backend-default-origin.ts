import {
  PROD_MAIN_API_ORIGIN,
  PROD_TENANT_PORTAL_ORIGIN,
  resolveMainApiOrigin,
} from './portal-domains';

/** Live main Nest API — tenant backend rewrites + sockets. */
export function resolveBackendOrigin(): string {
  return resolveMainApiOrigin();
}

export { PROD_MAIN_API_ORIGIN, PROD_TENANT_PORTAL_ORIGIN };

export const DEFAULT_BACKEND_ORIGIN = resolveBackendOrigin();
