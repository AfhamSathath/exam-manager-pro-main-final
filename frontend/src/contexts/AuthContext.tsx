// frontend/src/contexts/AuthContext.tsx
import React, { createContext, useContext, useState, useEffect, ReactNode } from "react";
import axios from "axios";
import { User } from "@/types";

interface AuthContextType {
  user: User | null | undefined; // undefined while restoring
  token: string | null;
  login: (email: string, password: string) => Promise<{ success: boolean; error?: string; needsVerification?: boolean; email?: string }>;
  setAuth: (user: User, token: string) => void;
  logout: () => void;
  isAuthenticated: boolean;
  loading: boolean;
  setSelectedRole: (role: any) => void;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

const API_URL = `${import.meta.env.VITE_API_URL}/auth`;

export const AuthProvider: React.FC<{ children: ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<User | null | undefined>(undefined);
  const [token, setToken] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  // Restore auth state on mount
  useEffect(() => {
    const storedUser = localStorage.getItem("user");
    const storedToken = localStorage.getItem("token");

    if (storedUser && storedToken) {
      try {
        const parsedUser = JSON.parse(storedUser);
        if (parsedUser._id && !parsedUser.id) parsedUser.id = parsedUser._id;
        setUser(parsedUser);
        setToken(storedToken);
      } catch {
        localStorage.removeItem("user");
        localStorage.removeItem("token");
        setUser(null);
        setToken(null);
      }
    } else {
      setUser(null);
      setToken(null);
    }

    setLoading(false); // auth state restored
  }, []);

  // Login function
  const login = async (email: string, password: string) => {
    try {
      const res = await axios.post(`${API_URL}/login`, { email, password });
      
      // If 2FA is needed, don't set auth state yet
      if (res.data.needsVerification) {
        return {
          success: false,
          needsVerification: true,
          email: res.data.email || email,
          error: res.data.message
        };
      }

      const { token: jwtToken, user: userData } = res.data;
      if (userData._id && !userData.id) userData.id = userData._id;

      localStorage.setItem("token", jwtToken);
      localStorage.setItem("user", JSON.stringify(userData));

      setUser(userData);
      setToken(jwtToken);

      return { success: true };
    } catch (err: any) {
      const errorData = err.response?.data;
      return {
        success: false,
        error: errorData?.message || "Login failed. Please check your credentials.",
        needsVerification: errorData?.needsVerification || false,
        email: errorData?.email || email,
      };
    }
  };


  const setAuth = (userData: User, jwtToken: string) => {
    if ((userData as any)._id && !userData.id) userData.id = (userData as any)._id;
    
    // If only one role, select it automatically
    if (userData.roles && userData.roles.length === 1) {
      userData.currentRole = userData.roles[0];
    }
    
    localStorage.setItem("token", jwtToken);
    localStorage.setItem("user", JSON.stringify(userData));
    setUser(userData);
    setToken(jwtToken);
  };

  const setSelectedRole = (role: any) => {
    if (user) {
      const updatedUser = { ...user, currentRole: role };
      localStorage.setItem("user", JSON.stringify(updatedUser));
      setUser(updatedUser);
    }
  };

  // Logout function
  const logout = () => {
    localStorage.removeItem("token");
    localStorage.removeItem("user");
    setUser(null);
    setToken(null);
  };

  return (
    <AuthContext.Provider value={{ user, token, login, setAuth, logout, isAuthenticated: !!user, loading, setSelectedRole }}>
      {children}
    </AuthContext.Provider>
  );
};

// Auth hook
export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) throw new Error("useAuth must be used within an AuthProvider");
  return context;
};
