import React, { useEffect, useRef } from "react";
import { Pressable, View } from "react-native";
import MapView, { Marker, type Region } from "react-native-maps";
import { Text } from "./index";
import { useTheme } from "@/theme/ThemeProvider";
import { radius as tokenRadius, spacing as tokenSpacing } from "@/theme/tokens";

interface LocationMapProps {
  latitude: number;
  longitude: number;
  title: string;
  openMapsLabel: string;
  onOpenMaps: () => void;
}

export function LocationMap({ latitude, longitude, title, openMapsLabel, onOpenMaps }: LocationMapProps) {
  const theme = useTheme();
  const r = theme.radius ?? tokenRadius;
  const s = theme.spacing ?? tokenSpacing;
  const map = useRef<MapView>(null);

  const region: Region = {
    latitude,
    longitude,
    latitudeDelta: 0.012,
    longitudeDelta: 0.012,
  };

  useEffect(() => {
    map.current?.animateToRegion(
      {
        latitude,
        longitude,
        latitudeDelta: 0.012,
        longitudeDelta: 0.012,
      },
      350
    );
  }, [latitude, longitude]);

  return (
    <View style={{ gap: s.xs }}>
      <View style={{ height: 220, overflow: "hidden", borderRadius: r.md }}>
        <MapView ref={map} initialRegion={region} style={{ flex: 1 }} accessibilityLabel={title}>
          <Marker coordinate={{ latitude, longitude }} title={title} />
        </MapView>
      </View>
      <Pressable accessibilityRole="link" accessibilityLabel={openMapsLabel} onPress={onOpenMaps} hitSlop={8}>
        <Text variant="caption" color="primary">{openMapsLabel}</Text>
      </Pressable>
    </View>
  );
}