import assert from "node:assert/strict";
import test from "node:test";
import {
  canRequestRuntimePermission,
  getListenerAccessStatus,
  getRuntimePermissionStatus,
} from "../../src/lib/communicationPermissionProbe";

test("runtime permissions distinguish unavailable, denied, and granted", () => {
  assert.equal(getRuntimePermissionStatus("receiveSms", { declared: false, granted: false }, 35), "unavailable");
  assert.equal(getRuntimePermissionStatus("readSms", { declared: true, granted: false }, 35), "denied");
  assert.equal(getRuntimePermissionStatus("readCallLog", { declared: true, granted: true }, 35), "granted");
  assert.equal(getRuntimePermissionStatus("readPhoneState", { declared: true, granted: false }, 35), "denied");
});

test("notification runtime permission applies only on Android 13 and later", () => {
  const state = { declared: true, granted: null };
  assert.equal(getRuntimePermissionStatus("postNotifications", state, 32), "not-applicable");
  assert.equal(getRuntimePermissionStatus("postNotifications", { declared: true, granted: false }, 33), "denied");
  assert.equal(getRuntimePermissionStatus("postNotifications", { declared: true, granted: true }, 33), "granted");
  assert.equal(getRuntimePermissionStatus("postNotifications", { declared: false, granted: null }, 33), "unavailable");
});

test("runtime requests are available only for denied, declared permissions on supported versions", () => {
  assert.equal(canRequestRuntimePermission("readSms", { declared: true, granted: false }, 35), true);
  assert.equal(canRequestRuntimePermission("readSms", { declared: false, granted: false }, 35), false);
  assert.equal(canRequestRuntimePermission("postNotifications", { declared: true, granted: null }, 32), false);
  assert.equal(canRequestRuntimePermission("readPhoneState", { declared: true, granted: false }, 22), false);
});

test("notification listener access has its own version and availability states", () => {
  assert.equal(getListenerAccessStatus({ serviceDeclared: true, settingsAvailable: false, enabled: null }, 17), "not-applicable");
  assert.equal(getListenerAccessStatus({ serviceDeclared: true, settingsAvailable: false, enabled: null }, 21), "unavailable");
  assert.equal(getListenerAccessStatus({ serviceDeclared: false, settingsAvailable: true, enabled: false }, 35), "unavailable");
  assert.equal(getListenerAccessStatus({ serviceDeclared: true, settingsAvailable: true, enabled: false }, 35), "denied");
  assert.equal(getListenerAccessStatus({ serviceDeclared: true, settingsAvailable: true, enabled: true }, 35), "granted");
});
