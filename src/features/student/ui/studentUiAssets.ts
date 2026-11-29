const root = "/assets/student-ui";

const green = {
  navigation: {
    "/": `${root}/navigation/home.webp`,
    "/my-courses": `${root}/navigation/my-courses.webp`,
    "/explore": `${root}/navigation/explore.webp`,
    "/calendar": `${root}/navigation/calendar.webp`,
    "/assignments": `${root}/navigation/assignments.webp`,
    "/messages": `${root}/navigation/messages.webp`,
    "/community": `${root}/navigation/community.webp`,
    "/settings": `${root}/navigation/settings.webp`,
    "/help": `${root}/navigation/help-center.webp`,
  } satisfies Partial<Record<string, string>>,
  notifications: `${root}/navigation/notifications.webp`,
  selection: `${root}/states/selected-navigation.webp`,
  sidebarWaves: `${root}/decorations/mint-waves.png`,
  sidebarEcg: `${root}/decorations/ecg-line.png`,
  hero: `${root}/hero/medical-hero.webp`,
  actions: {
    "/my-courses": `${root}/actions/my-courses.webp`,
    "/assignments": `${root}/actions/assignments.webp`,
    "/calendar": `${root}/actions/calendar.webp`,
    "/explore": `${root}/actions/explore.webp`,
  },
} as const;

export const studentUiAssets = {
  appearances: { green },
  modules: {
    basics: `${root}/modules/basics-1.webp`,
    cardiology: `${root}/modules/cardiovascular-system.webp`,
    histology: `${root}/modules/histology.webp`,
  },
  features: {
    goal: `${root}/features/weekly-goal.png`,
    trophy: `${root}/features/study-streak-trophy.webp`,
    flame: `${root}/features/streak-flame.png`,
    respiratory: `${root}/features/anatomy-assignment.png`,
    neuroscience: `${root}/features/brain-assignment.png`,
  },
} as const;

export const greenStudentUi = studentUiAssets.appearances.green;
