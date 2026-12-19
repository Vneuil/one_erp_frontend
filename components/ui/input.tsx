"use client";

import * as React from "react";
import { cn } from "@/lib/utils";
import {
  formatGroupedNumber,
  parseGroupedInput,
  countSignificantCharsBeforeCaret,
  findCaretPositionForSignificantCount,
} from "@/lib/utils/number-format";

export type InputProps = React.ComponentProps<"input"> & {
  /** Format `type="number"` inputs with thousand separators (e.g. 12.500.000). Defaults to `true` for `type="number"`. */
  groupDigits?: boolean;
};

function mergeRefs<T>(...refs: Array<React.Ref<T> | undefined>) {
  return (value: T | null) => {
    for (const ref of refs) {
      if (typeof ref === "function") {
        ref(value);
      } else if (ref && typeof ref === "object") {
        (ref as React.MutableRefObject<T | null>).current = value;
      }
    }
  };
}

function toRawString(
  val: string | number | readonly string[] | undefined | null
): string {
  if (val === undefined || val === null || val === "") return "";
  if (typeof val === "number") return Number.isFinite(val) ? String(val) : "";
  return Array.isArray(val) ? String(val[0] ?? "") : String(val);
}

function rawValuesMatch(
  draftRaw: string,
  externalValue: string | number | readonly string[] | undefined | null
): boolean {
  if (draftRaw === "") {
    return externalValue === "" || externalValue === undefined || externalValue === null;
  }
  if (draftRaw === "-") {
    return String(externalValue ?? "") === "-";
  }
  if (
    externalValue === "" ||
    externalValue === undefined ||
    externalValue === null
  ) {
    return false;
  }
  const dNum = Number(draftRaw);
  const eNum = Number(Array.isArray(externalValue) ? externalValue[0] : externalValue);
  return Number.isFinite(dNum) && Number.isFinite(eNum) && dNum === eNum;
}

function createNumericProxy(inputEl: HTMLInputElement, raw: string): HTMLInputElement {
  const numericValue =
    raw === "" || raw === "-" ? Number.NaN : Number(raw.endsWith(".") ? raw.slice(0, -1) : raw);
  return new Proxy(inputEl, {
    get(target, prop) {
      if (prop === "value") return raw;
      if (prop === "valueAsNumber") return numericValue;
      const val = Reflect.get(target, prop, target);
      return typeof val === "function" ? val.bind(target) : val;
    },
  });
}

function wrapNumericEvent<E extends React.SyntheticEvent<HTMLInputElement>>(
  event: E,
  inputEl: HTMLInputElement,
  raw: string
): E {
  const proxy = createNumericProxy(inputEl, raw);
  return Object.create(event, {
    target: { value: proxy, enumerable: true },
    currentTarget: { value: proxy, enumerable: true },
  }) as E;
}

function applyMinMaxValidity(
  el: HTMLInputElement,
  raw: string,
  min?: string | number,
  max?: string | number
) {
  if (!raw || raw === "-") {
    el.setCustomValidity("");
    return;
  }
  const num = Number(raw.endsWith(".") ? raw.slice(0, -1) : raw);
  if (!Number.isFinite(num)) {
    el.setCustomValidity("");
    return;
  }
  if (min !== undefined && min !== "" && num < Number(min)) {
    el.setCustomValidity(`Nilai minimal adalah ${formatGroupedNumber(min)}`);
    return;
  }
  if (max !== undefined && max !== "" && num > Number(max)) {
    el.setCustomValidity(`Nilai maksimal adalah ${formatGroupedNumber(max)}`);
    return;
  }
  el.setCustomValidity("");
}

