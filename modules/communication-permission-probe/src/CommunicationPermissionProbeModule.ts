import { NativeModule, requireOptionalNativeModule } from "expo";
import { Platform } from "react-native";

export type PermissionKind = "receiveSms" | "readSms" | "readCallLog" | "readPhoneState" | "postNotifications";

type NativePermissionState = { declared: boolean; granted: boolean | null };
type NativeListenerState = { serviceDeclared: boolean; settingsAvailable: boolean; enabled: boolean | null };

export type PermissionProbeSnapshot = {
  apiLevel: number;
  androidVersion: string;
  deviceModel: string;
  installerPackage: string | null;
  receiveSms: NativePermissionState;
  readSms: NativePermissionState;
  readCallLog: NativePermissionState;
  readPhoneState: NativePermissionState;
  postNotifications: NativePermissionState;
  notificationListener: NativeListenerState;
};

declare class CommunicationPermissionProbeModule extends NativeModule<{}> {
  getSnapshot(): Promise<PermissionProbeSnapshot>;
  requestPermission(kind: PermissionKind): Promise<unknown>;
  openNotificationListenerSettings(): Promise<void>;
}

const nativeModule = Platform.OS === "android"
  ? requireOptionalNativeModule<CommunicationPermissionProbeModule>("CommunicationPermissionProbe")
  : null;

export async function getPermissionProbeSnapshot(): Promise<PermissionProbeSnapshot> {
  if (!nativeModule) throw new Error("Android permission probe is unavailable in this build.");
  const snapshot = await nativeModule.getSnapshot();
  if (!snapshot.readSms || !snapshot.readPhoneState || !snapshot.postNotifications || !snapshot.notificationListener) {
    throw new Error("Install the updated development APK to use the expanded permission probe.");
  }
  return snapshot;
}

export async function requestProbePermission(kind: PermissionKind): Promise<PermissionProbeSnapshot> {
  if (!nativeModule) throw new Error("Android permission probe is unavailable in this build.");
  await nativeModule.requestPermission(kind);
  return getPermissionProbeSnapshot();
}

export async function openNotificationListenerSettings(): Promise<void> {
  if (!nativeModule) throw new Error("Android permission probe is unavailable in this build.");
  await nativeModule.openNotificationListenerSettings();
}
