// First-run flow: motion intro (welcome), the story (goal, colour, two
// questions with the scene that answers each, how the app works), then the
// setup: state, year with its rules, subjects, level, exams, results so
// far, source, and the result. Native stack with native back; the pages
// draw their own heading (a question, wrapped). Each step saves through
// setupActions when it advances; going back keeps the choices, and a
// restart opens the step the student was on (stores/onboardingStory).

import React, { Fragment } from "react";
import { Stack } from "expo-router";

import { useTabStackScreenOptions } from "@hooks/useTabStackScreenOptions";
import { useOnboardingStory } from "@stores/onboardingStory";

export default function OnboardingLayout() {
  const screenOptions = useTabStackScreenOptions();
  const revision = useOnboardingStory((state) => state.revision);

  return (
    <Stack
      screenOptions={{
        ...screenOptions,
        title: "",
        headerLargeTitleEnabled: false,
      }}
      // After a change from the summary the steps below it start over from
      // the saved data; the summary and the step just left stay as they are.
      screenLayout={({ route, children }) => (
        <Fragment
          key={
            route.name === "done" || (route.params && "edit" in route.params)
              ? "kept"
              : revision
          }
        >
          {children}
        </Fragment>
      )}
    >
      <Stack.Screen
        name="index"
        // The intro draws its own top: no header (on Android the header's
        // background covered the first line of the claim).
        options={{ headerShown: false }}
      />
    </Stack>
  );
}
