import { Text as RNText, TextInput as RNTextInput, type TextInputProps, type TextProps } from 'react-native';

/**
 * The phone's text-size setting still enlarges text, but only this far: past it, labels
 * outgrow the buttons, chips and cards around them and overlap. Use these two everywhere
 * instead of react-native's own.
 */
const MAX_SCALE = 1.2;

export const Text = (props: TextProps) => <RNText maxFontSizeMultiplier={MAX_SCALE} {...props} />;
export const TextInput = (props: TextInputProps) => <RNTextInput maxFontSizeMultiplier={MAX_SCALE} {...props} />;
