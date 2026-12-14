// a complete address: name, "@", domain and an ending such as .com or .ph
export const emailOk = (s) => /^[^\s@]+@[^\s@.]+(\.[^\s@.]+)*\.[A-Za-z]{2,}$/.test(s.trim());

// students and alumni use the school email: surname.studentnumber@cscqc.edu.ph
export const SCHOOL_EMAIL_EXAMPLE = "surname.20242482@cscqc.edu.ph";
export const schoolEmailOk = (s) => /^[a-z][a-z0-9'-]*\.\d{8}@cscqc\.edu\.ph$/i.test(s.trim());
export const SCHOOL_EMAIL_ERROR = `Use your school email, like ${SCHOOL_EMAIL_EXAMPLE}.`;

export const EMAIL_ERROR = "Enter a complete email address, like surname.99999999@cscqc.edu.ph.";