import React from "react";
import { useRouter } from "expo-router";
import { SelectDateView } from "../components/SelectDateView";

export default function SelectDateScreen() {
  const router = useRouter();
  return <SelectDateView onClose={() => router.back()} />;
}
