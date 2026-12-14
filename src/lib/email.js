// a complete address: name, "@", domain and an ending such as .com or .ph
export const emailOk = (s) => /^[^\s@]+@[^\s@.]+(\.[^\s@.]+)*\.[A-Za-z]{2,}$/.test(s.trim());

export const EMAIL_ERROR = "Enter a complete email address, like name@gmail.com.";