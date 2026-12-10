export function contactPhonePattern(phone: string) {
  const digits = phone.replace(/\D/g, "");
  if (digits.length < 8 || digits.length > 15) return /a^/;
  return new RegExp(`^\\D*${digits.split("").join("\\D*")}\\D*$`);
}

export function applicationFilter(userId: string, phone: string) {
  return {
    $or: [
      { applicantId: userId },
      { applicantId: null, contactPhone: { $regex: contactPhonePattern(phone) } },
    ],
  };
}
