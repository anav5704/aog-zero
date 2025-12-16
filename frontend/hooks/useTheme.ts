import { useState, useEffect } from "react";

const useTheme = () => {
  const [theme, setTheme] = useState("red-white");

  const toggleTheme = () => {
    setTheme((prevTheme) => (prevTheme === "red-white" ? "white-red" : "red-white"));
  };

  useEffect(() => {
    if (typeof document !== "undefined") {
      document.body.className = theme;
    }
  }, [theme]);

  return { theme, toggleTheme };
};

export default useTheme;