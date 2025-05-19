import React from 'react';
import { View } from 'react-native';
import TopBar from '../components/TopBar';
import tw from 'twrnc';

export default function Page() {
  return (
    <View style={tw`flex-1 bg-white`}>
      <TopBar />
    </View>
  );
}
