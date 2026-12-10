import React from "react";
import { Pressable, ScrollView, StyleSheet, View } from "react-native";
import { router } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Card, Icon, Notice, Screen, Text } from "@/components/ui";
import { useI18n, type Language } from "@/localization/I18nProvider";
import { useTheme } from "@/theme/ThemeProvider";
import { spacing as tokenSpacing, radius as tokenRadius } from "@/theme/tokens";

type LegalDocumentKind = "terms" | "privacy";
type LegalSection = { title: string; paragraphs: string[] };
type LegalCopy = { title: string; intro: string; draftNotice: string; sections: LegalSection[] };

const documents: Record<Language, Record<LegalDocumentKind, LegalCopy>> = {
  en: {
    terms: {
      title: "App Terms and Conditions",
      intro: "These terms describe responsible use of the HumanSafety mobile app.",
      draftNotice: "App-specific terms — review before production publication.",
      sections: [
        { title: "1. About the app", paragraphs: ["HumanSafety provides safety tools such as trusted contacts, check-ins, emergency alerts, location sharing and information about support organizations. Features depend on the app version, permissions and service availability."] },
        { title: "2. Your account", paragraphs: ["Provide accurate account information and keep your phone, password and verification codes secure. Do not share passwords or one-time codes. You are responsible for activity performed through your account."] },
        { title: "3. Emergencies and alerts", paragraphs: ["HumanSafety is not an emergency dispatch service. An alert does not mean emergency services or contacts received it, or that help has been sent. In immediate danger, contact your local emergency service directly."] },
        { title: "4. Location and consent", paragraphs: ["Location is used only when you enable a location feature or choose to include it in a request. Review who will receive shared information. Device location can be inaccurate, delayed or unavailable. You can manage app permissions and sharing controls on your device and in the app."] },
        { title: "5. Contacts and organizations", paragraphs: ["Family or trusted-contact connections do not automatically grant access to private information. Organization verification is an administrative review and does not guarantee service quality, availability or response."] },
        { title: "6. Responsible use", paragraphs: ["Use the app lawfully. Do not impersonate others, submit knowingly false emergency reports, harass people, misuse location or attempt to access information or accounts without authorization."] },
        { title: "7. Availability and external services", paragraphs: ["The app may rely on mobile networks and external providers for messages, notifications, maps and hosting. Interruptions can prevent or delay features; delivery and response are not guaranteed."] },
        { title: "8. Changes and access", paragraphs: ["Features and these terms may change. Access may be limited when needed to protect users, investigate misuse, address security risks or comply with law. Contact support from the app if you have a question."] },
      ],
    },
    privacy: {
      title: "App Privacy Policy",
      intro: "This notice explains how information is used by the HumanSafety mobile app.",
      draftNotice: "App-specific privacy notice — review against current operations before production publication.",
      sections: [
        { title: "1. Information the app handles", paragraphs: ["Depending on the features you use, this may include your name, phone number, optional email, account and device details, trusted-contact relationships, emergency and check-in records, organization applications, support messages, and location or optional safety details you choose to provide. Passwords are protected and are not displayed in the app."] },
        { title: "2. How information is used", paragraphs: ["Information is used to create and secure your account, operate the features you request, manage consent and preferences, deliver configured notifications, review organization applications, provide support, and protect the service from misuse."] },
        { title: "3. Location and sensitive details", paragraphs: ["Location is handled when you enable a relevant feature or include it in a request. Optional sensitive details are controlled through the app settings and consent choices. Check the recipient and purpose before sharing."] },
        { title: "4. When information is shared", paragraphs: ["Information is shared with contacts or organizations when needed for a feature you choose, and with service providers that help operate the app. Information may also be disclosed when required by law. Access depends on your choices, permissions and the feature being used."] },
        { title: "5. Security and retention", paragraphs: ["HumanSafety uses access controls and other safeguards to protect information, but no online service can promise absolute security. Information is retained for operational, safety, security and legal needs, then removed or anonymized according to applicable retention rules."] },
        { title: "6. Your choices", paragraphs: ["You can manage device permissions, sharing and app preferences. Privacy requests, including available export or deletion requests, can be started from the app's Privacy settings; some records may need to be retained where required by law or for security."] },
        { title: "7. Policy updates and help", paragraphs: ["This notice may be updated when app features or information practices change. Material updates should be presented in the app. Contact HumanSafety through in-app Support for privacy questions."] },
      ],
    },
  },
  hi: {
    terms: {
      title: "ऐप के नियम और शर्तें",
      intro: "ये नियम HumanSafety मोबाइल ऐप के जिम्मेदार उपयोग के लिए हैं।",
      draftNotice: "ऐप के लिए नियम — सार्वजनिक उपयोग से पहले कानूनी समीक्षा आवश्यक है।",
      sections: [
        { title: "1. ऐप के बारे में", paragraphs: ["HumanSafety भरोसेमंद संपर्क, चेक-इन, आपातकालीन अलर्ट, लोकेशन साझा करने और सहायता संगठनों की जानकारी जैसे सुरक्षा टूल देता है। उपलब्ध सुविधाएँ ऐप के संस्करण, अनुमतियों और सेवा की उपलब्धता पर निर्भर करती हैं।"] },
        { title: "2. आपका खाता", paragraphs: ["खाते की जानकारी सही रखें और अपना फ़ोन, पासवर्ड तथा सत्यापन कोड सुरक्षित रखें। पासवर्ड या एक बार इस्तेमाल होने वाला कोड किसी से साझा न करें। आपके खाते से की गई गतिविधि की जिम्मेदारी आपकी है।"] },
        { title: "3. आपातकाल और अलर्ट", paragraphs: ["HumanSafety आपातकालीन सेवा भेजने वाला सिस्टम नहीं है। अलर्ट से यह पुष्टि नहीं होती कि संपर्क या आपातकालीन सेवा ने उसे प्राप्त किया या मदद भेजी। तुरंत खतरे में हों तो सीधे स्थानीय आपातकालीन सेवा से संपर्क करें।"] },
        { title: "4. लोकेशन और सहमति", paragraphs: ["लोकेशन तभी उपयोग होती है जब आप लोकेशन सुविधा चालू करते हैं या अनुरोध में शामिल करते हैं। साझा करने से पहले प्राप्तकर्ता देखें। डिवाइस की लोकेशन गलत, देर से या अनुपलब्ध हो सकती है। डिवाइस और ऐप में अनुमतियाँ तथा साझाकरण नियंत्रण बदल सकते हैं।"] },
        { title: "5. संपर्क और संगठन", paragraphs: ["परिवार या भरोसेमंद संपर्क जुड़ने से निजी जानकारी की पहुँच अपने-आप नहीं मिलती। संगठन का सत्यापन प्रशासनिक समीक्षा है; इससे सेवा की गुणवत्ता, उपलब्धता या जवाब की गारंटी नहीं मिलती।"] },
        { title: "6. जिम्मेदार उपयोग", paragraphs: ["ऐप का कानूनी उपयोग करें। किसी की पहचान न अपनाएँ, जानबूझकर गलत आपातकालीन रिपोर्ट न भेजें, परेशान न करें, लोकेशन का दुरुपयोग न करें और बिना अनुमति खाते या जानकारी तक पहुँचने की कोशिश न करें।"] },
        { title: "7. सेवा और बाहरी प्रदाता", paragraphs: ["ऐप संदेश, सूचनाएँ, नक्शे और होस्टिंग के लिए मोबाइल नेटवर्क तथा बाहरी प्रदाताओं पर निर्भर हो सकता है। रुकावट से सुविधा देर से चल सकती है या उपलब्ध नहीं होगी; डिलीवरी और जवाब की गारंटी नहीं है।"] },
        { title: "8. बदलाव और पहुँच", paragraphs: ["ऐप की सुविधाएँ और ये नियम बदल सकते हैं। उपयोगकर्ताओं की सुरक्षा, दुरुपयोग की जाँच, सुरक्षा जोखिम या कानून का पालन करने के लिए पहुँच सीमित की जा सकती है। प्रश्न हो तो ऐप के Support से संपर्क करें।"] },
      ],
    },
    privacy: {
      title: "ऐप की गोपनीयता नीति",
      intro: "यह सूचना बताती है कि HumanSafety मोबाइल ऐप जानकारी का उपयोग कैसे करता है।",
      draftNotice: "ऐप की गोपनीयता सूचना — सार्वजनिक उपयोग से पहले वास्तविक संचालन के अनुसार समीक्षा आवश्यक है।",
      sections: [
        { title: "1. ऐप कौन-सी जानकारी संभालता है", paragraphs: ["आपकी सुविधाओं के अनुसार इसमें नाम, फ़ोन नंबर, वैकल्पिक ईमेल, खाता और डिवाइस विवरण, भरोसेमंद संपर्क, आपातकाल और चेक-इन रिकॉर्ड, संगठन आवेदन, Support संदेश, और आपके द्वारा दी गई लोकेशन या वैकल्पिक सुरक्षा जानकारी शामिल हो सकती है। पासवर्ड सुरक्षित रखे जाते हैं और ऐप में दिखाए नहीं जाते।"] },
        { title: "2. जानकारी का उपयोग", paragraphs: ["जानकारी का उपयोग खाता बनाने और सुरक्षित रखने, आपके चुने फीचर चलाने, सहमति और प्राथमिकताएँ संभालने, सूचनाएँ भेजने, संगठन आवेदन की समीक्षा, सहायता देने और दुरुपयोग रोकने के लिए होता है।"] },
        { title: "3. लोकेशन और संवेदनशील विवरण", paragraphs: ["लोकेशन तभी संभाली जाती है जब आप संबंधित सुविधा चालू करते हैं या अनुरोध में शामिल करते हैं। वैकल्पिक संवेदनशील जानकारी ऐप की सेटिंग और आपकी सहमति से नियंत्रित होती है। साझा करने से पहले उद्देश्य और प्राप्तकर्ता देखें।"] },
        { title: "4. जानकारी कब साझा होती है", paragraphs: ["आपके चुने फीचर के लिए आवश्यक होने पर जानकारी संपर्कों या संगठनों से साझा होती है और ऐप चलाने वाले सेवा प्रदाताओं के साथ भी उपयोग हो सकती है। कानून की आवश्यकता होने पर जानकारी दी जा सकती है। पहुँच आपकी पसंद, अनुमतियों और उपयोग की जा रही सुविधा पर निर्भर है।"] },
        { title: "5. सुरक्षा और जानकारी रखने की अवधि", paragraphs: ["HumanSafety पहुँच नियंत्रण और अन्य सुरक्षा उपायों का उपयोग करता है, लेकिन कोई ऑनलाइन सेवा पूरी सुरक्षा की गारंटी नहीं दे सकती। जानकारी संचालन, सुरक्षा और कानूनी जरूरतों के लिए रखी जाती है और लागू नियमों के अनुसार हटाई या पहचान-रहित की जाती है।"] },
        { title: "6. आपके विकल्प", paragraphs: ["आप डिवाइस अनुमतियाँ, साझाकरण और ऐप प्राथमिकताएँ बदल सकते हैं। उपलब्ध जानकारी डाउनलोड या हटाने का अनुरोध ऐप की Privacy settings से शुरू करें; कानून या सुरक्षा के कारण कुछ रिकॉर्ड रखने पड़ सकते हैं।"] },
        { title: "7. नीति में बदलाव और सहायता", paragraphs: ["ऐप की सुविधाएँ या जानकारी के उपयोग में बदलाव होने पर यह सूचना अपडेट हो सकती है। महत्वपूर्ण बदलाव ऐप में दिखाए जाने चाहिए। गोपनीयता संबंधी प्रश्नों के लिए ऐप के Support से संपर्क करें।"] },
      ],
    },
  },
  hinglish: {
    terms: {
      title: "App ke Terms and Conditions",
      intro: "Yeh terms HumanSafety mobile app ko zimmedari se use karne ke rules batate hain.",
      draftNotice: "App ke liye terms — public release se pehle legal review zaroori hai.",
      sections: [
        { title: "1. App ke baare mein", paragraphs: ["HumanSafety safety tools deta hai, jaise trusted contacts, check-ins, emergency alerts, location sharing aur support organizations ki jaankari. Features app version, permissions aur service availability par depend karte hain."] },
        { title: "2. Aapka account", paragraphs: ["Account ki sahi jaankari dein aur apna phone, password aur verification codes safe rakhein. Password ya one-time code share na karein. Aapke account se hui activity ki zimmedari aapki hai."] },
        { title: "3. Emergencies aur alerts", paragraphs: ["HumanSafety emergency dispatch service nahi hai. Alert se yeh confirm nahi hota ki emergency services ya contacts ko alert mila, ya help bheji gayi. Turant khatre mein hon to apni local emergency service se seedha contact karein."] },
        { title: "4. Location aur consent", paragraphs: ["Location tabhi use hoti hai jab aap location feature on karte hain ya request mein include karte hain. Share karne se pehle dekhein ki jaankari kisko milegi. Device location galat, late ya unavailable ho sakti hai. Aap device aur app mein permissions aur sharing controls manage kar sakte hain."] },
        { title: "5. Contacts aur organizations", paragraphs: ["Family ya trusted-contact connection se private jaankari ka access apne aap nahi milta. Organization verification ek administrative review hai; isse service quality, availability ya response ki guarantee nahi hoti."] },
        { title: "6. Zimmedari se use karein", paragraphs: ["App ko kanoon ke mutabik use karein. Kisi aur ki pehchaan na apnaayein, jaan-boojhkar galat emergency report na bhejein, kisi ko pareshan na karein, location ka galat use na karein, aur bina permission account ya jaankari access karne ki koshish na karein."] },
        { title: "7. Availability aur external services", paragraphs: ["App messages, notifications, maps aur hosting ke liye mobile networks aur external providers par depend kar sakta hai. Rukawat se features late ya unavailable ho sakte hain; delivery aur response ki guarantee nahi hai."] },
        { title: "8. Changes aur access", paragraphs: ["Features aur yeh terms badal sakte hain. Users ki safety, misuse ki jaanch, security risks ya kanoon ka paalan karne ke liye access limit kiya ja sakta hai. Sawal ho to app ke Support se contact karein."] },
      ],
    },
    privacy: {
      title: "App ki Privacy Policy",
      intro: "Yeh notice batata hai ki HumanSafety mobile app aapki jaankari kaise use karta hai.",
      draftNotice: "App-specific privacy notice — public release se pehle current operations ke mutabik review zaroori hai.",
      sections: [
        { title: "1. App kaunsi jaankari handle karta hai", paragraphs: ["Aapke use kiye features ke hisaab se ismein naam, phone number, optional email, account aur device details, trusted-contact relationships, emergency aur check-in records, organization applications, support messages, aur aapki di hui location ya optional safety details shamil ho sakti hain. Passwords protected hote hain aur app mein dikhaye nahi jaate."] },
        { title: "2. Jaankari ka use", paragraphs: ["Jaankari account banane aur secure rakhne, aapke chune features chalane, consent aur preferences manage karne, configured notifications bhejne, organization applications review karne, support dene aur service ko misuse se bachane ke liye use hoti hai."] },
        { title: "3. Location aur sensitive details", paragraphs: ["Location tab handle hoti hai jab aap related feature on karte hain ya request mein include karte hain. Optional sensitive details app settings aur aapki consent se control hoti hain. Share karne se pehle recipient aur purpose check karein."] },
        { title: "4. Jaankari kab share hoti hai", paragraphs: ["Aapke chune feature ke liye zaroori hone par jaankari contacts ya organizations ke saath, aur app chalane wale service providers ke saath share hoti hai. Kanoon ke mutabik zaroori hone par jaankari disclose ki ja sakti hai. Access aapki choices, permissions aur use ho rahe feature par depend karta hai."] },
        { title: "5. Security aur retention", paragraphs: ["HumanSafety jaankari protect karne ke liye access controls aur doosre safeguards use karta hai, lekin koi online service poori security ka promise nahi kar sakti. Jaankari operational, safety, security aur legal zarooraton ke liye rakhi jaati hai; phir lagu retention rules ke mutabik remove ya anonymize ki jaati hai."] },
        { title: "6. Aapke choices", paragraphs: ["Aap device permissions, sharing aur app preferences manage kar sakte hain. Available export ya deletion request app ki Privacy settings se shuru karein; kanoon ya security ke liye kuch records rakhne pad sakte hain."] },
        { title: "7. Policy updates aur help", paragraphs: ["App features ya jaankari ke use mein badlav par yeh notice update ho sakta hai. Zaroori updates app mein dikhaye jaane chahiye. Privacy se jude sawalon ke liye in-app Support se HumanSafety ko contact karein."] },
      ],
    },
  },
};

