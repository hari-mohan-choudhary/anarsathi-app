import type { ReactNode } from 'react';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import CustumStatusBar from './CustumStatusBar';
// import { KeyboardProvider } from 'react-native-keyboard-controller';

function CustomSafeAreaView({ children }: { children: ReactNode }) {
  return (
    <SafeAreaProvider>
      <SafeAreaView
        edges={['bottom']}
        mode="padding"
        style={{
          flex: 1,
        }}
      >
        <CustumStatusBar />
        <GestureHandlerRootView style={{ flex: 1 }}>
          {children}
        </GestureHandlerRootView>
      </SafeAreaView>
    </SafeAreaProvider>
  );
}

export default CustomSafeAreaView;
