import { debounce, formatTimezone, timezones } from "@/lib/utils";
import { CustomSnackbar } from "@/src/components/CustomSnackbar";
import { useAppTheme } from "@/src/contexts/ThemeContext";
import { useStore } from "@/src/stores/store";
import { UserPreferences } from "@/src/types/user";
import MaterialCommunityIcons from "@expo/vector-icons/MaterialCommunityIcons";
import React, { useMemo, useState } from "react";
import { ScrollView, StyleSheet, View } from "react-native";
import DropDownPicker from "react-native-dropdown-picker";
import { Divider, List, Switch, TextInput } from "react-native-paper";

const PreferencesScreen = () => {
  const preferences = useStore((state) => state.user?.preferences);
  const updatePreferences = useStore((state) => state.updatePreferences);
  const { colors } = useAppTheme();

  const [dailyWordGoal, setDailyWordGoal] = useState(
    String(preferences?.dailyWordGoal ?? 10)
  );
  const [dailyPracticeTimeGoal, setDailyPracticeTimeGoal] = useState(
    String(preferences?.dailyPracticeTimeGoal ?? 5)
  );
  const [message, setMessage] = useState<string | null>(null);
  const [isError, setIsError] = useState(false);
  const notifications = preferences?.notificationsEnabled ?? false;
  const theme = preferences?.theme ?? "light";
  const [timeZone, setTimeZone] = useState(
    preferences?.timeZone ?? "America/Los_Angeles"
  );
  const [open, setOpen] = useState(false);

  const localTimezone = Intl.DateTimeFormat().resolvedOptions().timeZone;

  const sortedTimezones = useMemo(() => {
    const tzList = [...timezones];
    const localIndex = tzList.indexOf(localTimezone);
    if (localIndex !== -1) {
      tzList.splice(localIndex, 1);
      tzList.unshift(localTimezone);
    }
    return tzList;
  }, [localTimezone]);

  const [timezoneItems, setTimezoneItems] = useState(
    sortedTimezones.map((tz: string) => ({
      label: formatTimezone(tz),
      value: tz,
    }))
  );

  const save = async (changes: Partial<UserPreferences>) => {
    const problem = await updatePreferences(changes);
    setIsError(Boolean(problem));
    setMessage(problem ?? "Preferences updated");
  };

  const [saveSoon] = useState(() => debounce(save, 800));

  /** Save once typing stops, and only sensible numbers. */
  const saveGoal = (
    name: "dailyWordGoal" | "dailyPracticeTimeGoal",
    text: string
  ) => {
    const goal = Number(text);
    if (Number.isInteger(goal) && goal >= 1 && goal <= 1000)
      saveSoon({ [name]: goal });
  };

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      <View style={styles.pickerContainer}>
        <DropDownPicker
          open={open}
          value={timeZone}
          items={timezoneItems}
          setOpen={setOpen}
          setValue={setTimeZone}
          setItems={setTimezoneItems}
          placeholder="Select timezone..."
          searchable={true}
          searchPlaceholder="Search..."
          listMode="SCROLLVIEW"
          style={{
            backgroundColor: colors.background,
            borderColor: open ? colors.primary : colors.outline,
            height: 56,
          }}
          textStyle={{ color: colors.onSurface, fontSize: 16 }}
          placeholderStyle={{ color: colors.onSurface }}
          dropDownContainerStyle={{
            backgroundColor: colors.surface,
            borderColor: colors.primary,
            maxHeight: 250,
          }}
          labelStyle={{ fontSize: 16 }}
          listItemContainerStyle={{ paddingVertical: 8 }}
          searchContainerStyle={{
            borderBottomColor: colors.primary,
          }}
          searchTextInputStyle={{
            color: colors.onSurface,
            borderWidth: 0,
          }}
          ArrowDownIconComponent={() => (
            <MaterialCommunityIcons
              name="chevron-down"
              size={24}
              color={colors.primary}
            />
          )}
          ArrowUpIconComponent={() => (
            <MaterialCommunityIcons
              name="chevron-up"
              size={24}
              color={colors.primary}
            />
          )}
          onSelectItem={(item) => {
            if (item?.value) {
              setOpen(false);
              save({ timeZone: item.value });
            }
          }}
          zIndex={3000}
          zIndexInverse={1000}
        />
      </View>
      <ScrollView
        style={[
          styles.scrollViewContainer,
          { backgroundColor: colors.background },
        ]}
      >
        <List.Section>
          <List.Item
            title="Push Notifications"
            description="Receive updates and reminders"
            left={(props) => <List.Icon icon="bell-outline" />}
            right={() => (
              <Switch
                value={notifications}
                onValueChange={() =>
                  save({ notificationsEnabled: !notifications })
                }
              />
            )}
          />
          <Divider />
          <List.Item
            title="Theme"
            description={theme === "dark" ? "Dark" : "Light"}
            left={(props) => (
              <MaterialCommunityIcons
                name={
                  theme === "dark"
                    ? "moon-waning-crescent"
                    : "white-balance-sunny"
                }
                size={24}
                style={{ alignSelf: "center" }}
                color={colors.onSurface}
              />
            )}
            right={() => (
              <Switch
                value={theme === "dark"}
                onValueChange={() =>
                  save({ theme: theme === "dark" ? "light" : "dark" })
                }
              />
            )}
          />
          <Divider />
          <List.Item
            title="Daily Word Goal"
            description="Set your daily word goal"
            left={(props) => <List.Icon icon="target" />}
            right={() => (
              <TextInput
                value={dailyWordGoal}
                onChangeText={(text) => {
                  setDailyWordGoal(text);
                  saveGoal("dailyWordGoal", text);
                }}
                keyboardType="number-pad"
                style={styles.goal}
              />
            )}
          />
          <Divider />

          <List.Item
            title="Daily Practice Time Goal"
            description="Minutes to practice each day"
            left={(props) => <List.Icon icon="clock-outline" />}
            right={() => (
              <TextInput
                value={dailyPracticeTimeGoal}
                onChangeText={(text) => {
                  setDailyPracticeTimeGoal(text);
                  saveGoal("dailyPracticeTimeGoal", text);
                }}
                keyboardType="number-pad"
                style={styles.goal}
              />
            )}
          />
        </List.Section>
      </ScrollView>

      <CustomSnackbar
        visible={Boolean(message)}
        message={message ?? ""}
        type={isError ? "error" : "success"}
        onDismiss={() => setMessage(null)}
      />
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  scrollViewContainer: {
    flex: 1,
    paddingHorizontal: 15,
  },
  header: {
    padding: 20,
  },
  headerTitle: {
    fontSize: 24,
    fontWeight: "bold",
  },
  goal: {
    width: 80,
  },
  pickerContainer: {
    width: "100%",
    paddingHorizontal: 15,
    paddingVertical: 8,
    marginTop: 10,
    zIndex: 3000,
  },
});

export default PreferencesScreen;