export function LegalDocument({ kind }: { kind: LegalDocumentKind }) {
  const { lang, t } = useI18n();
  const theme = useTheme();
  const s = theme.spacing ?? tokenSpacing;
  const r = theme.radius ?? tokenRadius;
  const insets = useSafeAreaInsets();
  const doc = documents[lang][kind];

  return (
    <Screen scroll={false} padded={false}>
      <View
        style={{
          minHeight: 56 + insets.top,
          paddingTop: insets.top,
          paddingHorizontal: s.md,
          flexDirection: "row",
          alignItems: "center",
          borderBottomWidth: StyleSheet.hairlineWidth,
          borderBottomColor: theme.colors.border,
          backgroundColor: theme.colors.bg,
        }}
      >
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t("common.back")}
          onPress={() => router.back()}
          style={({ pressed }) => ({
            width: 44,
            height: 44,
            borderRadius: r.md,
            alignItems: "center",
            justifyContent: "center",
            opacity: pressed ? 0.65 : 1,
          })}
        >
          <Icon name="chevronLeft" size={24} color={theme.colors.text} />
        </Pressable>
        <Text
          variant="bodyStrong"
          numberOfLines={1}
          style={{ flex: 1, textAlign: "center", marginRight: 44, fontSize: 17 }}
        >
          {doc.title}
        </Text>
      </View>

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ padding: s.lg, paddingBottom: s.xxl, gap: s.md }}
      >
        <View style={{ gap: s.xs }}>
          <Text color="muted">{doc.intro}</Text>
        </View>

        <Notice tone="warning">{doc.draftNotice}</Notice>

        <View style={{ gap: s.md, marginTop: s.sm }}>
          {doc.sections.map((section) => (
            <Card key={section.title}>
              <View style={{ gap: s.xs }}>
                <Text variant="title">{section.title}</Text>
                {section.paragraphs.map((paragraph) => (
                  <Text key={paragraph} color="muted">
                    {paragraph}
                  </Text>
                ))}
              </View>
            </Card>
          ))}
        </View>
      </ScrollView>
    </Screen>
  );
}