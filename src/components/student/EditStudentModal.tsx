import React from 'react';
import {
  StyleSheet,
  View,
  ScrollView,
  Modal,
  KeyboardAvoidingView,
  Platform,
  ActivityIndicator,
  Pressable,
} from 'react-native';

import { Text } from '@/components/ui/Text';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { FeeStatus } from '@/types/teacher';
import { theme } from '@/theme';
import { useTeacherPreferences } from '@/providers';
import { FeeStatusSelector } from './FeeStatusSelector';

interface EditStudentModalProps {
  visible: boolean;
  onClose: () => void;
  name: string;
  onChangeName: (text: string) => void;
  roll: string;
  onChangeRoll: (text: string) => void;
  phone: string;
  onChangePhone: (text: string) => void;
  email: string;
  onChangeEmail: (text: string) => void;
  feeStatus?: FeeStatus;
  onChangeFeeStatus?: (status: FeeStatus) => void;
  errors: { name?: string; roll?: string };
  isSubmitting: boolean;
  onSave: () => void;
}

export const EditStudentModal: React.FC<EditStudentModalProps> = ({
  visible,
  onClose,
  name,
  onChangeName,
  roll,
  onChangeRoll,
  phone,
  onChangePhone,
  email,
  onChangeEmail,
  feeStatus = 'pending',
  onChangeFeeStatus,
  errors,
  isSubmitting,
  onSave,
}) => {
  const { isFeeStatusEnabled } = useTeacherPreferences();
  return (
    <Modal
      visible={visible}
      transparent
      animationType="slide"
      onRequestClose={onClose}
    >
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={styles.modalOverlay}
      >
        <Pressable
          style={styles.modalBackdropTouch}
          onPress={onClose}
          accessibilityRole="button"
          accessibilityLabel="Close edit student modal"
        />
        <View style={styles.modalContent}>
          <View style={styles.modalHeader}>
            <Text variant="heading" style={styles.modalTitle}>
              Edit Student Details
            </Text>
            <Text variant="caption" style={styles.modalSubtitle}>
              Update academic profile and contact info
            </Text>
          </View>

          <ScrollView
            keyboardShouldPersistTaps="handled"
            keyboardDismissMode="on-drag"
            showsVerticalScrollIndicator={false}
            contentContainerStyle={styles.formScroll}
          >
            <Input
              label="Student Full Name *"
              placeholder="e.g. Alex Johnson"
              value={name}
              onChangeText={onChangeName}
              error={errors.name}
            />

            <Input
              label="Roll / ID Number *"
              placeholder="e.g. 101"
              value={roll}
              onChangeText={onChangeRoll}
              keyboardType="numeric"
              error={errors.roll}
            />

            <Input
              label="Parent / Guardian Phone"
              placeholder="e.g. +1 555-0199"
              value={phone}
              onChangeText={onChangePhone}
              keyboardType="phone-pad"
            />

            <Input
              label="Student Email (Optional)"
              placeholder="e.g. student@school.edu"
              value={email}
              onChangeText={onChangeEmail}
              keyboardType="email-address"
              autoCapitalize="none"
            />

            {isFeeStatusEnabled && onChangeFeeStatus && (
              <FeeStatusSelector
                value={feeStatus}
                onChange={onChangeFeeStatus}
              />
            )}
          </ScrollView>

          <View style={styles.modalActions}>
            <Button
              title="Cancel"
              variant="outline"
              style={styles.actionBtn}
              onPress={onClose}
              disabled={isSubmitting}
            />
            <Button
              title={isSubmitting ? 'Saving...' : 'Save Changes'}
              variant="primary"
              style={styles.actionBtn}
              onPress={onSave}
              disabled={isSubmitting}
            />
          </View>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
};

const styles = StyleSheet.create({
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    justifyContent: 'flex-end',
  },
  modalBackdropTouch: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
  },
  modalContent: {
    backgroundColor: theme.colors.background.paper,
    borderTopLeftRadius: theme.radii.xl,
    borderTopRightRadius: theme.radii.xl,
    padding: theme.spacing.lg,
    maxHeight: '85%',
    gap: 16,
  },
  modalHeader: {
    gap: 4,
  },
  modalTitle: {
    fontSize: 18,
    fontWeight: '800',
    color: theme.colors.text.primary,
  },
  modalSubtitle: {
    fontSize: 12,
    color: theme.colors.text.secondary,
  },
  formScroll: {
    gap: 12,
    paddingVertical: 4,
  },
  modalActions: {
    flexDirection: 'row',
    gap: 12,
    paddingTop: 8,
  },
  actionBtn: {
    flex: 1,
  },
});