const Input = React.forwardRef<HTMLInputElement, InputProps>(function Input(
  {
    className,
    type,
    groupDigits,
    value,
    defaultValue,
    min,
    max,
    step,
    onChange,
    onFocus,
    onBlur,
    onKeyDown,
    onMouseUp,
    readOnly,
    disabled,
    ...props
  },
  forwardedRef
) {
  const inputRef = React.useRef<HTMLInputElement | null>(null);
  const composedRef = React.useMemo(
    () => mergeRefs<HTMLInputElement>(forwardedRef, inputRef),
    [forwardedRef]
  );

  const selectOnMouseUpRef = React.useRef(false);
  const pendingCaretRef = React.useRef<number | null>(null);
  const typedDotRef = React.useRef(false);

  const isNumber = type === "number";
  const useGrouped = isNumber && groupDigits !== false;
  const isControlled = value !== undefined;
  const allowNegative =
    min === undefined || min === "" || Number(min) < 0;

  const [isFocused, setIsFocused] = React.useState(false);
  const [draft, setDraft] = React.useState<{ raw: string; display: string } | null>(null);
  const [uncontrolledRaw, setUncontrolledRaw] = React.useState<string>(() =>
    useGrouped ? toRawString(defaultValue) : ""
  );

  const currentRaw = !useGrouped
    ? ""
    : isControlled
      ? isFocused && draft && rawValuesMatch(draft.raw, value)
        ? draft.raw
        : toRawString(value)
      : isFocused && draft
        ? draft.raw
        : uncontrolledRaw;

  const displayedValue = !useGrouped
    ? undefined
    : isControlled
      ? isFocused && draft && rawValuesMatch(draft.raw, value)
        ? draft.display
        : formatGroupedNumber(value)
      : isFocused && draft
        ? draft.display
        : formatGroupedNumber(uncontrolledRaw);

  // Restore caret position accurately after React updates the formatted text
  React.useLayoutEffect(() => {
    if (!useGrouped || pendingCaretRef.current === null) return;
    const el = inputRef.current;
    const nextPos = pendingCaretRef.current;
    pendingCaretRef.current = null;
    if (el && document.activeElement === el) {
      const clamped = Math.max(0, Math.min(nextPos, el.value.length));
      try {
        el.setSelectionRange(clamped, clamped);
      } catch {
        // ignore selection errors
      }
    }
  });

  // Sync HTML5 constraint validation for min/max
  React.useEffect(() => {
    if (!useGrouped) return;
    const el = inputRef.current;
    if (!el) return;
    applyMinMaxValidity(el, currentRaw, min, max);
  }, [useGrouped, currentRaw, min, max]);

  const emitGroupedUpdate = (
    el: HTMLInputElement,
    nextRaw: string,
    nextDisplay: string,
    nextCaretSigCount: number | null,
    originalEvent: React.SyntheticEvent<HTMLInputElement>
  ) => {
    if (nextCaretSigCount !== null) {
      pendingCaretRef.current = findCaretPositionForSignificantCount(
        nextDisplay,
        nextCaretSigCount
      );
    }
    setDraft({ raw: nextRaw, display: nextDisplay });
    if (!isControlled) {
      setUncontrolledRaw(nextRaw);
    }
    applyMinMaxValidity(el, nextRaw, min, max);
    if (onChange) {
      onChange(
        wrapNumericEvent(
          originalEvent as React.ChangeEvent<HTMLInputElement>,
          el,
          nextRaw
        )
      );
    }
  };

  const handleFocus = (e: React.FocusEvent<HTMLInputElement>) => {
    if (useGrouped) {
      setIsFocused(true);
      const rawNow = isControlled ? toRawString(value) : uncontrolledRaw;
      setDraft({ raw: rawNow, display: formatGroupedNumber(rawNow) });
    }
    if (isNumber && !disabled && !readOnly && e.currentTarget.value === "0") {
      selectOnMouseUpRef.current = true;
      try {
        e.currentTarget.select();
      } catch {
        // ignore selection errors on unsupported input types
      }
    }
    onFocus?.(e);
  };

  const handleBlur = (e: React.FocusEvent<HTMLInputElement>) => {
    if (useGrouped) {
      const normalizedRaw = currentRaw.endsWith(".")
        ? currentRaw.slice(0, -1)
        : currentRaw;
      setIsFocused(false);
      setDraft(null);
      if (!isControlled) {
        setUncontrolledRaw(normalizedRaw);
      }
      applyMinMaxValidity(e.currentTarget, normalizedRaw, min, max);
      if (onBlur) {
        onBlur(wrapNumericEvent(e, e.currentTarget, normalizedRaw));
      }
      return;
    }
    onBlur?.(e);
  };

  const handleMouseUp = (e: React.MouseEvent<HTMLInputElement>) => {
    if (selectOnMouseUpRef.current) {
      selectOnMouseUpRef.current = false;
      if (isNumber && !disabled && !readOnly && e.currentTarget.value === "0") {
        try {
          e.currentTarget.select();
        } catch {
          // ignore selection errors
        }
      }
    }
    onMouseUp?.(e);
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (useGrouped && !disabled && !readOnly) {
      const el = e.currentTarget;
      const val = el.value;
      const selStart = el.selectionStart ?? 0;
      const selEnd = el.selectionEnd ?? selStart;

      // Pressing "." acts as decimal separator when no decimal comma exists yet
      if (e.key === "." && !e.ctrlKey && !e.metaKey && !e.altKey) {
        if (!val.includes(",")) {
          typedDotRef.current = true;
        }
      } else {
        typedDotRef.current = false;
      }

      // Skip over thousands dot on Backspace by removing the digit before it
      if (
        e.key === "Backspace" &&
        selStart === selEnd &&
        selStart > 1 &&
        val[selStart - 1] === "."
      ) {
        e.preventDefault();
        const edited = val.slice(0, selStart - 2) + val.slice(selStart - 1);
        const sigBefore = countSignificantCharsBeforeCaret(val, selStart - 2);
        const parsed = parseGroupedInput(edited, {
          prevDisplay: val,
          allowNegative,
        });
        emitGroupedUpdate(el, parsed.raw, parsed.display, sigBefore, e);
        return;
      }

      // Skip over thousands dot on Delete by removing the digit after it
      if (
        e.key === "Delete" &&
        selStart === selEnd &&
        selStart < val.length - 1 &&
        val[selStart] === "."
      ) {
        e.preventDefault();
        const edited = val.slice(0, selStart + 1) + val.slice(selStart + 2);
        const sigBefore = countSignificantCharsBeforeCaret(val, selStart);
        const parsed = parseGroupedInput(edited, {
          prevDisplay: val,
          allowNegative,
        });
        emitGroupedUpdate(el, parsed.raw, parsed.display, sigBefore, e);
        return;
      }

      // ArrowUp / ArrowDown step support for spinbutton role
      if (e.key === "ArrowUp" || e.key === "ArrowDown") {
        e.preventDefault();
        const stepNum =
          step !== undefined && step !== "any" && Number(step) > 0
            ? Number(step)
            : 1;
        const base = Number(currentRaw || 0);
        const safeBase = Number.isFinite(base) ? base : 0;
        const delta = e.key === "ArrowUp" ? stepNum : -stepNum;
        let nextNum = Number((safeBase + delta).toFixed(10));
        if (min !== undefined && min !== "" && nextNum < Number(min)) {
          nextNum = Number(min);
        }
        if (max !== undefined && max !== "" && nextNum > Number(max)) {
          nextNum = Number(max);
        }
        const nextRaw = String(nextNum);
        const nextDisplay = formatGroupedNumber(nextRaw);
        emitGroupedUpdate(el, nextRaw, nextDisplay, nextDisplay.length, e);
        return;
      }
    }

    onKeyDown?.(e);
  };

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (useGrouped) {
      const el = e.currentTarget;
      const nextText = el.value;
      const caretPos = el.selectionStart ?? nextText.length;
      const prevDisplay = displayedValue ?? "";
      const typedDotAsDecimal = typedDotRef.current;
      typedDotRef.current = false;

      const parsed = parseGroupedInput(nextText, {
        prevDisplay,
        allowNegative,
        typedDotAsDecimal,
      });
      const sigBefore = countSignificantCharsBeforeCaret(
        typedDotAsDecimal ? nextText.replace(/\.(?=[^.]*$)/, ",") : nextText,
        caretPos
      );
      emitGroupedUpdate(el, parsed.raw, parsed.display, sigBefore, e);
      return;
    }

    if (isNumber) {
      const raw = e.target.value;
      const normalized = raw.replace(/^(-?)0+(?=\d)/, "$1");
      if (normalized !== raw) {
        e.target.value = normalized;
      }
    }
    onChange?.(e);
  };

  if (useGrouped) {
    const numForAria =
      currentRaw && currentRaw !== "-" && Number.isFinite(Number(currentRaw))
        ? Number(currentRaw)
        : undefined;

    return (
      <input
        ref={composedRef}
        type="text"
        inputMode="decimal"
        role="spinbutton"
        aria-valuenow={numForAria}
        aria-valuemin={
          min !== undefined && min !== "" && Number.isFinite(Number(min))
            ? Number(min)
            : undefined
        }
        aria-valuemax={
          max !== undefined && max !== "" && Number.isFinite(Number(max))
            ? Number(max)
            : undefined
        }
        value={displayedValue}
        readOnly={readOnly}
        disabled={disabled}
        onFocus={handleFocus}
        onBlur={handleBlur}
        onKeyDown={handleKeyDown}
        onMouseUp={handleMouseUp}
        onChange={handleChange}
        className={cn(
          "flex h-10 w-full min-w-0 rounded-lg border border-border bg-white px-3 py-2 text-base sm:text-sm text-foreground tabular-nums ring-offset-background file:border-0 file:bg-transparent file:text-sm file:font-medium placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-primary/30 focus-visible:border-brand-primary disabled:cursor-not-allowed disabled:opacity-50 transition-colors shadow-xs",
          className
        )}
        {...props}
      />
    );
  }

  return (
    <input
      ref={composedRef}
      type={type}
      value={value}
      defaultValue={defaultValue}
      min={min}
      max={max}
      step={step}
      readOnly={readOnly}
      disabled={disabled}
      onFocus={handleFocus}
      onBlur={onBlur}
      onKeyDown={onKeyDown}
      onMouseUp={handleMouseUp}
      onChange={handleChange}
      className={cn(
        "flex h-10 w-full min-w-0 rounded-lg border border-border bg-white px-3 py-2 text-base sm:text-sm text-foreground ring-offset-background file:border-0 file:bg-transparent file:text-sm file:font-medium placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-primary/30 focus-visible:border-brand-primary disabled:cursor-not-allowed disabled:opacity-50 transition-colors shadow-xs",
        className
      )}
      {...props}
    />
  );
});

export { Input };
