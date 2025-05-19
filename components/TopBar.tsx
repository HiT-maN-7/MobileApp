// components/TopBar.tsx
import React from 'react';
import { View, TouchableOpacity } from 'react-native';
import { Feather } from '@expo/vector-icons';
import tw from 'twrnc';

export default function TopBar() {
  return (
    <View style={tw`flex-row justify-between items-center px-4 py-3 bg-white`}>
      <TouchableOpacity onPress={() => console.log('Speaker pressed')}>
        <Feather name="volume-2" size={24} color="black" />
      </TouchableOpacity>

      <TouchableOpacity onPress={() => console.log('Edit pressed')}>
        <Feather name="edit" size={24} color="black" />
      </TouchableOpacity>
    </View>
  );
}
