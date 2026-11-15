import { QUEST_FORM_STYLES as BASE_STYLES } from "@/components/quest-shared";
import { cn } from "@/lib/utils";
import "./quest-storybook.css";

/** Presentation only: shared scheduling helpers and other editors stay unchanged. */
export const QUEST_STORYBOOK_STYLES = {
  ...BASE_STYLES,
  sheet: cn(BASE_STYLES.sheet, "quest-storybook quest-storybook-shell"),
  desktopPanelShell: cn(BASE_STYLES.desktopPanelShell, "quest-storybook quest-storybook-shell"),
  sectionCard: cn(BASE_STYLES.sectionCard, "quest-storybook quest-storybook-card"),
  popover: cn(BASE_STYLES.popover, "quest-storybook quest-storybook-card"),
  heroIcon: "quest-storybook-icon inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl",
  titleFieldShell: "quest-storybook-title-field w-full rounded-2xl border px-3 py-1",
  titleInput: cn(BASE_STYLES.titleInput, "h-11 text-base font-medium"),
  desktopPanelInput: cn(BASE_STYLES.desktopPanelInput, "quest-storybook-title-field h-12 rounded-2xl border px-4 text-base font-medium"),
  mobileHeader: cn(BASE_STYLES.mobileHeader, "quest-storybook-header"),
  mobileHeaderGlow: "quest-storybook-header-glow",
  mobileHeaderUtilityButton: cn(BASE_STYLES.mobileHeaderUtilityButton, "quest-storybook-close"),
  desktopPanelCloseButton: cn(BASE_STYLES.desktopPanelCloseButton, "quest-storybook-close flex h-11 w-11 items-center justify-center rounded-full"),
  desktopPanelHeader: cn(BASE_STYLES.desktopPanelHeader, "quest-storybook-header"),
  desktopPanelFooter: "quest-storybook-footer border-t",
} as const;
