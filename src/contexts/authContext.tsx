/**
 * Authentication Context
 * Manages authentication state across the application
 */

import {
  createContext,
  useContext,
  useState,
  useEffect,
  useCallback,
  type ReactNode,
} from "react";
import { useNavigate } from "react-router-dom";
import {
  authService,
  type User,
  type LoginRequest,
  type RegisterRequest,
} from "@/modules/auth/services/authService";
import { ROUTES } from "@/constants";
import { HelperFunctions } from "@/utils/helpers";

interface AuthContextType {
  user: User | null;
  /** Token used only by the Profile Assistant chatbot. */
  chatbotToken: string | null;
  isAuthenticated: boolean;
  isInitializing: boolean;
  isLoading: boolean;
  login: (credentials: LoginRequest) => Promise<void>;
  register: (userData: RegisterRequest) => Promise<void>;
  verifyOtp: (email: string, otp: string) => Promise<void>;
  resendOtp: (email: string) => Promise<void>;
  logout: () => Promise<void>;
  updateUser: (userData: User) => void;
  updateImage: (avatarUrl: string) => void;
  loginWithToken: (
    token: string,
    chatbotToken?: string | null,
    refreshToken?: string | null,
  ) => Promise<void>;
  error: string | null;
  clearError: () => void;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

interface AuthProviderProps {
  children: ReactNode;
}

/**
 * Auth Provider Component
 * Provides authentication state and methods
 */
export const AuthProvider = ({ children }: AuthProviderProps) => {
  const [user, setUser] = useState<User | null>(null);
  const [chatbotToken, setChatbotToken] = useState<string | null>(() =>
    authService.getChatbotToken(),
  );
  const [isInitializing, setIsInitializing] = useState(true);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const navigate = useNavigate();

  /**
   * Initialize auth state from localStorage
   */
  useEffect(() => {
    const initializeAuth = async () => {
      try {
        const storedUser = authService.getUser();
        const isAuth = authService.isAuthenticated();
        if (isAuth && storedUser) {
          setUser(storedUser); // optimistic: show cached data immediately

          try {
            const freshUser = await authService.getCurrentUser();
            setUser(freshUser.user);
          } catch (refreshErr) {
            console.error("Failed to refresh user data:", refreshErr);
            authService.clearAuth();
            setChatbotToken(null);
          }
        } else {
          authService.clearAuth();
          setChatbotToken(null);
        }
      } catch (err) {
        console.error("Auth initialization error:", err);
        authService.clearAuth();
        setChatbotToken(null);
      } finally {
        setIsInitializing(false);
        setIsLoading(false);
      }
    };

    initializeAuth();
  }, []);

  /**
   * Login function
   */
  const login = useCallback(
    async (credentials: LoginRequest) => {
      try {
        setIsLoading(true);
        setError(null);

        const response = await authService.login(credentials);
        if (response.user) {
          setChatbotToken(response.chatbotToken ?? null);
          setUser(response.user);
          navigate(HelperFunctions.getLandingRoute(response.user.role), {
            replace: true,
          });
        }
      } catch (err) {
        const errorMessage =
          err instanceof Error
            ? err.message
            : "Login failed. Please try again.";
        setError(errorMessage);
        throw err;
      } finally {
        setIsLoading(false);
      }
    },
    [navigate],
  );

  /**
   * Register function — Step 1
   * Sends OTP, then redirects to the OTP verification page
   */
  const register = useCallback(
    async (userData: RegisterRequest) => {
      try {
        setIsLoading(true);
        setError(null);
        const response = await authService.register(userData);
        if (response.otpToken) {
          navigate(`${ROUTES.VERIFY_OTP_PAGE}/${response.otpToken}`, {
            replace: true,
          });
        }
      } catch (err) {
        const errorMessage =
          err instanceof Error
            ? err.message
            : "Registration failed. Please try again.";
        setError(errorMessage);
        throw err;
      } finally {
        setIsLoading(false);
      }
    },
    [navigate],
  );

  /**
   * Verify OTP — Step 2
   * Validates OTP, receives JWT, logs user in
   */
  const verifyOtp = useCallback(
    async (email: string, otp: string) => {
      try {
        setIsLoading(true);
        setError(null);

        const response = await authService.verifyOtp(email, otp);
        if (response.user) {
          setChatbotToken(response.chatbotToken ?? null);
          setUser(response.user);
          navigate(HelperFunctions.getLandingRoute(response.user.role), {
            replace: true,
          });
        }
      } catch (err) {
        const errorMessage =
          err instanceof Error
            ? err.message
            : "OTP verification failed. Please try again.";
        setError(errorMessage);
        throw err;
      } finally {
        setIsLoading(false);
      }
    },
    [navigate],
  );

  /**
   * Resend OTP
   */
  const resendOtp = useCallback(async (email: string) => {
    try {
      setError(null);
      await authService.resendOtp(email);
    } catch (err) {
      const errorMessage =
        err instanceof Error
          ? err.message
          : "Failed to resend OTP. Please try again.";
      setError(errorMessage);
      throw err;
    }
  }, []);

  /**
   * Logout function
   */
  const logout = useCallback(async () => {
    try {
      setIsLoading(true);
      await authService.logout();
      setUser(null);
      setChatbotToken(null);
      navigate(ROUTES.LOGIN, { replace: true });
    } catch (err) {
      console.error("Logout error:", err);
      setUser(null);
      authService.clearAuth();
      setChatbotToken(null);
      navigate(ROUTES.LOGIN, { replace: true });
    } finally {
      setIsLoading(false);
    }
  }, [navigate]);

  /**
   * Update user function
   */
  const updateUser = useCallback((updatedUser: User) => {
    setUser((preVious) => ({ ...preVious, ...updatedUser }));
  }, []);

  /**
   * Update user Image
   */
  const updateImage = useCallback((avatarUrl: string) => {
    setUser((preVious) => ({ ...preVious, avatarUrl }) as User);
  }, []);

  /**
   * Clear error function
   */
  const clearError = useCallback(() => {
    setError(null);
  }, []);

  /**
   * Login with an OAuth token (e.g., from Google redirect)
   * Stores token, fetches full user profile, and navigates to the app.
   */
  const loginWithToken = useCallback(
    async (
      token: string,
      chatbotToken?: string | null,
      refreshToken?: string | null,
    ) => {
      try {
        setIsLoading(true);
        setError(null);
        const user = await authService.loginWithToken(
          token,
          chatbotToken,
          refreshToken,
        );
        setChatbotToken(authService.getChatbotToken());
        setUser(user);
        navigate(HelperFunctions.getLandingRoute(user.role), { replace: true });
      } catch (err) {
        const errorMessage =
          err instanceof Error
            ? err.message
            : "Google login failed. Please try again.";
        setError(errorMessage);
        authService.clearAuth();
        setChatbotToken(null);
        navigate(ROUTES.LOGIN, { replace: true });
        throw err;
      } finally {
        setIsLoading(false);
      }
    },
    [navigate],
  );

  const value: AuthContextType = {
    user,
    chatbotToken,
    isAuthenticated: !!user && authService.isAuthenticated(),
    isInitializing,
    isLoading,
    login,
    register,
    verifyOtp,
    resendOtp,
    logout,
    updateUser,
    updateImage,
    loginWithToken,
    error,
    clearError,
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
};

/**
 * Hook to use auth context
 */
export const useAuth = (): AuthContextType => {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error("useAuth must be used within an AuthProvider");
  }
  return context;
};
