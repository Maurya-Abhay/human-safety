export function isVoiceAlertEligible(input: {
  senderEnabled: boolean;
  senderConsent: boolean;
  providerConfigured: boolean;
  recipientConsent: boolean;
  registeredRecipient: boolean;
}) {
  return input.senderEnabled
    && input.senderConsent
    && input.providerConfigured
    && input.recipientConsent
    && input.registeredRecipient;
}
