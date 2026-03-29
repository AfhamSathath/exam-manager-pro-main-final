import { useState, useEffect } from "react";
import { useNavigate, useLocation, Link } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Mail, ArrowRight, ShieldCheck, RefreshCw } from "lucide-react";
import { toast } from "sonner";
import axios from "axios";
import { useAuth } from "@/contexts/AuthContext";

const API_URL = `${import.meta.env.VITE_API_URL}/auth`;

const VerifyOTP = () => {
  const navigate = useNavigate();
  const { setAuth } = useAuth();
  const location = useLocation();
  const queryParams = new URLSearchParams(location.search);
  const emailParam = queryParams.get("email") || "";

  const [email, setEmail] = useState(emailParam);
  const [otp, setOtp] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [isResending, setIsResending] = useState(false);
  const [timer, setTimer] = useState(0);

  useEffect(() => {
    if (timer > 0) {
      const interval = setInterval(() => {
        setTimer((prev) => prev - 1);
      }, 1000);
      return () => clearInterval(interval);
    }
  }, [timer]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (otp.length !== 6) {
      toast.error("Please enter a valid 6-digit OTP");
      return;
    }

    setIsLoading(true);
    try {
      const res = await axios.post(`${API_URL}/verify-otp`, { email, otp });
      
      // Use setAuth from context to update both state and localStorage
      setAuth(res.data.user, res.data.token);
      
      toast.success("Email verified successfully!");
      
      // Redirect based on role immediately after verification
      const userRole = res.data.user.role;
      if (userRole === 'under_supervision') {
        navigate("/dashboard/under-supervision");
      } else {
        navigate("/dashboard");
      }
    } catch (err: any) {
      toast.error(err.response?.data?.message || "Verification failed");
    } finally {
      setIsLoading(false);
    }
  };

  const handleResend = async () => {
    if (timer > 0) return;

    setIsResending(true);
    try {
      await axios.post(`${API_URL}/resend-otp`, { email });
      toast.success("New OTP sent to your email");
      setTimer(60); // 60 seconds cooldown
    } catch (err: any) {
      toast.error(err.response?.data?.message || "Failed to resend OTP");
    } finally {
      setIsResending(false);
    }
  };

  return (
    <div className="min-h-screen bg-gradient-primary flex items-center justify-center p-4">
      <div className="w-full max-w-md animate-slide-up">
        <div className="text-center mb-8">
          <div className="inline-flex items-center justify-center w-16 h-16 rounded-full bg-secondary mb-4 shadow-glow">
            <ShieldCheck className="w-8 h-8 text-secondary-foreground" />
          </div>
          <h1 className="text-3xl font-bold text-primary-foreground mb-2">
            Verify Your Email
          </h1>
          <p className="text-primary-foreground/80">
            We've sent a 6-digit code to {email}
          </p>
        </div>

        <Card className="shadow-lg border-0">
          <CardHeader>
            <CardTitle className="text-2xl text-center">Enter OTP</CardTitle>
            <CardDescription className="text-center">
              Please enter the verification code to continue
            </CardDescription>
          </CardHeader>

          <CardContent>
            <form onSubmit={handleSubmit} className="space-y-6">
              <div className="space-y-2">
                <Label htmlFor="otp">One-Time Password</Label>
                <div className="flex justify-center">
                  <Input
                    id="otp"
                    type="text"
                    placeholder="123456"
                    className="text-center text-2xl tracking-[1em] h-14"
                    maxLength={6}
                    value={otp}
                    onChange={(e) => setOtp(e.target.value.replace(/[^0-9]/g, ""))}
                    required
                  />
                </div>
              </div>

              <Button type="submit" className="w-full" disabled={isLoading}>
                {isLoading ? "Verifying..." : "Verify OTP"}
                <ArrowRight className="ml-2 h-4 w-4" />
              </Button>
            </form>

            <div className="mt-8 text-center space-y-4">
              <p className="text-sm text-muted-foreground">
                Didn't receive the code?{" "}
                <button
                  onClick={handleResend}
                  disabled={isResending || timer > 0}
                  className={`font-semibold text-primary hover:underline transition-colors ${
                    (isResending || timer > 0) ? "opacity-50 cursor-not-allowed" : ""
                  }`}
                >
                  {isResending ? "Sending..." : timer > 0 ? `Resend in ${timer}s` : "Resend Code"}
                </button>
              </p>
              
              <Link
                to="/login"
                className="text-sm text-muted-foreground hover:text-foreground block underline"
              >
                Back to Login
              </Link>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
};

export default VerifyOTP;
