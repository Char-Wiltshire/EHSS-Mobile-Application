import React from 'react';
import { StatusBar } from 'react-native';
import { Provider as PaperProvider } from 'react-native-paper';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import AppNavigator from './src/navigation/AppNavigator';
import { LanguageProvider } from './src/components/LanguageContext';

export default function App() {
  return (
    <SafeAreaProvider>
      <PaperProvider>
        <LanguageProvider>
          <StatusBar
            barStyle="dark-content"      // or "light-content" depending on your bg
            backgroundColor="#000000"    // Android: match your app's background color
            translucent={false}          // KEY: prevents overlap on Android
          />
          <AppNavigator />
        </LanguageProvider>
      </PaperProvider>
    </SafeAreaProvider>
  );
}