import React, { useState, useRef, useEffect } from "react";
import {
  View,
  Text,
  TouchableOpacity,
  TextInput,
  Image,
  FlatList,
  ScrollView,
  Alert,
  SafeAreaView,
} from "react-native";
import Modal from "react-native-modal";
import * as ImagePicker from "expo-image-picker";
import * as Speech from "expo-speech";
import { Audio } from "expo-av";
import {
  Volume2,
  Pencil,
  Mic,
  Play,
  XCircle,
  Save as SaveIcon,
  Plus,
  Info,
  Trash2,
  TriangleAlert,
} from "lucide-react-native";
import tw from "twrnc";

const LANGUAGE_LABELS: Record<string, string> = {
  "en-US": "English (US)",
  "en-GB": "English (UK)",
  "es-ES": "Spanish (ES)",
  "fr-FR": "French",
  "de-DE": "German",
  "ja-JP": "Japanese",
  "hi-IN": "Hindi",
  "ru-RU": "Russian",
  "ko-KR": "Korean",
  "zh-CN": "Chinese (Simplified)",
};

export default function TopBar() {
  // --- Core states ---
  const [cards, setCards] = useState<
    Array<{
      id: string;
      word: string;
      bgColor: string;
      imageUri: string;
      language: string;
      recordingUri?: string;
    }>
  >([]);
  const [selectedWordId, setSelectedWordId] = useState<string | null>(null);

  // --- Modal & editing states ---
  const [isModalVisible, setModalVisible] = useState(false);
  const [editingCardId, setEditingCardId] = useState<string | null>(null);
  const [inputWord, setInputWord] = useState("");
  const [bgColor, setBgColor] = useState("#E5E7EB");
  const [imageUri, setImageUri] = useState("");
  const [selectedLanguage, setSelectedLanguage] = useState("en-US");
  const [availableLanguages, setAvailableLanguages] = useState<
    { value: string; label: string }[]
  >([]);

  // --- Recording states ---
  const [recording, setRecording] = useState<Audio.Recording | null>(null);
  const [recordingUri, setRecordingUri] = useState<string | null>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const soundRef = useRef<Audio.Sound | null>(null);

  const [showInfo, setShowInfo] = useState(false);

  // --- TTS timer for full-word speak ---
  const fullWordTimer = useRef<NodeJS.Timeout | null>(null);

  // --- Fetch available voices & build language list ---
  useEffect(() => {
    (async () => {
      const voices = await Speech.getAvailableVoicesAsync();
      const langs = Array.from(new Set(voices.map((v) => v.language)))
        .filter((l) => LANGUAGE_LABELS[l])
        .map((l) => ({ value: l, label: LANGUAGE_LABELS[l] }));
      setAvailableLanguages(langs);
    })();
    // cleanup sound on unmount
    return () => {
      soundRef.current && soundRef.current.unloadAsync();
    };
  }, []);

  // --- Modal open for “add” ---
  const openAddModal = () => {
    setEditingCardId(null);
    setInputWord("");
    setBgColor("#E5E7EB");
    setImageUri("");
    setSelectedLanguage("en-US");
    setRecordingUri(null);
    setModalVisible(true);
  };

  // --- Modal open for “edit” ---
  const openEditModal = (cardId: string) => {
    const c = cards.find((c) => c.id === cardId)!;
    setEditingCardId(cardId);
    setInputWord(c.word);
    setBgColor(c.bgColor);
    setImageUri(c.imageUri);
    setSelectedLanguage(c.language);
    setRecordingUri(c.recordingUri || null);
    setModalVisible(true);
  };

  // --- Toggle modal ---
  const toggleModal = () => setModalVisible((v) => !v);

  // --- Image picker ---
  const pickImage = async () => {
    const res = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ImagePicker.MediaTypeOptions.Images,
      allowsEditing: true,
      quality: 1,
    });
    if (!res.canceled) setImageUri(res.assets[0].uri);
  };

  // --- Recording controls ---
  const startRecording = async () => {
    if (editingCardId) {
      const card = cards.find((c) => c.id === editingCardId);
      if (card && card.recordingUri) {
        Alert.alert(
          "Recording Exists",
          "This word already has a recording. Please delete the existing recording before recording again."
        );
        return;
      }
    }
    try {
      await Audio.requestPermissionsAsync();
      await Audio.setAudioModeAsync({
        allowsRecordingIOS: true,
        playsInSilentModeIOS: true,
      });
      const rec = new Audio.Recording();
      await rec.prepareToRecordAsync(
        Audio.RecordingOptionsPresets.HIGH_QUALITY
      );
      await rec.startAsync();
      setRecording(rec);
    } catch {
      Alert.alert("Error", "Could not start recording");
    }
  };

  const stopRecording = async () => {
    if (!recording) return;
    await recording.stopAndUnloadAsync();
    const uri = recording.getURI();
    setRecordingUri(uri);
    setRecording(null);
  };

  // --- Playback user recording ---
  const playRecording = async (uri: string) => {
    if (isPlaying) {
      soundRef.current && (await soundRef.current.stopAsync());
      setIsPlaying(false);
      return;
    }
    const { sound } = await Audio.Sound.createAsync({ uri });
    soundRef.current = sound;
    sound.setOnPlaybackStatusUpdate((status) => {
      if ("isLoaded" in status && status.isLoaded && status.didJustFinish)
        setIsPlaying(false);
    });
    setIsPlaying(true);
    await sound.playAsync();
  };

  // --- TTS speak for selected card ---
  const speakSelectedWord = () => {
    const c = cards.find((c) => c.id === selectedWordId);
    if (!c) return;
    // if user recorded, play that instead
    if (c.recordingUri) return void playRecording(c.recordingUri);
    Speech.speak(c.word, { language: c.language });
  };

  // --- Card press toggles selection ---
  const handleCardPress = (id: string) =>
    setSelectedWordId((cur) => (cur === id ? null : id));

  // --- Typing handler with character & full-word TTS ---
  const handleTyping = (text: string) => {
    const lastChar = text.slice(-1);
    setInputWord(text);
    if (lastChar) {
      Speech.stop();
      Speech.speak(lastChar, { language: selectedLanguage });
    }
    if (fullWordTimer.current) clearTimeout(fullWordTimer.current);
    fullWordTimer.current = setTimeout(() => {
      if (text) {
        Speech.stop();
        Speech.speak(text, { language: selectedLanguage });
      }
    }, 1500) as unknown as NodeJS.Timeout;
  };

  // --- Save or update card ---
  const handleSave = () => {
    if (!inputWord.trim()) return;
    const payload = {
      id: editingCardId || Date.now().toString(),
      word: inputWord,
      bgColor,
      imageUri,
      language: selectedLanguage,
      recordingUri: recordingUri || undefined,
    };
    setCards((cur) => {
      if (editingCardId) {
        return cur.map((c) => (c.id === editingCardId ? payload : c));
      } else {
        return [...cur, payload];
      }
    });
    toggleModal();
  };

  // --- Delete word ---
  const handleDelete = (id: string) => {
    Alert.alert("Delete Word", "Are you sure you want to delete this word?", [
      { text: "Cancel", style: "cancel" },
      {
        text: "Delete",
        style: "destructive",
        onPress: () => setCards((cur) => cur.filter((c) => c.id !== id)),
      },
    ]);
  };

  // --- UI: App Header ---
  const renderHeader = () => (
    <View
      style={tw`bg-blue-500 pt-10 pb-4 px-6 rounded-b-3xl shadow-lg shadow-blue-300 flex-row items-center justify-between`}
    >
      <View>
        <Text style={tw`text-2xl font-bold text-white tracking-wide`}>
          Learn & Explore Words
        </Text>
        <Text style={tw`text-base text-blue-100 mt-1`}>
          Build your vocabulary with fun cards!
        </Text>
      </View>
      <TouchableOpacity onPress={() => setShowInfo(true)} style={tw`ml-2`}>
        <Info size={28} color="#fff" />
      </TouchableOpacity>
    </View>
  );

  const renderEmpty = () => (
    <View style={tw`flex-1 items-center justify-center mt-16`}>
      <Image
        source={require("../assets/splash.png")}
        style={tw`w-32 h-32 mb-4 opacity-60 border border-gray-200 rounded-full shadow-lg`}
      />
      <Text style={tw`text-lg text-gray-400 mb-2`}>No words yet</Text>
      <Text style={tw`text-base text-gray-400 mb-4 text-center`}>
        Tap the <Plus size={20} color="#3B82F6" /> button to add your first
        word!
      </Text>
    </View>
  );

  return (
    <SafeAreaView style={tw`flex-1 bg-gray-50`}>
      {renderHeader()}
      {/* Top Bar */}
      <View
        style={tw`flex-row justify-between items-center px-6 py-3 bg-white rounded-xl mt-4 mx-4 shadow-md shadow-blue-100`}
      >
        <View style={tw`flex-row items-center`}>
          <TouchableOpacity
            onPress={() => {
              const selectedCard = cards.find((c) => c.id === selectedWordId);
              if (selectedCard) {
                Speech.speak(selectedCard.word, {
                  language: selectedCard.language,
                });
              }
            }}
            style={tw`mr-4`}
          >
            <Volume2 size={28} color={selectedWordId ? "#3B82F6" : "#9CA3AF"} />
          </TouchableOpacity>
          <TouchableOpacity
            onPress={() => {
              const selectedCard = cards.find((c) => c.id === selectedWordId);
              if (selectedCard?.recordingUri) {
                playRecording(selectedCard.recordingUri);
              } else {
                Alert.alert(
                  "No Recording",
                  "No recording found for this word."
                );
              }
            }}
          >
            <Mic
              size={28}
              color={
                selectedWordId &&
                cards.find((c) => c.id === selectedWordId)?.recordingUri
                  ? "#10B981"
                  : "#9CA3AF"
              }
            />
          </TouchableOpacity>
        </View>
        <TouchableOpacity
          onPress={openAddModal}
          style={tw`bg-blue-500 p-2 rounded-full shadow`}
        >
          <Plus size={24} color="#fff" />
        </TouchableOpacity>
      </View>

      {/* Word Cards */}
      <FlatList
        data={cards}
        keyExtractor={(item) => item.id}
        contentContainerStyle={tw`p-6 pt-4`}
        ListEmptyComponent={renderEmpty}
        renderItem={({ item }) => {
          const isSelected = item.id === selectedWordId;
          return (
            <View style={tw`mb-4`}>
              <TouchableOpacity
                onPress={() => handleCardPress(item.id)}
                style={[
                  tw`p-5 rounded-2xl flex-row items-center shadow-md bg-white`,
                  {
                    backgroundColor: item.bgColor,
                    borderWidth: 3,
                    borderColor: isSelected ? "#2563eb" : "transparent",
                    transform: isSelected ? [{ scale: 1.04 }] : undefined,
                    shadowColor: isSelected ? "#2563eb" : undefined,
                    shadowOpacity: isSelected ? 0.3 : undefined,
                    shadowRadius: isSelected ? 8 : undefined,
                  },
                ]}
              >
                {item.imageUri && (
                  <Image
                    source={{ uri: item.imageUri }}
                    style={tw`w-14 h-14 rounded-xl mr-4 border border-white shadow`}
                  />
                )}
                <View style={tw`flex-1`}>
                  <Text style={tw`text-xl font-semibold mb-1`}>
                    {item.word}
                  </Text>
                  <Text style={tw`text-xs text-gray-700`}>
                    {LANGUAGE_LABELS[item.language]}
                  </Text>
                </View>
                <TouchableOpacity
                  onPress={() => openEditModal(item.id)}
                  style={tw`ml-2`}
                >
                  <Pencil size={24} color="#6B7280" />
                </TouchableOpacity>
                <TouchableOpacity
                  onPress={() => handleDelete(item.id)}
                  style={tw`ml-2`}
                >
                  <Trash2 size={24} color="#ef4444" />
                </TouchableOpacity>
              </TouchableOpacity>
            </View>
          );
        }}
      />

      {/* Add / Edit Modal */}
      <Modal
        isVisible={isModalVisible}
        onBackdropPress={() => {
          if (recording) stopRecording();
          toggleModal();
        }}
        style={tw`justify-end m-0`}
      >
        <View style={tw`bg-white p-6 rounded-t-3xl shadow-lg`}>
          <View style={tw`flex-row justify-between items-center mb-4`}>
            <Text style={tw`text-xl font-bold`}>
              {editingCardId ? "Edit Word" : "Add Word"}
            </Text>
            <View style={tw`flex-row items-center`}>
              {editingCardId && (
                <TouchableOpacity
                  onPress={() => handleDelete(editingCardId)}
                  style={tw`mr-2`}
                >
                  <Trash2 size={24} color="#ef4444" />
                </TouchableOpacity>
              )}
              <TouchableOpacity onPress={toggleModal}>
                <XCircle size={28} color="#EF4444" />
              </TouchableOpacity>
            </View>
          </View>
          {/* Word Input */}
          <TextInput
            placeholder="Enter word"
            value={inputWord}
            onChangeText={handleTyping}
            style={tw`border border-gray-300 p-3 rounded-xl mb-4 text-lg`}
          />
          {/* Image Picker */}
          <TouchableOpacity
            onPress={pickImage}
            style={tw`bg-blue-500 p-3 rounded-xl mb-4 items-center`}
          >
            <Text style={tw`text-white font-semibold`}>
              Pick Image (Optional)
            </Text>
          </TouchableOpacity>
          {/* Background Color */}
          <Text style={tw`mb-2 font-semibold`}>Select Background Color:</Text>
          <View style={tw`flex-row gap-3 mb-4`}>
            {["#F87171", "#34D399", "#60A5FA", "#FBBF24"].map((c) => (
              <TouchableOpacity
                key={c}
                onPress={() => setBgColor(c)}
                style={[
                  tw`w-10 h-10 rounded-full border`,
                  {
                    backgroundColor: c,
                    borderColor: bgColor === c ? "black" : "transparent",
                    borderWidth: 2,
                  },
                ]}
              />
            ))}
          </View>
          {/* Language Picker */}
          <Text style={tw`mb-2 font-semibold`}>Select Language:</Text>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            style={tw`mb-4`}
          >
            {availableLanguages.map((lang) => (
              <TouchableOpacity
                key={lang.value}
                onPress={() => setSelectedLanguage(lang.value)}
                style={[
                  tw`px-4 py-2 mr-2 rounded-full`,
                  {
                    backgroundColor:
                      selectedLanguage === lang.value ? "#10B981" : "#E5E7EB",
                  },
                ]}
              >
                <Text
                  style={{
                    color: selectedLanguage === lang.value ? "#fff" : "#000",
                  }}
                >
                  {lang.label}
                </Text>
              </TouchableOpacity>
            ))}
          </ScrollView>
          {/* Recording Controls */}
          <View style={tw`mb-4 flex-row items-center`}>
            <TouchableOpacity
              onPress={recording ? stopRecording : startRecording}
              style={tw`mr-4`}
            >
              {recording ? (
                <Mic size={32} color="#DC2626" style={{ opacity: 0.7 }} />
              ) : (
                <Mic size={32} color="#10B981" />
              )}
            </TouchableOpacity>
            {recordingUri && (
              <TouchableOpacity onPress={() => isPlaying ? null : playRecording(recordingUri)}>
                {isPlaying ? (
                  <Play size={32} color="#2563eb" style={{ opacity: 0.7 }} />
                ) : (
                  <Play size={32} color="#374151" />
                )}
              </TouchableOpacity>
            )}
            <Text style={tw`ml-2`}>
              {recording
                ? "Recording... Tap mic to stop."
                : recordingUri
                ? isPlaying ? "Playing..." : "Recording ready"
                : "Tap mic to record"}
            </Text>
          </View>
          {/* Save Button */}
          <TouchableOpacity
            onPress={handleSave}
            style={tw`bg-green-500 p-3 rounded-xl items-center flex-row justify-center shadow`}
          >
            <SaveIcon size={22} color="#fff" />
            <Text style={tw`text-white font-semibold ml-2 text-lg`}>
              {editingCardId ? "Update Word" : "Save Word"}
            </Text>
          </TouchableOpacity>
        </View>
      </Modal>

      {/* Info Modal */}
      <Modal
        isVisible={showInfo}
        onBackdropPress={() => setShowInfo(false)}
        style={tw`justify-center items-center m-0`}
      >
        <View style={tw`bg-white p-6 rounded-2xl w-80 shadow-lg`}>
          <Text style={tw`text-xl font-bold mb-4 text-center`}>
            App Guide
          </Text>
          <View style={tw`mb-4 flex-row items-center`}>
            <Volume2 size={24} color="#3B82F6" />
            <Text style={tw`ml-3 text-base flex-1`}>
              Speaker: Play the word with Built-in Voice
            </Text>
          </View>
          <View style={tw`mb-4 flex-row items-center`}>
            <Mic size={24} color="#10B981" />
            <Text style={tw`ml-3 text-base flex-1`}>
              Mic: Play your own recording (if available)
            </Text>
          </View>
          <View style={tw`mb-4 flex-row items-center`}>
            <Pencil size={24} color="#6B7280" />
            <Text style={tw`ml-3 text-base flex-1`}>
              Edit: Edit the word card
            </Text>
          </View>
          <View style={tw`mb-4 flex-row items-center`}>
            <Trash2 size={24} color="#ef4444" />
            <Text style={tw`ml-3 text-base flex-1`}>
              Delete: Remove the word card
            </Text>
          </View>
          <View style={tw`mb-4 flex-row items-center`}>
            <Play size={24} color="#374151" />
            <Text style={tw`ml-3 text-base flex-1`}>
              Play: Listen to your recording
            </Text>
          </View>
          <View
            style={tw`mb-4 flex-row items-center border border-yellow-400 rounded-lg p-2 bg-yellow-50`}
          >
            <TriangleAlert size={24} color="#f59e42" />
            <Text style={tw`ml-3 text-base flex-1 text-yellow-800`}>
              Select a word to play its recording or speak it aloud using the
              icons!
            </Text>
          </View>
          <TouchableOpacity
            onPress={() => setShowInfo(false)}
            style={tw`mt-6 bg-blue-500 px-6 py-2 rounded-full self-center`}
          >
            <Text style={tw`text-white font-semibold text-base`}>Close</Text>
          </TouchableOpacity>
        </View>
      </Modal>
    </SafeAreaView>
  );
}
