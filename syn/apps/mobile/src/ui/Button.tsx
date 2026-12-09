import { ActivityIndicator, Pressable, type PressableProps } from 'react-native';
import { T } from './T';
import { usePalette } from './theme';

export function Button({ title, variant = 'primary', disabled, busy = false, accessibilityState, style, ...rest }: PressableProps & { title: string; variant?: 'primary' | 'ghost'; busy?: boolean }) {
  const p = usePalette();
  const primary = variant === 'primary';
  const blocked = !!disabled || busy;
  const ink = primary ? p.brandInk : p.brand;
  return (
    <Pressable {...rest} accessibilityRole="button" disabled={blocked}
      accessibilityState={{ ...accessibilityState, disabled: blocked, busy }}
      style={(state) => [{ backgroundColor: primary ? p.brand : 'transparent', borderWidth: primary ? 0 : 1, borderColor: p.brand,
        flexShrink: 0, minHeight: 48, borderRadius: 12, paddingVertical: 12, paddingHorizontal: 16, alignItems: 'center', justifyContent:'center',
        flexDirection:'row', gap:8, opacity: blocked && !busy ? 0.5 : state.pressed ? 0.82 : 1 }, typeof style==='function'?style(state):style]}>
      {busy && <ActivityIndicator color={ink} size="small" />}
      <T bold style={{ color: ink, textAlign:'center', flexShrink:1 }}>{title}</T>
    </Pressable>
  );
}
