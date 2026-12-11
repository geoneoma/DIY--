import React, { useState } from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import { BottomTabBar } from './src/components/BottomTabBar';
import { UndoToast } from './src/components/UndoToast';
import { AppStoreProvider, useAppStore } from './src/hooks/useAppStore';
import { DietPlanScreen } from './src/screens/DietPlanScreen';
import { QuickLogScreen, QuickLogSubTab } from './src/screens/QuickLogScreen';
import { RescueShoppingScreen } from './src/screens/RescueShoppingScreen';
import { SettingsScreen } from './src/screens/SettingsScreen';
import { TodayScreen } from './src/screens/TodayScreen';
import { AppTab } from './src/types';

function MainShell() {
  const {
    ready,
    isDark,
    theme,
    undoToast,
    undoLastHomeMeal,
    dismissUndoToast,
  } = useAppStore();

  const [activeTab, setActiveTab] = useState<AppTab>('today');
  const [quickLogSubTab, setQuickLogSubTab] =
    useState<QuickLogSubTab>('barcode');

  const navigateToQuickLog = (subTab: QuickLogSubTab) => {
    setQuickLogSubTab(subTab);
    setActiveTab('quick-log');
  };

  if (!ready) {
    return (
      <View
        style={[
          styles.loading,
          { backgroundColor: theme.background },
        ]}
      >
        <ActivityIndicator size="large" color={theme.accent} />
      </View>
    );
  }

  return (
    <SafeAreaView
      style={[styles.safe, { backgroundColor: theme.background }]}
      edges={['top', 'bottom']}
    >
      <StatusBar style={isDark ? 'light' : 'dark'} />

      <View style={styles.content}>
        {activeTab === 'today' && (
          <TodayScreen
            theme={theme}
            onNavigateQuickLog={navigateToQuickLog}
          />
        )}
        {activeTab === 'plan' && <DietPlanScreen theme={theme} />}
        {activeTab === 'quick-log' && (
          <QuickLogScreen theme={theme} initialSubTab={quickLogSubTab} />
        )}
        {activeTab === 'kitchen' && <RescueShoppingScreen theme={theme} />}
        {activeTab === 'settings' && <SettingsScreen theme={theme} />}
      </View>

      <UndoToast
        toast={undoToast}
        theme={theme}
        onUndo={() => void undoLastHomeMeal()}
        onDismiss={dismissUndoToast}
      />

      <BottomTabBar
        activeTab={activeTab}
        theme={theme}
        onSelect={setActiveTab}
      />
    </SafeAreaView>
  );
}

export default function App() {
  return (
    <SafeAreaProvider>
      <AppStoreProvider>
        <MainShell />
      </AppStoreProvider>
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
  },
  content: {
    flex: 1,
  },
  loading: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
