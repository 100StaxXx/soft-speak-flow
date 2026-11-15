import { createContext, useContext, useEffect, useLayoutEffect, useState, ReactNode, useMemo } from "react";
import { getPersonalAccentStyle } from "@/lib/personalAccent";
import { supabase } from "@/integrations/supabase/client";

interface MentorTheme {
  primary: string;
  secondary: string;
  accent: string;
  background: string;
  foreground: string;
  card: string;
  border_radius: string;
  border_style: string;
  glow_effect: boolean;
  texture: string;
  motion_effect: string;
}

interface ThemeContextType {
  currentTheme: MentorTheme | null;
  isTransitioning: boolean;
}

const ThemeContext = createContext<ThemeContextType>({
  currentTheme: null,
  isTransitioning: false,
});

export const useTheme = () => useContext(ThemeContext);

interface ThemeProviderProps {
  children: ReactNode;
  mentorId?: string | null;
  favoriteColor?: string | null;
}

export const ThemeProvider = ({ children, mentorId, favoriteColor }: ThemeProviderProps) => {
  const [currentTheme, setCurrentTheme] = useState<MentorTheme | null>(null);
  const [isTransitioning, setIsTransitioning] = useState(false);

  useLayoutEffect(() => {
    const style = document.documentElement.style;
    const entries = Object.entries(getPersonalAccentStyle(favoriteColor));
    const previous = entries.map(([key]) => [key, style.getPropertyValue(key)]);
    entries.forEach(([key, value]) => style.setProperty(key, value));
    return () => previous.forEach(([key, value]) => value ? style.setProperty(key, value) : style.removeProperty(key));
  }, [favoriteColor]);

  useEffect(() => {
    let isMounted = true;
    let transitionTimeout: NodeJS.Timeout;

    const applyTheme = async () => {
      if (!mentorId) {
        // Reset to default theme without transition
        if (isMounted) {
          setCurrentTheme(null);
          applyDefaultTheme();
        }
        return;
      }

      try {
        // Fetch theme data BEFORE showing transition
        const { data: mentor } = await supabase
          .from("mentors")
          .select("theme_config")
          .eq("id", mentorId)
          .maybeSingle();

        if (!isMounted) return;

        // Only show transition if we actually have a theme to apply
        if (mentor?.theme_config) {
          setIsTransitioning(true);
          
          const theme = mentor.theme_config as unknown as MentorTheme;
          setCurrentTheme(theme);
          applyThemeToDOM(theme);
          
          // Transition duration
          transitionTimeout = setTimeout(() => {
            if (isMounted) {
              setIsTransitioning(false);
            }
          }, 300);
        } else {
          // No theme config, apply default without transition
          applyDefaultTheme();
        }
      } catch (error) {
        console.error("Error applying theme:", error);
        if (isMounted) {
          applyDefaultTheme();
          setIsTransitioning(false);
        }
      }
    };

    applyTheme();

    return () => {
      isMounted = false;
      if (transitionTimeout) {
        clearTimeout(transitionTimeout);
      }
    };
  }, [mentorId]);

  const applyThemeToDOM = (theme: MentorTheme) => {
    const root = document.documentElement;
    
    // Apply colors
    root.style.setProperty("--secondary", theme.secondary);
    root.style.setProperty("--background", theme.background);
    root.style.setProperty("--foreground", theme.foreground);
    root.style.setProperty("--card", theme.card);
    root.style.setProperty("--card-foreground", theme.foreground);
    root.style.setProperty("--popover", theme.card);
    root.style.setProperty("--popover-foreground", theme.foreground);
    root.style.setProperty("--secondary-foreground", theme.foreground);
    
    // Apply border radius
    root.style.setProperty("--radius", theme.border_radius);
    
    // Interface accents and glows belong to the saved onboarding color.
    
    // Apply border style class
    if (theme.border_style === "sharp") {
      root.classList.add("sharp-borders");
    } else {
      root.classList.remove("sharp-borders");
    }
    
    // Apply texture
    if (theme.texture && theme.texture !== "none") {
      root.style.setProperty("--bg-texture", theme.texture);
    }
    
    // Trigger transition
    root.classList.add("theme-transition");
    setTimeout(() => root.classList.remove("theme-transition"), 300);
  };

  const applyDefaultTheme = () => {
    const root = document.documentElement;
    
    // Reset to default values from index.css
    root.style.setProperty("--secondary", "240 6% 20%");
    root.style.setProperty("--background", "0 0% 7%");
    root.style.setProperty("--foreground", "0 0% 100%");
    root.style.setProperty("--card", "240 6% 15%");
    root.style.setProperty("--radius", "1.25rem");
    
    root.classList.remove("sharp-borders");
  };

  const value = useMemo(() => ({ currentTheme, isTransitioning }), [currentTheme, isTransitioning]);

  return (
    <ThemeContext.Provider value={value}>
      {children}
    </ThemeContext.Provider>
  );
};
