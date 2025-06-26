import React from "react";
import { View } from "react-native";
import TopBar from "../components/TopBar";
import tw from "twrnc";
import { StatusBar } from "expo-status-bar";

export default function Page() {
  return (
    <View style={tw`flex-1 bg-gray-50`}>
      <StatusBar hidden={false} style="dark" />

      <TopBar />
    </View>
  );
}
