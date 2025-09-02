import {
  View,
  Keyboard,
  Dimensions,
  BackHandler,
  Platform,
  Linking,
} from 'react-native';
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { WebView } from 'react-native-webview';
import { hideSplash } from 'react-native-splash-view';
import BlobUtil from 'react-native-blob-util';
import analytics from '@react-native-firebase/analytics';
import messaging from '@react-native-firebase/messaging';
import { startOtpListener, removeListener } from 'react-native-otp-verify';
import MyCameraView from './MyCameraView';
import { useCameraPermission } from 'react-native-vision-camera';

let height = Dimensions.get('screen').height;

const CustomWebView = () => {
  const webviewRef = useRef(null);
  const [openView, setOpenView] = useState('web');

  // const [keyboardStatus, setKeyboardStatus] = useState('Keyboard Hidden');
  // const { hasPermission, requestPermission } = useCameraPermission();

  // useEffect(() => {
  //   messaging()
  //     .getToken()
  //     .then(token => {
  //       // alert(token);
  //       const msg = JSON.stringify({
  //         type: 'FROM_RN_FCM_TOKEN',
  //         payload: token, // prefix for <img src="...">
  //       });

  //       webviewRef.current?.postMessage(msg);
  //       // return saveTokenToDatabase(token);
  //     });
  // }, []);

  useEffect(() => {
    const backHandler = BackHandler.addEventListener(
      'hardwareBackPress',
      backAction,
    );
    return () => backHandler.remove();
  }, [openView]);

  const backAction = useCallback(() => {
    if (openView == 'camera') {
      cameraToggle(false);
    } else {
      const msg = JSON.stringify({
        type: 'FROM_RN_ANDROID_BACK_PRESS',
        payload: '',
      });
      webviewRef.current?.postMessage(msg);
    }

    return true;
  }, [openView, cameraToggle]);

  useEffect(() => {
    startOtpListener(message => {
      // extract the otp using regex e.g. the below regex extracts 4 digit otp from message
      const match = /(\d{6})/g.exec(message);
      const otp = match ? match[1] : '';

      const msg = JSON.stringify({
        type: 'FROM_RN_OTP_READ',
        payload: otp,
      });
      webviewRef.current?.postMessage(msg);
    });
    return () => removeListener();
  }, []);

  const eventLog = useCallback(async (event: any) => {
    let data = JSON.parse(event);
    await analytics().logEvent(data.payload.name, {
      id: 3745092,
      item: data?.payload?.name?.action || '',
      description: data.payload.data,
    });
  }, []);

  const cameraToggle = useCallback(open => {
    setOpenView(open ? 'camera' : 'web');
  }, []);

  const handleWebMessage = event => {
    const message = event.nativeEvent.data;
    if (!message) return;
    let jsonData = JSON.parse(message);
    if (jsonData.type == 'FROM_WEB_OTP_READ') {
    } else if (jsonData.type == 'OPEN_CAMERA') {
      cameraToggle(true);
    } else if (jsonData.type == 'CLOSE_CAMERA') {
      cameraToggle(false);
    } else if (jsonData.type == 'FROM_WEB_ENENT_LOG') {
      eventLog(message);
    }
  };

  const handleLoadEnd = async () => {
    hideSplash();
    messaging()
      .getToken()
      .then(token => {
        // alert(token);
        const msg = JSON.stringify({
          type: 'FROM_RN_FCM_TOKEN',
          payload: token, // prefix for <img src="...">
        });

        webviewRef.current?.postMessage(msg);
        // return saveTokenToDatabase(token);
      });
  };

  const injectedJS = `
    window.MY_GLOBAL = {
      isMobileApp: "yes",
    };
    true; // required to evaluate properly
  `;

  return (
    <View
      style={{
        flex: 1,
        height: Dimensions.get('screen').height,
      }}
    >
      {openView == 'camera' && (
        <View style={{ height: height - height / 10 }}>
          <MyCameraView
            isActive={true}
            initialFacing="back"
            enableVideo={false}
            onPhoto={async file => {
              cameraToggle(false);

              messaging()
                .getToken()
                .then(token => {
                  // alert(token);
                  const msg = JSON.stringify({
                    type: 'FROM_RN_FCM_TOKEN',
                    payload: token, // prefix for <img src="...">
                  });

                  webviewRef.current?.postMessage(msg);
                  // return saveTokenToDatabase(token);
                });

              try {
                // Read image as base64 using react-native-blob-util
                const base64 = await BlobUtil.fs.readFile(file.path, 'base64');

                const msg = JSON.stringify({
                  type: 'FROM_RN_CEMARA_PHOTO',
                  payload: `data:image/jpeg;base64,${base64}`, // prefix for <img src="...">
                });

                webviewRef.current?.postMessage(msg);
                console.log('Photo converted to base64 and sent');
              } catch (err) {
                console.error('Error reading file as base64:', err);
              }
            }}
            // onPhoto={file => {
            //   cameraToggle(false);
            //   const msg = JSON.stringify({
            //     type: 'FROM_RN_CEMARA_PHOTO',
            //     payload: file.path,
            //   });
            //   webviewRef.current?.postMessage(msg);
            //   console.log('Photo saved at:', file);
            // }}
            onVideo={file => console.log('Video saved at:', file.path)}
            onPermissionBlocked={() => console.log('Permission blocked')}
          />
        </View>
      )}

      <WebView
        ref={webviewRef}
        source={{ uri: 'https://www.anarsathi.com' }}
        onMessage={handleWebMessage}
        onLoadEnd={handleLoadEnd}
        setSupportMultipleWindows={false}
        onShouldStartLoadWithRequest={req => {
          const url = req.url;

          // Handle tel:, mailto:, sms:, intent://
          if (
            url.startsWith('tel:') ||
            url.startsWith('mailto:') ||
            url.startsWith('sms:')
          ) {
            Linking.openURL(url).catch(() => {});
            return false; // stop WebView loading it
          }

          if (Platform.OS === 'android' && url.startsWith('intent://')) {
            Linking.openURL(url).catch(() => {});
            return false;
          }

          return true;
        }}
        keyboardDisplayRequiresUserAction={false}
        injectedJavaScriptBeforeContentLoaded={injectedJS}
        javaScriptEnabled
        originWhitelist={['*']}
        style={{
          display: openView !== 'web' ? 'none' : 'flex',
        }}
      />
    </View>
  );
};

export default CustomWebView;
