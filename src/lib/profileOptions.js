// choices shared by sign-up form and profile editor

// college programs from cscqc.edu.ph/program.html
export const programs = [
  "BS Business Administration, Major in Marketing Management",
  "Bachelor of Elementary Education",
  "Bachelor of Secondary Education, Major in English",
  "Bachelor of Secondary Education, Major in Mathematics",
  "Bachelor of Secondary Education, Major in Social Studies",
  "BS Information Technology",
  "BS Tourism Management",
];
export const admissionTypes = ["Senior High School graduate", "High School graduate", "Transferee", "ALS / PEPT passer", "Second degree"];
export const suffixes = ["", "Jr.", "Sr.", "II", "III", "IV", "V"];
export const genders = ["Female", "Male"];

export const mobileOk = (s) => /^(09|\+639)\d{9}$/.test(s.replace(/[\s-]/g, ""));
// student number: 8 digits and no dash, like 20190531
export const studentNumberOk = (s) => /^\d{8}$/.test(String(s).trim());
export const STUDENT_NUMBER_ERROR = "Use 8 digits with no dash, like 20190531.";
export const phoneOk = (s) => /^[\d\s()+-]{7,20}$/.test(s);
export const thisYear = new Date().getFullYear();
export const years = Array.from({ length: thisYear - 1949 }, (_, i) => String(thisYear - i));
// today's date as YYYY-MM-DD
export const today = new Date().toLocaleDateString("en-CA");