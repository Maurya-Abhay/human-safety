export const PASSWORD_MIN = 8; // backend: register/reset require 8-128
export const PASSWORD_MAX = 128;
export const isValidPassword = (v: string) => v.length >= PASSWORD_MIN && v.length <= PASSWORD_MAX;
export const isOtp = (v: string) => /^\d{6}$/.test(v);
export const isEmail = (v: string) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v) && v.length <= 254;
