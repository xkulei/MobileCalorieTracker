export type NativePermissionState = {
  declared: boolean;
  granted: boolean | null;
};

export type RuntimePermissionKind = "receiveSms" | "readSms" | "readCallLog" | "readPhoneState" | "postNotifications";
export type ProbeStatus = "unavailable" | "denied" | "granted" | "not-applicable";
export type NativeListenerState = {
  serviceDeclared: boolean;
  settingsAvailable: boolean;
  enabled: boolean | null;
};

export function getRuntimePermissionStatus(kind: RuntimePermissionKind, state: NativePermissionState, apiLevel: number): ProbeStatus {
  if (kind === "postNotifications" && apiLevel < 33) return "not-applicable";
  if (kind === "readCallLog" && apiLevel < 16) return "not-applicable";
  if (!state.declared || state.granted === null) return "unavailable";
  return state.granted ? "granted" : "denied";
}

export function canRequestRuntimePermission(kind: RuntimePermissionKind, state: NativePermissionState, apiLevel: number): boolean {
  return apiLevel >= 23 && getRuntimePermissionStatus(kind, state, apiLevel) === "denied";
}

export function getListenerAccessStatus(state: NativeListenerState, apiLevel: number): ProbeStatus {
  if (apiLevel < 18) return "not-applicable";
  if (apiLevel < 22 || !state.serviceDeclared || !state.settingsAvailable || state.enabled === null) return "unavailable";
  return state.enabled ? "granted" : "denied";
}
