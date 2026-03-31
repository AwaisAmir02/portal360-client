"use client";

import type { ComponentType } from "react";

import { OnboardingGate } from "./OnboardingGate";

export function withOnboardingGate<P extends object>(
  Component: ComponentType<P>,
) {
  return function WithOnboardingGate(props: P) {
    return (
      <OnboardingGate>
        <Component {...props} />
      </OnboardingGate>
    );
  };
}
