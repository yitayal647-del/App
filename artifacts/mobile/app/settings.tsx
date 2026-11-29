import { Feather } from "@expo/vector-icons";
import { useClerk, useUser } from "@clerk/expo";
import {
  getGetBlockedUsersQueryKey,
  getGetMessagingSettingsQueryKey,
  getGetNotificationSettingsQueryKey,
  useGetBlockedUsers,
  useGetMessagingSettings,
  useGetNotificationSettings,
  useUnblockUser,
  useUpdateNotificationSettings,
  useUpdateMessagingSettings,
  type MessagingSettingsAllowFrom,
  type PublishVideoBodyVisibility,
} from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { useRouter } from "expo-router";
import { useState } from "react";
import { Alert, Pressable, ScrollView, StyleSheet, Switch, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Avatar } from "@/components/Avatar";
import { ScreenHeader } from "@/components/ScreenHeader";
import { StateMessage } from "@/components/StateMessage";
import { useMediaPreferences } from "@/contexts/MediaPreferencesContext";
import { useColors } from "@/hooks/useColors";

const messagePrivacyOptions: Array<{
  value: MessagingSettingsAllowFrom;
  title: string;
  detail: string;
}> = [
  { value: "followers", title: "Followers", detail: "People who follow you can start a chat." },
  { value: "following", title: "People you follow", detail: "Creators you follow can start a chat." },
  { value: "mutual", title: "Mutual follows", detail: "Only people who follow each other can start a chat." },
  { value: "everyone", title: "Everyone", detail: "Any YOU ALL member can start a chat." },
  { value: "nobody", title: "Nobody", detail: "No one can start a new chat with you." },
];

