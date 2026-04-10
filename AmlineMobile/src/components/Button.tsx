import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  Text,
  type PressableProps,
  type StyleProp,
  type TextStyle,
  type ViewStyle,
} from 'react-native'

type Props = PressableProps & {
  title: string
  variant?: 'primary' | 'outline' | 'ghost'
  loading?: boolean
  style?: StyleProp<ViewStyle>
  textStyle?: StyleProp<TextStyle>
}

export function Button({
  title,
  variant = 'primary',
  loading,
  disabled,
  style,
  textStyle,
  ...rest
}: Props) {
  const isOutline = variant === 'outline'
  const isGhost = variant === 'ghost'
  return (
    <Pressable
      accessibilityRole="button"
      disabled={disabled || loading}
      style={({ pressed }) => [
        styles.base,
        isGhost ? styles.ghost : isOutline ? styles.outline : styles.primary,
        (pressed || disabled || loading) && styles.pressed,
        style,
      ]}
      {...rest}
    >
      {loading ? (
        <ActivityIndicator color={isOutline || isGhost ? '#0B6E4F' : '#fff'} />
      ) : (
        <Text style={[styles.text, isOutline || isGhost ? styles.textOutline : styles.textPrimary, textStyle]}>
          {title}
        </Text>
      )}
    </Pressable>
  )
}

const styles = StyleSheet.create({
  base: {
    minHeight: 48,
    paddingHorizontal: 20,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  primary: { backgroundColor: '#0B6E4F' },
  outline: {
    backgroundColor: 'transparent',
    borderWidth: 1,
    borderColor: '#0B6E4F',
  },
  ghost: { backgroundColor: 'transparent' },
  pressed: { opacity: 0.85 },
  text: { fontSize: 16, fontWeight: '600' },
  textPrimary: { color: '#fff' },
  textOutline: { color: '#0B6E4F' },
})
