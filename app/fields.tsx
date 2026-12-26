import { useState, type FocusEvent, type ReactNode } from "react";

export function useValidation() {
  const [errors, set] = useState<Record<string, string>>({});
  function check(input: HTMLInputElement | HTMLTextAreaElement) {
    const { name, value, validity } = input;
    const text = value.trim();
    if (name === "password")
      return value.length < 8 || value.length > 256
        ? "Use 8 to 256 characters."
        : "";
    if (!text)
      return (
        (
          {
            name: "Enter your full name.",
            email: "Enter your email address.",
            subject: "Enter the subject you teach.",
            certificate: "Enter your certificate and result.",
            link: "Enter a verification link.",
            bio: "Describe what students can expect.",
            rate: "Enter an hourly rate.",
          } as Record<string, string>
        )[name] || "Complete this field."
      );
    if (
      name === "email" &&
      (validity.typeMismatch || !/^\S+@\S+\.\S+$/.test(text))
    )
      return "Enter an email address like name@example.com.";
    if (
      name === "link" &&
      (!/^https:\/\/[^\s]+$/.test(text) || !URL.canParse(text))
    )
      return "Use a valid link starting with https://";
    if (
      name === "rate" &&
      (!Number.isInteger(+value) || +value < 1 || +value > 500)
    )
      return "Enter a whole dollar amount from 1 to 500.";
    if (!validity.valid) return "Check this value.";
    return "";
  }
  function field(name: string) {
    function validate({
      currentTarget,
    }: {
      currentTarget: HTMLInputElement | HTMLTextAreaElement;
    }) {
      const message = check(currentTarget);
      set((prev) => ({ ...prev, [name]: message }));
    }
    return {
      name,
      id: "entry-" + name,
      "aria-invalid": !!errors[name],
      "aria-describedby": "help-" + name,
      onBlur(event: FocusEvent<HTMLInputElement | HTMLTextAreaElement>) {
        // Keep the pressed button under the pointer until click. Submit
        // validates the whole form, and Tab still validates on blur.
        const scope =
          event.currentTarget.closest("dialog") ?? event.currentTarget.form;
        if (scope?.querySelector("button:active")) return;
        validate(event);
      },
      onInput: Object.hasOwn(errors, name) ? validate : undefined,
    };
  }
  function validate(form: HTMLFormElement) {
    const invalid: Record<string, string> = {};
    let first: HTMLElement | undefined;
    for (const input of form.elements) {
      if (
        !(
          input instanceof HTMLInputElement ||
          input instanceof HTMLTextAreaElement
        ) ||
        input.type === "checkbox"
      )
        continue;
      const message = check(input);
      if (message) {
        invalid[input.name] = message;
        first ??= input;
      }
    }
    set(invalid);
    first?.focus();
    return !first;
  }
  function help(name: string, hint?: ReactNode) {
    return (
      <span
        id={"help-" + name}
        className="entry-help"
        hidden={!errors[name] && !hint}
      >
        {!errors[name] && hint}
        <span role="alert">{errors[name]}</span>
      </span>
    );
  }
  return { field, validate, help, clear: () => set({}) };
}
