import { createContext } from "react";
import type { User } from "@supabase/supabase-js";

export interface AuthContextValue {
  loading: boolean;
  user: User | null;
}

export const AuthContext = createContext<AuthContextValue>({
  loading: true,
  user: null,
});