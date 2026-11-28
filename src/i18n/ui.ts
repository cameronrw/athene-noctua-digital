export const translations = {
  en: {
    brand: "Athene Noctua Digital",
    headerBrand: "ATHENE NOCTUA DIGITAL®",
    homeHeroHeadline: "Focused",
    homeHeroHeadlineEmphasis: "on the details that matter.",
    homeHeroDescription: "We focus on the details that make a difference.",
    homeHeroStudio: "Independent digital studio · Greece / Global",
    homeHeroEstablished: "EST. 2024",
    homeHeroDiscussBrief: "Discuss your brief",
    homeHeroExploreWork: "Explore selected work",
    homeHeroArtworkCaption:
      "Pattern recognition. Peripheral vision. Decisions made with the lights on.",
    home: "Home",
    about: "About",
    work: "Work",
    capabilities: "Capabilities",
    studio: "Studio",
    insights: "Insights",
    darkMode: "Dark mode",
    lightMode: "Light mode",
    menu: "Menu",
    closeMenu: "Close",
    primaryNavigation: "Primary navigation",
    startProject: "Start a project",
    footerDescription: "Digital services based in Greece.",
    footerNavigation: "Footer navigation",
    country: "Greece",
  },
  el: {
    brand: "Athene Noctua Digital",
    headerBrand: "ATHENE NOCTUA DIGITAL®",
    homeHeroHeadline: "Εστιάζουμε στις λεπτο\u00ADμέρειες",
    homeHeroHeadlineEmphasis: "που έχουν σημασία.",
    homeHeroDescription: "We focus on the details that make a difference.",
    homeHeroStudio: "Ανεξάρτητο ψηφιακό στούντιο · Ελλάδα / Παγκοσμίως",
    homeHeroEstablished: "ΑΠΟ ΤΟ 2024",
    homeHeroDiscussBrief: "Συζητήστε την ιδέα σας",
    homeHeroExploreWork: "Δείτε επιλεγμένα έργα",
    homeHeroArtworkCaption:
      "Αναγνώριση μοτίβων. Περιφερειακή όραση. Αποφάσεις με πλήρη επίγνωση.",
    home: "Αρχική",
    about: "Σχετικά με εμάς",
    work: "Έργα",
    capabilities: "Υπηρεσίες",
    studio: "Στούντιο",
    insights: "Άρθρα",
    darkMode: "Σκοτεινή λειτουργία",
    lightMode: "Φωτεινή λειτουργία",
    menu: "Μενού",
    closeMenu: "Κλείσιμο",
    primaryNavigation: "Κύρια πλοήγηση",
    startProject: "Ξεκινήστε ένα έργο",
    footerDescription: "Ψηφιακές υπηρεσίες με έδρα την Ελλάδα.",
    footerNavigation: "Πλοήγηση υποσέλιδου",
    country: "Ελλάδα",
  },
} as const;

export const languages = [
  { locale: "en", name: "English", flag: "🇬🇧" },
  { locale: "el", name: "Ελληνικά", flag: "🇬🇷" },
] as const;

export const navigationItems = [
  { id: "work", label: "work" },
  { id: "capabilities", label: "capabilities" },
  { id: "studio", label: "studio" },
  { id: "insights", label: "insights" },
] as const;

export const footerNavigationItems = [
  { path: "/about", label: "about" },
] as const;

export function getTranslations(locale: string) {
  return translations[locale as keyof typeof translations] ?? translations.en;
}
