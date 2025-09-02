import {memo} from 'react';
import {Platform, StatusBar, View} from 'react-native';
import {useSafeAreaInsets} from 'react-native-safe-area-context';

function CustomStatusBar({
  myBarStyle,
  myBarclr,
  ishome,
}: {
  myBarStyle?: 'default' | 'light-content' | 'dark-content';
  myBarclr?: string;
  ishome?: boolean;
}) {
  const insects = useSafeAreaInsets();
  const barclr = ishome ? '#032026' : myBarclr ? myBarclr : '#032026';
  const barStyle = myBarStyle ? myBarStyle : 'light-content';

  console.log(barclr, 'color');
  return Platform.OS === 'ios' ? (
    <View
      style={{
        height: insects.top,
        backgroundColor: barclr,
      }}>
      <StatusBar
        backgroundColor={barclr}
        translucent
        animated
        barStyle={barStyle}
      />
    </View>
  ) : Platform.OS === 'android' && Platform.Version >= 20 ? (
    <>
      <StatusBar
        translucent
        animated
        backgroundColor={barclr}
        barStyle={barStyle}
      />
      <View style={{height: insects.top, backgroundColor: barclr}} />
    </>
  ) : (
    <StatusBar
      translucent
      animated
      backgroundColor={barclr}
      barStyle={barStyle}
    />
  );
}
export default memo(CustomStatusBar);
