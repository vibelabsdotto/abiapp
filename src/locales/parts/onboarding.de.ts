// German strings of the first-run flow: motion intro, story (goal, look,
// two questions and their scenes, how the app works), setup steps and
// result. Source of truth; en mirrors the shape.
//
// Every statement must hold in all 16 states. Before the state is chosen
// the texts stay general; after it they use the ruleset's own terms.

export const onboardingDE = {
  onboarding: {
    next: "Weiter",
    apply: "Übernehmen",
    later: "Später festlegen",
    skip: "Überspringen",
    finish: "Übersicht öffnen",
    step: "Schritt {{step}} von {{total}}",
    stepShort: "{{step}}/{{total}}",
    fixIssue: "Weiter geht es, sobald der Hinweis in der Liste erledigt ist.",
    welcome: {
      claim: "Schaff den Schnitt,\nden du willst.",
      beats: {
        standing: "Sieh, wo du stehst.",
        counts: "Sieh, was wirklich zählt.",
        needs: "Sieh, was du noch brauchst.",
        states: "Gerechnet nach den Regeln deines Bundeslandes.",
      },
      promise: "Kostenlos · Ohne Konto · Deine Noten bleiben bei dir",
      a11y: "Vorschau der App: dein Schnitt als Bogen, die Kurse, die zählen, was du für dein Ziel brauchst, und die Regeln aller 16 Bundesländer.",
      start: "Los geht's",
      restore: "Backup wiederherstellen",
    },
    // Once after the update from AbiSax 1.x; the old grades stay behind.
    abisax: {
      title: "Sorry, deine alten Noten sind weg",
      message:
        "Aus AbiSax ist AbiApp geworden, komplett neu gebaut. Deine Noten sind dabei nicht mit umgezogen. Trag sie einmal neu ein, dann siehst du wieder, wo du stehst.",
      states: "Rechnet für alle 16 Bundesländer",
      goal: "Zeigt dir, was du für dein Ziel noch brauchst",
      account: "Kein Konto mehr nötig",
      continue: "Neue App einrichten",
    },
    // Fixed example values inside the phone of the intro.
    demo: {
      german: "Deutsch",
      maths: "Mathe",
      english: "Englisch",
      biology: "Bio",
      history: "Geschichte",
      physics: "Physik",
      halfYear: "HJ {{index}}",
      counted: "zählt",
      notCounted: "zählt nicht",
      inclusion: "{{count}} von {{total}} Kursen zählen",
      atLeast: "mindestens {{points}} Punkte",
      nextExam: "{{subject}} · nächste Klausur",
      rules: "Gerechnet nach {{source}}",
      short: {
        german: "De",
        maths: "Ma",
        english: "En",
        biology: "Bio",
        history: "Ge",
        physics: "Ph",
      },
      states: "16 Bundesländer",
    },
    goal: {
      title: "Welchen Schnitt willst du schaffen?",
      intro: "Du kannst ihn jederzeit ändern.",
      need: "Für {{grade}} brauchst du {{points}} von 900 Punkten.",
      a11y: "Ziel {{grade}}. Dafür brauchst du {{points}} von 900 Punkten.",
    },
    story: {
      you: "Du: {{answer}}",
      replay: "Tippen, um es noch mal zu sehen",
      example: "Beispiel",
      explain: {
        question:
          "Mal ehrlich: Könntest du erklären, wie aus deinen Noten dein Abischnitt wird?",
        answers: {
          yes: "Klar, kann ich",
          roughly: "So ungefähr",
          no: "Keine Ahnung",
        },
        headline: {
          yes: "Dann weißt du: Es ist viel Rechnerei.",
          roughly: "Ungefähr reicht ab jetzt.",
          no: "Musst du auch nicht.",
        },
        text: "Kurse bringen bis zu 600 Punkte, Prüfungen bis zu 300. AbiApp rechnet das nach den Regeln deines Bundeslandes.",
        courses: "Kurse",
        exams: "Prüfungen",
        upTo: "von {{points}}",
        a11y: "Animation: Noten fallen in zwei Bereiche, Kurse bis 600 und Prüfungen bis 300 Punkte. Zusammen ergeben sie {{points}} von 900 Punkten, dein Ziel {{grade}}.",
      },
      focus: {
        question: "Zwei Klausuren in einer Woche. Für welche lernst du mehr?",
        answers: {
          harder: "Für die schwerere",
          counts: "Für die, die mehr zählt",
          both: "Für beide gleich",
          first: "Für die, die zuerst kommt",
        },
        headline: {
          counts: "Genau. Nur: Welche ist das?",
          other: "Kommt drauf an, welche zählt.",
        },
        text: "Nicht jeder Kurs muss ins Abi. AbiApp zeigt dir, wo jeder Punkt zählt und wo du Druck rausnehmen kannst.",
        counted: "zählt",
        notCounted: "zählt nicht",
        inclusion: "{{count}} von {{total}} Kursen zählen",
        total: "Abi-Punkte",
        plus: "+1",
        a11y: "Animation, Beispiel: In einem Raster aus Fächern und Halbjahren zählen {{count}} von {{total}} Kursen. Ein Punkt mehr in einem Kurs, der nicht zählt, lässt die Abi-Punkte bei {{before}}. Ein Punkt mehr in einem Kurs, der zählt, hebt sie auf {{after}}.",
      },
    },
    flow: {
      title: "So arbeitet AbiApp",
      enter: "Du trägst deine Noten ein.",
      choose: "AbiApp sucht die Kurse aus, die für dein Abi zählen.",
      see: "Du siehst deinen Schnitt und was noch fehlt.",
      counted: "{{count}} zählen",
      missing: "Noch {{points}} Punkte bis {{grade}}",
      reached: "Reicht für {{grade}}",
      setUp: "Jetzt einrichten",
    },
    state: {
      title: "Wo machst du Abitur?",
      intro: "Danach richtet sich die ganze Rechnung.",
    },
    year: {
      title: "Wann machst du Abitur?",
      intro: "Das Jahr, in dem du deine Prüfungen schreibst.",
      choose: "Wähle dein Abiturjahr.",
      from: "ab {{year}}",
      current: "Aktuelles Halbjahr",
      before: "noch vor {{halfYear}}",
      exams: "Abiturprüfungen",
    },
    rules: {
      blockI: "Block I",
      blockICourses: {
        one: "{{count}} Kurs, bis 600 Punkte",
        other: "{{count}} Kurse, bis 600 Punkte",
      },
      blockICoursesRange: "{{min}} bis {{max}} Kurse, bis 600 Punkte",
      blockII: "Block II",
      blockIIText: "Abiturprüfungen, bis 300 Punkte",
      basis: "Grundlage",
      basisFooter:
        "Tippe auf eine Quelle, um sie zu öffnen. AbiApp ist unabhängig und keine App einer Behörde.",
    },
    subjects: {
      title: "Welche Fächer hast du?",
      intro:
        "Alle aus {{first}} bis {{last}}. Fehlt eins, lege es unten selbst an.",
    },
    levels: {
      title: "Welche {{name}} hast du?",
      intro: "Welche Fächer belegst du als {{name}}? {{need}}",
    },
    exams: {
      title: "Was sind deine Prüfungsfächer?",
      intro:
        "Jede Prüfung zählt mindestens doppelt so viel wie ein Kurshalbjahr.",
      open: {
        one: "Noch 1 Prüfungsfach offen.",
        other: "Noch {{count}} Prüfungsfächer offen.",
      },
    },
    history: {
      title: "Welche Ergebnisse hast du schon?",
      intro: "Tippe die Punkte aus deinen Zeugnissen ein.",
      count: "{{count}} von {{total}} eingetragen",
      grade: "Prognose {{grade}}",
      later: "Später eintragen",
    },
    accent: {
      title: "In welcher Farbe willst du dein Abi sehen?",
      intro: "Du kannst sie jederzeit in den Einstellungen ändern.",
    },
    source: {
      title: "Woher kennst du AbiApp?",
      tiktok: "TikTok",
      instagram: "Instagram",
      friends: "Freunde oder Mitschüler",
      school: "Schule oder Lehrkraft",
      appStore: "App Store",
      playStore: "Play Store",
      google: "Google",
      other: "Sonstiges",
    },
    done: {
      heading: "Alles bereit",
      standing: "So stehst du gerade.",
      knowHeading: "Jetzt weißt du, was du brauchst.",
      text: "Trage deine erste Note ein. Die Übersicht zeigt dir sofort deinen Schnitt.",
      goalLabel: "Dein Ziel",
      needLabel: "Für {{grade}} brauchst du im Schnitt",
      keepLabel: "Du bist auf Kurs. Für {{grade}} reichen im Schnitt",
      needValue: "{{points}} Punkte",
      needText: "in allen offenen Kursen und Prüfungen.",
      needUnreachable:
        "Auch mit 15 Punkten in allem, was noch offen ist, reicht es nicht für {{grade}}. Du kannst dein Ziel jederzeit ändern.",
      fixFirst:
        "Sobald der rote Hinweis erledigt ist, siehst du, was du für {{grade}} brauchst.",
      firstGrade: "Erste Note eintragen",
      examsLater: "Deine Prüfungsfächer sind noch nicht vollständig.",
      summary: "Deine Angaben",
      summaryInfo:
        "Tippe auf eine Zeile, um sie zu ändern. Später findest du alles in den Einstellungen.",
      subjects: "Fächer",
      addSubject: "Fach hinzufügen",
    },
  },
};
