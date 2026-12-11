import React from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { ThemePalette } from '../config/theme';
import { UndoToastState } from '../hooks/useAppStore';

interface UndoToastProps {
  toast: UndoToastState | null;
  theme: ThemePalette;
  onUndo: () => void;
  onDismiss: () => void;
}

export const UndoToast: React.FC<UndoToastProps> = ({
  toast,
  theme,
  onUndo,
  onDismiss,
}) => {
  if (!toast) return null;

  return (
    <View
      style={[
        styles.wrapper,
        {
          backgroundColor: theme.isDark ? '#222834' : '#0F2922',
          borderColor: theme.accent,
        },
      ]}
    >
      <Text style={styles.msg} numberOfLines={2}>
        {toast.message}
      </Text>
      <View style={styles.actions}>
        <TouchableOpacity onPress={onUndo} style={styles.undoBtn}>
          <Text style={[styles.undoText, { color: theme.accent }]}>
            Geri Al
          </Text>
        </TouchableOpacity>
        <TouchableOpacity onPress={onDismiss} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
          <Text style={styles.closeText}>✕</Text>
        </TouchableOpacity>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  wrapper: {
    position: 'absolute',
    left: 14,
    right: 14,
    bottom: 78,
    borderRadius: 14,
    borderWidth: 1,
    paddingHorizontal: 14,
    paddingVertical: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.2,
    shadowRadius: 10,
    elevation: 6,
  },
  msg: {
    flex: 1,
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '600',
    marginRight: 10,
  },
  actions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  undoBtn: {
    paddingHorizontal: 8,
    paddingVertical: 4,
  },
  undoText: {
    fontSize: 13,
    fontWeight: '800',
  },
  closeText: {
    color: '#94A3B8',
    fontSize: 14,
    fontWeight: '700',
  },
});
