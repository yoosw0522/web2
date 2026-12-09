import React, { createContext, useContext, useEffect } from "react";

const ThemeContext = createContext(null);

export function ThemeProvider({ theme, onToggle, children }) {
  useEffect(() => {
    document.documentElement.dataset.theme = theme;
  }, [theme]);
  return <ThemeContext.Provider value={{ theme, toggleTheme: onToggle }}>{children}</ThemeContext.Provider>;
}

export function ThemeButton() {
  const { theme, toggleTheme } = useContext(ThemeContext);
  return <button className="icon-button theme-button" aria-label={theme === "light" ? "다크모드 켜기" : "라이트모드 켜기"} onClick={toggleTheme}>{theme === "light" ? "☾" : "☀"}</button>;
}
