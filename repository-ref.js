const DEFAULT_WORKING_REF = "fix/core-app-rebuild";
const PROTECTED_REFS = new Set(["main", "master", "production", "prod"]);

export function resolveRepositoryRef({ repositoryRef, repairBaseRef } = {}) {
  const requested = String(repairBaseRef || repositoryRef || DEFAULT_WORKING_REF).trim();
  if (!requested || PROTECTED_REFS.has(requested.toLowerCase())) return DEFAULT_WORKING_REF;
  if (requested.length > 120 || !/^[A-Za-z0-9._/-]+$/.test(requested) || requested.split("/").some(part => !part || part === "." || part === "..")) {
    return DEFAULT_WORKING_REF;
  }
  return requested;
}
