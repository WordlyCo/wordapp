import { useStore } from "@/src/stores/store";
import { Stack } from "expo-router";
import React, { useEffect } from "react";

export default function PracticeLayout() {
  const startQuiz = useStore((state) => state.startQuiz);
  useEffect(() => {
    startQuiz();
  }, [startQuiz]);
  return <Stack screenOptions={{ headerShown: false }} />;
}