export default function SettingsScreen() {
  const colors = useColors();
  const router = useRouter();
  const queryClient = useQueryClient();
  const clerk = useClerk();
  const { user } = useUser();
  const { preferences, isReady: preferencesReady, storageError, updatePreferences } =
    useMediaPreferences();
  const [error, setError] = useState("");
  const settings = useGetMessagingSettings();
  const blockedUsers = useGetBlockedUsers();
  const notificationSettings = useGetNotificationSettings();
  const updateSettings = useUpdateMessagingSettings();
  const updateNotifications = useUpdateNotificationSettings();
  const unblockUser = useUnblockUser();

  const signOut = async () => {
    setError("");
    try {
      await clerk.signOut();
      router.replace("/(auth)/sign-in");
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "You could not be signed out.");
    }
  };

  const setPrivacy = async (allowFrom: MessagingSettingsAllowFrom) => {
    setError("");
    try {
      const result = await updateSettings.mutateAsync({ data: { allowFrom } });
      queryClient.setQueryData(getGetMessagingSettingsQueryKey(), result);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Message privacy could not be updated.");
    }
  };

  const setNotification = async (
    category: "likes" | "comments" | "follows" | "messages",
    enabled: boolean,
  ) => {
    const previous = notificationSettings.data;
    setError("");
    if (previous) {
      queryClient.setQueryData(getGetNotificationSettingsQueryKey(), {
        ...previous,
        [category]: enabled,
      });
    }
    const data =
      category === "likes"
        ? { likes: enabled }
        : category === "comments"
          ? { comments: enabled }
          : category === "follows"
            ? { follows: enabled }
            : { messages: enabled };
    try {
      const result = await updateNotifications.mutateAsync({ data });
      queryClient.setQueryData(getGetNotificationSettingsQueryKey(), result);
    } catch (cause) {
      if (previous) queryClient.setQueryData(getGetNotificationSettingsQueryKey(), previous);
      setError(cause instanceof Error ? cause.message : "Notification preferences could not be saved.");
    }
  };

  const setDevicePreference = async (
    patch: Parameters<typeof updatePreferences>[0],
  ) => {
    setError("");
    try {
      await updatePreferences(patch);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "This preference could not be saved.");
    }
  };

  const unblock = async (id: string) => {
    setError("");
    try {
      await unblockUser.mutateAsync({ userId: id });
      await queryClient.invalidateQueries({ queryKey: getGetBlockedUsersQueryKey() });
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "This account could not be unblocked.");
    }
  };

  return (
    <SafeAreaView edges={["top", "bottom"]} style={[styles.screen, { backgroundColor: colors.background }]}>
      <ScreenHeader title="Settings" subtitle="Account and app controls" back />
      <ScrollView
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
      >
        <Text style={[styles.sectionLabel, { color: colors.mutedForeground }]}>ACCOUNT</Text>
        <View style={[styles.accountCard, { borderColor: colors.border, backgroundColor: colors.card }]}>
          <View style={[styles.accountIcon, { backgroundColor: colors.accent }]}>
            <Feather name="user" size={19} color={colors.primary} />
          </View>
          <View style={styles.accountCopy}>
            <Text style={[styles.accountName, { color: colors.foreground }]}>
              {user?.fullName || user?.username || "YOU ALL member"}
            </Text>
            <Text style={[styles.accountEmail, { color: colors.mutedForeground }]}>
              {user?.primaryEmailAddress?.emailAddress ?? "Signed-in account"}
            </Text>
          </View>
        </View>
        <Pressable
          accessibilityRole="button"
          onPress={() => router.push("/profile/edit" as never)}
          style={[styles.actionRow, { borderColor: colors.border, backgroundColor: colors.card }]}
        >
          <Feather name="edit-2" size={16} color={colors.primary} />
          <Text style={[styles.actionRowText, { color: colors.foreground }]}>Edit profile</Text>
          <Feather name="chevron-right" size={17} color={colors.mutedForeground} />
        </Pressable>

        <Text style={[styles.sectionLabel, styles.preferencesLabel, { color: colors.mutedForeground }]}>PRIVACY</Text>
        <View style={[styles.privacyIntro, { borderColor: colors.border, backgroundColor: colors.card }]}>
          <Feather name="lock" size={17} color={colors.primary} />
          <View style={styles.infoCopy}>
            <Text style={[styles.infoTitle, { color: colors.foreground }]}>Who can start a conversation?</Text>
            <Text style={[styles.infoBody, { color: colors.mutedForeground }]}>
              This applies to new and ongoing messages. Blocking someone disables messages both ways.
            </Text>
          </View>
        </View>
        {settings.isLoading ? (
          <View style={styles.settingsLoading}>
            <Text style={[styles.loadingText, { color: colors.mutedForeground }]}>Loading privacy settings…</Text>
          </View>
        ) : settings.isError ? (
          <Pressable onPress={() => void settings.refetch()} style={[styles.retryRow, { borderColor: colors.border }]}>
            <Feather name="refresh-cw" size={14} color={colors.primary} />
            <Text style={[styles.retryText, { color: colors.foreground }]}>Retry privacy settings</Text>
          </Pressable>
        ) : (
          <View style={styles.privacyOptions}>
            {messagePrivacyOptions.map((option) => {
              const selected = settings.data?.allowFrom === option.value;
              return (
                <Pressable
                  key={option.value}
                  accessibilityRole="radio"
                  accessibilityState={{ selected }}
                  disabled={updateSettings.isPending}
                  onPress={() => void setPrivacy(option.value)}
                  style={[
                    styles.privacyOption,
                    { borderColor: selected ? colors.primary : colors.border, backgroundColor: colors.card },
                  ]}
                >
                  <View style={styles.privacyCopy}>
                    <Text style={[styles.infoTitle, { color: colors.foreground }]}>{option.title}</Text>
                    <Text style={[styles.infoBody, { color: colors.mutedForeground }]}>{option.detail}</Text>
                  </View>
                  <Feather
                    name={selected ? "check-circle" : "circle"}
                    size={18}
                    color={selected ? colors.primary : colors.mutedForeground}
                  />
                </Pressable>
              );
            })}
          </View>
        )}

        <Text style={[styles.sectionLabel, styles.blockedHeading, { color: colors.mutedForeground }]}>BLOCKED ACCOUNTS</Text>
        {blockedUsers.isLoading ? (
          <View style={styles.settingsLoading}>
            <Text style={[styles.loadingText, { color: colors.mutedForeground }]}>Loading blocked accounts…</Text>
          </View>
        ) : blockedUsers.isError ? (
          <Pressable onPress={() => void blockedUsers.refetch()} style={[styles.retryRow, { borderColor: colors.border }]}>
            <Feather name="refresh-cw" size={14} color={colors.primary} />
            <Text style={[styles.retryText, { color: colors.foreground }]}>Retry blocked accounts</Text>
          </Pressable>
        ) : blockedUsers.data?.items.length ? (
          <View style={styles.blockedList}>
            {blockedUsers.data.items.map((person) => (
              <View key={person.id} style={[styles.blockedRow, { borderColor: colors.border, backgroundColor: colors.card }]}>
                <Avatar name={person.displayName} imageUrl={person.avatarUrl} size={40} />
                <View style={styles.accountCopy}>
                  <Text style={[styles.infoTitle, { color: colors.foreground }]}>{person.displayName}</Text>
                  <Text style={[styles.infoBody, { color: colors.mutedForeground }]}>@{person.username}</Text>
                </View>
                <Pressable
                  accessibilityRole="button"
                  disabled={unblockUser.isPending}
                  onPress={() => void unblock(person.id)}
                  style={[styles.unblockButton, { borderColor: colors.border }]}
                >
                  <Text style={[styles.unblockText, { color: colors.primary }]}>Unblock</Text>
                </Pressable>
              </View>
            ))}
          </View>
        ) : (
          <View style={[styles.infoCard, { borderColor: colors.border, backgroundColor: colors.card }]}>
            <Feather name="check" size={17} color={colors.primary} />
            <Text style={[styles.infoBody, { color: colors.mutedForeground }]}>
              You haven’t blocked anyone.
            </Text>
          </View>
        )}

        <Text style={[styles.sectionLabel, styles.preferencesLabel, { color: colors.mutedForeground }]}>NOTIFICATIONS</Text>
        {notificationSettings.isLoading ? (
          <View style={styles.settingsLoading}>
            <Text style={[styles.loadingText, { color: colors.mutedForeground }]}>
              Loading notification preferences…
            </Text>
          </View>
        ) : notificationSettings.isError ? (
          <Pressable
            onPress={() => void notificationSettings.refetch()}
            style={[styles.retryRow, { borderColor: colors.border }]}
          >
            <Feather name="refresh-cw" size={14} color={colors.primary} />
            <Text style={[styles.retryText, { color: colors.foreground }]}>
              Retry notification preferences
            </Text>
          </Pressable>
        ) : (
          <View style={[styles.preferenceCard, { borderColor: colors.border, backgroundColor: colors.card }]}>
            <SettingSwitch
              colors={colors}
              label="Likes"
              detail="When someone likes one of your videos"
              value={notificationSettings.data?.likes ?? true}
              disabled={updateNotifications.isPending}
              onValueChange={(value) => void setNotification("likes", value)}
              testID="settings-notify-likes"
            />
            <SettingSwitch
              colors={colors}
              label="Comments"
              detail="When someone comments on your videos"
              value={notificationSettings.data?.comments ?? true}
              disabled={updateNotifications.isPending}
              onValueChange={(value) => void setNotification("comments", value)}
              testID="settings-notify-comments"
            />
            <SettingSwitch
              colors={colors}
              label="New followers"
              detail="When someone starts following you"
              value={notificationSettings.data?.follows ?? true}
              disabled={updateNotifications.isPending}
              onValueChange={(value) => void setNotification("follows", value)}
              testID="settings-notify-follows"
            />
            <SettingSwitch
              colors={colors}
              label="Messages"
              detail="When someone sends you a message"
              value={notificationSettings.data?.messages ?? true}
              disabled={updateNotifications.isPending}
              onValueChange={(value) => void setNotification("messages", value)}
              testID="settings-notify-messages"
              last
            />
          </View>
        )}
        <Text style={[styles.inlineNote, { color: colors.mutedForeground }]}>
          These are in-app inbox alerts. Push alerts and @mentions aren’t available yet.
        </Text>

        <Text style={[styles.sectionLabel, styles.preferencesLabel, { color: colors.mutedForeground }]}>VIDEO & FEED</Text>
        {preferencesReady ? (
          <View style={[styles.preferenceCard, { borderColor: colors.border, backgroundColor: colors.card }]}>
            <SettingSwitch
              colors={colors}
              label="Autoplay videos"
              detail="Only the video in view will play"
              value={preferences.autoplayVideos}
              onValueChange={(value) => void setDevicePreference({ autoplayVideos: value })}
              testID="settings-autoplay"
            />
            <SettingSwitch
              colors={colors}
              label="Play with sound"
              detail="Applies to the feed; videos start muted by default"
              value={preferences.soundEnabled}
              onValueChange={(value) => void setDevicePreference({ soundEnabled: value })}
              testID="settings-feed-sound"
            />
            <SettingSwitch
              colors={colors}
              label="Allow comments on new videos"
              detail="Existing videos keep their current comment setting"
              value={preferences.allowComments}
              onValueChange={(value) => void setDevicePreference({ allowComments: value })}
              testID="settings-default-comments"
              last
            />
          </View>
        ) : (
          <View style={styles.settingsLoading}>
            <Text style={[styles.loadingText, { color: colors.mutedForeground }]}>
              Loading device preferences…
            </Text>
          </View>
        )}
        <Text style={[styles.choiceLabel, { color: colors.foreground }]}>Default audience for new videos</Text>
        <ChoiceRow
          colors={colors}
          value={preferences.defaultVisibility}
          disabled={!preferencesReady}
          onChange={(value) => void setDevicePreference({ defaultVisibility: value })}
          options={[
            { value: "public", label: "Everyone" },
            { value: "followers", label: "Followers" },
            { value: "private", label: "Only me" },
          ]}
        />
        <Text style={[styles.inlineNote, { color: colors.mutedForeground }]}>
          Feed and upload defaults are saved on this device. Your message and notification preferences are saved to your account.
        </Text>

        <Text style={[styles.sectionLabel, styles.preferencesLabel, { color: colors.mutedForeground }]}>APP</Text>
        <View style={[styles.preferenceCard, { borderColor: colors.border, backgroundColor: colors.card }]}>
          <StaticSetting colors={colors} icon="moon" label="Appearance" value="Dark" />
          <StaticSetting colors={colors} icon="globe" label="Language" value="English" last />
        </View>
        <View style={[styles.infoCard, styles.noticeCard, { borderColor: colors.border, backgroundColor: colors.card }]}>
          <Feather name="info" size={17} color={colors.primary} />
          <View style={styles.infoCopy}>
            <Text style={[styles.infoTitle, { color: colors.foreground }]}>Not available yet</Text>
            <Text style={[styles.infoBody, { color: colors.mutedForeground }]}>
              Profile visibility controls, video downloads, push alerts, and in-app legal links have not been built. No switches here pretend to change them.
            </Text>
          </View>
        </View>
        <Pressable
          accessibilityRole="button"
          onPress={() =>
            Alert.alert(
              "Reset password",
              "You’ll be signed out and can request a reset using your account email.",
              [
                { text: "Cancel", style: "cancel" },
                {
                  text: "Continue",
                  style: "destructive",
                  onPress: () => {
                    void (async () => {
                      try {
                        await clerk.signOut();
                        router.replace("/(auth)/forgot-password" as never);
                      } catch (cause) {
                        setError(
                          cause instanceof Error
                            ? cause.message
                            : "The password reset flow could not be opened.",
                        );
                      }
                    })();
                  },
                },
              ],
            )
          }
          style={[styles.actionRow, { borderColor: colors.border, backgroundColor: colors.card }]}
        >
          <Feather name="key" size={16} color={colors.primary} />
          <Text style={[styles.actionRowText, { color: colors.foreground }]}>Reset password</Text>
          <Feather name="chevron-right" size={17} color={colors.mutedForeground} />
        </Pressable>
        {storageError ? (
          <Text style={[styles.error, { color: colors.destructive }]}>{storageError}</Text>
        ) : null}
        {error ? <Text style={[styles.error, { color: colors.destructive }]}>{error}</Text> : null}
        <Pressable
          accessibilityRole="button"
          onPress={() => void signOut()}
          style={[styles.signOut, { borderColor: colors.border }]}
        >
          <Feather name="log-out" size={17} color={colors.destructive} />
          <Text style={[styles.signOutText, { color: colors.destructive }]}>Sign out</Text>
        </Pressable>
        <Text style={[styles.version, { color: colors.mutedForeground }]}>YOU ALL · Early access</Text>
      </ScrollView>
    </SafeAreaView>
  );
}

