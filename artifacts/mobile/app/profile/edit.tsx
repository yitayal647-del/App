import {
  useGetMyProfile,
  useRequestProfileAvatarUploadUrl,
  useUpdateMyProfile,
} from "@workspace/api-client-react";
import * as ImagePicker from "expo-image-picker";
import { File, UploadType } from "expo-file-system";
import { useQueryClient } from "@tanstack/react-query";
import { useRouter } from "expo-router";
import { useEffect, useState } from "react";
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { AppButton } from "@/components/AppButton";
import { Avatar } from "@/components/Avatar";
import { ScreenHeader } from "@/components/ScreenHeader";
import { StateMessage } from "@/components/StateMessage";
import { patchCachedProfiles } from "@/lib/profileQueryCache";
import { useColors } from "@/hooks/useColors";

const MAX_AVATAR_BYTES = 5 * 1024 * 1024;

export default function EditProfileScreen() {
  const colors = useColors();
  const router = useRouter();
  const queryClient = useQueryClient();
  const profile = useGetMyProfile();
  const update = useUpdateMyProfile();
  const requestAvatarUpload = useRequestProfileAvatarUploadUrl();
  const [username, setUsername] = useState("");
  const [displayName, setDisplayName] = useState("");
  const [bio, setBio] = useState("");
  const [avatarAsset, setAvatarAsset] = useState<ImagePicker.ImagePickerAsset | null>(null);
  const [removeAvatar, setRemoveAvatar] = useState(false);
  const [avatarUploading, setAvatarUploading] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!profile.data) return;
    setUsername(profile.data.username);
    setDisplayName(profile.data.displayName);
    setBio(profile.data.bio ?? "");
  }, [profile.data]);

  const save = async () => {
    setError("");
    try {
      let avatarObjectPath: string | null | undefined;
      if (avatarAsset) {
        setAvatarUploading(true);
        const contentType = (
          avatarAsset.mimeType?.toLowerCase() ??
          (avatarAsset.uri.toLowerCase().endsWith(".png")
            ? "image/png"
            : avatarAsset.uri.toLowerCase().endsWith(".webp")
              ? "image/webp"
              : "image/jpeg")
        ) as "image/jpeg" | "image/png" | "image/webp";
        const size = Math.floor(avatarAsset.fileSize ?? new File(avatarAsset.uri).size);
        const signed = await requestAvatarUpload.mutateAsync({
          data: { size, contentType },
        });
        const upload = await new File(avatarAsset.uri).createUploadTask(signed.uploadURL, {
          httpMethod: "PUT",
          uploadType: UploadType.BINARY_CONTENT,
          headers: { "Content-Type": contentType },
        }).uploadAsync();
        if (upload.status < 200 || upload.status >= 300) {
          throw new Error("The profile image upload failed. Please try again.");
        }
        avatarObjectPath = signed.objectPath;
      } else if (removeAvatar) {
        avatarObjectPath = null;
      }

      const result = await update.mutateAsync({
        data: {
          username: username.trim().replace(/^@/, "").toLowerCase(),
          displayName: displayName.trim(),
          bio: bio.trim(),
          ...(avatarObjectPath !== undefined ? { avatarObjectPath } : {}),
        },
      });
      patchCachedProfiles(queryClient, result.id, result);
      queryClient.setQueryData(profile.queryKey, result);
      router.back();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Your profile could not be updated.");
    } finally {
      setAvatarUploading(false);
    }
  };

  const chooseAvatar = async () => {
    setError("");
    try {
      const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (!permission.granted) {
        setError("Allow photo library access to choose a profile picture.");
        return;
      }
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ["images"],
        allowsEditing: true,
        aspect: [1, 1],
        quality: 0.82,
      });
      if (result.canceled || !result.assets[0]) return;
      const selected = result.assets[0];
      const contentType =
        selected.mimeType?.toLowerCase() ??
        (selected.uri.toLowerCase().endsWith(".png")
          ? "image/png"
          : selected.uri.toLowerCase().endsWith(".webp")
            ? "image/webp"
            : "image/jpeg");
      const size = selected.fileSize ?? new File(selected.uri).size;
      if (!["image/jpeg", "image/png", "image/webp"].includes(contentType)) {
        setError("Choose a JPEG, PNG, or WebP photo.");
        return;
      }
      if (!size || size > MAX_AVATAR_BYTES) {
        setError("Choose a profile picture under 5 MB.");
        return;
      }
      setAvatarAsset(selected);
      setRemoveAvatar(false);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "The photo library could not be opened.");
    }
  };

  if (profile.isLoading) {
    return (
      <SafeAreaView edges={["top", "bottom"]} style={[styles.screen, { backgroundColor: colors.background }]}>
        <StateMessage title="Loading profile" detail="Fetching your account details." loading />
      </SafeAreaView>
    );
  }
  if (profile.isError || !profile.data) {
    return (
      <SafeAreaView edges={["top", "bottom"]} style={[styles.screen, { backgroundColor: colors.background }]}>
        <ScreenHeader title="Edit profile" back />
        <StateMessage
          title="Profile unavailable"
          detail="Try again in a moment."
          icon="user-x"
          actionLabel="Retry"
          onAction={() => void profile.refetch()}
        />
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView edges={["top", "bottom"]} style={[styles.screen, { backgroundColor: colors.background }]}>
      <ScreenHeader title="Edit profile" subtitle="Update your public details" back />
      <KeyboardAvoidingView
        style={styles.keyboard}
        behavior={Platform.OS === "ios" ? "padding" : undefined}
      >
        <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
          <View style={styles.avatarBlock}>
            <Avatar
              name={displayName || profile.data.displayName}
              imageUrl={
                avatarAsset?.uri ??
                (removeAvatar ? null : profile.data.avatarUrl)
              }
              size={92}
            />
            <Pressable
              accessibilityRole="button"
              disabled={avatarUploading || update.isPending}
              onPress={() => void chooseAvatar()}
              style={[styles.avatarButton, { borderColor: colors.border, backgroundColor: colors.card }]}
            >
              <Text style={[styles.avatarButtonText, { color: colors.primary }]}>
                Change profile photo
              </Text>
            </Pressable>
            {(avatarAsset || profile.data.avatarUrl) && !removeAvatar ? (
              <Pressable
                accessibilityRole="button"
                disabled={avatarUploading || update.isPending}
                onPress={() => {
                  setAvatarAsset(null);
                  setRemoveAvatar(true);
                }}
                style={styles.removePhoto}
              >
                <Text style={[styles.removePhotoText, { color: colors.mutedForeground }]}>
                  Remove photo
                </Text>
              </Pressable>
            ) : null}
          </View>
          <Field
            label="Display name"
            value={displayName}
            onChangeText={setDisplayName}
            maxLength={48}
            placeholder="How people see you"
            colors={colors}
          />
          <Field
            label="Username"
            value={username}
            onChangeText={setUsername}
            autoCapitalize="none"
            maxLength={24}
            placeholder="yourname"
            colors={colors}
          />
          <Text style={[styles.hint, { color: colors.mutedForeground }]}>
            Use 3–24 letters, numbers, or underscores.
          </Text>
          <Field
            label="Bio"
            value={bio}
            onChangeText={setBio}
            maxLength={160}
            multiline
            placeholder="A short introduction"
            colors={colors}
          />
          <Text style={[styles.counter, { color: colors.mutedForeground }]}>{bio.length}/160</Text>
          {error ? <Text style={[styles.error, { color: colors.destructive }]}>{error}</Text> : null}
          <View style={styles.saveButton}>
            <AppButton
              label="Save changes"
              onPress={() => void save()}
              loading={update.isPending || avatarUploading}
              disabled={
                !displayName.trim() ||
                !/^[a-zA-Z0-9_]{3,24}$/.test(username.trim().replace(/^@/, "")) ||
                !!avatarAsset &&
                  (avatarAsset.fileSize ?? new File(avatarAsset.uri).size) > MAX_AVATAR_BYTES
              }
            />
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

function Field({
  label,
  colors,
  ...props
}: {
  label: string;
  colors: ReturnType<typeof useColors>;
} & React.ComponentProps<typeof TextInput>) {
  return (
    <View style={styles.field}>
      <Text style={[styles.label, { color: colors.foreground }]}>{label}</Text>
      <TextInput
        placeholderTextColor={colors.mutedForeground}
        style={[
          styles.input,
          {
            color: colors.foreground,
            borderColor: colors.border,
            backgroundColor: colors.card,
            minHeight: props.multiline ? 112 : 52,
            textAlignVertical: props.multiline ? "top" : "center",
          },
        ]}
        {...props}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  keyboard: { flex: 1 },
  content: { paddingHorizontal: 20, paddingTop: 10, paddingBottom: 35 },
  avatarBlock: { alignItems: "center", paddingVertical: 14, gap: 8 },
  avatarButton: { minHeight: 40, borderWidth: 1, borderRadius: 12, paddingHorizontal: 14, alignItems: "center", justifyContent: "center" },
  avatarButtonText: { fontFamily: "Inter_600SemiBold", fontSize: 11 },
  removePhoto: { minHeight: 32, justifyContent: "center", paddingHorizontal: 10 },
  removePhotoText: { fontFamily: "Inter_400Regular", fontSize: 10 },
  field: { marginTop: 19 },
  label: { fontFamily: "Inter_600SemiBold", fontSize: 12, marginBottom: 8 },
  input: { borderWidth: 1, borderRadius: 14, paddingHorizontal: 14, paddingVertical: 13, fontFamily: "Inter_400Regular", fontSize: 14, lineHeight: 20 },
  hint: { fontFamily: "Inter_400Regular", fontSize: 10, marginTop: 7 },
  counter: { alignSelf: "flex-end", fontFamily: "Inter_400Regular", fontSize: 10, marginTop: 6 },
  error: { fontFamily: "Inter_400Regular", fontSize: 12, lineHeight: 18, marginTop: 18 },
  saveButton: { marginTop: 22 },
});
