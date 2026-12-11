const fs = require("node:fs/promises");
const path = require("node:path");
const { withDangerousMod } = require("expo/config-plugins");

module.exports = function withBackgroundVolumeListener(config) {
  return withDangerousMod(config, [
    "android",
    async (modConfig) => {
      const sourcePath = path.join(
        modConfig.modRequest.projectRoot,
        "node_modules",
        "react-native-volume-manager",
        "android",
        "src",
        "main",
        "java",
        "com",
        "reactnativevolumemanager",
        "VolumeManagerModule.java",
      );
      let source = (await fs.readFile(sourcePath, "utf8")).replace(/\r\n/g, "\n");
      const backgroundFlag = "private Boolean backgroundVolumeMonitoringEnabled = false;";
      if (!source.includes(backgroundFlag)) {
        const field = "private Boolean volumeMonitoringEnabled = false; // Tracks if volume monitoring is enabled";
        if (!source.includes(field)) throw new Error("Unsupported react-native-volume-manager source: volume listener field not found.");
        source = source.replace(field, `${field}\n  private Boolean ${backgroundFlag.slice("private Boolean ".length)}`);
      }

      const removeListeners = `  @ReactMethod
  public void removeListeners(int count) {
    volumeMonitoringEnabled = false;
    unregisterVolumeReceiver();
  }`;
      const currentRemoveListeners = `  @ReactMethod
  public void removeListeners(int count) {
    volumeMonitoringEnabled = false;
    if (!backgroundVolumeMonitoringEnabled) {
      unregisterVolumeReceiver();
    }
  }

  @ReactMethod
  public void setBackgroundMonitoring(Boolean enabled) {
    backgroundVolumeMonitoringEnabled = enabled;
    if (enabled && volumeMonitoringEnabled) {
      registerVolumeReceiver();
    }
  }`;
      const patchedRemoveListeners = `  @ReactMethod
  public void removeListeners(int count) {
    volumeMonitoringEnabled = false;
    if (!backgroundVolumeMonitoringEnabled) {
      unregisterVolumeReceiver();
    }
  }

  @ReactMethod
  public void setBackgroundMonitoring(Boolean enabled) {
    backgroundVolumeMonitoringEnabled = enabled;
    if (enabled && volumeMonitoringEnabled) {
      registerVolumeReceiver();
    } else if (!enabled && !volumeMonitoringEnabled) {
      unregisterVolumeReceiver();
    }
  }`;
      if (source.includes(removeListeners)) {
        source = source.replace(removeListeners, patchedRemoveListeners);
      } else if (source.includes(currentRemoveListeners)) {
        source = source.replace(currentRemoveListeners, patchedRemoveListeners);
      } else if (!source.includes("else if (!enabled && !volumeMonitoringEnabled)")) {
        throw new Error("Unsupported react-native-volume-manager source: listener cleanup method not found.");
      }

      const pauseBlock = `  @Override
  public void onHostPause() {
    if (volumeMonitoringEnabled) {
      unregisterVolumeReceiver();
    }
    cleanupKeyListener();
  }`;
      const patchedPauseBlock = `  @Override
  public void onHostPause() {
    if (volumeMonitoringEnabled && !backgroundVolumeMonitoringEnabled) {
      unregisterVolumeReceiver();
    }
    cleanupKeyListener();
  }`;
      if (source.includes(pauseBlock)) {
        source = source.replace(pauseBlock, patchedPauseBlock);
      } else if (!source.includes("volumeMonitoringEnabled && !backgroundVolumeMonitoringEnabled")) {
        throw new Error("Unsupported react-native-volume-manager source: pause lifecycle method not found.");
      }

      await fs.writeFile(sourcePath, source, "utf8");
      return modConfig;
    },
  ]);
};
