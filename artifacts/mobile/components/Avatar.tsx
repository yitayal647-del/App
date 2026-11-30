import { Image, StyleSheet, Text, View } from "react-native";
import { useEffect, useState } from "react";
import { useColors } from "@/hooks/useColors";

type Props = {
  name: string;
  imageUrl?: string | null;
  size?: number;
};

export function Avatar({ name, imageUrl, size = 44 }: Props) {
  const colors = useColors();
  const [imageFailed, setImageFailed] = useState(false);
  useEffect(() => setImageFailed(false), [imageUrl]);
  const initials = name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase())
    .join("");
  const apiDomain = process.env.EXPO_PUBLIC_DOMAIN?.replace(/^https?:\/\//, "").replace(/\/+$/, "");
  const resolvedImageUrl =
    imageUrl?.startsWith("/") && apiDomain
      ? `https://${apiDomain}${imageUrl}`
      : imageUrl;

  return (
    <View
      accessibilityLabel={`${name} profile photo`}
      style={[
        styles.shell,
        {
          width: size,
          height: size,
          borderRadius: size / 2,
          backgroundColor: colors.secondary,
          borderColor: colors.border,
        },
      ]}
    >
      {resolvedImageUrl && !imageFailed ? (
        <Image
          source={{ uri: resolvedImageUrl }}
          resizeMode="cover"
          onError={() => setImageFailed(true)}
          style={{ width: size, height: size, borderRadius: size / 2 }}
        />
      ) : (
        <Text style={[styles.initial, { color: colors.primary, fontSize: size * 0.34 }]}>
          {initials || "•"}
        </Text>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  shell: {
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1,
    overflow: "hidden",
  },
  initial: {
    fontFamily: "Inter_600SemiBold",
  },
});
