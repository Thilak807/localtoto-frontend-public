import { colors } from "@/constants/theme";
import { useColors } from "@/hooks/useColors";
import { Pressable, Text, StyleSheet, ViewStyle, TextStyle, StyleProp } from "react-native";

type MyButtonProps = {
  title: string;
  onPress: () => void;
  backgroundColor?: string;
  textColor?: string;
  style?: StyleProp<ViewStyle>;
  textStyle?: StyleProp<TextStyle>;
  disabled?: boolean;
};

export default function MyButton({ 
  title, 
  onPress, 
  backgroundColor = "green", 
  textColor,
  style,
  textStyle,
  disabled = false 
}: MyButtonProps) {
  const c = useColors();
  
  return (
    <Pressable
      style={[
        styles.button, 
        { 
          backgroundColor: disabled ? '#cccccc' : backgroundColor,
          opacity: disabled ? 0.6 : 1,
        },
        style
      ]}
      disabled={disabled}
      onPress={onPress}
    >
      <Text 
        style={[
          styles.buttonText, 
          { color: textColor || c.text },
          textStyle
        ]}
      >
        {title}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: {
    padding: 15,
    marginHorizontal: 10,
    borderRadius: 10,
    alignItems: "center",
    justifyContent: "center",
    minWidth: 200,
    marginTop: 10,
    marginBottom: 10,
  },
  buttonText: {
    fontSize: 16,
    fontWeight: "600",
  },
});