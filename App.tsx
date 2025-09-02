import {
  Dimensions,
  PermissionsAndroid,
  Platform,
  StatusBar,
  StyleSheet,
  View,
} from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import messaging from '@react-native-firebase/messaging';
// import { GestureHandlerRootView } from 'react-native-gesture-handler';

import CustomWebView from './src/utils/CustomWebView';
import CustomSafeAreaView from './src/utils/CustomSafeAreaView';
import { useCallback, useEffect } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';

function App() {
  useEffect(() => {
    permission();
  }, []);

  const permission = useCallback(async () => {
    const val = await AsyncStorage.getItem('openTimes');
    let openTimes = val != null ? parseInt(val) : 1;
    if (openTimes % 2 == 0) {
      if (Platform.OS == 'android') {
        PermissionsAndroid.request(
          PermissionsAndroid.PERMISSIONS.POST_NOTIFICATIONS,
        );
      } else {
        await messaging().requestPermission();
      }
    }
    openTimes = openTimes + 1;
    await AsyncStorage.setItem('openTimes', openTimes + '');
  }, []);
  return (
    <SafeAreaProvider>
      <StatusBar barStyle={'light-content'} />
      <CustomSafeAreaView>
        <AppContent />
      </CustomSafeAreaView>
    </SafeAreaProvider>
  );
}

function AppContent() {
  return (
    <View style={styles.container}>
      <CustomWebView />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    height: Dimensions.get('screen').height,
  },
});

export default App;
