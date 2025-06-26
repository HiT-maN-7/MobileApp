import { Slot } from "expo-router";
import { SafeAreaView, StyleSheet } from "react-native";
import { StatusBar } from "expo-status-bar";

export default function Layout() {
  return (
    <SafeAreaView style={styles.container}>
      <StatusBar hidden={false} style="dark" />
      <Slot />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    paddingTop: 0,
    backgroundColor: "#f9fafb",
  },
});