type SettingColors = ReturnType<typeof useColors>;

function SettingSwitch({
  colors,
  label,
  detail,
  value,
  disabled = false,
  onValueChange,
  testID,
  last = false,
}: {
  colors: SettingColors;
  label: string;
  detail: string;
  value: boolean;
  disabled?: boolean;
  onValueChange: (value: boolean) => void;
  testID: string;
  last?: boolean;
}) {
  return (
    <View
      style={[
        styles.preferenceRow,
        !last && { borderBottomColor: colors.border, borderBottomWidth: StyleSheet.hairlineWidth },
      ]}
    >
      <View style={styles.preferenceCopy}>
        <Text style={[styles.infoTitle, { color: colors.foreground }]}>{label}</Text>
        <Text style={[styles.infoBody, { color: colors.mutedForeground }]}>{detail}</Text>
      </View>
      <Switch
        testID={testID}
        accessibilityLabel={label}
        value={value}
        disabled={disabled}
        onValueChange={onValueChange}
        trackColor={{ false: colors.border, true: colors.accent }}
        thumbColor={value ? colors.primary : colors.mutedForeground}
      />
    </View>
  );
}

function ChoiceRow({
  colors,
  value,
  disabled,
  onChange,
  options,
}: {
  colors: SettingColors;
  value: PublishVideoBodyVisibility;
  disabled: boolean;
  onChange: (value: PublishVideoBodyVisibility) => void;
  options: Array<{ value: PublishVideoBodyVisibility; label: string }>;
}) {
  return (
    <View style={styles.choiceRow}>
      {options.map((option) => {
        const selected = value === option.value;
        return (
          <Pressable
            key={option.value}
            accessibilityRole="radio"
            accessibilityState={{ selected, disabled }}
            disabled={disabled}
            onPress={() => onChange(option.value)}
            style={[
              styles.choiceOption,
              {
                borderColor: selected ? colors.primary : colors.border,
                backgroundColor: selected ? colors.accent : colors.card,
              },
            ]}
          >
            <Text
              style={[
                styles.choiceOptionText,
                { color: selected ? colors.primary : colors.mutedForeground },
              ]}
            >
              {option.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

function StaticSetting({
  colors,
  icon,
  label,
  value,
  last = false,
}: {
  colors: SettingColors;
  icon: keyof typeof Feather.glyphMap;
  label: string;
  value: string;
  last?: boolean;
}) {
  return (
    <View
      style={[
        styles.staticRow,
        !last && { borderBottomColor: colors.border, borderBottomWidth: StyleSheet.hairlineWidth },
      ]}
    >
      <Feather name={icon} size={16} color={colors.primary} />
      <Text style={[styles.actionRowText, { color: colors.foreground }]}>{label}</Text>
      <Text style={[styles.staticValue, { color: colors.mutedForeground }]}>{value}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  content: { flexGrow: 1, paddingHorizontal: 20, paddingTop: 9, paddingBottom: 34 },
  sectionLabel: { fontFamily: "Inter_600SemiBold", fontSize: 10, letterSpacing: 1.6, marginBottom: 10 },
  accountCard: { borderWidth: 1, borderRadius: 17, minHeight: 78, padding: 14, flexDirection: "row", alignItems: "center", gap: 12 },
  accountIcon: { width: 44, height: 44, borderRadius: 15, alignItems: "center", justifyContent: "center" },
  accountCopy: { flex: 1, gap: 5 },
  accountName: { fontFamily: "Inter_600SemiBold", fontSize: 13 },
  accountEmail: { fontFamily: "Inter_400Regular", fontSize: 11 },
  preferencesLabel: { marginTop: 27 },
  actionRow: { minHeight: 48, borderWidth: 1, borderRadius: 13, paddingHorizontal: 13, flexDirection: "row", alignItems: "center", gap: 10, marginTop: 9 },
  actionRowText: { flex: 1, fontFamily: "Inter_500Medium", fontSize: 12 },
  infoCard: { borderWidth: 1, borderRadius: 16, padding: 14, flexDirection: "row", alignItems: "flex-start", gap: 12, marginBottom: 9 },
  noticeCard: { marginTop: 13 },
  infoCopy: { flex: 1 },
  infoTitle: { fontFamily: "Inter_600SemiBold", fontSize: 12 },
  infoBody: { fontFamily: "Inter_400Regular", fontSize: 11, lineHeight: 17, marginTop: 5 },
  privacyIntro: { borderWidth: 1, borderRadius: 16, padding: 14, flexDirection: "row", alignItems: "flex-start", gap: 12, marginBottom: 9 },
  privacyOptions: { gap: 8 },
  privacyOption: { minHeight: 64, borderWidth: 1, borderRadius: 14, paddingHorizontal: 13, paddingVertical: 10, flexDirection: "row", alignItems: "center", gap: 10 },
  privacyCopy: { flex: 1 },
  blockedHeading: { marginTop: 24 },
  blockedList: { gap: 8 },
  blockedRow: { minHeight: 60, borderWidth: 1, borderRadius: 14, padding: 10, flexDirection: "row", alignItems: "center", gap: 10 },
  unblockButton: { minHeight: 34, borderWidth: 1, borderRadius: 10, paddingHorizontal: 10, alignItems: "center", justifyContent: "center" },
  unblockText: { fontFamily: "Inter_600SemiBold", fontSize: 10 },
  settingsLoading: { minHeight: 48, justifyContent: "center" },
  loadingText: { fontFamily: "Inter_400Regular", fontSize: 11 },
  retryRow: { minHeight: 42, borderWidth: 1, borderRadius: 12, flexDirection: "row", alignItems: "center", gap: 8, paddingHorizontal: 12 },
  retryText: { fontFamily: "Inter_500Medium", fontSize: 11 },
  preferenceCard: { borderWidth: 1, borderRadius: 16, paddingHorizontal: 13 },
  preferenceRow: { minHeight: 69, flexDirection: "row", alignItems: "center", gap: 10, paddingVertical: 10 },
  preferenceCopy: { flex: 1 },
  inlineNote: { fontFamily: "Inter_400Regular", fontSize: 10, lineHeight: 15, marginTop: 8 },
  choiceLabel: { fontFamily: "Inter_600SemiBold", fontSize: 12, marginTop: 18, marginBottom: 9 },
  choiceRow: { flexDirection: "row", gap: 8 },
  choiceOption: { minHeight: 42, flex: 1, borderWidth: 1, borderRadius: 12, alignItems: "center", justifyContent: "center", paddingHorizontal: 4 },
  choiceOptionText: { fontFamily: "Inter_600SemiBold", fontSize: 10 },
  staticRow: { minHeight: 54, flexDirection: "row", alignItems: "center", gap: 10 },
  staticValue: { fontFamily: "Inter_400Regular", fontSize: 11 },
  error: { fontFamily: "Inter_400Regular", fontSize: 12, marginTop: 12 },
  signOut: { borderWidth: 1, borderRadius: 14, minHeight: 50, paddingHorizontal: 15, flexDirection: "row", alignItems: "center", gap: 10, marginTop: 22 },
  signOutText: { fontFamily: "Inter_600SemiBold", fontSize: 13 },
  version: { alignSelf: "center", fontFamily: "Inter_400Regular", fontSize: 10, marginTop: 25 },
});
