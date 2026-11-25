import { NewSubjectSheet } from '@/components/planner/NewSubjectSheet';
import { setCreatedSubject } from '@/features/planner/createdSubject';
import { router } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';

/**
 * Set Exam's "+ New Sub" opens this screen (shown see-through over Set Exam, like Add Task) instead
 * of a pop-up Modal. A Modal could silently fail to open there when another pop-up was still
 * presented, so the button looked dead. A screen always opens.
 */
export default function NewSubjectScreen() {
  const [visible, setVisible] = useState(true);
  const close = () => {
    if (!visible) return;
    setVisible(false);
    setTimeout(() => { if (router.canGoBack()) router.back(); }, 220); // let the sheet slide down first
  };
  return (
    <View style={{ flex: 1 }}>
      <NewSubjectSheet inline visible={visible} onClose={close} onCreated={setCreatedSubject} />
    </View>
  );
}
