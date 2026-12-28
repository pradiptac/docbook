import { useState, type ReactNode } from "react";
import { Text, View } from "react-native";
import { Buttons, IconButton, useType } from "@/components/tourism";
import { DateInput } from "@/components/life-stage";
import { Field } from "@/components/ui";
import { useT } from "@/lib/i18n/locale";
import { colors } from "@/lib/theme";

/** Questions one provider or partner may ask on a request, and how long an answer can stand. The server checks both. */
export const MAX_QUESTIONS = 5;
export const ANSWER_DAYS = 180;

function Labelled({
  label,
  optional,
  children,
}: {
  label: string;
  optional?: boolean;
  children: ReactNode;
}) {
  const t = useT();
  const type = useType();
  return (
    <View style={{ gap: 5 }}>
      <Text style={type.strong}>
        {label}
        {optional ? (
          <Text style={{ color: colors.muted, fontWeight: "400" }}>
            {" "}
            ({t("tourism.req.optional")})
          </Text>
        ) : null}
      </Text>
      {children}
    </View>
  );
}

export function TextInputRow({
  label,
  value,
  onChange,
  max,
  optional,
  box,
  number,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  max?: number;
  optional?: boolean;
  /** Several lines. */
  box?: boolean;
  number?: "whole" | "money";
}) {
  return (
    <Labelled label={label} optional={optional}>
      <Field
        accessibilityLabel={label}
        value={value}
        onChangeText={onChange}
        maxLength={max}
        multiline={box}
        keyboardType={
          number === "money" ? "decimal-pad" : number ? "number-pad" : "default"
        }
        placeholder={number === "money" ? "₹" : undefined}
        style={box ? { minHeight: 72, textAlignVertical: "top" } : undefined}
      />
    </Labelled>
  );
}

export function DateRow({
  label,
  value,
  onChange,
  min,
  max,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  min: string;
  max?: string;
}) {
  const t = useT();
  return (
    <Labelled label={label}>
      <DateInput
        label={label}
        value={value}
        onChange={onChange}
        min={min}
        max={max}
        problemText={t("tourism.eCheck")}
      />
    </Labelled>
  );
}

export function FormButtons({
  label,
  disabled,
  onSend,
  onClose,
}: {
  label: string;
  disabled: boolean;
  onSend: () => void;
  onClose: () => void;
}) {
  const t = useT();
  return (
    <Buttons>
      <IconButton
        kind="main"
        icon="paper-plane-outline"
        label={label}
        disabled={disabled}
        onPress={onSend}
      />
      <IconButton
        kind="plain"
        icon="close-outline"
        label={t("common.cancel")}
        onPress={onClose}
      />
    </Buttons>
  );
}

/** One text to send: a question, a booking reference or a reason. */
export function TextForm({
  label,
  hint,
  button,
  max,
  box = true,
  busy,
  onSend,
  onClose,
}: {
  label: string;
  hint?: string;
  button: string;
  max: number;
  box?: boolean;
  busy: boolean;
  onSend: (text: string) => void;
  onClose: () => void;
}) {
  const type = useType();
  const [text, setText] = useState("");
  return (
    <View style={{ gap: 8 }}>
      <TextInputRow
        label={label}
        box={box}
        max={max}
        value={text}
        onChange={setText}
      />
      {hint ? <Text style={type.small}>{hint}</Text> : null}
      <FormButtons
        label={button}
        disabled={busy || !text.trim()}
        onSend={() => onSend(text)}
        onClose={onClose}
      />
    </View>
  );
}
