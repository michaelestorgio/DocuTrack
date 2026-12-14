import React, { useEffect, useId, useRef, useState } from "react";
import { emailOk, EMAIL_ERROR } from "../lib/email.js";

// email field that says when the address is not complete
// allowId: text without "@" is left alone (sign in with an ID number)
export default function EmailInput({ value = "", allowId = false, className = "", ...props }) {
  const ref = useRef(null);
  const errorId = useId();
  const [touched, setTouched] = useState(false);
  const text = value.trim();
  const bad = text !== "" && !(allowId && !text.includes("@")) && !emailOk(text);
  // stops the form from being sent while the address is wrong
  useEffect(() => ref.current?.setCustomValidity(bad ? EMAIL_ERROR : ""), [bad]);
  // waits until the person leaves the field, and stays quiet if the form already shows an error
  const show = touched && bad && !props["aria-invalid"];

  return (
    <>
      <input
        type="email"
        {...props}
        ref={ref}
        value={value}
        className={`${className} ${show ? "!border-red-500 focus:!border-red-500 focus:!ring-red-500/30" : ""}`}
        aria-invalid={show ? "true" : props["aria-invalid"]}
        aria-describedby={show ? errorId : props["aria-describedby"]}
        onBlur={() => setTouched(true)}
        onInvalid={(e) => {
          if (!bad) return; // an empty required field keeps the browser's own message
          e.preventDefault();
          setTouched(true);
          e.target.focus();
        }}
      />
      {show && (
        <p id={errorId} role="alert" className="mt-2 text-sm text-red-500">
          {EMAIL_ERROR}
        </p>
      )}
    </>
  );
}