import React, { useEffect, useState } from "react";
import { Image, View } from "react-native";
import { API_V1_PREFIX } from "@/api/client";
import { client } from "@/api/instance";
import { EP, buildPath } from "@/api/endpoint-map";
import { env } from "@/config/env";
import { Icon } from "./Icon";
import { useTheme } from "@/theme/ThemeProvider";

export function ProfilePhoto({ uri, size = 88, label }: { uri: string | null; size?: number; label: string }) {
  const { colors } = useTheme();
  const [failedUri, setFailedUri] = useState<string | null>(null);
  const [resolved, setResolved] = useState<{
    key: string;
    source: { uri: string; headers?: Record<string, string> } | null;
  } | null>(null);

  useEffect(() => {
    let active = true;
    if (!uri || uri.startsWith("file:") || uri.startsWith("content:")) {
      return () => {
        active = false;
      };
    }

    void client
      .authorizationHeaders()
      .then((headers) => {
        const base = new URL(env.apiOrigin);
        const imageUrl = new URL(uri, base);
        const expectedPath = new URL(`${API_V1_PREFIX}${buildPath(EP.profileAvatarGet)}`, base).pathname;
        if (imageUrl.origin !== base.origin || imageUrl.pathname !== expectedPath) {
          throw new Error("Unexpected profile photo URL.");
        }
        if (active) setResolved({ key: uri, source: { uri: imageUrl.toString(), headers } });
      })
      .catch(() => {
        if (active) setResolved({ key: uri, source: null });
      });

    return () => {
      active = false;
    };
  }, [uri]);

  const imageSource =
    uri && failedUri !== uri
      ? uri.startsWith("file:") || uri.startsWith("content:")
        ? { uri }
        : resolved?.key === uri
          ? resolved.source
          : null
      : null;

  return (
    <View
      accessibilityLabel={label}
      accessibilityRole="image"
      style={{
        width: size,
        height: size,
        borderRadius: size / 2,
        overflow: "hidden",
        alignItems: "center",
        justifyContent: "center",
        backgroundColor: colors.primarySoft,
      }}
    >
      {imageSource ? (
        <Image
          source={imageSource}
          accessibilityLabel={label}
          onError={() => setFailedUri(uri ?? "")}
          style={{ width: size, height: size, borderRadius: size / 2 }}
        />
      ) : (
        <Icon name="user" size={size * 0.48} color={colors.primary} />
      )}
    </View>
  );
}