import { NewSubjectSheet } from '@/components/planner/NewSubjectSheet';
import { setCreatedSubject } from '@/features/planner/createdSubject';
import { router } from 'expo-router';
import { useState } from 'react';
import { Platform, View } from 'react-native';

/**
 * Set Exam's "+ New Sub" opens this screen (shown see-through over Set Exam, like Add Task) instead
 * of a pop-up Modal. A Modal could silently fail to open there when another pop-up was still
 * presented, so the button looked dead. A screen always opens.
 *
 * Android still shows the sheet in its own pop-up layer (as in Add Task). Drawn straight into this
 * screen, it sat in the app window, which Android slides up for the keyboard ("pan") on top of the
 * sheet's own lift: the sheet rose by about twice the keyboard and went off screen. In its own layer
 * only the sheet's lift applies. iOS never pans, so it keeps the in-screen sheet.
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
      <NewSubjectSheet inline={Platform.OS === 'ios'} visible={visible} onClose={close} onCreated={setCreatedSubject} />
    </View>
  );
}
